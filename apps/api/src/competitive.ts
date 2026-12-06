import type { Queryable } from './db'
import type { Deps, SessionContext } from './auth'
import type { ChildRow } from './authorization'
import { addInbox, loadChild } from './authorization'
import { AppError, conflict, notFound } from './errors'
import { newId } from './ids'
import { curriculumFor, isPrescribedVault, progressKey, publishedCurriculumFor, skillForProgressKey } from '@mgs/gymnastics'

function competitiveCurriculum(child: ChildRow) {
  const competitive = publishedCurriculumFor('competitive', child.division)
  if (!competitive) {
    const curriculum = curriculumFor('competitive', child.division)
    throw new AppError(422, 'curriculum_unavailable', curriculum?.note ?? 'That program is not available yet.')
  }
  return competitive
}

type SnapshotProgress = {
  skillKey: string
  stage: 'learn' | 'prac' | 'comp'
  signedBy: string | null
  signedAt: string | null
  legacy: number
  sourceMode: 'rec' | 'competitive' | null
  version: number
  updatedAt: string
}

type SnapshotNote = {
  skillKey: string
  body: string
  authorAccountId: string
  lastEditedBy: string | null
  createdAt: string
  updatedAt: string
  version: number
  sourceMode: 'rec' | 'competitive' | null
}

type ModeSnapshot = {
  id: string
  from_curriculum_key: string
  progress_json: string
  notes_json: string
}

