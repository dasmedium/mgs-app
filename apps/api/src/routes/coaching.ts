import type { FastifyInstance } from 'fastify'
import QRCode from 'qrcode'
import {
  coachCategorySchema, coachCategoryUpdateSchema, coachDescriptionSchema, coachGroupSchema, coachGroupUpdateSchema, confirmCoachSchema,
  createInvitationSchema, groupActionApplySchema, groupActionPreviewSchema, groupFocusSkillSchema,
  groupInvitationCreateSchema, redeemGroupInvitationSchema, rosterMembershipSchema,
} from '@mgs/contracts'
import { validProgressKeys } from '@mgs/gymnastics'
import type { ChildRow } from '../authorization'
import { addInbox, childAccess, childView, loadChild, recordProgressEvent, requireGuardian, verifyPin } from '../authorization'
import { requireRole, resolveSession } from '../auth'
import { activateCompetitive, requestCompetitiveUpgrade, withdrawCompetitiveRequest } from '../competitive'
import { AppError, conflict, isUniqueViolation, notFound } from '../errors'
import { parse, stringParam } from '../http'
import { newId, token as randomToken } from '../ids'
import { createRateLimiter } from '../rate-limit'
import { sha256 } from '../security'
import type { Deps } from '../auth'

type InvitationRow = {
  id: string
  child_id: string
  created_by: string
  token_hash: string
  target_email: string | null
  created_at: string
  expires_at: string
  redeemed_at: string | null
  redeemed_by: string | null
  revoked_at: string | null
}

async function findInvitation(deps: Deps, rawToken: string) {
  const result = await deps.db.query<InvitationRow>(
    `SELECT * FROM coach_invitations WHERE token_hash = $1 AND revoked_at IS NULL`,
    [sha256(rawToken)],
  )
  const invitation = result.rows[0]
  if (!invitation) throw notFound('That invitation link is not valid.')
  if (invitation.expires_at <= deps.now().toISOString()) throw new AppError(410, 'invitation_expired', 'That invitation has expired.')
  if (invitation.redeemed_at) throw conflict('invitation_used', 'That invitation has already been used.')
  return invitation
}

type GroupInvitationRow = {
  id: string
  group_id: string
  coach_account_id: string
  token_hash: string
  created_at: string
  expires_at: string
  redeemed_at: string | null
  redeemed_by: string | null
  revoked_at: string | null
  target_child_id: string | null
  target_guardian_account_id: string | null
  group_name: string
  group_mode: 'rec' | 'competitive'
  category_name: string
  coach_first_name: string
  coach_last_initial: string
  coach_display_code: string
}

async function findGroupInvitation(deps: Deps, rawToken: string) {
  return findGroupInvitationBy(deps, 'gi.token_hash = $1', [sha256(rawToken)])
}

async function findGroupInvitationForRedemption(deps: Deps, reference: string) {
  return findGroupInvitationBy(deps, '(gi.id = $1 OR gi.token_hash = $2)', [reference, sha256(reference)])
}

async function findGroupInvitationBy(deps: Deps, condition: string, values: string[]) {
  const result = await deps.db.query<GroupInvitationRow>(
    `SELECT gi.*, g.name AS group_name, c.mode AS group_mode, c.name AS category_name,
            a.first_name AS coach_first_name, a.last_initial AS coach_last_initial, a.display_code AS coach_display_code
       FROM coach_group_invitations gi
       JOIN coach_groups g ON g.id = gi.group_id
       JOIN coach_categories c ON c.id = g.category_id
       JOIN accounts a ON a.id = gi.coach_account_id
       WHERE ${condition} AND gi.revoked_at IS NULL`,
    values,
  )
  const invitation = result.rows[0]
  if (!invitation) throw notFound('That group invitation is not valid.')
  if (invitation.expires_at <= deps.now().toISOString()) throw new AppError(410, 'invitation_expired', 'That invitation has expired.')
  if (invitation.redeemed_at) throw conflict('invitation_used', 'That invitation has already been used.')
  return invitation
}

const groupInviteView = (invitation: GroupInvitationRow) => ({
  group: {
    id: invitation.group_id,
    name: invitation.group_name,
    mode: invitation.group_mode,
    categoryName: invitation.category_name,
  },
  coach: {
    firstName: invitation.coach_first_name,
    lastInitial: invitation.coach_last_initial,
    displayCode: invitation.coach_display_code,
  },
  expiresAt: invitation.expires_at,
  targeted: !!invitation.target_child_id,
  targetChildId: invitation.target_child_id,
})

async function activeLink(db: import('../db').Db, childId: string, coachId: string) {
  const result = await db.query(
    `SELECT 1 FROM coach_links WHERE child_id = $1 AND coach_account_id = $2 AND status = 'active' AND revoked_at IS NULL`,
    [childId, coachId],
  )
  return result.rows.length > 0
}

async function ensureRoster(deps: Deps, coachId: string) {
  await deps.db.transaction(async tx => {
    await tx.query(`SELECT id FROM accounts WHERE id = $1 FOR UPDATE`, [coachId])
    const now = deps.now().toISOString()
    for (const [label, mode] of [['Competitive', 'competitive'], ['Rec', 'rec']]) {
      if ((await tx.query(`SELECT 1 FROM coach_categories WHERE coach_account_id = $1 AND is_default = 1 AND mode = $2`, [coachId, mode])).rows.length) continue
      let name = label
      let suffix = 1
      while ((await tx.query(`SELECT 1 FROM coach_categories WHERE coach_account_id = $1 AND name = $2`, [coachId, name])).rows.length) {
        name = `${label} groups ${suffix++}`
      }
      await tx.query(
        `INSERT INTO coach_categories (id, coach_account_id, name, mode, is_default, created_at) VALUES ($1, $2, $3, $4, 1, $5)`,
        [newId(), coachId, name, mode, now],
      )
    }
  })
}

