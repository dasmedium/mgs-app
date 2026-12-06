import type { PracticeInput, PracticeResult, PracticeSession } from '@mgs/contracts'
import { validProgressKeys } from '@mgs/gymnastics'
import type { SessionContext } from './auth'
import type { Queryable } from './db'
import { newId } from './ids'
import { AppError, conflict, notFound } from './errors'
import { sha256 } from './security'
import { childAccess } from './authorization'

export function validatePracticeDate(input: PracticeInput, now: Date) {
  if (input.practiceDate > now.toISOString().slice(0, 10)) {
    throw new AppError(422, 'future_practice', 'Practice cannot be logged in the future.')
  }
}

export async function practiceMembers(tx: Queryable, ctx: SessionContext, groupId: string, input: PracticeInput) {
  const owned = await tx.query<{ name: string; mode: string }>(
    `SELECT g.name, c.mode FROM coach_groups g JOIN coach_categories c ON c.id = g.category_id
     WHERE g.id = $1 AND c.coach_account_id = $2`, [groupId, ctx.account.id],
  )
  if (!owned.rows[0]) throw notFound('That group was not found.')
  if (owned.rows[0].mode !== 'competitive') throw conflict('competitive_practice_only', 'Practice sessions are available for Competitive groups.')
  const members = await tx.query<{ child_id: string; first_name: string; last_initial: string; mode: 'rec' | 'competitive'; curriculum_key: string }>(
    `SELECT cp.id AS child_id, cp.first_name, cp.last_initial, cp.mode, cp.curriculum_key
       FROM coach_group_members gm
       JOIN child_profiles cp ON cp.id = gm.child_id
       JOIN coach_links cl ON cl.child_id = cp.id AND cl.coach_account_id = $2
      WHERE gm.group_id = $1 AND cp.archived_at IS NULL AND cl.status = 'active' AND cl.revoked_at IS NULL
      ORDER BY cp.id`, [groupId, ctx.account.id],
  )
  return { name: owned.rows[0].name, members: members.rows.map(row => ({
    childId: row.child_id,
    firstName: row.first_name,
    lastInitial: row.last_initial,
    curriculumKey: row.curriculum_key,
    eligible: row.mode === 'competitive' && input.skillKeys.every(key => validProgressKeys(row.mode).has(key)),
    reason: row.mode !== 'competitive' ? 'competitive_not_active' : input.skillKeys.some(key => !validProgressKeys(row.mode).has(key)) ? 'unknown_skill' : null,
  })) }
}