async function captureSnapshot(
  tx: Queryable,
  child: ChildRow,
  fromMode: 'rec' | 'competitive',
  toMode: 'rec' | 'competitive',
  now: string,
) {
  const progress = await tx.query<{
    skill_key: string; stage: 'learn' | 'prac' | 'comp'; signed_by: string | null;
    signed_at: string | null; legacy: number; source_mode: 'rec' | 'competitive' | null;
    version: number; updated_at: string;
  }>(
    `SELECT skill_key, stage, signed_by, signed_at, legacy, source_mode, version, updated_at
       FROM skill_progress WHERE child_id = $1`,
    [child.id],
  )
  const notes = await tx.query<{
    skill_key: string; body: string; author_account_id: string; last_edited_by: string | null;
    created_at: string; updated_at: string; version: number; source_mode: 'rec' | 'competitive' | null;
  }>(
    `SELECT skill_key, body, author_account_id, last_edited_by, created_at, updated_at, version, source_mode
       FROM skill_notes WHERE child_id = $1`,
    [child.id],
  )
  const id = newId()
  await tx.query(
    `INSERT INTO mode_transition_snapshots
      (id, child_id, from_mode, to_mode, from_curriculum_key, progress_json, notes_json, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      child.id,
      fromMode,
      toMode,
      child.curriculum_key,
      JSON.stringify(progress.rows.map(row => ({
        skillKey: row.skill_key,
        stage: row.stage,
        signedBy: row.signed_by,
        signedAt: row.signed_at,
        legacy: Number(row.legacy),
        sourceMode: row.source_mode,
        version: Number(row.version),
        updatedAt: row.updated_at,
      } satisfies SnapshotProgress))),
      JSON.stringify(notes.rows.map(row => ({
        skillKey: row.skill_key,
        body: row.body,
        authorAccountId: row.author_account_id,
        lastEditedBy: row.last_edited_by,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        version: Number(row.version),
        sourceMode: row.source_mode,
      } satisfies SnapshotNote))),
      now,
    ],
  )
  return id
}

async function notifyGuardians(tx: Queryable, childId: string, actorAccountId: string, type: string, now: string) {
  const guardians = await tx.query<{ account_id: string }>(
    `SELECT account_id FROM guardian_links WHERE child_id = $1 AND account_id <> $2`,
    [childId, actorAccountId],
  )
  for (const guardian of guardians.rows) {
    await addInbox(tx, {
      adultRecipientId: guardian.account_id,
      childId,
      type,
      refType: 'child',
      refId: childId,
      now,
    })
  }
}

export async function requestCompetitiveUpgrade(
  tx: Queryable,
  deps: Deps,
  ctx: SessionContext,
  child: ChildRow,
  now: string,
) {
  await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [child.id])
  child = await loadChild(tx, child.id)
  if (ctx.childProfileId === null) {
    const guardian = await tx.query(
      `SELECT 1 FROM guardian_links WHERE child_id = $1 AND account_id = $2`,
      [child.id, ctx.account.id],
    )
    if (!guardian.rows.length) {
      const coach = await tx.query(
        `SELECT 1 FROM coach_links
           WHERE child_id = $1 AND coach_account_id = $2
             AND status = 'active' AND revoked_at IS NULL`,
        [child.id, ctx.account.id],
      )
      if (!coach.rows.length) throw notFound('That child profile was not found.')
    }
  }
  if (child.mode === 'competitive' && !child.pending_mode) {
    throw conflict('already_competitive', 'This profile is already Competitive.')
  }
  competitiveCurriculum(child)
  if (child.pending_mode === 'competitive') return
  const requestId = newId()
  await tx.query(
    `INSERT INTO mode_upgrade_requests (id, child_id, requested_by, status, created_at) VALUES ($1, $2, $3, 'pending', $4)`,
    [requestId, child.id, ctx.account.id, now],
  )
  await tx.query(`UPDATE child_profiles SET pending_mode = 'competitive' WHERE id = $1`, [child.id])
  await tx.query(
    `INSERT INTO profile_events (id, child_id, type, actor_account_id, detail, occurred_at) VALUES ($1, $2, 'mode_upgrade_requested', $3, NULL, $4)`,
    [newId(), child.id, ctx.account.id, now],
  )
  // A guardian's own request does not need an inbox notification.
  if (ctx.childProfileId === null) {
    const guardian = await tx.query(`SELECT 1 FROM guardian_links WHERE child_id = $1 AND account_id = $2`, [child.id, ctx.account.id])
    if (!guardian.rows.length) {
      const guardians = await tx.query<{ account_id: string }>(`SELECT account_id FROM guardian_links WHERE child_id = $1`, [child.id])
      for (const row of guardians.rows) {
        await addInbox(tx, {
          adultRecipientId: row.account_id,
          childId: child.id,
          type: 'mode_upgrade_requested',
          refType: 'mode_request',
          refId: requestId,
          now,
        })
      }
    }
  }
}

export async function withdrawCompetitiveRequest(
  tx: Queryable,
  childId: string,
  requesterAccountId: string,
  now: string,
) {
  const request = await tx.query<{ id: string }>(
    `UPDATE mode_upgrade_requests
        SET status = 'withdrawn', decided_at = $3, decided_by = $2, version = version + 1
      WHERE child_id = $1 AND requested_by = $2 AND status = 'pending'
      RETURNING id`,
    [childId, requesterAccountId, now],
  )
  if (!request.rows.length) return false
  await tx.query(`UPDATE child_profiles SET pending_mode = NULL WHERE id = $1 AND pending_mode = 'competitive'`, [childId])
  await tx.query(
    `INSERT INTO profile_events (id, child_id, type, actor_account_id, detail, occurred_at)
     VALUES ($1, $2, 'mode_upgrade_withdrawn', $3, $4, $5)`,
    [newId(), childId, requesterAccountId, JSON.stringify({ requestId: request.rows[0].id }), now],
  )
  return true
}

/**
 * Activate Competitive mode and preserve the Rec-origin provenance. The caller
 * must have verified the acting account's PIN and own the transaction.
 */
export async function activateCompetitive(
  tx: Queryable,
  deps: Deps,
  ctx: SessionContext,
  child: ChildRow,
  now: string,
) {
  await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [child.id])
  child = await loadChild(tx, child.id)
  if (child.mode === 'competitive') return false
  if (child.pending_mode !== 'competitive') throw conflict('upgrade_not_requested', 'Request Competitive mode before approving it.')
  const competitive = competitiveCurriculum(child)
  await captureSnapshot(tx, child, 'rec', 'competitive', now)
  const activated = await tx.query(
    `UPDATE child_profiles
        SET mode = 'competitive', pending_mode = NULL, curriculum_key = $2
      WHERE id = $1 AND mode = 'rec'`,
    [child.id, competitive.key],
  )
  if (!activated.rowCount) throw conflict('upgrade_not_requested', 'Competitive mode could not be activated.')
  await tx.query(
    `UPDATE mode_upgrade_requests SET status = 'approved', decided_at = $2, decided_by = $3, version = version + 1 WHERE child_id = $1 AND status = 'pending'`,
    [child.id, now, ctx.account.id],
  )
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
  return true
}

export async function downgradeCompetitive(
  tx: Queryable,
  deps: Deps,
  ctx: SessionContext,
  child: ChildRow,
  now: string,
) {
  await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [child.id])
  child = await loadChild(tx, child.id)
  if (child.mode !== 'competitive') {
    throw conflict('not_competitive', 'This profile is already in Rec mode.')
  }
  const snapshotResult = await tx.query<ModeSnapshot>(
    `SELECT id, from_curriculum_key, progress_json, notes_json
       FROM mode_transition_snapshots
      WHERE child_id = $1 AND from_mode = 'rec' AND to_mode = 'competitive' AND restored_at IS NULL
      ORDER BY created_at DESC
      LIMIT 1`,
    [child.id],
  )
  const snapshot = snapshotResult.rows[0]
  if (!snapshot) {
    throw new AppError(409, 'downgrade_unavailable', 'This profile does not have a recoverable Rec snapshot.')
  }
  const archivedSnapshotId = await captureSnapshot(tx, child, 'competitive', 'rec', now)
  const progress = JSON.parse(snapshot.progress_json) as SnapshotProgress[]
  const notes = JSON.parse(snapshot.notes_json) as SnapshotNote[]

  await tx.query(`DELETE FROM skill_progress WHERE child_id = $1`, [child.id])
  for (const row of progress) {
    await tx.query(
      `INSERT INTO skill_progress
        (id, child_id, skill_key, stage, signed_by, signed_at, legacy, source_mode, version, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 0, 'rec', $7, $8)`,
      [newId(), child.id, row.skillKey, row.stage, row.signedBy, row.signedAt, row.version, row.updatedAt],
    )
  }
  await tx.query(`DELETE FROM skill_notes WHERE child_id = $1`, [child.id])
  for (const row of notes) {
    await tx.query(
      `INSERT INTO skill_notes
        (id, child_id, skill_key, body, author_account_id, last_edited_by, source_mode, created_at, updated_at, version)
       VALUES ($1, $2, $3, $4, $5, $6, 'rec', $7, $8, $9)`,
      [newId(), child.id, row.skillKey, row.body, row.authorAccountId, row.lastEditedBy, row.createdAt, row.updatedAt, row.version],
    )
  }
  await tx.query(
    `UPDATE child_profiles SET mode = 'rec', pending_mode = NULL, curriculum_key = $2 WHERE id = $1`,
    [child.id, snapshot.from_curriculum_key],
  )
  await tx.query(`UPDATE mode_transition_snapshots SET restored_at = $2 WHERE id = $1`, [snapshot.id, now])
  await tx.query(
    `INSERT INTO profile_events (id, child_id, type, actor_account_id, detail, occurred_at)
     VALUES ($1, $2, 'mode_downgraded', $3, $4, $5)`,
    [newId(), child.id, ctx.account.id, JSON.stringify({ restoredSnapshotId: snapshot.id, archivedSnapshotId }), now],
  )
  await addInbox(tx, {
    childRecipientId: child.id,
    childId: child.id,
    type: 'mode_downgraded',
    refType: 'child',
    refId: child.id,
    now,
  })
  await notifyGuardians(tx, child.id, ctx.account.id, 'mode_downgraded', now)
  return true
}
