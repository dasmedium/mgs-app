import type { FastifyInstance } from 'fastify'
import { approveModeSchema, createChildSchema, downgradeModeSchema, updateChildSchema } from '@mgs/contracts'
import { curriculumFor, publishedCurriculumFor } from '@mgs/gymnastics'
import type { ChildAccess, ChildRow } from '../authorization'
import {
  childAccess, childView, loadChild, requireAdultAccess, requireGuardian, verifyPin,
} from '../authorization'
import { clearSessionCookie, createSession, requireRole, resolveSession, revokeSession } from '../auth'
import { activateCompetitive, downgradeCompetitive, requestCompetitiveUpgrade, withdrawCompetitiveRequest } from '../competitive'
import { AppError, conflict, forbidden, notFound } from '../errors'
import { parse, stringParam } from '../http'
import { displayCode, newId } from '../ids'

const guardianAccess = (child: ChildRow): ChildAccess => ({ child, guardian: true, coach: false, viaChildSession: false })

async function uniqueDisplayCode(deps: { db: import('../db').Db }) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = displayCode()
    const exists = await deps.db.query(`SELECT 1 FROM child_profiles WHERE display_code = $1`, [code])
    if (!exists.rows.length) return code
  }
  throw new AppError(500, 'id_generation_failed', 'Could not allocate a profile ID.')
}

function unavailable(mode: 'rec' | 'competitive', division: 'boys' | 'girls' | 'all') {
  const curriculum = curriculumFor(mode, division)
  return new AppError(422, 'curriculum_unavailable', curriculum?.note ?? 'That program is not available yet.', {
    curriculumKey: curriculum?.key,
  })
}

