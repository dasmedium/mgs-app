import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { validProgressKeys, skillForProgressKey } from '@mgs/gymnastics'
import { createChild, harness, pendingRequestId, registerAdult } from './helpers'

const skillKey = [...validProgressKeys('competitive')].find(key => skillForProgressKey(key)?.eventId === 'fx')!

async function setup() {
  const h = await harness()
  const parent = await registerAdult(h.call, { pin: '1234' })
  const coach = await registerAdult(h.call, { roles: ['coach'] })
  const child = await createChild(h.call, parent.token!, { mode: 'competitive' })
  const childId = child.body.child.id as string
  const approved = await h.call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token, body: { pin: '1234', requestId: await pendingRequestId(h.call, parent.token!, childId) },
  })
  assert.equal(approved.status, 200)
  const invitation = await h.call('POST', `/v1/children/${childId}/invitations`, { token: parent.token, body: { targetEmail: coach.email } })
  assert.equal((await h.call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, { token: coach.token })).status, 201)
  const roster = await h.call('GET', '/v1/coach/roster', { token: coach.token })
  const category = roster.body.categories.find((item: any) => item.mode === 'competitive')
  const group = await h.call('POST', `/v1/coach/categories/${category.id}/groups`, { token: coach.token, body: { name: 'Practice team' } })
  const groupId = group.body.group.id as string
  assert.equal((await h.call('POST', `/v1/coach/groups/${groupId}/children`, { token: coach.token, body: { childId } })).status, 201)
  return { ...h, parent, coach, childId, groupId }
}

test('children can log dated practice but never mutate assessed progress; retries are scoped and safe', async () => {
  const { call, db, parent, childId } = await setup()
  const sibling = await createChild(call, parent.token!)
  const signed = await call('POST', `/v1/children/${childId}/skills/${skillKey}/sign`, { token: parent.token, body: { pin: '1234' } })
  assert.equal(signed.status, 200)
  const before = await call('GET', `/v1/children/${childId}/progress`, { token: parent.token })
  const session = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  const token = session.body.token
  for (const [stage, expected] of [[null, 409], ['learn', 409], ['prac', 409], ['comp', 400]] as const) {
    assert.equal((await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, { token, body: { stage } })).status, expected)
  }
  const body = { practiceDate: '2026-11-28', skillKeys: [skillKey], submissionId: randomUUID() }
  const saved = await call('POST', `/v1/children/${childId}/practice-sessions`, { token, body })
  assert.equal(saved.status, 201)
  const retry = await call('POST', `/v1/children/${childId}/practice-sessions`, { token, body })
  assert.equal(retry.status, 201)
  assert.equal(retry.body.sessionId, saved.body.sessionId)
  assert.equal((await call('POST', `/v1/children/${childId}/practice-sessions`, { token, body: { ...body, practiceDate: '2026-11-27' } })).status, 409)
  const history = await call('GET', `/v1/children/${childId}/practice-sessions`, { token })
  assert.equal(history.body.sessions.length, 1)
  assert.equal(history.body.sessions[0].recorderRole, 'child')
  assert.equal(JSON.stringify(history.body).includes(parent.account.id), false)
  assert.equal((await call('GET', `/v1/children/${sibling.body.child.id}/practice-sessions`, { token })).status, 404)
  assert.equal((await call('POST', `/v1/children/${sibling.body.child.id}/practice-sessions`, { token, body })).status, 404)
  assert.deepEqual((await call('GET', `/v1/children/${childId}/progress`, { token })).body.entries, before.body.entries)
  const count = await db.query(`SELECT COUNT(*)::int AS count FROM practice_session_events`)
  assert.equal(count.rows[0].count, 1)
})

test('practice validates dates, duplicates, curriculum and mode; separate sessions may share a date', async () => {
  const { call, parent, coach, childId } = await setup()
  const body = { practiceDate: '2026-11-28', skillKeys: [skillKey], submissionId: randomUUID() }
  for (const invalid of [{ practiceDate: '2026-02-30' }, { practiceDate: '2026-11-29' }, { skillKeys: [] }, { skillKeys: [skillKey, skillKey] }, { skillKeys: ['not-a-skill'] }]) {
    const response = await call('POST', `/v1/children/${childId}/practice-sessions`, { token: parent.token, body: { ...body, ...invalid, submissionId: randomUUID() } })
    assert.ok([400, 422].includes(response.status), JSON.stringify(response))
  }
  for (const token of [parent.token, coach.token]) {
    assert.equal((await call('POST', `/v1/children/${childId}/practice-sessions`, { token, body: { ...body, submissionId: randomUUID() } })).status, 201)
  }
  const history = await call('GET', `/v1/children/${childId}/practice-sessions`, { token: parent.token })
  assert.equal(history.body.sessions.length, 2)
  assert.deepEqual(history.body.sessions.map((item: any) => item.recorderRole).sort(), ['coach', 'guardian'])
  const rec = await createChild(call, parent.token!)
  assert.equal((await call('POST', `/v1/children/${rec.body.child.id}/practice-sessions`, { token: parent.token, body: { ...body, submissionId: randomUUID() } })).status, 422)
})