export async function savePractice(
  tx: Queryable, ctx: SessionContext,
  input: PracticeInput & { submissionId: string },
  childIds: string[], now: string, group?: { id: string; name: string },
) {
  const recorder = ctx.childProfileId ? `child:${ctx.childProfileId}` : `adult:${ctx.account.id}`
  const submission = sha256(`${recorder}:${input.submissionId}`)
  const hash = sha256(JSON.stringify({ date: input.practiceDate, skills: [...input.skillKeys].sort(), children: [...childIds].sort(), group: group?.id ?? null }))
  const id = newId()
  // Claim and completion share a transaction. Concurrent retries wait on the
  // unique key, then read the completed record rather than logging twice.
  const claimed = await tx.query(
    `INSERT INTO practice_sessions
      (id, practice_date, recorder_account_id, recorder_child_id, recorder_role, source_group_id, source_group_name, submission_id, request_hash, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (submission_id) DO NOTHING RETURNING id`,
    [id, input.practiceDate, ctx.account.id, ctx.childProfileId, ctx.childProfileId ? 'child' : group ? 'coach' : 'guardian', group?.id ?? null, group?.name ?? null, submission, hash, now],
  )
  if (!claimed.rows.some(row => row.id === id)) {
    const previous = await tx.query<{ id: string; request_hash: string }>(`SELECT id, request_hash FROM practice_sessions WHERE submission_id = $1`, [submission])
    if (previous.rows[0]?.request_hash !== hash) throw conflict('submission_reuse', 'This submission was already used for different practice. Start a new entry.')
    const event = await tx.query<{ detail: string }>(`SELECT detail FROM practice_session_events WHERE session_id = $1 AND type = 'created'`, [previous.rows[0].id])
    return { sessionId: previous.rows[0].id, results: JSON.parse(event.rows[0].detail) as PracticeResult[] }
  }
  const results: PracticeResult[] = []
  for (const childId of [...childIds].sort()) {
    await tx.query(`SELECT id FROM child_profiles WHERE id = $1 FOR UPDATE`, [childId])
    if (group) {
      const member = await tx.query(`SELECT child_id FROM coach_group_members WHERE group_id = $1 AND child_id = $2 FOR UPDATE`, [group.id, childId])
      if (!member.rows.length) {
        results.push({ childId, status: 'skipped', reason: 'not_active_group_member' })
        continue
      }
    }
    let access
    try {
      access = await childAccess(tx, ctx, childId)
    } catch (error) {
      if (!group || !(error instanceof AppError) || error.status !== 404) throw error
      results.push({ childId, status: 'skipped', reason: 'not_active_group_member' })
      continue
    }
    if (group) {
      const link = await tx.query(`SELECT child_id FROM coach_links WHERE child_id = $1 AND coach_account_id = $2 AND status = 'active' AND revoked_at IS NULL FOR UPDATE`, [childId, ctx.account.id])
      if (!link.rows.length) {
        results.push({ childId, status: 'skipped', reason: 'not_active_group_member' })
        continue
      }
    }
    if (!group && access.coach && !access.guardian) {
      const link = await tx.query(`SELECT child_id FROM coach_links WHERE child_id = $1 AND coach_account_id = $2 AND status = 'active' AND revoked_at IS NULL FOR UPDATE`, [childId, ctx.account.id])
      if (!link.rows.length) throw notFound('That child profile was not found.')
    }
    const reason = access.child.mode !== 'competitive' ? 'competitive_not_active'
      : input.skillKeys.some(key => !validProgressKeys(access.child.mode).has(key)) ? 'unknown_skill' : null
    if (reason) {
      if (!group) throw new AppError(422, reason, 'Choose skills from this gymnast’s active Competitive curriculum.')
      results.push({ childId, status: 'skipped', reason })
      continue
    }
    if (!group && !ctx.childProfileId) {
      await tx.query(`UPDATE practice_sessions SET recorder_role = $2 WHERE id = $1`, [id, access.guardian ? 'guardian' : 'coach'])
    }
    await tx.query(`INSERT INTO practice_participants (session_id, child_id) VALUES ($1, $2)`, [id, childId])
    for (const key of input.skillKeys) {
      await tx.query(`INSERT INTO practice_entries (session_id, child_id, skill_key, curriculum_key) VALUES ($1, $2, $3, $4)`, [id, childId, key, access.child.curriculum_key])
    }
    results.push({ childId, status: 'recorded' })
  }
  await tx.query(
    `INSERT INTO practice_session_events (id, session_id, actor_account_id, actor_child_id, type, detail, occurred_at)
     VALUES ($1, $2, $3, $4, 'created', $5, $6)`,
    [newId(), id, ctx.account.id, ctx.childProfileId, JSON.stringify(results), now],
  )
  return { sessionId: id, results }
}

export async function practiceHistory(tx: Queryable, childId: string, offset = 0, sessionId?: string): Promise<PracticeSession[]> {
  const rows = await tx.query<{ id: string; practice_date: string; created_at: string; recorder_role: PracticeSession['recorderRole']; source_group_name: string | null }>(
    `SELECT s.id, s.practice_date, s.created_at, s.recorder_role, s.source_group_name
       FROM practice_sessions s JOIN practice_participants p ON p.session_id = s.id
      WHERE p.child_id = $1 AND ($2::text IS NULL OR s.id = $2)
      ORDER BY s.practice_date DESC, s.created_at DESC, s.id DESC LIMIT 21 OFFSET $3`,
    [childId, sessionId ?? null, offset],
  )
  return Promise.all(rows.rows.map(async row => {
    const skills = await tx.query<{ skill_key: string; curriculum_key: string }>(
      `SELECT skill_key, curriculum_key FROM practice_entries WHERE session_id = $1 AND child_id = $2 ORDER BY skill_key`, [row.id, childId],
    )
    return { id: row.id, practiceDate: row.practice_date, recordedAt: row.created_at, recorderRole: row.recorder_role, groupName: row.source_group_name,
      skills: skills.rows.map(skill => ({ skillKey: skill.skill_key, curriculumKey: skill.curriculum_key })) }
  }))
}
