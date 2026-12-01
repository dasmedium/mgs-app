import { allSkills, type Skill } from './data'

export type Stage = 'learn' | 'prac' | 'comp'
export type SkillStatus = { s: Stage; d: string; i?: string }
export type Mark = { d: string; i: string; s?: string; from?: string | number }
export type LegacyMarks = Record<string, Record<string, { ip?: Mark; cr?: Mark }>>
export type ProgressState = {
  status: Record<string, SkillStatus>
  text: Record<string, { n?: string; m?: string }>
  dob?: string
  meet?: string
  level?: number
}

export const stages: Record<Stage, number> = { learn: 1, prac: 2, comp: 3 }

export const isPrescribedVault = (skill: Skill) => skill.eventId === 'vt' && Object.keys(skill.roles).some(level => +level <= 6)

/** Competitive progress key. Levels only matter for prescribed vaults (1N–6N). */
export const statusKey = (skill: Skill, level: number) => isPrescribedVault(skill) ? `${skill.id}@${level}` : skill.id

export const status = (state: Pick<ProgressState, 'status'>, skill: Skill, level = 0) => state.status[statusKey(skill, level)]

export const statusValue = (mark?: SkillStatus) => mark ? stages[mark.s] / 3 : 0

export const statusLevels = (skill: Skill) => isPrescribedVault(skill) ? Object.keys(skill.roles).map(Number) : [0]

export const highestStatus = (state: Pick<ProgressState, 'status'>, skill: Skill) => statusLevels(skill)
  .map(level => status(state, skill, level)).filter((mark): mark is SkillStatus => !!mark)
  .sort((a, b) => stages[b.s] - stages[a.s] || b.d.localeCompare(a.d))[0]

export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function formatDate(d: string) {
  const [y, m, day] = d.split('-').map(Number)
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(y, m - 1, day))
}

export const validDate = (d: unknown): d is string => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const [y, m, day] = d.split('-').map(Number), parsed = new Date(`${d}T12:00:00Z`)
  return y >= 1900 && y <= 9999 && parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === day
}

/** Legacy marks are retained, but only this one-time migration ever reads them. */
export function migrateMarks(marks: LegacyMarks): Record<string, SkillStatus> {
  const result: Record<string, SkillStatus> = {}
  for (const skill of allSkills) {
    for (const [level, row] of Object.entries(marks[skill.id] ?? {})) {
      if (isPrescribedVault(skill) && !skill.roles[+level]) continue
      const candidate: SkillStatus | undefined = row.cr && row.cr.from === undefined
        ? { s: 'comp', d: row.cr.d, i: row.cr.i }
        : row.ip ? { s: row.ip.s === 'prac' ? 'prac' : 'learn', d: row.ip.d } : undefined
      if (!candidate) continue
      const key = statusKey(skill, +level), previous = result[key]
      if (!previous || stages[candidate.s] > stages[previous.s] || (candidate.s === previous.s && candidate.d > previous.d)) result[key] = candidate
    }
  }
  return result
}
