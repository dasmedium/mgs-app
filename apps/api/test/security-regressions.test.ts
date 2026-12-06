import test from 'node:test'
import assert from 'node:assert/strict'
import { allSkills, isPrescribedVault, progressKey, recSkills } from '@mgs/gymnastics'
import { createChild, harness, registerAdult, pendingRequestId } from './helpers'

test('private API responses opt out of browser and intermediary caching', async () => {
  const { call } = await harness()
  const response = await call('GET', '/v1/health')
  assert.equal(response.status, 200)
  assert.equal(response.headers['cache-control'], 'no-store')
  assert.equal(response.headers.pragma, 'no-cache')
})

test('child sessions retain the parent account foreign key and are scoped to the child', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'] })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string

  const session = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  assert.equal(session.status, 201)
  assert.ok(session.body.token)
  assert.match(String(session.headers['set-cookie']), /Max-Age=0/)

  const adultBearer = await call('GET', '/v1/me', { token: parent.token })
  assert.equal(adultBearer.status, 401)

  const me = await call('GET', '/v1/me', { token: session.body.token })
  assert.equal(me.status, 200)
  assert.equal(me.body.session.childProfileId, childId)
  assert.equal(me.body.child.access, 'child')
})

test('child sessions can return to Adult view only through a server-verified PIN unlock', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  const childToken = childSession.body.token as string

  const invalid = await call('POST', '/v1/auth/adult-unlock', { token: childToken, body: { pin: '9999' } })
  assert.equal(invalid.status, 403)
  assert.equal(invalid.body.error.code, 'invalid_pin')
  assert.equal((await call('GET', '/v1/me', { token: childToken })).status, 200)

  const unlocked = await call('POST', '/v1/auth/adult-unlock', { token: childToken, body: { pin: '1234' } })
  assert.equal(unlocked.status, 200)
  assert.ok(unlocked.body.token)
  assert.match(String(unlocked.headers['set-cookie']), /Max-Age=/)
  assert.equal(unlocked.body.account.id, parent.account.id)
  assert.equal((await call('GET', '/v1/me', { token: childToken })).status, 401)
  const adult = await call('GET', '/v1/me', { token: unlocked.body.token })
  assert.equal(adult.status, 200)
  assert.equal(adult.body.session.childProfileId, null)
})

test('child sessions cannot administer profiles or cross the child boundary', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'] })
  const first = await createChild(call, parent.token!, { firstName: 'First' })
  const second = await createChild(call, parent.token!, { firstName: 'Second' })
  const childSession = await call('POST', `/v1/children/${first.body.child.id}/session`, { token: parent.token })
  const childToken = childSession.body.token as string

  const children = await call('GET', '/v1/children', { token: childToken })
  assert.equal(children.status, 200)
  assert.deepEqual(children.body.children.map((child: { id: string }) => child.id), [first.body.child.id])

  const otherChild = await call('GET', `/v1/children/${second.body.child.id}`, { token: childToken })
  assert.equal(otherChild.status, 404)

  const create = await call('POST', '/v1/children', {
    token: childToken,
    body: { firstName: 'Nope', lastInitial: 'N', dob: '2017-01-01', division: 'boys', avatarKey: 'pixel-art-1' },
  })
  assert.equal(create.status, 403)

  const nestedSession = await call('POST', `/v1/children/${first.body.child.id}/session`, { token: childToken })
  assert.equal(nestedSession.status, 403)
})