test('group practice selects present members, revalidates membership, preserves snapshots and hides classmates', async () => {
  const { call, db, parent, coach, childId, groupId } = await setup()
  const other = await createChild(call, parent.token!)
  const recId = other.body.child.id
  const invitation = await call('POST', `/v1/children/${recId}/invitations`, { token: parent.token, body: { targetEmail: coach.email } })
  await call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, { token: coach.token })
  await call('POST', `/v1/coach/groups/${groupId}/children`, { token: coach.token, body: { childId: recId } })
  const input = { practiceDate: '2026-11-28', skillKeys: [skillKey] }
  const preview = await call('POST', `/v1/coach/groups/${groupId}/practice-sessions/preview`, { token: coach.token, body: input })
  assert.equal(preview.status, 200)
  assert.equal(preview.body.preview.members.find((member: any) => member.childId === recId).reason, 'competitive_not_active')
  const saved = await call('POST', `/v1/coach/groups/${groupId}/practice-sessions`, {
    token: coach.token, body: { ...input, childIds: [childId], submissionId: randomUUID() },
  })
  assert.equal(saved.status, 201)
  assert.equal(saved.body.results[0].status, 'recorded')
  assert.equal((await call('GET', `/v1/children/${recId}/practice-sessions`, { token: parent.token })).body.sessions.length, 0)
  const removed = randomUUID()
  const partial = await call('POST', `/v1/coach/groups/${groupId}/practice-sessions`, {
    token: coach.token, body: { ...input, childIds: [childId, removed, recId], submissionId: randomUUID() },
  })
  assert.deepEqual(partial.body.results.map((item: any) => item.status).sort(), ['recorded', 'skipped', 'skipped'])
  await call('DELETE', `/v1/coach/groups/${groupId}`, { token: coach.token })
  const token = (await call('POST', `/v1/children/${childId}/session`, { token: parent.token })).body.token
  const detail = await call('GET', `/v1/children/${childId}/practice-sessions/${saved.body.sessionId}`, { token })
  assert.equal(detail.status, 200)
  assert.equal(detail.body.session.groupName, 'Practice team')
  assert.equal(JSON.stringify(detail.body).includes(recId), false)
  assert.equal(JSON.stringify(detail.body).includes('childIds'), false)
  assert.equal((await db.query(`SELECT COUNT(*)::int AS count FROM skill_progress WHERE child_id = $1`, [childId])).rows[0].count, 0)
})

test('My skills includes recent changes and active focus, expires stale activity, and keeps practice history', async () => {
  const { call, parent, coach, childId, groupId, advance } = await setup()
  assert.equal((await call('POST', `/v1/coach/groups/${groupId}/focus-skills`, { token: coach.token, body: { skillKey } })).status, 200)
  await call('POST', `/v1/children/${childId}/practice-sessions`, {
    token: parent.token, body: { practiceDate: '2026-11-28', skillKeys: [skillKey], submissionId: randomUUID() },
  })
  await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, { token: parent.token, body: { stage: 'prac' } })
  await call('PUT', `/v1/children/${childId}/skills/${skillKey}/note`, { token: parent.token, body: { body: 'Point your toes.' } })
  const board = await call('GET', `/v1/children/${childId}/dashboard`, { token: parent.token })
  assert.equal(board.status, 200, JSON.stringify(board.body))
  const item = board.body.mySkills.find((item: any) => item.skillKey === skillKey)
  assert.equal(item.hasNote, true)
  assert.equal(item.stageChanged, true)
  assert.equal(item.lastPracticeDate, '2026-11-28')
  assert.deepEqual(item.focusGroups, ['Practice team'])
  const activity = await call('GET', `/v1/children/${childId}/activity`, { token: parent.token })
  assert.equal(activity.status, 200, JSON.stringify(activity.body))
  assert.ok(activity.body.items.some((item: any) => item.type === 'skill_note' && item.target.kind === 'note'))
  // Reads do not remove recent skill activity.
  await call('POST', '/v1/inbox/read-all', { token: parent.token })
  assert.equal((await call('GET', `/v1/children/${childId}/dashboard`, { token: parent.token })).body.mySkills.length, 1)
  advance(31 * 86400_000)
  // Renew the session rather than relying on an expired adult token.
  const renewed = await call('POST', '/v1/auth/sign-in', { body: { email: parent.email, password: 'correct-horse-battery' } })
  const fresh = renewed.body.token
  const stale = await call('GET', `/v1/children/${childId}/dashboard`, { token: fresh })
  assert.equal(stale.body.mySkills.length, 1)
  assert.equal(stale.body.mySkills[0].lastPracticeDate, null)
  await call('DELETE', `/v1/children/${childId}/coaches/${coach.account.id}`, { token: fresh })
  assert.equal((await call('GET', `/v1/children/${childId}/dashboard`, { token: fresh })).body.mySkills.length, 0)
  assert.equal((await call('GET', `/v1/children/${childId}/practice-sessions`, { token: fresh })).body.sessions.length, 1)
})

