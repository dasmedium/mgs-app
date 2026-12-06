import type { FastifyInstance } from 'fastify'
import { createApprovalRequestSchema, decideApprovalSchema, revokeSignSchema, setStageSchema, signSkillSchema } from '@mgs/contracts'
import { stageLabels, validProgressKeys } from '@mgs/gymnastics'
import type { Deps } from '../auth'
import { requireAdult, resolveSession } from '../auth'
import {
  addInbox, childAccess, loadChild, recordProgressEvent, verifyPin,
} from '../authorization'
import { AppError, conflict, notFound } from '../errors'
import { parse, stringParam } from '../http'
import { idempotent } from '../idempotency'
import { newId } from '../ids'
import { applySign, loadProgress, progressView, type ProgressRow } from '../signing'

type ApprovalRow = {
  id: string
  child_id: string
  skill_key: string
  target_account_id: string
  status: string
  created_at: string
  decided_at: string | null
  decided_by: string | null
}

function validateSkillKey(mode: 'rec' | 'competitive', key: string) {
  if (!validProgressKeys(mode).has(key)) throw new AppError(422, 'unknown_skill', 'That skill is not part of this curriculum.')
}

async function progressEntry(deps: Deps, childId: string, skillKey: string) {
  const row = await loadProgress(deps.db, childId, skillKey)
  if (!row) return null
  const signer = row.signed_by
    ? await deps.db.query<{ username: string }>(`SELECT username FROM accounts WHERE id = $1`, [row.signed_by])
    : undefined
  return progressView(row, signer?.rows[0]?.username)
}

function approvalView(row: ApprovalRow & { first_name: string; last_initial: string; display_code: string; target_username: string }) {
  return {
    id: row.id,
    childId: row.child_id,
    child: { firstName: row.first_name, lastInitial: row.last_initial, displayCode: row.display_code },
    skillKey: row.skill_key,
    targetAccountId: row.target_account_id,
    targetUsername: row.target_username,
    status: row.status,
    createdAt: row.created_at,
    decidedAt: row.decided_at,
  }
}

