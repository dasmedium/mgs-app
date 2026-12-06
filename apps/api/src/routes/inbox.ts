import type { FastifyInstance } from 'fastify'
import { resolveSession } from '../auth'
import { AppError } from '../errors'
import { stringParam } from '../http'
import { notFound } from '../errors'
import type { Deps } from '../auth'

type InboxRow = {
  id: string
  adult_recipient_id: string | null
  child_recipient_id: string | null
  child_id: string
  type: string
  ref_type: string
  ref_id: string
  created_at: string
  read_at: string | null
  first_name: string
  last_initial: string
  link_status: string | null
  request_status: string | null
  group_name: string | null
  group_mode: 'rec' | 'competitive' | null
  group_coach_first_name: string | null
  group_coach_last_initial: string | null
  group_coach_display_code: string | null
  group_coach_account_id: string | null
  invitation_redeemed_at: string | null
  invitation_revoked_at: string | null
  invitation_expires_at: string | null
}

const inboxView = (row: InboxRow, now: string) => ({
  id: row.id,
  type: row.type,
  childId: row.child_id,
  child: { firstName: row.first_name, lastInitial: row.last_initial },
  refType: row.ref_type,
  refId: row.ref_id,
  createdAt: row.created_at,
  readAt: row.read_at,
  ...(row.type === 'mode_upgrade_requested' && row.request_status ? { requestStatus: row.request_status } : {}),
  ...(row.group_name ? {
    group: {
      name: row.group_name,
      mode: row.group_mode!,
      coach: {
        accountId: row.group_coach_account_id!,
        firstName: row.group_coach_first_name!,
        lastInitial: row.group_coach_last_initial!,
        displayCode: row.group_coach_display_code!,
      },
    },
  } : {}),
  // Requests and targeted group invitations are actionable only while pending.
  resolved: row.type === 'coach_link_requested'
    ? row.link_status !== 'pending'
    : row.type === 'group_invitation_received'
      ? !!row.invitation_redeemed_at || !!row.invitation_revoked_at || (!!row.invitation_expires_at && row.invitation_expires_at <= now)
      : row.type === 'mode_upgrade_requested' ? !row.request_status || row.request_status !== 'pending' : false,
})

export function registerInboxRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/v1/inbox', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const column = ctx.childProfileId ? 'i.child_recipient_id' : 'i.adult_recipient_id'
    const recipient = ctx.childProfileId ?? ctx.account.id
    const rows = await deps.db.query<InboxRow>(
      `SELECT i.*, cp.first_name, cp.last_initial, cl.status AS link_status, mr.status AS request_status,
              g.name AS group_name, category.mode AS group_mode,
              coach.first_name AS group_coach_first_name,
              coach.last_initial AS group_coach_last_initial,
              coach.display_code AS group_coach_display_code,
              coach.id AS group_coach_account_id,
              gi.redeemed_at AS invitation_redeemed_at,
              gi.revoked_at AS invitation_revoked_at,
              gi.expires_at AS invitation_expires_at
         FROM inbox_items i
         JOIN child_profiles cp ON cp.id = i.child_id
         LEFT JOIN mode_upgrade_requests mr ON i.ref_type = 'mode_request' AND mr.id = i.ref_id
         LEFT JOIN coach_links cl
           ON i.type = 'coach_link_requested'
           AND cl.child_id = i.child_id
           AND cl.coach_account_id = i.ref_id
         LEFT JOIN coach_group_invitations gi
           ON i.type = 'group_invitation_received'
          AND i.ref_type = 'group_invitation'
          AND gi.id = i.ref_id
         LEFT JOIN coach_groups g ON g.id = gi.group_id
         LEFT JOIN coach_categories category ON category.id = g.category_id
         LEFT JOIN accounts coach ON coach.id = gi.coach_account_id
        WHERE ${column} = $1
        ORDER BY i.created_at DESC
        LIMIT 100`,
      [recipient],
    )
    const unread = rows.rows.filter(row => !row.read_at).length
    return { items: rows.rows.map(row => inboxView(row, deps.now().toISOString())), unread }
  })

  app.post('/v1/inbox/:id/read', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const id = stringParam((req.params as { id: string }).id, 'inbox id')
    const column = ctx.childProfileId ? 'child_recipient_id' : 'adult_recipient_id'
    const recipient = ctx.childProfileId ?? ctx.account.id
    const updated = await deps.db.query(
      `UPDATE inbox_items SET read_at = COALESCE(read_at, $3) WHERE id = $1 AND ${column} = $2`,
      [id, recipient, deps.now().toISOString()],
    )
    if (!updated.rowCount) throw notFound('That notification was not found.')
    return { read: true }
  })

  app.post('/v1/inbox/read-all', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const column = ctx.childProfileId ? 'child_recipient_id' : 'adult_recipient_id'
    const recipient = ctx.childProfileId ?? ctx.account.id
    const now = deps.now().toISOString()
    await deps.db.query(`UPDATE inbox_items SET read_at = $2 WHERE ${column} = $1 AND read_at IS NULL`, [recipient, now])
    return { read: true }
  })

  app.get('/v1/inbox/:id', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const id = stringParam((req.params as { id: string }).id, 'inbox id')
    const column = ctx.childProfileId ? 'i.child_recipient_id' : 'i.adult_recipient_id'
    const recipient = ctx.childProfileId ?? ctx.account.id
    const rows = await deps.db.query<InboxRow>(
      `SELECT i.*, cp.first_name, cp.last_initial, cl.status AS link_status, mr.status AS request_status,
              g.name AS group_name, category.mode AS group_mode,
              coach.first_name AS group_coach_first_name,
              coach.last_initial AS group_coach_last_initial,
              coach.display_code AS group_coach_display_code,
              gi.redeemed_at AS invitation_redeemed_at,
              gi.revoked_at AS invitation_revoked_at,
              gi.expires_at AS invitation_expires_at
         FROM inbox_items i
         JOIN child_profiles cp ON cp.id = i.child_id
         LEFT JOIN mode_upgrade_requests mr ON i.ref_type = 'mode_request' AND mr.id = i.ref_id
         LEFT JOIN coach_links cl
           ON i.type = 'coach_link_requested'
           AND cl.child_id = i.child_id
           AND cl.coach_account_id = i.ref_id
         LEFT JOIN coach_group_invitations gi
           ON i.type = 'group_invitation_received'
          AND i.ref_type = 'group_invitation'
          AND gi.id = i.ref_id
         LEFT JOIN coach_groups g ON g.id = gi.group_id
         LEFT JOIN coach_categories category ON category.id = g.category_id
         LEFT JOIN accounts coach ON coach.id = gi.coach_account_id
        WHERE i.id = $1 AND ${column} = $2`,
      [id, recipient],
    )
    if (!rows.rows[0]) throw new AppError(404, 'not_found', 'That notification was not found.')
    return { item: inboxView(rows.rows[0], deps.now().toISOString()) }
  })
}