test('withdrawal resolves the exact request and stale approval cannot approve a replacement', async () => {
  const { call, parent, coach, childId } = await setup()
  await call('POST', `/v1/children/${childId}/mode-downgrade`, { token: parent.token, body: { pin: '1234', confirm: true } })
  const first = await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: coach.token })
  const firstId = first.body.request.id
  const outsider = await registerAdult(call, { roles: ['coach'] })
  assert.equal((await call('DELETE', `/v1/children/${childId}/mode-upgrade/${firstId}`, { token: outsider.token })).status, 404)
  assert.equal((await call('DELETE', `/v1/children/${childId}/mode-upgrade/${firstId}`, { token: parent.token })).status, 403)
  assert.equal((await call('DELETE', `/v1/children/${childId}/mode-upgrade/${firstId}`, { token: coach.token })).status, 200)
  const second = await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: coach.token })
  assert.notEqual(firstId, second.body.request.id)
  assert.equal((await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, { token: parent.token, body: { pin: '1234', requestId: firstId } })).status, 409)
  const inbox = await call('GET', '/v1/inbox', { token: parent.token })
  const withdrawn = inbox.body.items.find((item: any) => item.refId === firstId)
  assert.equal(withdrawn.resolved, true)
  assert.equal(withdrawn.requestStatus, 'withdrawn')
  assert.equal((await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, { token: parent.token, body: { pin: '1234', requestId: second.body.request.id } })).status, 200)
})

test('Rec child sessions cannot create or clear assessed stages, including through direct requests', async () => {
  const { call, db } = await harness()
  const parent = await registerAdult(call)
  const childId = (await createChild(call, parent.token!)).body.child.id
  const key = [...validProgressKeys('rec')][0]
  const token = (await call('POST', `/v1/children/${childId}/session`, { token: parent.token })).body.token
  for (const stage of ['learn', 'prac', null]) {
    assert.equal((await call('PUT', `/v1/children/${childId}/progress/${key}`, { token, body: { stage } })).status, 403)
  }
  assert.equal((await db.query(`SELECT COUNT(*)::int AS count FROM skill_progress WHERE child_id = $1`, [childId])).rows[0].count, 0)
  assert.equal((await db.query(`SELECT COUNT(*)::int AS count FROM progress_events WHERE child_id = $1`, [childId])).rows[0].count, 0)
})

test('activity pagination is stable, sign-offs are not double counted, and read state does not erase activity', async () => {
  const { call, db, parent, childId } = await setup()
  await call('POST', `/v1/children/${childId}/skills/${skillKey}/sign`, { token: parent.token, body: { pin: '1234' } })
  const first = await call('GET', `/v1/children/${childId}/activity`, { token: parent.token })
  assert.equal(first.body.items.filter((item: any) => item.type === 'skill_signed').length, 1)
  for (let index = 0; index < 25; index++) {
    await db.query(
      `INSERT INTO progress_events (id, child_id, skill_key, from_stage, to_stage, actor_account_id, method, occurred_at)
       VALUES ($1, $2, $3, 'learn', 'prac', $4, 'self', '2026-11-28T12:00:00.000Z')`,
      [randomUUID(), childId, skillKey, parent.account.id],
    )
  }
  const pageOne = await call('GET', `/v1/children/${childId}/activity`, { token: parent.token })
  const pageTwo = await call('GET', `/v1/children/${childId}/activity?offset=${pageOne.body.nextOffset}`, { token: parent.token })
  const all = [...pageOne.body.items, ...pageTwo.body.items]
  assert.equal(pageOne.body.items.length, 20)
  assert.equal(pageTwo.body.nextOffset, null)
  assert.equal(new Set(all.map(item => item.id)).size, all.length)
  assert.equal(all.filter(item => item.type === 'stage_prac').length, 25)
  assert.equal((await call('GET', `/v1/children/${childId}/activity?offset=-1`, { token: parent.token })).status, 400)
})