test('Competitive child sessions can edit unsigned progress but not sign-offs', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const request = await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: parent.token })
  assert.equal(request.status, 200)
  const approved = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234', requestId: await pendingRequestId(call, parent.token!, childId) },
  })
  assert.equal(approved.status, 200)

  const skill = allSkills.find(item => item.eventId === 'fx')!
  const skillKey = progressKey('competitive', skill, 1)
  const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  const childToken = childSession.body.token as string
  const learning = await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
    token: childToken,
    body: { stage: 'learn' },
  })
  assert.equal(learning.status, 200)
  assert.equal(learning.body.entry.stage, 'learn')
  const practicing = await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
    token: childToken,
    body: { stage: 'prac', version: learning.body.entry.version },
  })
  assert.equal(practicing.status, 200)
  assert.equal(practicing.body.entry.stage, 'prac')
  const reset = await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
    token: childToken,
    body: { stage: null, version: practicing.body.entry.version },
  })
  assert.equal(reset.status, 200)
  assert.equal(reset.body.entry, null)
  const competing = await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
    token: childToken,
    body: { stage: 'comp' },
  })
  assert.equal(competing.status, 400)
  const sign = await call('POST', `/v1/children/${childId}/skills/${skillKey}/sign`, {
    token: childToken,
    body: { pin: '1234' },
  })
  assert.equal(sign.status, 403)
})

test('child dashboard composes scoped focus, progress, and child updates', async () => {
  const { call, db } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const coach = await registerAdult(call, { roles: ['coach'], username: 'practice_coach' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  await db.query(
    `INSERT INTO coach_links
      (child_id, coach_account_id, status, private_description, created_at, confirmed_at)
     VALUES ($1, $2, 'active', 'Private coach-only context', '2026-11-28T12:00:00.000Z', '2026-11-28T12:00:00.000Z')`,
    [childId, coach.account.id],
  )
  await db.query(
    `INSERT INTO coach_categories (id, coach_account_id, name, mode, is_default, created_at)
     VALUES ('dashboard-category', $1, 'Morning practice', 'competitive', 0, '2026-11-28T12:00:00.000Z')`,
    [coach.account.id],
  )
  await db.query(
    `INSERT INTO coach_groups (id, category_id, name, created_at)
     VALUES ('dashboard-group', 'dashboard-category', 'Tuesday group', '2026-11-28T12:00:00.000Z')`,
  )
  await db.query(
    `INSERT INTO coach_group_members (group_id, child_id, created_at)
     VALUES ('dashboard-group', $1, '2026-11-28T12:00:00.000Z')`,
    [childId],
  )
  const goal = await call('PUT', `/v1/children/${childId}/goals/2`, {
    token: parent.token,
    body: { text: 'Hold a steady handstand' },
  })
  assert.equal(goal.status, 200)
  const secondGoal = await call('PUT', `/v1/children/${childId}/goals/3`, {
    token: parent.token,
    body: { text: 'Land softly' },
  })
  assert.equal(secondGoal.status, 200)
  const signed = await call('POST', `/v1/children/${childId}/skills/${recSkills[0].id}/sign`, {
    token: parent.token,
    body: { pin: '1234' },
  })
  assert.equal(signed.status, 200)

  const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  const dashboard = await call('GET', `/v1/children/${childId}/dashboard`, { token: childSession.body.token })
  assert.equal(dashboard.status, 200)
  assert.equal(dashboard.body.child.access, 'child')
  assert.equal(dashboard.body.focus.text, 'Hold a steady handstand')
  assert.deepEqual(dashboard.body.goals.map((goal: { slot: number; text: string }) => [goal.slot, goal.text]), [
    [2, 'Hold a steady handstand'],
    [3, 'Land softly'],
  ])
  assert.equal(dashboard.body.progress.entries[0].stage, 'comp')
  assert.deepEqual(dashboard.body.coaches.map((entry: { username: string }) => entry.username), ['practice_coach'])
  assert.deepEqual(dashboard.body.groups.map((entry: { name: string; mode: string; categoryName: string }) => [
    entry.name,
    entry.mode,
    entry.categoryName,
  ]), [['Tuesday group', 'competitive', 'Morning practice']])
  assert.equal(JSON.stringify(dashboard.body).includes('Private coach-only context'), false)
  assert.equal(JSON.stringify(dashboard.body).includes('@example.com'), false)
  assert.deepEqual(
    dashboard.body.updates.map((update: { type: string }) => update.type).sort(),
    ['goal_changed', 'goal_changed', 'star_skill_signed'].sort(),
  )
})

test('coach access cannot use the child dashboard read model', async () => {
  const { call, db } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'] })
  const coach = await registerAdult(call, { roles: ['coach'] })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  await db.query(
    `INSERT INTO coach_links (child_id, coach_account_id, status, private_description, created_at, confirmed_at)
     VALUES ($1, $2, 'active', 'Private coaching note', $3, $3)`,
    [childId, coach.account.id, '2026-11-28T12:00:00.000Z'],
  )

  const dashboard = await call('GET', `/v1/children/${childId}/dashboard`, { token: coach.token })
  assert.equal(dashboard.status, 403)
  assert.equal(dashboard.body.error.code, 'dashboard_restricted')
})

test('bearer sign-out does not clear a potentially newer session cookie', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'] })
  const signedOut = await call('POST', '/v1/auth/sign-out', { token: parent.token })
  assert.equal(signedOut.status, 204)
  assert.equal(signedOut.headers['set-cookie'], undefined)
})

test('Competitive approval requires a pending upgrade request', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string

  const premature = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234' },
  })
  assert.equal(premature.status, 409)
  assert.equal(premature.body.error.code, 'upgrade_not_requested')

  const requested = await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: parent.token })
  assert.equal(requested.status, 200)
  assert.equal(requested.body.child.pendingMode, 'competitive')

  const approved = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234', requestId: await pendingRequestId(call, parent.token!, childId) },
  })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.child.mode, 'competitive')
  assert.equal(approved.body.child.pendingMode, null)
})

