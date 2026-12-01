import type { Queryable } from './db'
import type { Deps, SessionContext } from './auth'
import type { ChildRow } from './authorization'
import { addInbox, recordProgressEvent } from './authorization'
import { newId } from './ids'

export type ProgressRow = {
  id: string
  child_id: string
  skill_key: string
  stage: 'learn' | 'prac' | 'comp'
  signed_by: string | null
  signed_at: string | null
  legacy: number
  source_mode: 'rec' | 'competitive' | null
  version: number
  updated_at: string
}

export async function loadProgress(tx: Queryable, childId: string, skillKey: string) {
  const result = await tx.query<ProgressRow>(`SELECT * FROM skill_progress WHERE child_id = $1 AND skill_key = $2`, [childId, skillKey])
  return result.rows[0]
}

export function progressView(row: ProgressRow, signedByUsername?: string | null) {
  return {
    skillKey: row.skill_key,
    stage: row.stage,
    signedAt: row.signed_at,
    signedBy: row.signed_by ? { username: signedByUsername ?? null } : null,
    legacy: Number(row.legacy) === 1,
    sourceMode: row.source_mode,
    version: Number(row.version),
    updatedAt: row.updated_at,
  }
}

/**
 * Apply a PIN sign-off inside an existing transaction. The caller must have
 * already verified the acting adult and their PIN.
 */
export async function applySign(
  tx: Queryable,
  deps: Deps,
  ctx: SessionContext,
  child: ChildRow,
  skillKey: string,
  method: string,
  preservedApprovalRequestId?: string,
) {
  const now = deps.now().toISOString()
  const previous = await loadProgress(tx, child.id, skillKey)
  await tx.query(
    `INSERT INTO skill_progress (id, child_id, skill_key, stage, signed_by, signed_at, legacy, source_mode, version, updated_at)
     VALUES ($1, $2, $3, 'comp', $4, $5, 0, $6, 1, $7)
     ON CONFLICT (child_id, skill_key) DO UPDATE SET
       stage = 'comp', signed_by = $4, signed_at = $5, legacy = 0, source_mode = $6,
       version = skill_progress.version + 1, updated_at = $7`,
    [newId(), child.id, skillKey, ctx.account.id, now, child.mode, now],
  )
  if (preservedApprovalRequestId) {
    await tx.query(
      `UPDATE approval_requests SET status = 'superseded', decided_at = $3, decided_by = $4
        WHERE child_id = $1 AND skill_key = $2 AND status = 'pending' AND id <> $5`,
      [child.id, skillKey, now, ctx.account.id, preservedApprovalRequestId],
    )
  } else {
    await tx.query(
      `UPDATE approval_requests SET status = 'superseded', decided_at = $3, decided_by = $4
        WHERE child_id = $1 AND skill_key = $2 AND status = 'pending'`,
      [child.id, skillKey, now, ctx.account.id],
    )
  }
  await recordProgressEvent(tx, {
    childId: child.id,
    skillKey,
    fromStage: previous?.stage ?? null,
    toStage: 'comp',
    actorAccountId: ctx.account.id,
    method,
    now,
  })
  await addInbox(tx, {
    childRecipientId: child.id,
    childId: child.id,
    type: child.mode === 'rec' ? 'star_skill_signed' : 'skill_signed',
    refType: 'skill',
    refId: skillKey,
    now,
  })
  return loadProgress(tx, child.id, skillKey)
}
