import type { Queryable } from './db'
import type { Deps, SessionContext } from './auth'
import type { ChildRow } from './authorization'
import { addInbox } from './authorization'
import { AppError, conflict } from './errors'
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

export async function requestCompetitiveUpgrade(
  tx: Queryable,
  deps: Deps,
  ctx: SessionContext,
  child: ChildRow,
  now: string,
) {
  if (child.mode === 'competitive' && !child.pending_mode) {
    throw conflict('already_competitive', 'This profile is already Competitive.')
  }
  competitiveCurriculum(child)
  if (child.pending_mode === 'competitive') return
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
          refType: 'child',
          refId: child.id,
          now,
        })
      }
    }
  }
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
  if (child.mode === 'competitive') return false
  const competitive = competitiveCurriculum(child)
  const activated = await tx.query(
    `UPDATE child_profiles
        SET mode = 'competitive', pending_mode = NULL, curriculum_key = $2
      WHERE id = $1 AND mode = 'rec'`,
    [child.id, competitive.key],
  )
  if (!activated.rowCount) throw conflict('upgrade_not_requested', 'Competitive mode could not be activated.')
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