test('guardian can downgrade Competitive mode and restore the saved Rec state', async () => {
  const { call, db } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const skillKey = recSkills.find(skill => skill.eventId !== 'vt')!.id

  const progress = await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
    token: parent.token,
    body: { stage: 'prac' },
  })
  assert.equal(progress.status, 200)
  await db.query(
    `INSERT INTO skill_notes
      (id, child_id, skill_key, body, author_account_id, source_mode, created_at, updated_at, version)
     VALUES ('downgrade-rec-note', $1, $2, 'Keep the shape tidy.', $3, 'rec', '2026-11-28T12:00:00.000Z', '2026-11-28T12:00:00.000Z', 1)`,
    [childId, skillKey, parent.account.id],
  )

  await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: parent.token })
  const approved = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234', requestId: await pendingRequestId(call, parent.token!, childId) },
  })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.child.mode, 'competitive')

  const wrongPin = await call('POST', `/v1/children/${childId}/mode-downgrade`, {
    token: parent.token,
    body: { pin: '9999', confirm: true },
  })
  assert.equal(wrongPin.status, 403)

  const downgraded = await call('POST', `/v1/children/${childId}/mode-downgrade`, {
    token: parent.token,
    body: { pin: '1234', confirm: true },
  })
  assert.equal(downgraded.status, 200)
  assert.equal(downgraded.body.child.mode, 'rec')
  assert.equal(downgraded.body.child.pendingMode, null)

  const restoredProgress = await call('GET', `/v1/children/${childId}/progress`, { token: parent.token })
  const restored = restoredProgress.body.entries.find((entry: { skillKey: string }) => entry.skillKey === skillKey)
  assert.equal(restored.stage, 'prac')
  assert.equal(restored.legacy, false)
  assert.equal(restored.sourceMode, 'rec')
  const restoredNotes = await call('GET', `/v1/children/${childId}/notes`, { token: parent.token })
  assert.equal(restoredNotes.body.notes[0].body, 'Keep the shape tidy.')

  const snapshots = await db.query<{ from_mode: string; to_mode: string; restored_at: string | null }>(
    `SELECT from_mode, to_mode, restored_at FROM mode_transition_snapshots WHERE child_id = $1`,
    [childId],
  )
  assert.deepEqual(snapshots.rows.map(row => [row.from_mode, row.to_mode, row.restored_at !== null]).sort(), [
    ['competitive', 'rec', false],
    ['rec', 'competitive', true],
  ].sort())
})

