import test from 'node:test'
import assert from 'node:assert/strict'
import { createChild, harness, registerAdult } from './helpers'

async function setupGroup() {
  const context = await harness()
  const coach = await registerAdult(context.call, { roles: ['coach'], username: 'coachgroup' })
  const parent = await registerAdult(context.call, { roles: ['parent'], username: 'parentgroup' })
  const child = await createChild(context.call, parent.token!)
  const childId = child.body.child.id as string
  const roster = await context.call('GET', '/v1/coach/roster', { token: coach.token })
  assert.equal(roster.status, 200)
  const categoryId = roster.body.categories[0].id as string
  const group = await context.call('POST', `/v1/coach/categories/${categoryId}/groups`, {
    token: coach.token,
    body: { name: 'Tuesday Squad' },
  })
  assert.equal(group.status, 201)
  return {
    ...context,
    coach,
    parent,
    childId,
    groupId: group.body.group.id as string,
  }
}

test('coach group invitations return a one-time QR/link and preview does not leak child data', async () => {
  const { call, coach, groupId, childId } = await setupGroup()
  const created = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(created.status, 201)
  assert.match(created.body.invitation.joinLink, /^http:\/\/localhost:8080\/join\//)
  assert.match(created.body.invitation.qrSvg, /^<svg/)
  assert.equal(created.body.invitation.token.length > 20, true)

  const preview = await call('GET', `/v1/group-invitations/${created.body.invitation.token}`, { token: coach.token })
  assert.equal(preview.status, 200)
  assert.equal(preview.body.invitation.canRedeem, false)
  assert.equal(preview.body.invitation.group.name, 'Tuesday Squad')
  assert.equal('child' in preview.body.invitation, false)
  assert.equal(JSON.stringify(preview.body.invitation).includes(childId), false)
  assert.equal(JSON.stringify(preview.body.invitation).includes('dob'), false)
})

test('group redemption is guardian-only, single-use, atomic, and not cross-coach', async () => {
  const context = await setupGroup()
  const { call, db, coach, parent, childId, groupId } = context
  const otherCoach = await registerAdult(call, { roles: ['coach'], username: 'othercoach' })

  const otherCreate = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: otherCoach.token })
  assert.equal(otherCreate.status, 404)

  const created = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(created.status, 201)
  const token = created.body.invitation.token as string

  const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
  assert.equal(childSession.status, 201)
  const childRedeem = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: childSession.body.token,
    body: { childId },
  })
  assert.equal(childRedeem.status, 403)

  const adultSession = await call('POST', '/v1/auth/sign-in', {
    body: { email: parent.email, password: 'correct-horse-battery' },
  })
  assert.equal(adultSession.status, 200)
  const redeemed = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: adultSession.body.token,
    body: { childId },
  })
  assert.equal(redeemed.status, 201)
  assert.equal(redeemed.body.group.name, 'Tuesday Squad')

  const link = await db.query(`SELECT status, revoked_at FROM coach_links WHERE child_id = $1 AND coach_account_id = $2`, [childId, coach.account.id])
  assert.equal(link.rows[0].status, 'active')
  const membership = await db.query(`SELECT 1 FROM coach_group_members WHERE group_id = $1 AND child_id = $2`, [groupId, childId])
  assert.equal(membership.rowCount, 1)

  const secondRedeem = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: adultSession.body.token,
    body: { childId },
  })
  assert.equal(secondRedeem.status, 409)

  const listed = await call('GET', '/v1/coach/group-invitations', { token: coach.token })
  assert.equal(listed.status, 200)
  assert.equal(listed.body.invitations[0].status, 'redeemed')
  assert.equal('token' in listed.body.invitations[0], false)
})

test('group invitations can be revoked or expire, and revoked links remove roster access', async () => {
  const context = await setupGroup()
  const { call, db, coach, parent, childId, groupId, advance } = context

  const expiring = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(expiring.status, 201)
  advance(24 * 60 * 60 * 1000 + 1)
  const expiredPreview = await call('GET', `/v1/group-invitations/${expiring.body.invitation.token}`, { token: parent.token })
  assert.equal(expiredPreview.status, 410)

  const active = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(active.status, 201)
  const invitationId = active.body.invitation.id as string
  const revoked = await call('DELETE', `/v1/coach/group-invitations/${invitationId}`, { token: coach.token })
  assert.equal(revoked.status, 200)
  const revokedRedeem = await call('POST', `/v1/group-invitations/${active.body.invitation.token}/redeem`, {
    token: parent.token,
    body: { childId },
  })
  assert.equal(revokedRedeem.status, 404)

  // A membership is inert after the active coach link is revoked.
  const fresh = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(fresh.status, 201)
  const joined = await call('POST', `/v1/group-invitations/${fresh.body.invitation.token}/redeem`, {
    token: parent.token,
    body: { childId },
  })
  assert.equal(joined.status, 201)
  await db.query(
    `UPDATE coach_links SET status = 'revoked', revoked_at = $3 WHERE child_id = $1 AND coach_account_id = $2`,
    [childId, coach.account.id, new Date().toISOString()],
  )
  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  assert.equal(roster.status, 200)
  const members = roster.body.categories.flatMap((category: any) => category.groups.flatMap((group: any) => group.children))
  assert.equal(members.some((member: any) => member.id === childId), false)
})

test('group invitation preview limiter returns 429 after the configured window quota', async () => {
  const { call, coach, parent, groupId } = await setupGroup()
  const created = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(created.status, 201)
  const token = created.body.invitation.token as string
  let last = 0
  for (let index = 0; index < 21; index++) {
    last = (await call('GET', `/v1/group-invitations/${token}`, { token: parent.token })).status
  }
  assert.equal(last, 429)
})
