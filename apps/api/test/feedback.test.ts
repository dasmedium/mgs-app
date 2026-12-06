import test from 'node:test'
import assert from 'node:assert/strict'
import { recSkills } from '@mgs/gymnastics'
import { createChild, harness, registerAdult, pendingRequestId } from './helpers'

test('guardians can create, update, and clear focus slots with version checks', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string

  const empty = await call('GET', `/v1/children/${childId}/goals`, { token: parent.token })
  assert.equal(empty.status, 200)
  assert.deepEqual(empty.body.goals, [])

  const first = await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { text: 'Steady cartwheel' },
  })
  assert.equal(first.status, 200)
  assert.equal(first.body.goal.slot, 1)
  assert.equal(first.body.goal.version, 1)

  const updated = await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { text: 'Steady cartwheel on both sides', version: 1 },
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.goal.version, 2)

  const stale = await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { text: 'Overwrite from a stale tab', version: 1 },
  })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.error.code, 'version_conflict')

  const cleared = await call('DELETE', `/v1/children/${childId}/goals/1`, { token: parent.token })
  assert.equal(cleared.status, 200)
  assert.equal(cleared.body.deleted, true)

  const after = await call('GET', `/v1/children/${childId}/goals`, { token: parent.token })
  assert.deepEqual(after.body.goals, [])
})

test('child sessions can read goals but cannot edit goals or notes', async () => {
  const { call, db } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  await call('PUT', `/v1/children/${childId}/goals/2`, { token: parent.token, body: { text: 'Hold a handstand' } })
  const skillKey = recSkills[0].id
  await db.query(
    `INSERT INTO skill_notes
      (id, child_id, skill_key, body, author_account_id, source_mode, created_at, updated_at, version)
     VALUES ('child-visible-note', $1, $2, 'Adult observation', $3, 'rec', '2026-11-28T12:00:00.000Z', '2026-11-28T12:00:00.000Z', 1)`,
    [childId, skillKey, parent.account.id],
  )

  const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  const childToken = childSession.body.token as string

  const goals = await call('GET', `/v1/children/${childId}/goals`, { token: childToken })
  assert.equal(goals.status, 200)
  assert.equal(goals.body.goals[0].text, 'Hold a handstand')

  const notes = await call('GET', `/v1/children/${childId}/notes`, { token: childToken })
  assert.equal(notes.status, 200)
  assert.equal(notes.body.notes[0].body, 'Adult observation')
  assert.equal(notes.body.notes[0].author.username, 'Coach note')
  assert.equal(notes.body.notes[0].canEdit, false)

  const goalWrite = await call('PUT', `/v1/children/${childId}/goals/3`, {
    token: childToken,
    body: { text: 'Child-authored goal' },
  })
  assert.equal(goalWrite.status, 403)

  const noteWrite = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: childToken,
    body: { body: 'Child-authored note' },
  })
  assert.equal(noteWrite.status, 403)
})

test('note edits and removals require the signing PIN and a current version', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const skillKey = recSkills[0].id
  await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: parent.token })
  await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234', requestId: await pendingRequestId(call, parent.token!, childId) },
  })

  const createdNote = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { body: 'First observation' },
  })
  assert.equal(createdNote.status, 200)
  assert.equal(createdNote.body.note.version, 1)
  // Competitive notes remain editable with the existing PIN/version protections.
  assert.equal(createdNote.body.note.legacy, false)

  const withoutPin = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { body: 'Edited without a PIN' },
  })
  assert.equal(withoutPin.status, 403)
  assert.equal(withoutPin.body.error.code, 'pin_required')

  const wrongPin = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { body: 'Edited with the wrong PIN', pin: '9999', version: 1 },
  })
  assert.equal(wrongPin.status, 403)
  assert.equal(wrongPin.body.error.code, 'invalid_pin')

  const edited = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { body: 'Edited observation', pin: '1234', version: 1 },
  })
  assert.equal(edited.status, 200)
  assert.equal(edited.body.note.version, 2)
  assert.equal(edited.body.note.lastEditedBy.username, parent.username)

  const staleDelete = await call('DELETE', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { pin: '1234', version: 1 },
  })
  assert.equal(staleDelete.status, 409)
  assert.equal(staleDelete.body.error.code, 'version_conflict')

  const removed = await call('DELETE', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { pin: '1234', version: 2 },
  })
  assert.equal(removed.status, 200)

  const notes = await call('GET', `/v1/children/${childId}/notes`, { token: parent.token })
  assert.deepEqual(notes.body.notes, [])
})