test('idempotency keys cannot be reused for another skill command', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const firstSkill = recSkills[0].id
  const secondSkill = recSkills[1].id

  const first = await call('POST', `/v1/children/${childId}/skills/${firstSkill}/sign`, {
    token: parent.token,
    key: 'same-command-key',
    body: { pin: '1234' },
  })
  assert.equal(first.status, 200)

  const reused = await call('POST', `/v1/children/${childId}/skills/${secondSkill}/sign`, {
    token: parent.token,
    key: 'same-command-key',
    body: { pin: '1234' },
  })
  assert.equal(reused.status, 409)
  assert.equal(reused.body.error.code, 'idempotency_key_reuse')
})

test('request-linked signing approves the matching request instead of superseding it', async () => {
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
  const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  const request = await call('POST', `/v1/children/${childId}/approval-requests`, {
    token: childSession.body.token,
    body: { skillKey, targetAccountId: parent.account.id },
  })
  assert.equal(request.status, 201)
  const unlocked = await call('POST', '/v1/auth/adult-unlock', {
    token: childSession.body.token,
    body: { pin: '1234' },
  })
  assert.equal(unlocked.status, 200)

  const signed = await call('POST', `/v1/children/${childId}/skills/${skillKey}/sign`, {
    token: unlocked.body.token,
    body: { pin: '1234', requestId: request.body.request.id },
  })
  assert.equal(signed.status, 200)

  const requests = await call('GET', '/v1/approval-requests', { token: unlocked.body.token })
  assert.equal(requests.body.requests[0].status, 'approved')
})

test('prescribed Rec vault progress is explicitly marked legacy after upgrade', async () => {
  const { call, db } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'], pin: '1234' })
  const created = await createChild(call, parent.token!)
  const childId = created.body.child.id as string
  const signedSkill = recSkills.find(skill => skill.eventId !== 'vt')!
  const vault = recSkills.find(skill => {
    const source = allSkills.find(candidate => candidate.id === skill.id)
    return skill.eventId === 'vt' && source && isPrescribedVault(source)
  })
  assert.ok(vault)

  const signed = await call('POST', `/v1/children/${childId}/skills/${signedSkill.id}/sign`, {
    token: parent.token,
    body: { pin: '1234' },
  })
  assert.equal(signed.status, 200)
  const saved = await call('PUT', `/v1/children/${childId}/progress/${vault!.id}`, {
    token: parent.token,
    body: { stage: 'prac' },
  })
  assert.equal(saved.status, 200)
  await db.query(
    `INSERT INTO skill_notes
      (id, child_id, skill_key, body, author_account_id, source_mode, created_at, updated_at, version)
     VALUES ('vault-rec-note', $1, $2, 'Rec-only observation', $3, 'rec', '2026-11-28T12:00:00.000Z', '2026-11-28T12:00:00.000Z', 1)`,
    [childId, vault!.id, parent.account.id],
  )
  await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: parent.token })
  const approved = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234', requestId: await pendingRequestId(call, parent.token!, childId) },
  })
  assert.equal(approved.status, 200)

  const progress = await call('GET', `/v1/children/${childId}/progress`, { token: parent.token })
  const signedEntry = progress.body.entries.find((item: { skillKey: string }) => item.skillKey === signedSkill.id)
  assert.equal(signedEntry.legacy, true)
  assert.equal(signedEntry.sourceMode, 'rec')
  const blockedEdit = await call('PUT', `/v1/children/${childId}/progress/${signedSkill.id}`, {
    token: parent.token,
    body: { stage: 'learn' },
  })
  assert.equal(blockedEdit.status, 409)
  const reassessed = await call('POST', `/v1/children/${childId}/skills/${signedSkill.id}/sign`, {
    token: parent.token,
    body: { pin: '1234' },
  })
  assert.equal(reassessed.status, 200)
  assert.equal(reassessed.body.entry.legacy, false)
  assert.equal(reassessed.body.entry.sourceMode, 'competitive')
  const entry = progress.body.entries.find((item: { skillKey: string }) => item.skillKey === vault!.id)
  assert.equal(entry.legacy, true)
  const notes = await call('GET', `/v1/children/${childId}/notes`, { token: parent.token })
  assert.equal(notes.body.notes[0].legacy, true)
})
