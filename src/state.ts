import { allSkills, type Skill } from './data'

export type Stage = 'learn' | 'prac' | 'comp'
export type SkillStatus = { s: Stage; d: string; i?: string }
export type Mark = { d: string; i: string; s?: string; from?: string | number }
export type State = {
  name: string
  level: number
  dob: string
  meet: string
  status: Record<string, SkillStatus>
  text: Record<string, { n?: string; m?: string }>
  initials: string
  pin: string
  marks: Record<string, Record<string, { ip?: Mark; cr?: Mark }>>
}
export const storageKey = 'gym-signoff-v1'
export const legacyStorageKey = 'nga-mens-skills-v1'
export const emptyState = (): State => ({ name: '', level: 0, dob: '', meet: '', status: {}, text: {}, initials: '', pin: '', marks: {} })
export const stages: Record<Stage, number> = { learn: 1, prac: 2, comp: 3 }
export const isPrescribedVault = (skill: Skill) => skill.eventId === 'vt' && Object.keys(skill.roles).some(l => +l <= 6)
export const statusKey = (skill: Skill, level: number) => isPrescribedVault(skill) ? `${skill.id}@${level}` : skill.id
export const status = (state: State, skill: Skill, level = 0) => state.status[statusKey(skill, level)]
export const statusValue = (mark?: SkillStatus) => mark ? stages[mark.s] / 3 : 0
export const statusLevels = (skill: Skill) => isPrescribedVault(skill) ? Object.keys(skill.roles).map(Number) : [0]
export const highestStatus = (state: State, skill: Skill) => statusLevels(skill)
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
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** Legacy marks are retained, but only this one-time migration ever reads them. */
export function migrateMarks(marks: State['marks']): State['status'] {
  const result: State['status'] = {}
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

export function validateState(input: unknown): State {
  if (!record(input)) throw new Error('This file is not a skills backup.')
  const s = input
  if (typeof s.name !== 'string' || s.name.length > 200 || !Number.isInteger(s.level) || (s.level as number) < 0 || (s.level as number) > 10 || typeof s.initials !== 'string' || s.initials.length > 30 || !record(s.marks) || !record(s.text)) throw new Error('This file is not a valid skills backup.')
  for (const field of ['dob', 'meet'] as const) {
    if (s[field] !== undefined && s[field] !== '' && !validDate(s[field])) throw new Error('The backup contains an invalid date.')
  }
  if (s.pin !== undefined && (typeof s.pin !== 'string' || (s.pin !== '' && !/^(?:[a-f0-9]{64}|d[0-9a-f]+)$/.test(s.pin)))) throw new Error('The backup contains an invalid PIN hash.')
  const ids = new Map(allSkills.map(skill => [skill.id, skill]))
  const marks: State['marks'] = {}
  for (const [id, levels] of Object.entries(s.marks)) {
    if (!ids.has(id) || !record(levels)) throw new Error('The backup contains an unknown skill or invalid sign-off.')
    marks[id] = {}
    for (const [level, rows] of Object.entries(levels)) {
      if (!/^(10|[1-9])$/.test(level) || !record(rows)) throw new Error('The backup contains an invalid level.')
      const result: { ip?: Mark; cr?: Mark } = {}
      for (const [key, mark] of Object.entries(rows)) {
        if (key !== 'ip' && key !== 'cr') throw new Error('The backup contains an invalid sign-off row.')
        if (!record(mark) || !validDate(mark.d) || (mark.i !== undefined && (typeof mark.i !== 'string' || mark.i.length > 30)) || (mark.s !== undefined && typeof mark.s !== 'string') || (mark.from !== undefined && typeof mark.from !== 'string' && typeof mark.from !== 'number')) throw new Error('The backup contains an invalid date or initials.')
        result[key] = { ...mark, d: mark.d, i: (mark.i as string | undefined) ?? '' } as Mark
      }
      marks[id][level] = result
    }
  }
  const text: State['text'] = {}
  for (const [id, entry] of Object.entries(s.text)) {
    if (!ids.has(id) || !record(entry)) throw new Error('The backup contains invalid skill text.')
    const { n, m } = entry
    if ((n !== undefined && (typeof n !== 'string' || n.length > 500)) || (m !== undefined && (typeof m !== 'string' || m.length > 500))) throw new Error('The backup contains invalid skill text.')
    text[id] = { ...(n !== undefined ? { n: n as string } : {}), ...(m !== undefined ? { m: m as string } : {}) }
  }
  const statuses: State['status'] = {}
  if (s.status !== undefined) {
    if (!record(s.status)) throw new Error('The backup contains invalid skill statuses.')
    for (const [key, entry] of Object.entries(s.status)) {
      const [id, level, extra] = key.split('@'), skill = ids.get(id)
      if (!skill || extra !== undefined || (isPrescribedVault(skill) ? !level || !/^(10|[1-9])$/.test(level) || !skill.roles[+level] : level !== undefined)) throw new Error('The backup contains an unknown skill or invalid status level.')
      if (!record(entry) || !['learn', 'prac', 'comp'].includes(entry.s as string) || !validDate(entry.d) || (entry.i !== undefined && (typeof entry.i !== 'string' || entry.i.length > 30))) throw new Error('The backup contains an invalid status, date or initials.')
      statuses[key] = { s: entry.s as Stage, d: entry.d, ...(entry.i !== undefined ? { i: entry.i as string } : {}) }
    }
  }
  return {
    name: s.name, level: s.level as number, initials: s.initials, marks, text,
    dob: (s.dob as string | undefined) ?? '', meet: (s.meet as string | undefined) ?? '',
    pin: (s.pin as string | undefined) ?? '', status: s.status === undefined ? migrateMarks(marks) : statuses,
  }
}
export function loadState(): { state: State; error?: string; needsSave?: boolean } {
  try {
    const current = localStorage.getItem(storageKey), saved = current ?? localStorage.getItem(legacyStorageKey)
    if (!saved) return { state: emptyState() }
    const parsed = JSON.parse(saved)
    return { state: validateState(parsed), needsSave: current === null || parsed.status === undefined }
  } catch { return { state: emptyState(), error: 'Saved data could not be read. Nothing has been overwritten; restore a backup to recover it.' } }
}

export function recentMarks(state: State) {
  return allSkills.flatMap(skill => statusLevels(skill).flatMap(level => {
    const mark = status(state, skill, level)
    return mark?.s === 'comp' ? [{ skill, level, mark }] : []
  })).sort((a, b) => b.mark.d.localeCompare(a.mark.d)).slice(0, 8)
}