test('Rec profiles expose existing notes but reject note mutations', async () => {
  const { call, db } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const skillKey = recSkills[0].id
  await db.query(
    `INSERT INTO skill_notes
      (id, child_id, skill_key, body, author_account_id, source_mode, created_at, updated_at, version)
     VALUES ('rec-read-only-note', $1, $2, 'Restored Rec observation', $3, 'rec', '2026-11-28T12:00:00.000Z', '2026-11-28T12:00:00.000Z', 1)`,
    [childId, skillKey, parent.account.id],
  )

  const notes = await call('GET', `/v1/children/${childId}/notes`, { token: parent.token })
  assert.equal(notes.status, 200)
  assert.equal(notes.body.notes[0].body, 'Restored Rec observation')
  assert.equal(notes.body.notes[0].canEdit, false)

  const write = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { body: 'Should be blocked' },
  })
  assert.equal(write.status, 409)
  assert.equal(write.body.error.code, 'rec_notes_read_only')

  const remove = await call('DELETE', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { pin: '1234', version: 1 },
  })
  assert.equal(remove.status, 409)
  assert.equal(remove.body.error.code, 'rec_notes_read_only')
})

test('inbox items stay with their recipient and track read state', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const otherParent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const coach = await registerAdult(call, { roles: ['coach'] })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string

  // A goal change notifies the child recipient, not the adult.
  const goal = await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { text: 'Steady cartwheel' },
  })
  assert.equal(goal.status, 200)

  // An untargeted coach invitation redeemed by a coach creates a pending link
  // and notifies the guardians.
  const invitation = await call('POST', `/v1/children/${childId}/invitations`, {
    token: parent.token,
    body: {},
  })
  assert.equal(invitation.status, 201)
  const redeemed = await call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, {
    token: coach.token,
  })
  assert.equal(redeemed.status, 201)
  assert.equal(redeemed.body.status, 'pending')

  const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  const childToken = childSession.body.token as string

  const childInbox = await call('GET', '/v1/inbox', { token: childToken })
  assert.equal(childInbox.status, 200)
  assert.equal(childInbox.body.items.some((item: { type: string }) => item.type === 'goal_changed'), true)
  assert.equal(childInbox.body.items.some((item: { type: string }) => item.type === 'coach_link_requested'), false)

  const unlocked = await call('POST', '/v1/auth/adult-unlock', { token: childToken, body: { pin: '1234' } })
  assert.equal(unlocked.status, 200)
  const adultToken = unlocked.body.token as string

  const adultInbox = await call('GET', '/v1/inbox', { token: adultToken })
  assert.equal(adultInbox.status, 200)
  assert.equal(adultInbox.body.unread, 1)
  assert.equal(adultInbox.body.items[0].type, 'coach_link_requested')
  assert.equal(adultInbox.body.items[0].childId, childId)

  const otherInbox = await call('GET', '/v1/inbox', { token: otherParent.token })
  assert.equal(otherInbox.body.items.length, 0)

  const read = await call('POST', `/v1/inbox/${adultInbox.body.items[0].id}/read`, { token: adultToken })
  assert.equal(read.status, 200)
  const after = await call('GET', '/v1/inbox', { token: adultToken })
  assert.equal(after.body.unread, 0)
  assert.ok(after.body.items[0].readAt)

  const foreignRead = await call('POST', `/v1/inbox/${adultInbox.body.items[0].id}/read`, { token: otherParent.token })
  assert.equal(foreignRead.status, 404)
})

