import test from 'node:test'
import assert from 'node:assert/strict'
import { recSkills } from '@mgs/gymnastics'
import { createChild, harness, registerAdult, pendingRequestId } from './helpers'

async function setupGroup() {
  const context = await harness()
  const coach = await registerAdult(context.call, { roles: ['coach'], username: 'coachgroup' })
  const parent = await registerAdult(context.call, { roles: ['parent'], pin: '1234', username: 'parentgroup' })
  const child = await createChild(context.call, parent.token!)
  const childId = child.body.child.id as string
  const roster = await context.call('GET', '/v1/coach/roster', { token: coach.token })
  assert.equal(roster.status, 200)
  const categoryId = roster.body.categories.find((category: any) => category.mode === 'rec').id as string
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

test('targeted Competitive group invitations reach the intended Family Inbox and keep mode separate', async () => {
  const context = await setupGroup()
  const { call, coach, parent, childId } = context
  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  const categoryId = roster.body.categories[0].id as string
  const competitiveGroup = await call('POST', `/v1/coach/categories/${categoryId}/groups`, {
    token: coach.token,
    body: { name: 'Competitive Tuesday', mode: 'competitive' },
  })
  assert.equal(competitiveGroup.status, 201)
  const groupId = competitiveGroup.body.group.id as string

  const coachLink = await call('POST', `/v1/children/${childId}/invitations`, {
    token: parent.token,
    body: { targetEmail: coach.email },
  })
  assert.equal(coachLink.status, 201)
  const linked = await call('POST', `/v1/invitations/${coachLink.body.invitation.token}/redeem`, {
    token: coach.token,
  })
  assert.equal(linked.status, 201)

  const created = await call('POST', `/v1/coach/groups/${groupId}/invitations`, {
    token: coach.token,
    body: { targetChildId: childId },
  })
  assert.equal(created.status, 201)
  assert.equal(created.body.invitation.targeted, true)
  assert.equal(created.body.invitation.targetChildId, childId)

  const inbox = await call('GET', '/v1/inbox', { token: parent.token })
  assert.equal(inbox.status, 200)
  const invitationItem = inbox.body.items.find((item: { type: string }) => item.type === 'group_invitation_received')
  assert.ok(invitationItem)
  assert.equal(invitationItem.group.name, 'Competitive Tuesday')
  assert.equal(invitationItem.group.mode, 'competitive')
  assert.equal(invitationItem.resolved, false)

  const joined = await call('POST', `/v1/group-invitations/${created.body.invitation.id}/redeem`, {
    token: parent.token,
    body: { childId },
  })
  assert.equal(joined.status, 201)
  assert.equal(joined.body.modeActivated, false)

  const child = await call('GET', `/v1/children/${childId}`, { token: parent.token })
  assert.equal(child.body.child.mode, 'rec')
  const after = await call('GET', '/v1/inbox', { token: parent.token })
  const resolved = after.body.items.find((item: { type: string }) => item.type === 'group_invitation_received')
  assert.equal(resolved.resolved, true)
})

test('group actions preview, apply unsigned stages, record conflicts, and audit results', async () => {
  const context = await setupGroup()
  const { call, db, coach, parent, childId, groupId } = context
  const skillKey = recSkills[0].id

  const coachLink = await call('POST', `/v1/children/${childId}/invitations`, {
    token: parent.token,
    body: { targetEmail: coach.email },
  })
  assert.equal(coachLink.status, 201)
  const linked = await call('POST', `/v1/invitations/${coachLink.body.invitation.token}/redeem`, {
    token: coach.token,
  })
  assert.equal(linked.status, 201)
  const member = await call('POST', `/v1/coach/groups/${groupId}/children`, {
    token: coach.token,
    body: { childId },
  })
  assert.equal(member.status, 201)

  const focus = await call('POST', `/v1/coach/groups/${groupId}/focus-skills`, {
    token: coach.token,
    body: { skillKey },
  })
  assert.equal(focus.status, 200)
  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  const rosterGroup = roster.body.categories.flatMap((category: { groups: Array<{ id: string; focusSkills: string[] }> }) => category.groups)
    .find((group: { id: string }) => group.id === groupId)
  assert.deepEqual(rosterGroup.focusSkills, [skillKey])

  const preview = await call('POST', `/v1/coach/groups/${groupId}/actions/preview`, {
    token: coach.token,
    body: { action: 'set_stage', skillKey, stage: 'prac' },
  })
  assert.equal(preview.status, 200)
  assert.equal(preview.body.preview.members[0].eligible, true)
  assert.equal(preview.body.preview.members[0].currentVersion, null)

  const applied = await call('POST', `/v1/coach/groups/${groupId}/actions`, {
    token: coach.token,
    body: {
      action: 'set_stage',
      skillKey,
      stage: 'prac',
      expected: [{ childId, version: null }],
    },
  })
  assert.equal(applied.status, 200)
  assert.equal(applied.body.results[0].status, 'applied')
  assert.ok(applied.body.auditId)

  const saved = await db.query<{ stage: string; version: number }>(
    `SELECT stage, version FROM skill_progress WHERE child_id = $1 AND skill_key = $2`,
    [childId, skillKey],
  )
  assert.equal(saved.rows[0].stage, 'prac')
  assert.equal(Number(saved.rows[0].version), 1)
  const audit = await db.query(`SELECT action_type, results_json FROM group_action_audits WHERE id = $1`, [applied.body.auditId])
  assert.equal(audit.rows[0].action_type, 'set_stage')
  assert.match(audit.rows[0].results_json, /applied/)

  const changed = await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
    token: parent.token,
    body: { stage: 'learn', version: 1 },
  })
  assert.equal(changed.status, 200)
  const conflict = await call('POST', `/v1/coach/groups/${groupId}/actions`, {
    token: coach.token,
    body: {
      action: 'set_stage',
      skillKey,
      stage: 'prac',
      expected: [{ childId, version: 1 }],
    },
  })
  assert.equal(conflict.status, 200)
  assert.equal(conflict.body.results[0].status, 'conflict')
  assert.equal(conflict.body.results[0].reason, 'version_conflict')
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

test('competitive group join can activate Competitive mode atomically with the guardian PIN', async () => {
  const context = await setupGroup()
  const { call, db, coach, parent, childId } = context
  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  const categoryId = roster.body.categories[0].id as string
  const group = await call('POST', `/v1/coach/categories/${categoryId}/groups`, {
    token: coach.token,
    body: { name: 'Competitive Squad', mode: 'competitive' },
  })
  assert.equal(group.status, 201)
  assert.equal(group.body.group.mode, 'competitive')
  const groupId = group.body.group.id as string
  const created = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(created.status, 201)
  assert.equal(created.body.invitation.group.mode, 'competitive')
  const token = created.body.invitation.token as string

  const preview = await call('GET', `/v1/group-invitations/${token}`, { token: parent.token })
  assert.equal(preview.status, 200)
  assert.equal(preview.body.invitation.group.mode, 'competitive')

  const missingPin = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: parent.token,
    body: { childId, approveCompetitive: true },
  })
  assert.equal(missingPin.status, 403)
  assert.equal(missingPin.body.error.code, 'pin_required')

  const wrongPin = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: parent.token,
    body: { childId, approveCompetitive: true, pin: '9999' },
  })
  assert.equal(wrongPin.status, 403)

  const redeemed = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: parent.token,
    body: { childId, approveCompetitive: true, pin: '1234' },
  })
  assert.equal(redeemed.status, 201)
  assert.equal(redeemed.body.modeActivated, true)
  assert.equal(redeemed.body.childMode, 'competitive')

  const children = await call('GET', '/v1/children', { token: parent.token })
  assert.equal(children.body.children.find((child: { id: string }) => child.id === childId).mode, 'competitive')
  const state = await db.query(`SELECT mode, pending_mode FROM child_profiles WHERE id = $1`, [childId])
  assert.equal(state.rows[0].mode, 'competitive')
  assert.equal(state.rows[0].pending_mode, null)
  const events = await db.query<{ type: string }>(`SELECT type FROM profile_events WHERE child_id = $1`, [childId])
  const eventTypes = events.rows.map(row => row.type)
  assert.equal(eventTypes.includes('mode_upgrade_requested'), true)
  assert.equal(eventTypes.includes('mode_activated'), true)
  const after = await call('GET', '/v1/coach/roster', { token: coach.token })
  const competitive = after.body.categories
    .flatMap((category: { groups: Array<{ id: string; mode: string; children: Array<{ id: string }> }> }) => category.groups)
    .find((entry: { id: string }) => entry.id === groupId)
  assert.equal(competitive.mode, 'competitive')
  assert.equal(competitive.children.some((child: { id: string }) => child.id === childId), true)
})