export function registerChildrenRoutes(app: FastifyInstance, deps: import('../auth').Deps) {
  app.post('/v1/children', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    const input = parse(createChildSchema, req.body)

    const recCurriculum = publishedCurriculumFor('rec', input.division)
    if (!recCurriculum) throw unavailable('rec', input.division)
    if (input.mode === 'competitive' && !publishedCurriculumFor('competitive', input.division)) {
      throw unavailable('competitive', input.division)
    }

    const id = newId()
    const now = deps.now().toISOString()
    const code = await uniqueDisplayCode(deps)
    await deps.db.transaction(async tx => {
      await tx.query(
        `INSERT INTO child_profiles
          (id, owner_account_id, first_name, last_initial, dob, display_code, avatar_key, mode, pending_mode, division, curriculum_key, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'rec', $8, $9, $10, $11)`,
        [
          id, ctx.account.id, input.firstName, input.lastInitial, input.dob, code, input.avatarKey,
          input.mode === 'competitive' ? 'competitive' : null, input.division, recCurriculum.key, now,
        ],
      )
      await tx.query(`INSERT INTO guardian_links (child_id, account_id, created_at) VALUES ($1, $2, $3)`, [id, ctx.account.id, now])
      if (input.mode === 'competitive') {
        await tx.query(
          `INSERT INTO mode_upgrade_requests (id, child_id, requested_by, status, created_at) VALUES ($1, $2, $3, 'pending', $4)`,
          [newId(), id, ctx.account.id, now],
        )
      }
      await tx.query(
        `INSERT INTO profile_events (id, child_id, type, actor_account_id, detail, occurred_at) VALUES ($1, $2, $3, $4, $5, $6)`,
        [newId(), id, 'profile_created', ctx.account.id, JSON.stringify({ mode: 'rec', pendingMode: input.mode === 'competitive' ? 'competitive' : null }), now],
      )
    })

    const child = await loadChild(deps.db, id)
    reply.status(201)
    return { child: childView(guardianAccess(child), ctx) }
  })

  app.get('/v1/children', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    if (ctx.childProfileId) {
      const child = await loadChild(deps.db, ctx.childProfileId)
      const access = await childAccess(deps.db, ctx, child.id)
      return { children: [childView(access, ctx)] }
    }
    const rows = await deps.db.query<ChildRow>(
      `SELECT cp.* FROM child_profiles cp
        JOIN guardian_links gl ON gl.child_id = cp.id
       WHERE gl.account_id = $1 AND cp.archived_at IS NULL
       ORDER BY cp.created_at`,
      [ctx.account.id],
    )
    return { children: rows.rows.map(child => childView(guardianAccess(child), ctx)) }
  })

  app.get('/v1/children/:id', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    return { child: childView(access, ctx) }
  })

  app.patch('/v1/children/:id', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    requireGuardian(access)
    const input = parse(updateChildSchema, req.body)
    const child = access.child
    await deps.db.query(
      `UPDATE child_profiles SET first_name = $2, last_initial = $3, avatar_key = $4 WHERE id = $1`,
      [
        child.id,
        input.firstName ?? child.first_name,
        input.lastInitial ?? child.last_initial,
        input.avatarKey ?? child.avatar_key,
      ],
    )
    return { child: childView(guardianAccess(await loadChild(deps.db, child.id)), ctx) }
  })

  app.post('/v1/children/:id/mode-upgrade', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    const child = access.child
    if (child.mode === 'competitive' && !child.pending_mode) throw conflict('already_competitive', 'This profile is already Competitive.')

    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await requestCompetitiveUpgrade(tx, deps, ctx, child, now)
    })
    return { child: childView(await childAccess(deps.db, ctx, child.id), ctx), request: await currentRequest(child.id, ctx.account.id) }
  })

  async function currentRequest(childId: string, accountId: string) {
    const result = await deps.db.query<{ id: string; requested_by: string | null; created_at: string; version: number }>(
      `SELECT id, requested_by, created_at, version FROM mode_upgrade_requests WHERE child_id = $1 AND status = 'pending'`, [childId],
    )
    const row = result.rows[0]
    return row ? { id: row.id, createdAt: row.created_at, version: Number(row.version), canWithdraw: row.requested_by === accountId } : null
  }

  app.get('/v1/children/:id/mode-upgrade', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    return { request: await currentRequest(access.child.id, ctx.account.id) }
  })

  app.delete('/v1/children/:id/mode-upgrade/:requestId', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const params = req.params as { id: string; requestId: string }
    const childId = stringParam(params.id, 'child id')
    await deps.db.transaction(async tx => {
      await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [childId])
      const result = await tx.query<{ requested_by: string | null; status: string }>(
        `SELECT requested_by, status FROM mode_upgrade_requests WHERE id = $1 AND child_id = $2`, [params.requestId, childId],
      )
      const request = result.rows[0]
      if (!request) throw notFound('That request was not found.')
      if (request.requested_by !== ctx.account.id) {
        await childAccess(tx, ctx, childId)
        throw forbidden('Only the person who sent this request can withdraw it.')
      }
      if (request.status !== 'pending') throw conflict('request_decided', 'That request has already been decided. Refresh the profile.')
      const now = deps.now().toISOString()
      if (!await withdrawCompetitiveRequest(tx, childId, ctx.account.id, now)) {
        throw conflict('request_decided', 'That request is no longer pending. Refresh the profile.')
      }
    })
    return { status: 'withdrawn' }
  })

  app.post('/v1/children/:id/mode-upgrade/approve', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    requireGuardian(access)
    const child = access.child
    if (child.mode === 'competitive') throw conflict('already_competitive', 'This profile is already Competitive.')
    if (child.pending_mode !== 'competitive') throw conflict('upgrade_not_requested', 'Request Competitive mode before approving it.')
    const input = parse(approveModeSchema, req.body)
    await verifyPin(deps, ctx.account.id, input.pin)

    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [child.id])
      const request = await tx.query(`SELECT 1 FROM mode_upgrade_requests WHERE id = $1 AND child_id = $2 AND status = 'pending'`, [input.requestId, child.id])
      if (!request.rows.length) throw conflict('request_decided', 'That request is no longer pending. Refresh the profile.')
      await activateCompetitive(tx, deps, ctx, child, now)
    })
    return { child: childView(await childAccess(deps.db, ctx, child.id), ctx) }
  })

  app.post('/v1/children/:id/mode-downgrade', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    requireGuardian(access)
    const input = parse(downgradeModeSchema, req.body)
    await verifyPin(deps, ctx.account.id, input.pin)

    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await downgradeCompetitive(tx, deps, ctx, access.child, now)
    })
    return { child: childView(await childAccess(deps.db, ctx, access.child.id), ctx) }
  })

  app.post('/v1/children/:id/session', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'parent')
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    requireGuardian(access)
    const session = await createSession(deps, ctx.account.id, access.child.id, deps.config.childSessionTtlMs)
    await revokeSession(deps.db, ctx.sessionId)
    clearSessionCookie(reply, deps.config.cookieSecure)
    reply.status(201)
    return {
      token: session.token,
      expiresAt: session.expiresAt,
      child: childView({ ...access, viaChildSession: true }, { ...ctx, childProfileId: access.child.id }),
    }
  })
}