test('goal removal and versioned creation honor the current version', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string

  const first = await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { text: 'First focus' },
  })
  assert.equal(first.status, 200)
  const updated = await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { text: 'Revised focus', version: 1 },
  })
  assert.equal(updated.status, 200)

  const staleDelete = await call('DELETE', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { version: 1 },
  })
  assert.equal(staleDelete.status, 409)
  assert.equal(staleDelete.body.error.code, 'version_conflict')

  const freshDelete = await call('DELETE', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { version: 2 },
  })
  assert.equal(freshDelete.status, 200)

  const missing = await call('DELETE', `/v1/children/${childId}/goals/1`, {
    token: parent.token,
    body: { version: 2 },
  })
  assert.equal(missing.status, 404)

  // Supplying a version means the caller expected an existing goal at that version.
  const versionedCreate = await call('PUT', `/v1/children/${childId}/goals/2`, {
    token: parent.token,
    body: { text: 'Ghost focus', version: 3 },
  })
  assert.equal(versionedCreate.status, 409)
  assert.equal(versionedCreate.body.error.code, 'version_conflict')
})

test('a confirmed coach can assign focus and add notes with their own PIN', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const coach = await registerAdult(call, { roles: ['coach'], pin: '4321' })
  const outsider = await registerAdult(call, { roles: ['coach'], pin: '4321' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string

  const invitation = await call('POST', `/v1/children/${childId}/invitations`, {
    token: parent.token,
    body: {},
  })
  assert.equal(invitation.status, 201)
  const redeemed = await call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, {
    token: coach.token,
  })
  assert.equal(redeemed.status, 201)
  const confirmed = await call('POST', `/v1/children/${childId}/coaches/${coach.account.id}/confirm`, {
    token: parent.token,
  })
  assert.equal(confirmed.status, 200)

  const goals = await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: coach.token,
    body: { text: 'Coach focus' },
  })
  assert.equal(goals.status, 200)
  assert.equal((await call('GET', `/v1/children/${childId}/goals`, { token: coach.token })).status, 200)

  await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: parent.token })
  const approved = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234', requestId: await pendingRequestId(call, parent.token!, childId) },
  })
  assert.equal(approved.status, 200)

  const skillKey = recSkills[0].id
  const note = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: coach.token,
    body: { body: 'Coach observation' },
  })
  assert.equal(note.status, 200)
  assert.equal(note.body.note.author.username, coach.username)

  const editWithoutPin = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: coach.token,
    body: { body: 'Edited without a PIN', version: 1 },
  })
  assert.equal(editWithoutPin.status, 403)
  assert.equal(editWithoutPin.body.error.code, 'pin_required')

  const edited = await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: coach.token,
    body: { body: 'Coach follow-up', pin: '4321', version: 1 },
  })
  assert.equal(edited.status, 200)
  assert.equal(edited.body.note.lastEditedBy.username, coach.username)

  // The guardian still sees coach-authored notes, and an unlinked coach gets nothing.
  const guardianNotes = await call('GET', `/v1/children/${childId}/notes`, { token: parent.token })
  assert.equal(guardianNotes.status, 200)
  assert.equal(guardianNotes.body.notes[0].body, 'Coach follow-up')
  assert.equal((await call('GET', `/v1/children/${childId}/goals`, { token: outsider.token })).status, 404)
  assert.equal((await call('GET', `/v1/children/${childId}/notes`, { token: outsider.token })).status, 404)
})

test('another family cannot read or change a child’s goals or notes', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const outsider = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const skillKey = recSkills[0].id

  await call('PUT', `/v1/children/${childId}/goals/1`, { token: parent.token, body: { text: 'Private focus' } })
  await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: parent.token,
    body: { body: 'Private note' },
  })

  assert.equal((await call('GET', `/v1/children/${childId}/goals`, { token: outsider.token })).status, 404)
  assert.equal((await call('GET', `/v1/children/${childId}/notes`, { token: outsider.token })).status, 404)
  assert.equal((await call('PUT', `/v1/children/${childId}/goals/1`, {
    token: outsider.token,
    body: { text: 'Injected focus' },
  })).status, 404)
  assert.equal((await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, {
    token: outsider.token,
    body: { body: 'Injected note' },
  })).status, 404)
})