test('only a guardian can approve Competitive mode for a linked gymnast', async () => {
  const { call, coach, parent, childId } = await setupGroup()
  const invitation = await call('POST', `/v1/children/${childId}/invitations`, {
    token: parent.token,
    body: { targetEmail: coach.email },
  })
  assert.equal(invitation.status, 201)
  const redeemed = await call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, {
    token: coach.token,
  })
  assert.equal(redeemed.status, 201)
  assert.equal(redeemed.body.status, 'active')
  const requested = await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: parent.token })
  assert.equal(requested.status, 200)
  assert.equal(requested.body.child.pendingMode, 'competitive')

  const denied = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: coach.token,
    body: { pin: '0123' },
  })
  assert.equal(denied.status, 403)

  const approved = await call('POST', `/v1/children/${childId}/mode-upgrade/approve`, {
    token: parent.token,
    body: { pin: '1234', requestId: await pendingRequestId(call, parent.token!, childId) },
  })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.child.mode, 'competitive')
})

test('a coach Competitive request appears in the guardian inbox', async () => {
  const { call, coach, parent, childId } = await setupGroup()
  const invitation = await call('POST', `/v1/children/${childId}/invitations`, {
    token: parent.token,
    body: { targetEmail: coach.email },
  })
  assert.equal(invitation.status, 201)
  const redeemed = await call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, {
    token: coach.token,
  })
  assert.equal(redeemed.status, 201)
  assert.equal(redeemed.body.status, 'active')

  const requested = await call('POST', `/v1/children/${childId}/mode-upgrade`, { token: coach.token })
  assert.equal(requested.status, 200)
  assert.equal(requested.body.child.pendingMode, 'competitive')

  const inbox = await call('GET', '/v1/inbox', { token: parent.token })
  assert.equal(inbox.status, 200)
  assert.equal(inbox.body.items.some((item: { type: string; childId: string }) =>
    item.type === 'mode_upgrade_requested' && item.childId === childId), true)
})