export function registerCoachingRoutes(app: FastifyInstance, deps: Deps) {
  const limiter = createRateLimiter({ windowMs: deps.config.rateLimitWindowMs, max: deps.config.rateLimitMax })
  const limit = (ip: string, accountId: string, action: string) => {
    if (!limiter.hit(`${action}:${ip}:${accountId}`, deps.now().getTime())) {
      throw new AppError(429, 'rate_limited', 'Too many invitation requests. Try again shortly.')
    }
  }

  app.post('/v1/children/:id/invitations', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    requireGuardian(access)
    limit(req.ip, ctx.account.id, 'invite-create')
    const input = parse(createInvitationSchema, req.body)
    const raw = randomToken()
    const now = deps.now()
    const expiresAt = new Date(now.getTime() + deps.config.invitationTtlMs).toISOString()
    const id = newId()
    await deps.db.query(
      `INSERT INTO coach_invitations (id, child_id, created_by, token_hash, target_email, created_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, access.child.id, ctx.account.id, sha256(raw), input.targetEmail ?? null, now.toISOString(), expiresAt],
    )
    reply.status(201)
    return {
      invitation: {
        id,
        token: raw,
        deepLink: `${deps.config.appLinkBase}/${raw}`,
        expiresAt,
        targeted: !!input.targetEmail,
      },
    }
  })

  app.get('/v1/invitations/:token', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    limit(req.ip, ctx.account.id, 'invite-preview')
    const invitation = await findInvitation(deps, stringParam((req.params as { token: string }).token, 'invitation token'))
    const child = await loadChild(deps.db, invitation.child_id)
    const canRedeem = ctx.roles.includes('coach') && (!invitation.target_email || invitation.target_email === ctx.account.email)
    return {
      invitation: {
        child: {
          firstName: child.first_name,
          lastInitial: child.last_initial,
          mode: child.mode,
          division: child.division,
        },
        expiresAt: invitation.expires_at,
        targeted: !!invitation.target_email,
        canRedeem,
      },
    }
  })

  app.post('/v1/invitations/:token/redeem', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    limit(req.ip, ctx.account.id, 'invite-redeem')
    const invitation = await findInvitation(deps, stringParam((req.params as { token: string }).token, 'invitation token'))
    if (invitation.target_email && invitation.target_email !== ctx.account.email) {
      throw new AppError(403, 'invitation_not_for_you', 'This invitation was sent to another coach.')
    }
    const existing = await deps.db.query<{ status: string }>(
      `SELECT status FROM coach_links WHERE child_id = $1 AND coach_account_id = $2`,
      [invitation.child_id, ctx.account.id],
    )
    const current = existing.rows[0]
    if (current?.status === 'active') return { status: 'active' }
    if (current?.status === 'pending') throw conflict('approval_pending', 'A parent still needs to confirm this link.')

    const status = invitation.target_email ? 'active' : 'pending'
    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      const claimed = await tx.query<InvitationRow>(
        `UPDATE coach_invitations
            SET redeemed_at = $2, redeemed_by = $3
          WHERE id = $1
            AND redeemed_at IS NULL
            AND revoked_at IS NULL
            AND expires_at > $4
          RETURNING *`,
        [invitation.id, now, ctx.account.id, now],
      )
      if (!claimed.rowCount) throw conflict('invitation_used', 'That invitation has already been used.')
      if (current) {
        await tx.query(
          `UPDATE coach_links SET status = $3, invited_by = $4, confirmed_at = $5, revoked_at = NULL, created_at = $6
            WHERE child_id = $1 AND coach_account_id = $2`,
          [invitation.child_id, ctx.account.id, status, invitation.created_by, status === 'active' ? now : null, now],
        )
      } else {
        await tx.query(
          `INSERT INTO coach_links (child_id, coach_account_id, status, private_description, invited_by, created_at, confirmed_at)
           VALUES ($1, $2, $3, '', $4, $5, $6)`,
          [invitation.child_id, ctx.account.id, status, invitation.created_by, now, status === 'active' ? now : null],
        )
      }
      if (status === 'pending') {
        const guardians = await tx.query<{ account_id: string }>(`SELECT account_id FROM guardian_links WHERE child_id = $1`, [invitation.child_id])
        for (const guardian of guardians.rows) {
          await addInbox(tx, {
            adultRecipientId: guardian.account_id,
            childId: invitation.child_id,
            type: 'coach_link_requested',
            refType: 'coach_link',
            refId: ctx.account.id,
            now,
          })
        }
      }
    })
    reply.status(201)
    return { status }
  })

  app.post('/v1/coach/groups/:groupId/invitations', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    limit(req.ip, ctx.account.id, 'group-invite-create')
    const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {}
    const input = parse(groupInvitationCreateSchema, {
      ...body,
      groupId: stringParam((req.params as { groupId: string }).groupId, 'group id'),
    })
    const groupId = input.groupId
    const group = await deps.db.query<{ id: string; name: string; mode: 'rec' | 'competitive'; category_name: string }>(
      `SELECT g.id, g.name, c.mode, c.name AS category_name
         FROM coach_groups g
         JOIN coach_categories c ON c.id = g.category_id
        WHERE g.id = $1 AND c.coach_account_id = $2`,
      [groupId, ctx.account.id],
    )
    if (!group.rows[0]) throw notFound('That group was not found.')
    let targetGuardianAccountId: string | null = null
    if (input.targetChildId) {
      if (!await activeLink(deps.db, input.targetChildId, ctx.account.id)) {
        throw notFound('That linked child was not found.')
      }
      const guardians = await deps.db.query<{ account_id: string }>(
        `SELECT account_id FROM guardian_links WHERE child_id = $1 ORDER BY account_id`,
        [input.targetChildId],
      )
      if (!guardians.rows.length) {
        throw new AppError(422, 'target_guardian_missing', 'That gymnast does not have a guardian account available for a targeted invitation.')
      }
      if (input.targetGuardianAccountId && !guardians.rows.some(row => row.account_id === input.targetGuardianAccountId)) {
        throw notFound('That guardian is not linked to the selected child.')
      }
      targetGuardianAccountId = input.targetGuardianAccountId ?? guardians.rows[0].account_id
    }

    const raw = randomToken()
    const now = deps.now()
    const expiresAt = new Date(now.getTime() + deps.config.groupInviteTtlMs).toISOString()
    const id = newId()
    await deps.db.transaction(async tx => {
      await tx.query(
        `INSERT INTO coach_group_invitations
          (id, group_id, coach_account_id, token_hash, created_at, expires_at, target_child_id, target_guardian_account_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          id,
          groupId,
          ctx.account.id,
          sha256(raw),
          now.toISOString(),
          expiresAt,
          input.targetChildId ?? null,
          targetGuardianAccountId,
        ],
      )
      if (targetGuardianAccountId && input.targetChildId) {
        await addInbox(tx, {
          adultRecipientId: targetGuardianAccountId,
          childId: input.targetChildId,
          type: 'group_invitation_received',
          refType: 'group_invitation',
          refId: id,
          now: now.toISOString(),
        })
      }
    })
    const joinLink = `${deps.config.publicAppUrl}/join/${raw}`
    const qrSvg = await QRCode.toString(joinLink, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, width: 240 })
    reply.status(201)
    return {
      invitation: {
        id,
        token: raw,
        joinLink,
        qrSvg,
        expiresAt,
        targeted: !!input.targetChildId,
        targetChildId: input.targetChildId ?? null,
        group: { id: groupId, name: group.rows[0].name, mode: group.rows[0].mode, categoryName: group.rows[0].category_name },
        coach: {
          firstName: ctx.account.first_name,
          lastInitial: ctx.account.last_initial,
          displayCode: ctx.account.display_code,
        },
      },
    }
  })

  app.get('/v1/group-invitations/:token', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    limit(req.ip, ctx.account.id, 'group-invite-preview')
    const invitation = await findGroupInvitation(deps, stringParam((req.params as { token: string }).token, 'group invitation token'))
    return {
      invitation: {
        ...groupInviteView(invitation),
        canRedeem: ctx.childProfileId === null
          && ctx.roles.includes('parent')
          && (!invitation.target_guardian_account_id || invitation.target_guardian_account_id === ctx.account.id),
      },
    }
  })

  app.post('/v1/group-invitations/:token/redeem', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    limit(req.ip, ctx.account.id, 'group-invite-redeem')
    const input = parse(redeemGroupInvitationSchema, req.body)
    const reference = stringParam((req.params as { token: string }).token, 'group invitation token')
    const invitation = await findGroupInvitationForRedemption(deps, reference)
    if (invitation.target_guardian_account_id && invitation.target_guardian_account_id !== ctx.account.id) {
      throw new AppError(403, 'invitation_not_for_you', 'This targeted group invitation was sent to another guardian.')
    }
    if (invitation.target_child_id && invitation.target_child_id !== input.childId) {
      throw conflict('invitation_child_mismatch', 'This invitation is for a different gymnast in your family.')
    }
    const access = await childAccess(deps.db, ctx, input.childId)
    requireGuardian(access)
    const approveCompetitive = input.approveCompetitive === true
    if (approveCompetitive && invitation.group_mode !== 'competitive') {
      throw new AppError(422, 'not_competitive_group', 'Competitive mode can only be approved when joining a Competitive group.')
    }
    if (approveCompetitive && access.child.mode !== 'competitive') {
      if (!input.pin) throw new AppError(403, 'pin_required', 'Enter your signing PIN to approve Competitive mode.')
      await verifyPin(deps, ctx.account.id, input.pin)
    }
    const now = deps.now().toISOString()
    let activated = false

    await deps.db.transaction(async tx => {
      const claimed = await tx.query(
        `UPDATE coach_group_invitations
            SET redeemed_at = $2, redeemed_by = $3
          WHERE id = $1
            AND redeemed_at IS NULL
            AND revoked_at IS NULL
            AND expires_at > $2`,
        [invitation.id, now, ctx.account.id],
      )
      if (!claimed.rowCount) throw conflict('invitation_used', 'That invitation has already been used.')

      const existing = await tx.query<{ status: string }>(
        `SELECT status FROM coach_links WHERE child_id = $1 AND coach_account_id = $2`,
        [access.child.id, invitation.coach_account_id],
      )
      if (existing.rows[0]) {
        await tx.query(
          `UPDATE coach_links
              SET status = 'active', confirmed_at = $3, revoked_at = NULL, invited_by = COALESCE(invited_by, $4)
            WHERE child_id = $1 AND coach_account_id = $2`,
          [access.child.id, invitation.coach_account_id, now, invitation.coach_account_id],
        )
      } else {
        await tx.query(
          `INSERT INTO coach_links (child_id, coach_account_id, status, private_description, invited_by, created_at, confirmed_at)
           VALUES ($1, $2, 'active', '', $3, $4, $4)`,
          [access.child.id, invitation.coach_account_id, invitation.coach_account_id, now],
        )
      }
      await tx.query(
        `INSERT INTO coach_group_members (group_id, child_id, created_at) VALUES ($1, $2, $3)
         ON CONFLICT (group_id, child_id) DO NOTHING`,
        [invitation.group_id, access.child.id, now],
      )
      if (approveCompetitive) {
        if (access.child.mode !== 'competitive') {
          await requestCompetitiveUpgrade(tx, deps, ctx, access.child, now)
        }
        activated = await activateCompetitive(tx, deps, ctx, access.child, now)
      }
      await addInbox(tx, {
        adultRecipientId: invitation.coach_account_id,
        childId: access.child.id,
        type: 'group_invite_redeemed',
        refType: 'coach_group',
        refId: invitation.group_id,
        now,
      })
    })

    reply.status(201)
    return {
      status: 'active',
      childMode: activated || access.child.mode === 'competitive' ? 'competitive' : 'rec',
      modeActivated: activated,
      group: {
        id: invitation.group_id,
        name: invitation.group_name,
        mode: invitation.group_mode,
        categoryName: invitation.category_name,
      },
    }
  })

  app.get('/v1/coach/group-invitations', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const rows = await deps.db.query<{
      id: string; group_id: string; group_name: string; group_mode: 'rec' | 'competitive'; category_name: string;
      created_at: string; expires_at: string; redeemed_at: string | null; revoked_at: string | null
    }>(
      `SELECT gi.id, gi.group_id, g.name AS group_name, c.mode AS group_mode, c.name AS category_name,
              gi.created_at, gi.expires_at, gi.redeemed_at, gi.revoked_at
         FROM coach_group_invitations gi
         JOIN coach_groups g ON g.id = gi.group_id
         JOIN coach_categories c ON c.id = g.category_id
        WHERE gi.coach_account_id = $1
        ORDER BY gi.created_at DESC
        LIMIT 50`,
      [ctx.account.id],
    )
    const now = deps.now().toISOString()
    return {
      invitations: rows.rows.map(row => ({
        id: row.id,
        groupId: row.group_id,
        groupName: row.group_name,
        groupMode: row.group_mode,
        categoryName: row.category_name,
        createdAt: row.created_at,
        expiresAt: row.expires_at,
        redeemedAt: row.redeemed_at,
        status: row.revoked_at ? 'revoked' : row.redeemed_at ? 'redeemed' : row.expires_at <= now ? 'expired' : 'active',
      })),
    }
  })

  app.delete('/v1/coach/group-invitations/:id', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const id = stringParam((req.params as { id: string }).id, 'group invitation id')
    const updated = await deps.db.query(
      `UPDATE coach_group_invitations SET revoked_at = $3
        WHERE id = $1 AND coach_account_id = $2 AND revoked_at IS NULL`,
      [id, ctx.account.id, deps.now().toISOString()],
    )
    if (!updated.rowCount) throw notFound('That group invitation was not found.')
    return { status: 'revoked' }
  })

  app.post('/v1/children/:id/coaches/:accountId/confirm', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    const params = req.params as { id: string; accountId: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    requireGuardian(access)
    const coachId = stringParam(params.accountId, 'coach id')
    parse(confirmCoachSchema, { accountId: coachId })
    const now = deps.now().toISOString()
    const updated = await deps.db.query(
      `UPDATE coach_links SET status = 'active', confirmed_at = $3 WHERE child_id = $1 AND coach_account_id = $2 AND status = 'pending'`,
      [access.child.id, coachId, now],
    )
    if (!updated.rowCount) throw notFound('That pending coach link was not found.')
    await addInbox(deps.db, {
      adultRecipientId: coachId,
      childId: access.child.id,
      type: 'coach_link_confirmed',
      refType: 'coach_link',
      refId: access.child.id,
      now,
    })
    return { status: 'active' }
  })

  app.get('/v1/children/:id/coaches', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    requireGuardian(access)
    const rows = await deps.db.query<{
      coach_account_id: string; status: string; created_at: string; username: string;
      first_name: string; last_initial: string; display_code: string
    }>(
      `SELECT cl.coach_account_id, cl.status, cl.created_at, a.username, a.first_name, a.last_initial, a.display_code
         FROM coach_links cl JOIN accounts a ON a.id = cl.coach_account_id
        WHERE cl.child_id = $1 AND cl.revoked_at IS NULL
        ORDER BY cl.created_at`,
      [access.child.id],
    )
    return {
      coaches: rows.rows.map(row => ({
        accountId: row.coach_account_id,
        username: row.username,
        firstName: row.first_name,
        lastInitial: row.last_initial,
        displayCode: row.display_code,
        status: row.status,
        linkedAt: row.created_at,
      })),
    }
  })

  app.delete('/v1/children/:id/coaches/:accountId', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    const params = req.params as { id: string; accountId: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    requireGuardian(access)
    const coachId = stringParam(params.accountId, 'coach id')
    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [access.child.id])
      const updated = await tx.query(
        `UPDATE coach_links SET status = 'revoked', revoked_at = $3
          WHERE child_id = $1 AND coach_account_id = $2 AND status <> 'revoked'`,
        [access.child.id, coachId, now],
      )
      if (!updated.rowCount) throw notFound('That coach link was not found.')
      await withdrawCompetitiveRequest(tx, access.child.id, coachId, now)
      await addInbox(tx, {
        adultRecipientId: coachId,
        childId: access.child.id,
        type: 'coach_link_revoked',
        refType: 'coach_link',
        refId: access.child.id,
        now,
      })
    })
    return { status: 'revoked' }
  })

  app.get('/v1/coach/children', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const rows = await deps.db.query<ChildRow & { private_description: string }>(
      `SELECT cp.*, cl.private_description FROM coach_links cl
         JOIN child_profiles cp ON cp.id = cl.child_id
        WHERE cl.coach_account_id = $1 AND cl.status = 'active' AND cl.revoked_at IS NULL AND cp.archived_at IS NULL
        ORDER BY cp.first_name`,
      [ctx.account.id],
    )
    return {
      children: rows.rows.map(row => childView({
        child: row, guardian: false, coach: true, coachDescription: row.private_description, viaChildSession: false,
      }, ctx)),
    }
  })

  app.patch('/v1/coach/children/:childId', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const childId = stringParam((req.params as { childId: string }).childId, 'child id')
    if (!await activeLink(deps.db, childId, ctx.account.id)) throw notFound('That linked child was not found.')
    const input = parse(coachDescriptionSchema, req.body)
    await deps.db.query(
      `UPDATE coach_links SET private_description = $3 WHERE child_id = $1 AND coach_account_id = $2`,
      [childId, ctx.account.id, input.description],
    )
    return { description: input.description }
  })

  app.delete('/v1/coach/children/:childId', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const childId = stringParam((req.params as { childId: string }).childId, 'child id')
    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [childId])
      const updated = await tx.query(
        `UPDATE coach_links SET status = 'revoked', revoked_at = $3
          WHERE child_id = $1 AND coach_account_id = $2 AND status <> 'revoked'`,
        [childId, ctx.account.id, now],
      )
      if (!updated.rowCount) throw notFound('That linked child was not found.')
      await withdrawCompetitiveRequest(tx, childId, ctx.account.id, now)
    })
    return { status: 'revoked' }
  })

  app.get('/v1/coach/roster', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    await ensureRoster(deps, ctx.account.id)
    const categories = await deps.db.query<{ id: string; name: string; mode: 'rec' | 'competitive'; is_default: number }>(
      `SELECT id, name, mode, is_default FROM coach_categories WHERE coach_account_id = $1 ORDER BY is_default DESC, name`,
      [ctx.account.id],
    )
    const groups = await deps.db.query<{ id: string; category_id: string; name: string; mode: 'rec' | 'competitive' }>(
      `SELECT g.id, g.category_id, g.name, c.mode FROM coach_groups g
         JOIN coach_categories c ON c.id = g.category_id
        WHERE c.coach_account_id = $1 ORDER BY g.name`,
      [ctx.account.id],
    )
    const members = await deps.db.query<{
      group_id: string; child_id: string; first_name: string; last_initial: string;
      display_code: string; avatar_key: string
    }>(
      `SELECT m.group_id, cp.id AS child_id, cp.first_name, cp.last_initial, cp.display_code, cp.avatar_key
         FROM coach_group_members m
         JOIN coach_groups g ON g.id = m.group_id
         JOIN coach_categories c ON c.id = g.category_id
         JOIN coach_links cl ON cl.child_id = m.child_id AND cl.coach_account_id = $1
            AND cl.status = 'active' AND cl.revoked_at IS NULL
         JOIN child_profiles cp ON cp.id = m.child_id AND cp.archived_at IS NULL
        WHERE c.coach_account_id = $1
        ORDER BY cp.first_name`,
      [ctx.account.id],
    )
    const focusSkills = await deps.db.query<{ group_id: string; skill_key: string }>(
      `SELECT f.group_id, f.skill_key
         FROM coach_group_focus_skills f
         JOIN coach_groups g ON g.id = f.group_id
         JOIN coach_categories c ON c.id = g.category_id
        WHERE c.coach_account_id = $1
        ORDER BY f.created_at, f.skill_key`,
      [ctx.account.id],
    )
    return {
      categories: categories.rows.map(category => ({
        id: category.id,
        name: category.name,
        mode: category.mode,
        isDefault: Number(category.is_default) === 1,
        groups: groups.rows.filter(group => group.category_id === category.id).map(group => ({
          id: group.id,
          categoryId: group.category_id,
          name: group.name,
          mode: group.mode,
          focusSkills: focusSkills.rows.filter(skill => skill.group_id === group.id).map(skill => skill.skill_key),
          children: members.rows.filter(member => member.group_id === group.id).map(member => ({
            id: member.child_id,
            firstName: member.first_name,
            lastInitial: member.last_initial,
            displayCode: member.display_code,
            avatarKey: member.avatar_key,
          })),
        })),
      })),
    }
  })

  app.post('/v1/coach/groups/:id/focus-skills', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const groupId = stringParam((req.params as { id: string }).id, 'group id')
    const owned = await deps.db.query(
      `SELECT 1 FROM coach_groups g
        JOIN coach_categories c ON c.id = g.category_id
       WHERE g.id = $1 AND c.coach_account_id = $2`,
      [groupId, ctx.account.id],
    )
    if (!owned.rows.length) throw notFound('That group was not found.')
    const input = parse(groupFocusSkillSchema, req.body)
    const groupMode = await deps.db.query<{ mode: 'rec' | 'competitive' }>(
      `SELECT c.mode FROM coach_groups g JOIN coach_categories c ON c.id = g.category_id WHERE g.id = $1`, [groupId],
    )
    if (!validProgressKeys(groupMode.rows[0].mode).has(input.skillKey)) {
      throw new AppError(422, 'unknown_skill', 'That skill is not available as a group focus.')
    }
    await deps.db.query(
      `INSERT INTO coach_group_focus_skills (group_id, skill_key, created_at)
       VALUES ($1, $2, $3) ON CONFLICT (group_id, skill_key) DO NOTHING`,
      [groupId, input.skillKey, deps.now().toISOString()],
    )
    return { focusSkill: { skillKey: input.skillKey } }
  })

  app.delete('/v1/coach/groups/:id/focus-skills/:skillKey', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const params = req.params as { id: string; skillKey: string }
    const groupId = stringParam(params.id, 'group id')
    const skillKey = stringParam(params.skillKey, 'skill key')
    const removed = await deps.db.query(
      `DELETE FROM coach_group_focus_skills
        WHERE group_id = $1
          AND skill_key = $2
          AND group_id IN (
            SELECT g.id FROM coach_groups g
            JOIN coach_categories c ON c.id = g.category_id
            WHERE c.coach_account_id = $3
          )`,
      [groupId, skillKey, ctx.account.id],
    )
    if (!removed.rowCount) throw notFound('That group focus skill was not found.')
    return { removed: true }
  })

  app.post('/v1/coach/groups/:id/actions/preview', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const groupId = stringParam((req.params as { id: string }).id, 'group id')
    const input = parse(groupActionPreviewSchema, req.body)
    const owned = await deps.db.query(
      `SELECT 1 FROM coach_groups g
        JOIN coach_categories c ON c.id = g.category_id
       WHERE g.id = $1 AND c.coach_account_id = $2`,
      [groupId, ctx.account.id],
    )
    if (!owned.rows.length) throw notFound('That group was not found.')
    const members = await deps.db.query<{
      child_id: string
      first_name: string
      last_initial: string
      mode: 'rec' | 'competitive'
      skill_stage: 'learn' | 'prac' | 'comp' | null
      skill_version: number | null
      skill_legacy: number | null
    }>(
      `SELECT cp.id AS child_id, cp.first_name, cp.last_initial, cp.mode,
              sp.stage AS skill_stage, sp.version AS skill_version, sp.legacy AS skill_legacy
         FROM coach_group_members gm
         JOIN child_profiles cp ON cp.id = gm.child_id AND cp.archived_at IS NULL
         JOIN coach_groups g ON g.id = gm.group_id
         JOIN coach_categories c ON c.id = g.category_id
         JOIN coach_links cl
           ON cl.child_id = cp.id AND cl.coach_account_id = c.coach_account_id
          AND cl.status = 'active' AND cl.revoked_at IS NULL
         LEFT JOIN skill_progress sp
           ON sp.child_id = cp.id AND sp.skill_key = $2
        WHERE gm.group_id = $1
        ORDER BY cp.first_name, cp.last_initial`,
      [groupId, input.skillKey],
    )
    const selected = input.childIds ? new Set(input.childIds) : null
    return {
      preview: {
        action: input.action,
        skillKey: input.skillKey,
        stage: input.stage,
        members: members.rows
          .filter(member => !selected || selected.has(member.child_id))
          .map(member => {
            const currentVersion = member.skill_version === null ? null : Number(member.skill_version)
            let reason: string | null = null
            if (!validProgressKeys(member.mode).has(input.skillKey)) reason = 'unknown_skill'
            else if (Number(member.skill_legacy) === 1) reason = 'legacy_progress'
            else if (member.skill_stage === 'comp') reason = 'signed_stage'
            return {
              childId: member.child_id,
              child: { firstName: member.first_name, lastInitial: member.last_initial },
              currentStage: member.skill_stage,
              currentVersion,
              eligible: reason === null,
              reason,
            }
          }),
      },
    }
  })

  app.post('/v1/coach/groups/:id/actions', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const groupId = stringParam((req.params as { id: string }).id, 'group id')
    const input = parse(groupActionApplySchema, req.body)
    const owned = await deps.db.query(
      `SELECT 1 FROM coach_groups g
        JOIN coach_categories c ON c.id = g.category_id
       WHERE g.id = $1 AND c.coach_account_id = $2`,
      [groupId, ctx.account.id],
    )
    if (!owned.rows.length) throw notFound('That group was not found.')
    const now = deps.now().toISOString()
    const auditId = newId()
    const results: Array<{ childId: string; status: 'applied' | 'skipped' | 'conflict'; reason?: string; version?: number }> = []

    await deps.db.transaction(async tx => {
      for (const expected of [...input.expected].sort((a, b) => a.childId.localeCompare(b.childId))) {
        await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [expected.childId])
        const member = await tx.query<{
          first_name: string
          last_initial: string
          mode: 'rec' | 'competitive'
        }>(
          `SELECT cp.first_name, cp.last_initial, cp.mode
             FROM coach_group_members gm
             JOIN child_profiles cp ON cp.id = gm.child_id AND cp.archived_at IS NULL
             JOIN coach_groups g ON g.id = gm.group_id
             JOIN coach_categories c ON c.id = g.category_id
             JOIN coach_links cl
               ON cl.child_id = cp.id AND cl.coach_account_id = c.coach_account_id
              AND cl.status = 'active' AND cl.revoked_at IS NULL
            WHERE gm.group_id = $1 AND gm.child_id = $2`,
          [groupId, expected.childId],
        )
        if (!member.rows[0]) {
          results.push({ childId: expected.childId, status: 'skipped', reason: 'not_active_group_member' })
          continue
        }
        if (!validProgressKeys(member.rows[0].mode).has(input.skillKey)) {
          results.push({ childId: expected.childId, status: 'skipped', reason: 'unknown_skill' })
          continue
        }
        const progress = await tx.query<{
          stage: 'learn' | 'prac' | 'comp'
          version: number
          legacy: number
        }>(
          `SELECT stage, version, legacy FROM skill_progress
            WHERE child_id = $1 AND skill_key = $2
            FOR UPDATE`,
          [expected.childId, input.skillKey],
        )
        const current = progress.rows[0]
        const currentVersion = current ? Number(current.version) : null
        if (current?.legacy) {
          results.push({ childId: expected.childId, status: 'skipped', reason: 'legacy_progress' })
          continue
        }
        if (current?.stage === 'comp') {
          results.push({ childId: expected.childId, status: 'skipped', reason: 'signed_stage' })
          continue
        }
        if (currentVersion !== expected.version) {
          results.push({ childId: expected.childId, status: 'conflict', reason: 'version_conflict' })
          continue
        }
        if (current?.stage === input.stage) {
          results.push({ childId: expected.childId, status: 'skipped', reason: 'already_at_stage', version: Number(current.version) })
          continue
        }
        const saved = current
          ? await tx.query(
            `UPDATE skill_progress
                SET stage = $3, signed_by = NULL, signed_at = NULL, legacy = 0,
                    source_mode = $4, version = version + 1, updated_at = $5
              WHERE child_id = $1 AND skill_key = $2
              RETURNING version`,
            [expected.childId, input.skillKey, input.stage, member.rows[0].mode, now],
          )
          : await tx.query(
            `INSERT INTO skill_progress
              (id, child_id, skill_key, stage, signed_by, signed_at, legacy, source_mode, version, updated_at)
             VALUES ($1, $2, $3, $4, NULL, NULL, 0, $5, 1, $6)
             RETURNING version`,
            [newId(), expected.childId, input.skillKey, input.stage, member.rows[0].mode, now],
          )
        const version = Number(saved.rows[0].version)
        await recordProgressEvent(tx, {
          childId: expected.childId,
          skillKey: input.skillKey,
          fromStage: current?.stage ?? null,
          toStage: input.stage,
          actorAccountId: ctx.account.id,
          method: 'group-action',
          now,
        })
        results.push({ childId: expected.childId, status: 'applied', version })
      }
      await tx.query(
        `INSERT INTO group_action_audits
          (id, group_id, actor_account_id, action_type, payload_json, results_json, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          auditId,
          groupId,
          ctx.account.id,
          input.action,
          JSON.stringify({ skillKey: input.skillKey, stage: input.stage, expected: input.expected }),
          JSON.stringify(results),
          now,
        ],
      )
    })
    return { auditId, results }
  })

  app.post('/v1/coach/categories', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const input = parse(coachCategorySchema, req.body)
    const count = await deps.db.query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM coach_categories WHERE coach_account_id = $1`, [ctx.account.id])
    if (Number(count.rows[0].count) >= 20) throw conflict('roster_limit', 'A coach can have up to 20 categories.')
    const id = newId()
    try {
      await deps.db.query(
        `INSERT INTO coach_categories (id, coach_account_id, name, mode, is_default, created_at) VALUES ($1, $2, $3, $4, 0, $5)`,
        [id, ctx.account.id, input.name, input.mode, deps.now().toISOString()],
      )
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('category_exists', 'That category already exists.')
      throw error
    }
    reply.status(201)
    return { category: { id, name: input.name, mode: input.mode, isDefault: false, groups: [] } }
  })

  app.patch('/v1/coach/categories/:id', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const id = stringParam((req.params as { id: string }).id, 'category id')
    const input = parse(coachCategoryUpdateSchema, req.body)
    const category = await deps.db.query<{ is_default: number; mode: string }>(
      `SELECT is_default, mode FROM coach_categories WHERE id = $1 AND coach_account_id = $2`,
      [id, ctx.account.id],
    )
    if (!category.rows[0]) throw notFound('That category was not found.')
    if (Number(category.rows[0].is_default) === 1) throw conflict('default_category', 'Default categories cannot be renamed.')
    let mode = input.mode ?? category.rows[0].mode
    try {
      await deps.db.transaction(async tx => {
        const current = await tx.query<{ mode: string }>(`SELECT mode FROM coach_categories WHERE id = $1 FOR UPDATE`, [id])
        if (!current.rows[0]) throw notFound('That category was not found.')
        mode = input.mode ?? current.rows[0].mode
        if (mode !== current.rows[0].mode && (await tx.query(`SELECT 1 FROM coach_groups WHERE category_id = $1`, [id])).rows.length) {
          throw conflict('category_not_empty', 'Only an empty category can change program type.')
        }
        await tx.query(`UPDATE coach_categories SET name = $3, mode = $4 WHERE id = $1 AND coach_account_id = $2`, [id, ctx.account.id, input.name, mode])
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('category_exists', 'That category already exists.')
      throw error
    }
    return { category: { id, name: input.name, mode, isDefault: false, groups: [] } }
  })

  app.delete('/v1/coach/categories/:id', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const id = stringParam((req.params as { id: string }).id, 'category id')
    const category = await deps.db.query<{ is_default: number }>(
      `SELECT is_default FROM coach_categories WHERE id = $1 AND coach_account_id = $2`,
      [id, ctx.account.id],
    )
    if (!category.rows[0]) throw notFound('That category was not found.')
    if (Number(category.rows[0].is_default) === 1) throw conflict('default_category', 'Default categories cannot be removed.')
    await deps.db.transaction(async tx => {
      await tx.query(`SELECT id FROM coach_categories WHERE id = $1 FOR UPDATE`, [id])
      const groups = await tx.query(`SELECT 1 FROM coach_groups WHERE category_id = $1 LIMIT 1`, [id])
      if (groups.rows.length) throw conflict('category_not_empty', 'Move or delete the groups in this category first.')
      const deleted = await tx.query(
        `DELETE FROM coach_categories WHERE id = $1 AND coach_account_id = $2 AND is_default = 0`,
        [id, ctx.account.id],
      )
      if (!deleted.rowCount) throw notFound('That category was not found or cannot be removed.')
    })
    return { deleted: true }
  })

  app.post('/v1/coach/categories/:id/groups', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const categoryId = stringParam((req.params as { id: string }).id, 'category id')
    const input = parse(coachGroupSchema, req.body)
    const id = newId()
    let mode = ''
    try {
      await deps.db.transaction(async tx => {
        const owned = await tx.query<{ mode: string }>(`SELECT mode FROM coach_categories WHERE id = $1 AND coach_account_id = $2 FOR UPDATE`, [categoryId, ctx.account.id])
        if (!owned.rows.length) throw notFound('That category was not found.')
        mode = owned.rows[0].mode
        if (input.mode && input.mode !== mode) throw conflict('category_mode_mismatch', 'The group inherits its category’s program type.')
        await tx.query(
          `INSERT INTO coach_groups (id, category_id, name, created_at) VALUES ($1, $2, $3, $4)`,
          [id, categoryId, input.name, deps.now().toISOString()],
        )
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('group_exists', 'That group already exists in this category.')
      throw error
    }
    reply.status(201)
    return { group: { id, name: input.name, mode, children: [] } }
  })

  app.patch('/v1/coach/groups/:id', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const id = stringParam((req.params as { id: string }).id, 'group id')
    const input = parse(coachGroupUpdateSchema, req.body)
    const owned = await deps.db.query<{ category_id: string; mode: string }>(
      `SELECT g.category_id, c.mode FROM coach_groups g JOIN coach_categories c ON c.id = g.category_id WHERE g.id = $1 AND c.coach_account_id = $2`,
      [id, ctx.account.id],
    )
    if (!owned.rows.length) throw notFound('That group was not found.')
    const categoryId = input.categoryId ?? owned.rows[0].category_id
    const category = await deps.db.query<{ mode: string }>(
      `SELECT mode FROM coach_categories WHERE id = $1 AND coach_account_id = $2`,
      [categoryId, ctx.account.id],
    )
    if (!category.rows.length) throw notFound('That category was not found.')
    if (category.rows[0].mode !== owned.rows[0].mode || (input.mode && input.mode !== category.rows[0].mode)) {
      throw conflict('category_mode_mismatch', 'Move this group to a category with the same program type.')
    }
    try {
      await deps.db.transaction(async tx => {
        const current = await tx.query<{ mode: string }>(
          `SELECT mode FROM coach_categories WHERE id = $1 AND coach_account_id = $2 FOR UPDATE`, [categoryId, ctx.account.id],
        )
        if (!current.rows[0]) throw notFound('That category was not found.')
        if (current.rows[0].mode !== owned.rows[0].mode) throw conflict('category_mode_mismatch', 'The target category changed. Refresh and try again.')
        await tx.query(
          `UPDATE coach_groups SET name = $3, category_id = $4
            WHERE id = $1 AND category_id IN (SELECT id FROM coach_categories WHERE coach_account_id = $2)`,
          [id, ctx.account.id, input.name, categoryId],
        )
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('group_exists', 'That group already exists in this category.')
      throw error
    }
    return { group: { id, name: input.name, mode: category.rows[0].mode, categoryId } }
  })

  app.delete('/v1/coach/groups/:id', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const id = stringParam((req.params as { id: string }).id, 'group id')
    const deleted = await deps.db.query(
      `DELETE FROM coach_groups WHERE id = $1 AND category_id IN (SELECT id FROM coach_categories WHERE coach_account_id = $2)`,
      [id, ctx.account.id],
    )
    if (!deleted.rowCount) throw notFound('That group was not found.')
    return { deleted: true }
  })

  app.post('/v1/coach/groups/:id/children', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const groupId = stringParam((req.params as { id: string }).id, 'group id')
    const owned = await deps.db.query(
      `SELECT 1 FROM coach_groups g JOIN coach_categories c ON c.id = g.category_id WHERE g.id = $1 AND c.coach_account_id = $2`,
      [groupId, ctx.account.id],
    )
    if (!owned.rows.length) throw notFound('That group was not found.')
    const input = parse(rosterMembershipSchema, req.body)
    if (!await activeLink(deps.db, input.childId, ctx.account.id)) throw notFound('That linked child was not found.')
    await deps.db.query(
      `INSERT INTO coach_group_members (group_id, child_id, created_at) VALUES ($1, $2, $3)
       ON CONFLICT (group_id, child_id) DO NOTHING`,
      [groupId, input.childId, deps.now().toISOString()],
    )
    reply.status(201)
    return { added: true }
  })

  app.delete('/v1/coach/groups/:id/children/:childId', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const params = req.params as { id: string; childId: string }
    const groupId = stringParam(params.id, 'group id')
    const childId = stringParam(params.childId, 'child id')
    const removed = await deps.db.query(
      `DELETE FROM coach_group_members WHERE group_id = $1 AND child_id = $2
        AND group_id IN (SELECT g.id FROM coach_groups g JOIN coach_categories c ON c.id = g.category_id WHERE c.coach_account_id = $3)`,
      [groupId, childId, ctx.account.id],
    )
    if (!removed.rowCount) throw notFound('That group membership was not found.')
    return { removed: true }
  })
}
