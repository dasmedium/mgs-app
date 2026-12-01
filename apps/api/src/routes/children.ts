import type { FastifyInstance } from 'fastify'
import { approveModeSchema, createChildSchema, updateChildSchema } from '@mgs/contracts'
import { curriculumFor, isPrescribedVault, progressKey, publishedCurriculumFor, skillForProgressKey } from '@mgs/gymnastics'
import type { ChildAccess, ChildRow } from '../authorization'
import {
  addInbox, childAccess, childView, loadChild, requireAdultAccess, requireGuardian, verifyPin,
} from '../authorization'
import { clearSessionCookie, createSession, requireRole, resolveSession, revokeSession } from '../auth'
import { AppError, conflict } from '../errors'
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
    if (!publishedCurriculumFor('competitive', child.division)) throw unavailable('competitive', child.division)
    if (child.pending_mode === 'competitive') return { child: childView(access, ctx) }

    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await tx.query(`UPDATE child_profiles SET pending_mode = 'competitive' WHERE id = $1`, [child.id])
      await tx.query(
        `INSERT INTO profile_events (id, child_id, type, actor_account_id, detail, occurred_at) VALUES ($1, $2, 'mode_upgrade_requested', $3, NULL, $4)`,
        [newId(), child.id, ctx.account.id, now],
      )
      if (!access.guardian) {
        const guardians = await tx.query<{ account_id: string }>(`SELECT account_id FROM guardian_links WHERE child_id = $1`, [child.id])
        for (const guardian of guardians.rows) {
          await addInbox(tx, {
            adultRecipientId: guardian.account_id,
            childId: child.id,
            type: 'mode_upgrade_requested',
            refType: 'child',
            refId: child.id,
            now,
          })
        }
      }
    })
    return { child: childView(await childAccess(deps.db, ctx, child.id), ctx) }
  })

  app.post('/v1/children/:id/mode-upgrade/approve', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    requireAdultAccess(ctx)
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    const child = access.child
    if (child.mode === 'competitive') throw conflict('already_competitive', 'This profile is already Competitive.')
    if (child.pending_mode !== 'competitive') throw conflict('upgrade_not_requested', 'Request Competitive mode before approving it.')
    const competitive = publishedCurriculumFor('competitive', child.division)
    if (!competitive) throw unavailable('competitive', child.division)
    parse(approveModeSchema, req.body)
    const pin = (req.body as { pin: string }).pin
    await verifyPin(deps, ctx.account.id, pin)

    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      const activated = await tx.query(
        `UPDATE child_profiles
            SET mode = 'competitive', pending_mode = NULL, curriculum_key = $2
          WHERE id = $1 AND mode = 'rec' AND pending_mode = 'competitive'`,
        [child.id, competitive.key],
      )
      if (!activated.rowCount) throw conflict('upgrade_not_requested', 'Request Competitive mode before approving it.')
      const existingProgress = await tx.query<{ skill_key: string }>(
        `SELECT skill_key FROM skill_progress WHERE child_id = $1`,
        [child.id],
      )
      for (const row of existingProgress.rows) {
        const skill = skillForProgressKey(row.skill_key)
        const targetKey = skill && !isPrescribedVault(skill) ? progressKey('competitive', skill) : row.skill_key
        if (targetKey !== row.skill_key) {
          await tx.query(
            `UPDATE skill_progress SET skill_key = $3, legacy = 0, version = version + 1, updated_at = $4
              WHERE child_id = $1 AND skill_key = $2`,
            [child.id, row.skill_key, targetKey, now],
          )
        }
      }
      await tx.query(
        `UPDATE skill_progress SET legacy = 1, source_mode = 'rec', version = version + 1, updated_at = $2
          WHERE child_id = $1`,
        [child.id, now],
      )
      await tx.query(
        `UPDATE skill_notes SET source_mode = 'rec'
          WHERE child_id = $1`,
        [child.id],
      )
      await tx.query(
        `INSERT INTO profile_events (id, child_id, type, actor_account_id, detail, occurred_at) VALUES ($1, $2, 'mode_activated', $3, $4, $5)`,
        [newId(), child.id, ctx.account.id, JSON.stringify({ curriculumKey: competitive.key }), now],
      )
      await addInbox(tx, {
        childRecipientId: child.id,
        childId: child.id,
        type: 'mode_activated',
        refType: 'child',
        refId: child.id,
        now,
      })
    })
    return { child: childView(await childAccess(deps.db, ctx, child.id), ctx) }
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