test('a Rec group rejects Competitive approval without consuming the invitation', async () => {
  const context = await setupGroup()
  const { call, coach, parent, childId, groupId } = context
  const created = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(created.status, 201)
  const token = created.body.invitation.token as string
  const rejected = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: parent.token,
    body: { childId, approveCompetitive: true, pin: '1234' },
  })
  assert.equal(rejected.status, 422)
  assert.equal(rejected.body.error.code, 'not_competitive_group')

  const joined = await call('POST', `/v1/group-invitations/${token}/redeem`, {
    token: parent.token,
    body: { childId },
  })
  assert.equal(joined.status, 201)
  assert.equal(joined.body.childMode, 'rec')
  const children = await call('GET', '/v1/children', { token: parent.token })
  assert.equal(children.body.children.find((child: { id: string }) => child.id === childId).mode, 'rec')
})

test('a coach can rename and delete a group but cannot override its category type', async () => {
  const { call, db, coach, groupId } = await setupGroup()
  const rejected = await call('PATCH', `/v1/coach/groups/${groupId}`, {
    token: coach.token,
    body: { name: 'Renamed Squad', mode: 'competitive' },
  })
  assert.equal(rejected.status, 409)
  const updated = await call('PATCH', `/v1/coach/groups/${groupId}`, {
    token: coach.token, body: { name: 'Renamed Squad' },
  })
  assert.equal(updated.status, 200)
  assert.equal(updated.body.group.name, 'Renamed Squad')
  assert.equal(updated.body.group.mode, 'rec')
  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  const group = roster.body.categories
    .flatMap((category: { groups: Array<{ id: string; name: string; mode: string }> }) => category.groups)
    .find((entry: { id: string }) => entry.id === groupId)
  assert.equal(group.name, 'Renamed Squad')
  assert.equal(group.mode, 'rec')

  // The database constraint catches writes that bypass API validation.
  await assert.rejects(() => db.query(`UPDATE coach_categories SET mode = 'invalid' WHERE id = $1`, [group.categoryId]))

  const deleted = await call('DELETE', `/v1/coach/groups/${groupId}`, { token: coach.token })
  assert.equal(deleted.status, 200)
  const after = await call('GET', '/v1/coach/roster', { token: coach.token })
  assert.equal(after.body.categories.some((category: { groups: Array<{ id: string }> }) =>
    category.groups.some((entry: { id: string }) => entry.id === groupId)), false)
})