export function registerProgressRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/v1/children/:id/progress', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const access = await childAccess(deps.db, ctx, stringParam((req.params as { id: string }).id, 'child id'))
    const rows = await deps.db.query<ProgressRow & { username: string | null }>(
      `SELECT sp.*, a.username FROM skill_progress sp
         LEFT JOIN accounts a ON a.id = sp.signed_by
        WHERE sp.child_id = $1`,
      [access.child.id],
    )
    const pending = await deps.db.query<ApprovalRow & { first_name: string; last_initial: string; display_code: string; target_username: string }>(
      `SELECT ar.*, cp.first_name, cp.last_initial, cp.display_code, a.username AS target_username
         FROM approval_requests ar
         JOIN child_profiles cp ON cp.id = ar.child_id
         JOIN accounts a ON a.id = ar.target_account_id
        WHERE ar.child_id = $1 AND ar.status = 'pending'
        ORDER BY ar.created_at DESC`,
      [access.child.id],
    )
    return {
      mode: access.child.mode,
      pendingMode: access.child.pending_mode,
      division: access.child.division,
      curriculumKey: access.child.curriculum_key,
      labels: stageLabels(access.child.mode),
      entries: rows.rows.map(row => progressView(row, row.username)),
      pendingApprovals: pending.rows.map(approvalView),
    }
  })

  app.put('/v1/children/:id/progress/:skillKey', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const params = req.params as { id: string; skillKey: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    const child = access.child
    const childCanEdit = access.viaChildSession && child.mode === 'competitive'
    if (!childCanEdit) requireAdult(ctx)
    const skillKey = stringParam(params.skillKey, 'skill key')
    validateSkillKey(child.mode, skillKey)
    const input = parse(setStageSchema, req.body)
    const now = deps.now().toISOString()
    let changed = true
    let existing: ProgressRow | undefined
    await deps.db.transaction(async tx => {
      await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [child.id])
      const lockedChild = await loadChild(tx, child.id)
      if (childCanEdit && lockedChild.mode !== 'competitive') {
        throw conflict('rec_only', 'Competitive progress editing is unavailable after returning to Rec.')
      }
      validateSkillKey(lockedChild.mode, skillKey)
      existing = await loadProgress(tx, child.id, skillKey)
      if (existing?.legacy) {
        throw conflict('legacy_progress', 'Legacy Rec progress is read-only in Competitive mode; reassess it with a PIN.')
      }
      if (existing?.stage === 'comp') throw conflict('signed_stage', 'A signed stage must be changed by a parent or coach with a PIN.')
      if (input.version !== undefined && existing && Number(existing.version) !== input.version) {
        throw conflict('version_conflict', 'This skill changed on another device. Refresh and try again.')
      }
      if (input.stage === null) {
        const deleted = await tx.query(
          `DELETE FROM skill_progress
            WHERE child_id = $1 AND skill_key = $2 AND stage <> 'comp'
              AND ($3::integer IS NULL OR version = $3)`,
          [child.id, skillKey, input.version ?? null],
        )
        if (!deleted.rowCount) {
          const current = await loadProgress(tx, child.id, skillKey)
          if (current?.stage === 'comp') {
            throw conflict('signed_stage', 'A signed stage must be changed by a parent or coach with a PIN.')
          }
          if (current) throw conflict('version_conflict', 'This skill changed on another device. Refresh and try again.')
          changed = false
        }
      } else {
        const saved = await tx.query(
          `INSERT INTO skill_progress (id, child_id, skill_key, stage, signed_by, signed_at, legacy, source_mode, version, updated_at)
           VALUES ($1, $2, $3, $4, NULL, NULL, 0, $5, 1, $6)
           ON CONFLICT (child_id, skill_key) DO UPDATE SET
             stage = $4, signed_by = NULL, signed_at = NULL, legacy = 0, source_mode = $5,
             version = skill_progress.version + 1, updated_at = $6
            WHERE skill_progress.stage <> 'comp'
              AND ($7::integer IS NULL OR skill_progress.version = $7)`,
          [newId(), child.id, skillKey, input.stage, child.mode, now, input.version ?? null],
        )
        if (!saved.rowCount) throw conflict('signed_stage', 'A signed stage must be changed by a parent or coach with a PIN.')
      }
      if (!changed) return
      await recordProgressEvent(tx, {
        childId: child.id,
        skillKey,
        fromStage: existing?.stage ?? null,
        toStage: input.stage,
        actorAccountId: ctx.childProfileId ? null : ctx.account.id,
        actorChildId: ctx.childProfileId,
        method: 'self',
        now,
      })
    })
    return { entry: await progressEntry(deps, child.id, skillKey) }
  })

  app.post('/v1/children/:id/skills/:skillKey/sign', async (req, reply) => {
    const ctx = requireAdult(await resolveSession(deps.db, req, deps.now()))
    const params = req.params as { id: string; skillKey: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    if (!access.guardian && !access.coach) throw notFound('That child profile was not found.')
    const skillKey = stringParam(params.skillKey, 'skill key')
    validateSkillKey(access.child.mode, skillKey)
    const input = parse(signSkillSchema, req.body)
    await verifyPin(deps, ctx.account.id, input.pin)

    const result = await idempotent(deps, ctx, req, 'sign-skill', async () => {
      const entry = await deps.db.transaction(async tx => {
        let request: ApprovalRow | undefined
        if (input.requestId) {
          const requestResult = await tx.query<ApprovalRow>(
            `SELECT * FROM approval_requests
              WHERE id = $1 AND child_id = $2 AND skill_key = $3
                AND target_account_id = $4 AND status = 'pending'`,
            [input.requestId, access.child.id, skillKey, ctx.account.id],
          )
          request = requestResult.rows[0]
          if (!request) {
            throw conflict('invalid_request', 'That approval request does not match this skill or signer.')
          }
        }
        const signed = await applySign(
          tx,
          deps,
          ctx,
          access.child,
          skillKey,
          access.guardian ? 'parent-pin' : 'coach-pin',
          request?.id,
        )
        if (request) {
          const approved = await tx.query(
            `UPDATE approval_requests SET status = 'approved', decided_at = $2, decided_by = $3
              WHERE id = $1 AND status = 'pending'`,
            [request.id, deps.now().toISOString(), ctx.account.id],
          )
          if (!approved.rowCount) throw conflict('already_decided', 'That approval request has already been decided.')
        }
        return signed
      })
      return { status: 200, body: { entry: progressView(entry!, ctx.account.username) } }
    })
    reply.status(result.status)
    return result.body
  })

  app.post('/v1/children/:id/skills/:skillKey/revoke', async req => {
    const ctx = requireAdult(await resolveSession(deps.db, req, deps.now()))
    const params = req.params as { id: string; skillKey: string }
    const access = await childAccess(deps.db, ctx, stringParam(params.id, 'child id'))
    if (!access.guardian && !access.coach) throw notFound('That child profile was not found.')
    const skillKey = stringParam(params.skillKey, 'skill key')
    const input = parse(revokeSignSchema, req.body)
    await verifyPin(deps, ctx.account.id, input.pin)
    const existing = await loadProgress(deps.db, access.child.id, skillKey)
    if (!existing || existing.stage !== 'comp') throw conflict('not_signed', 'That skill is not signed.')
    if (input.version !== undefined && Number(existing.version) !== input.version) {
      throw conflict('version_conflict', 'This skill changed on another device. Refresh and try again.')
    }
    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      if (input.stage === null) {
        await tx.query(`DELETE FROM skill_progress WHERE child_id = $1 AND skill_key = $2`, [access.child.id, skillKey])
      } else {
        await tx.query(
          `UPDATE skill_progress SET stage = $3, signed_by = NULL, signed_at = NULL,
             legacy = $5, source_mode = $6, version = version + 1, updated_at = $4
            WHERE child_id = $1 AND skill_key = $2`,
          [
            access.child.id,
            skillKey,
            input.stage,
            now,
            existing.legacy,
            existing.source_mode ?? access.child.mode,
          ],
        )
      }
      await recordProgressEvent(tx, {
        childId: access.child.id,
        skillKey,
        fromStage: 'comp',
        toStage: input.stage,
        actorAccountId: ctx.account.id,
        method: 'revoke',
        now,
      })
      await addInbox(tx, {
        childRecipientId: access.child.id,
        childId: access.child.id,
        type: 'skill_revoked',
        refType: 'skill',
        refId: skillKey,
        now,
      })
    })
    return { entry: await progressEntry(deps, access.child.id, skillKey) }
  })

  app.post('/v1/children/:id/approval-requests', async (req, reply) => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const childId = stringParam((req.params as { id: string }).id, 'child id')
    if (ctx.childProfileId !== childId) throw new AppError(403, 'child_only', 'A child profile submits its own skill requests.')
    const access = await childAccess(deps.db, ctx, childId)
    if (access.child.mode !== 'competitive') throw conflict('rec_no_requests', 'Star Skills are signed directly by a parent or coach.')
    const input = parse(createApprovalRequestSchema, req.body)
    validateSkillKey(access.child.mode, input.skillKey)
    const allowed = await deps.db.query(
      `SELECT 1 FROM guardian_links WHERE child_id = $1 AND account_id = $2
       UNION
       SELECT 1 FROM coach_links WHERE child_id = $1 AND coach_account_id = $2 AND status = 'active' AND revoked_at IS NULL`,
      [childId, input.targetAccountId],
    )
    if (!allowed.rows.length) throw new AppError(422, 'invalid_target', 'Choose a linked coach or parent.')
    const existing = await deps.db.query<ApprovalRow>(
      `SELECT * FROM approval_requests WHERE child_id = $1 AND skill_key = $2 AND target_account_id = $3 AND status = 'pending'`,
      [childId, input.skillKey, input.targetAccountId],
    )
    if (existing.rows[0]) return { request: { id: existing.rows[0].id, status: 'pending' } }

    const id = newId()
    const now = deps.now().toISOString()
    await deps.db.transaction(async tx => {
      await tx.query(
        `INSERT INTO approval_requests (id, child_id, skill_key, target_account_id, status, created_at)
         VALUES ($1, $2, $3, $4, 'pending', $5)`,
        [id, childId, input.skillKey, input.targetAccountId, now],
      )
      await addInbox(tx, {
        adultRecipientId: input.targetAccountId,
        childId,
        type: 'approval_requested',
        refType: 'approval_request',
        refId: id,
        now,
      })
    })
    reply.status(201)
    return { request: { id, status: 'pending' } }
  })

  app.get('/v1/approval-requests', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const sql = ctx.childProfileId
      ? `SELECT ar.*, cp.first_name, cp.last_initial, cp.display_code, a.username AS target_username
           FROM approval_requests ar
           JOIN child_profiles cp ON cp.id = ar.child_id
           JOIN accounts a ON a.id = ar.target_account_id
          WHERE ar.child_id = $1 ORDER BY ar.created_at DESC LIMIT 100`
      : `SELECT ar.*, cp.first_name, cp.last_initial, cp.display_code, a.username AS target_username
           FROM approval_requests ar
           JOIN child_profiles cp ON cp.id = ar.child_id
           JOIN accounts a ON a.id = ar.target_account_id
          WHERE ar.target_account_id = $1 ORDER BY ar.created_at DESC LIMIT 100`
    const rows = await deps.db.query<ApprovalRow & { first_name: string; last_initial: string; display_code: string; target_username: string }>(
      sql, [ctx.childProfileId ?? ctx.account.id],
    )
    return { requests: rows.rows.map(approvalView) }
  })

  app.post('/v1/approval-requests/:id/decide', async (req, reply) => {
    const ctx = requireAdult(await resolveSession(deps.db, req, deps.now()))
    const id = stringParam((req.params as { id: string }).id, 'request id')
    const input = parse(decideApprovalSchema, req.body)
    const found = await deps.db.query<ApprovalRow>(`SELECT * FROM approval_requests WHERE id = $1`, [id])
    const request = found.rows[0]
    if (!request) throw notFound('That approval request was not found.')
    if (request.target_account_id !== ctx.account.id) throw new AppError(403, 'wrong_recipient', 'This request was sent to another parent or coach.')
    if (request.status !== 'pending') throw conflict('already_decided', 'That request has already been decided.')
    const child = await loadChild(deps.db, request.child_id)
    const access = await childAccess(deps.db, ctx, child.id)

    const result = await idempotent(deps, ctx, req, 'decide-approval', async () => {
      const now = deps.now().toISOString()
      if (input.decision === 'reject') {
        await deps.db.transaction(async tx => {
          await tx.query(`UPDATE approval_requests SET status = 'rejected', decided_at = $2, decided_by = $3 WHERE id = $1`, [id, now, ctx.account.id])
          await addInbox(tx, {
            childRecipientId: child.id,
            childId: child.id,
            type: 'approval_rejected',
            refType: 'approval_request',
            refId: id,
            now,
          })
        })
        return { status: 200, body: { request: { id, status: 'rejected' } } }
      }
      if (!input.pin) throw new AppError(400, 'pin_required', 'Enter your PIN to approve this skill.')
      await verifyPin(deps, ctx.account.id, input.pin)
      const entry = await deps.db.transaction(async tx => {
        const signed = await applySign(tx, deps, ctx, child, request.skill_key, 'approval')
        await tx.query(`UPDATE approval_requests SET status = 'approved', decided_at = $2, decided_by = $3 WHERE id = $1`, [id, now, ctx.account.id])
        return signed
      })
      return { status: 200, body: { request: { id, status: 'approved' }, entry: progressView(entry!, ctx.account.username) } }
    })
    reply.status(result.status)
    return result.body
  })
}
