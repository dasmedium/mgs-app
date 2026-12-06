import type { MySkill, SkillActivity } from '@mgs/contracts'
import { skillForProgressKey, validProgressKeys } from '@mgs/gymnastics'
import type { ChildRow } from './authorization'
import type { Queryable } from './db'

const cutoffFor = (now: Date) => new Date(now.getTime() - 30 * 86400_000).toISOString()

export async function mySkills(tx: Queryable, child: ChildRow, now: Date): Promise<MySkill[]> {
  const cutoff = cutoffFor(now)
  const [progress, notes, practices, focus] = await Promise.all([
    tx.query<{ skill_key: string; updated_at: string }>(
      `SELECT skill_key, MAX(occurred_at) AS updated_at FROM progress_events
       WHERE child_id = $1 AND occurred_at >= $2 AND COALESCE(from_stage, '') <> COALESCE(to_stage, '')
       GROUP BY skill_key`, [child.id, cutoff],
    ),
    tx.query<{ skill_key: string; updated_at: string }>(
      `SELECT skill_key, updated_at FROM skill_notes WHERE child_id = $1 AND updated_at >= $2`, [child.id, cutoff],
    ),
    tx.query<{ skill_key: string; updated_at: string }>(
      `SELECT e.skill_key, MAX(s.practice_date) AS updated_at FROM practice_entries e
       JOIN practice_sessions s ON s.id = e.session_id
       WHERE e.child_id = $1 AND e.curriculum_key = $2 AND s.practice_date >= $3 GROUP BY e.skill_key`,
      [child.id, child.curriculum_key, cutoff.slice(0, 10)],
    ),
    tx.query<{ skill_key: string; name: string; created_at: string }>(
      `SELECT f.skill_key, g.name, f.created_at FROM coach_group_focus_skills f
       JOIN coach_groups g ON g.id = f.group_id
       JOIN coach_categories c ON c.id = g.category_id
       JOIN coach_group_members gm ON gm.group_id = g.id
       JOIN coach_links cl ON cl.child_id = gm.child_id AND cl.coach_account_id = c.coach_account_id
       WHERE gm.child_id = $1 AND c.mode = $2 AND cl.status = 'active' AND cl.revoked_at IS NULL`,
      [child.id, child.mode],
    ),
  ])
  const skills = new Map<string, MySkill>()
  const get = (key: string, date: string) => {
    const skill = skillForProgressKey(key)
    if (!skill || !validProgressKeys(child.mode).has(key)) return null
    let item = skills.get(key)
    if (!item) {
      item = { skillKey: key, curriculumKey: child.curriculum_key, eventId: skill.eventId, updatedAt: date,
        hasNote: false, stageChanged: false, lastPracticeDate: null, focusGroups: [] }
      skills.set(key, item)
    }
    if (date > item.updatedAt) item.updatedAt = date
    return item
  }
  for (const row of progress.rows) { const item = get(row.skill_key, row.updated_at); if (item) item.stageChanged = true }
  for (const row of notes.rows) { const item = get(row.skill_key, row.updated_at); if (item) item.hasNote = true }
  for (const row of practices.rows) { const item = get(row.skill_key, row.updated_at); if (item) item.lastPracticeDate = row.updated_at }
  for (const row of focus.rows) { const item = get(row.skill_key, row.created_at); if (item) item.focusGroups.push(row.name) }
  return [...skills.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.skillKey.localeCompare(b.skillKey))
}

export async function skillActivity(tx: Queryable, child: ChildRow, now: Date, offset: number) {
  const cutoff = cutoffFor(now)
  const limit = offset + 21
  const [progress, notifications, practices, focuses] = await Promise.all([
    tx.query<{ id: string; skill_key: string; to_stage: string | null; method: string; occurred_at: string }>(
      `SELECT id, skill_key, to_stage, method, occurred_at FROM progress_events
       WHERE child_id = $1 AND occurred_at >= $2 AND COALESCE(from_stage, '') <> COALESCE(to_stage, '')
       ORDER BY occurred_at DESC, id DESC LIMIT $3`, [child.id, cutoff, limit],
    ),
    tx.query<{ id: string; type: string; ref_type: string; ref_id: string; created_at: string; read_at: string | null }>(
      `SELECT id, type, ref_type, ref_id, created_at, read_at FROM inbox_items
       WHERE child_recipient_id = $1 AND created_at >= $2
       AND type NOT IN ('skill_signed', 'star_skill_signed', 'skill_revoked')
       ORDER BY created_at DESC, id DESC LIMIT $3`, [child.id, cutoff, limit],
    ),
    tx.query<{ id: string; practice_date: string }>(
      `SELECT s.id, s.practice_date FROM practice_sessions s
       JOIN practice_participants p ON p.session_id = s.id
       WHERE p.child_id = $1 AND s.practice_date >= $2
       ORDER BY s.practice_date DESC, s.id DESC LIMIT $3`, [child.id, cutoff.slice(0, 10), limit],
    ),
    tx.query<{ group_id: string; skill_key: string; created_at: string }>(
      `SELECT f.group_id, f.skill_key, f.created_at FROM coach_group_focus_skills f
       JOIN coach_groups g ON g.id = f.group_id JOIN coach_categories c ON c.id = g.category_id
       JOIN coach_group_members gm ON gm.group_id = g.id
       JOIN coach_links cl ON cl.child_id = gm.child_id AND cl.coach_account_id = c.coach_account_id
       WHERE gm.child_id = $1 AND c.mode = $2 AND cl.status = 'active' AND cl.revoked_at IS NULL AND f.created_at >= $3
       ORDER BY f.created_at DESC, f.group_id DESC, f.skill_key DESC LIMIT $4`, [child.id, child.mode, cutoff, limit],
    ),
  ])
  const target = (key: string, note = false): SkillActivity['target'] => validProgressKeys(child.mode).has(key)
    ? { kind: note ? 'note' : 'skill', skillKey: key, curriculumKey: child.curriculum_key } : null
  const items: SkillActivity[] = [
    ...progress.rows.map(row => ({ id: `progress:${row.id}`, type: row.method === 'revoke' ? 'skill_revoked' : row.to_stage === 'comp' ? 'skill_signed' : row.to_stage === null ? 'stage_cleared' : `stage_${row.to_stage}`,
      occurredAt: row.occurred_at, skillKey: row.skill_key, target: target(row.skill_key), readAt: null })),
    ...notifications.rows.map(row => ({ id: `inbox:${row.id}`, type: row.type, occurredAt: row.created_at,
      skillKey: row.ref_type === 'skill' ? row.ref_id : null, target: row.ref_type === 'skill' ? target(row.ref_id, row.type === 'skill_note') : null, readAt: row.read_at })),
    ...practices.rows.map(row => ({ id: `practice:${row.id}`, type: 'practice_logged', occurredAt: `${row.practice_date}T12:00:00.000Z`,
      skillKey: null, target: { kind: 'practice' as const, sessionId: row.id }, readAt: null })),
    ...focuses.rows.map(row => ({ id: `focus:${row.group_id}:${row.skill_key}`, type: 'group_focus', occurredAt: row.created_at,
      skillKey: row.skill_key, target: target(row.skill_key), readAt: null })),
  ]
  items.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.id.localeCompare(a.id))
  return { items: items.slice(offset, offset + 20), nextOffset: items.length > offset + 20 ? offset + 20 : null }
}