test('a coach can manage categories and move groups safely', async () => {
  const { call, coach, groupId } = await setupGroup()
  const created = await call('POST', '/v1/coach/categories', {
    token: coach.token,
    body: { name: 'Summer Groups' },
  })
  assert.equal(created.status, 201)
  const categoryId = created.body.category.id as string

  const moved = await call('PATCH', `/v1/coach/groups/${groupId}`, {
    token: coach.token,
    body: { name: 'Tuesday Squad', mode: 'rec', categoryId },
  })
  assert.equal(moved.status, 200)
  assert.equal(moved.body.group.categoryId, categoryId)

  const renamed = await call('PATCH', `/v1/coach/categories/${categoryId}`, {
    token: coach.token,
    body: { name: 'Summer Teams' },
  })
  assert.equal(renamed.status, 200)
  assert.equal(renamed.body.category.name, 'Summer Teams')

  const notEmpty = await call('DELETE', `/v1/coach/categories/${categoryId}`, { token: coach.token })
  assert.equal(notEmpty.status, 409)
  assert.equal(notEmpty.body.error.code, 'category_not_empty')
  const retype = await call('PATCH', `/v1/coach/categories/${categoryId}`, {
    token: coach.token, body: { name: 'Summer Teams', mode: 'competitive' },
  })
  assert.equal(retype.status, 409)
  const competitiveCategory = (await call('GET', '/v1/coach/roster', { token: coach.token })).body.categories.find((item: any) => item.mode === 'competitive')
  const crossType = await call('PATCH', `/v1/coach/groups/${groupId}`, {
    token: coach.token, body: { name: 'Tuesday Squad', categoryId: competitiveCategory.id },
  })
  assert.equal(crossType.status, 409)

  const deletedGroup = await call('DELETE', `/v1/coach/groups/${groupId}`, { token: coach.token })
  assert.equal(deletedGroup.status, 200)
  const emptyRetype = await call('PATCH', `/v1/coach/categories/${categoryId}`, {
    token: coach.token, body: { name: 'Summer Teams', mode: 'competitive' },
  })
  assert.equal(emptyRetype.status, 200)
  assert.equal(emptyRetype.body.category.mode, 'competitive')
  const deletedCategory = await call('DELETE', `/v1/coach/categories/${categoryId}`, { token: coach.token })
  assert.equal(deletedCategory.status, 200)

  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  const defaultCategoryId = roster.body.categories.find((category: { isDefault: boolean }) => category.isDefault).id
  const defaultDelete = await call('DELETE', `/v1/coach/categories/${defaultCategoryId}`, { token: coach.token })
  assert.equal(defaultDelete.status, 409)
  assert.equal(defaultDelete.body.error.code, 'default_category')
})

test('inbox marks a coach request resolved after guardian confirmation', async () => {
  const { call, coach, parent, childId } = await setupGroup()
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

  const before = await call('GET', '/v1/inbox', { token: parent.token })
  assert.equal(before.status, 200)
  const request = before.body.items.find((item: { type: string; refId: string }) =>
    item.type === 'coach_link_requested' && item.refId === coach.account.id)
  assert.ok(request)
  assert.equal(request.resolved, false)

  const confirmed = await call('POST', `/v1/children/${childId}/coaches/${coach.account.id}/confirm`, {
    token: parent.token,
  })
  assert.equal(confirmed.status, 200)

  const after = await call('GET', '/v1/inbox', { token: parent.token })
  const resolved = after.body.items.find((item: { id: string }) => item.id === request.id)
  assert.ok(resolved)
  assert.equal(resolved.resolved, true)

  const repeated = await call('POST', `/v1/children/${childId}/coaches/${coach.account.id}/confirm`, {
    token: parent.token,
  })
  assert.equal(repeated.status, 404)
})

test('a coach can add and remove an already linked gymnast from a group', async () => {
  const context = await setupGroup()
  const { call, coach, parent, childId, groupId } = context
  const invitation = await call('POST', `/v1/coach/groups/${groupId}/invitations`, { token: coach.token })
  assert.equal(invitation.status, 201)
  const linked = await call('POST', `/v1/group-invitations/${invitation.body.invitation.token}/redeem`, {
    token: parent.token,
    body: { childId },
  })
  assert.equal(linked.status, 201)

  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  assert.equal(roster.status, 200)
  const categoryId = roster.body.categories[0].id as string
  const second = await call('POST', `/v1/coach/categories/${categoryId}/groups`, {
    token: coach.token,
    body: { name: 'Wednesday Squad' },
  })
  assert.equal(second.status, 201)
  const secondId = second.body.group.id as string

  const added = await call('POST', `/v1/coach/groups/${secondId}/children`, {
    token: coach.token,
    body: { childId },
  })
  assert.equal(added.status, 201)
  const afterAdd = await call('GET', '/v1/coach/roster', { token: coach.token })
  const addedGroup = afterAdd.body.categories
    .flatMap((category: { groups: Array<{ id: string; children: Array<{ id: string }> }> }) => category.groups)
    .find((group: { id: string }) => group.id === secondId)
  assert.equal(addedGroup.children.some((child: { id: string }) => child.id === childId), true)

  const removed = await call('DELETE', `/v1/coach/groups/${secondId}/children/${childId}`, {
    token: coach.token,
  })
  assert.equal(removed.status, 200)
  const afterRemove = await call('GET', '/v1/coach/roster', { token: coach.token })
  const removedGroup = afterRemove.body.categories
    .flatMap((category: { groups: Array<{ id: string; children: Array<{ id: string }> }> }) => category.groups)
    .find((group: { id: string }) => group.id === secondId)
  assert.equal(removedGroup.children.some((child: { id: string }) => child.id === childId), false)

  const outsider = await registerAdult(call, { roles: ['coach'], username: 'outsidercoach' })
  const denied = await call('POST', `/v1/coach/groups/${secondId}/children`, {
    token: outsider.token,
    body: { childId },
  })
  assert.equal(denied.status, 404)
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
