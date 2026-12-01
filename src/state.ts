import {
  allSkills,
  formatDate,
  highestStatus,
  isPrescribedVault,
  migrateMarks,
  stages,
  status,
  statusKey,
  statusLevels,
  statusValue,
  today,
  validDate,
  type LegacyMarks,
  type Mark,
  type Skill,
  type SkillStatus,
  type Stage,
} from '@mgs/gymnastics'

export type { Mark, SkillStatus, Stage }
export {
  formatDate,
  highestStatus,
  isPrescribedVault,
  migrateMarks,
  stages,
  status,
  statusKey,
  statusLevels,
  statusValue,
  today,
  validDate,
}

export type State = {
  name: string
  level: number
  dob: string
  meet: string
  status: Record<string, SkillStatus>
  text: Record<string, { n?: string; m?: string }>
  initials: string
  pin: string
  marks: LegacyMarks
}

/** Legacy browser storage. This format is read-only history once accounts exist. */
export type LegacyState = State

export const storageKey = 'gym-signoff-v1'
export const legacyStorageKey = 'nga-mens-skills-v1'

export const emptyState = (): State => ({ name: '', level: 0, dob: '', meet: '', status: {}, text: {}, initials: '', pin: '', marks: {} })

const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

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
  return allSkills.flatMap((skill: Skill) => statusLevels(skill).flatMap(level => {
    const mark = status(state, skill, level)
    return mark?.s === 'comp' ? [{ skill, level, mark }] : []
  })).sort((a, b) => b.mark.d.localeCompare(a.mark.d)).slice(0, 8)
}
