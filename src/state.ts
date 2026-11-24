import { allSkills, type EventData, type Skill } from './data'

export type Mark = { d: string; i: string }
export type State = {
  name: string
  level: number
  marks: Record<string, Record<string, { ip?: Mark; cr?: Mark }>>
  text: Record<string, { n?: string; m?: string }>
  initials: string
}
export const storageKey = 'nga-mens-skills-v1'
export const emptyState = (): State => ({ name: '', level: 0, marks: {}, text: {}, initials: '' })
const validDate = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(`${d}T12:00:00`).valueOf()) && new Date(`${d}T12:00:00`).toISOString().slice(0, 10) === d
export function validateState(input: unknown): State {
  if (!input || typeof input !== 'object') throw new Error('This file is not a skills backup.')
  const s = input as Partial<State>
  if (typeof s.name !== 'string' || s.name.length > 200 || !Number.isInteger(s.level) || s.level! < 0 || s.level! > 10 || typeof s.initials !== 'string' || s.initials.length > 30 || !s.marks || typeof s.marks !== 'object' || Array.isArray(s.marks) || !s.text || typeof s.text !== 'object' || Array.isArray(s.text)) throw new Error('This file is not a valid skills backup.')
  const ids = new Set(allSkills.map(skill => skill.id))
  const marks: State['marks'] = {}
  for (const [id, levels] of Object.entries(s.marks)) {
    if (!ids.has(id) || !levels || typeof levels !== 'object' || Array.isArray(levels)) throw new Error('The backup contains an unknown skill or invalid sign-off.')
    marks[id] = {}
    for (const [level, rows] of Object.entries(levels)) {
      if (!/^(10|[1-9])$/.test(level) || !rows || typeof rows !== 'object' || Array.isArray(rows)) throw new Error('The backup contains an invalid level.')
      const entry = rows as Record<string, unknown>, result: { ip?: Mark; cr?: Mark } = {}
      for (const key of Object.keys(entry)) {
        if (key !== 'ip' && key !== 'cr') throw new Error('The backup contains an invalid sign-off row.')
        const mark = entry[key] as Mark
        if (!mark || !validDate(mark.d) || typeof mark.i !== 'string' || mark.i.length > 30) throw new Error('The backup contains an invalid date or initials.')
        result[key] = { d: mark.d, i: mark.i }
      }
      marks[id][level] = result
    }
  }
  const text: State['text'] = {}
  for (const [id, entry] of Object.entries(s.text)) {
    if (!ids.has(id) || !entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('The backup contains invalid skill text.')
    const { n, m } = entry as { n?: unknown; m?: unknown }
    if ((n !== undefined && (typeof n !== 'string' || n.length > 500)) || (m !== undefined && (typeof m !== 'string' || m.length > 500))) throw new Error('The backup contains invalid skill text.')
    text[id] = { n: n as string | undefined, m: m as string | undefined }
  }
  return { name: s.name, level: s.level!, initials: s.initials, marks, text }
}
export function loadState(): { state: State; error?: string } {
  try {
    const saved = localStorage.getItem(storageKey)
    return { state: saved ? validateState(JSON.parse(saved)) : emptyState() }
  } catch { return { state: emptyState(), error: 'Saved data could not be read. Nothing has been overwritten; restore a backup to recover it.' } }
}
export function status(state: State, skill: Skill, level: number): 'cr' | 'ip' | null {
  const row = state.marks[skill.id]?.[level]
  return row?.cr ? 'cr' : row?.ip ? 'ip' : null
}
export function progress(state: State, event: EventData, level: number) {
  if (!level) return { percent: 0, ready: 0, ip: 0, total: 0, description: 'Choose your level to see progress.' }
  const eligible = event.skills.filter(skill => !!skill.roles[level] && (event.id === 'vt' || level > 5 || (skill.roles[level].kind !== 'Super Skill' && !skill.alternative)))
  const generic = event.skills.find(skill => skill.name === 'Dismount (at least Super Skill value)')
  const alternatives = generic && level <= 5 ? event.skills.filter(skill => skill.alternative && !!skill.roles[level]) : []
  const effectiveStatus = (skill: Skill) => {
    const own = status(state, skill, level)
    if (skill !== generic) return own
    const matches = alternatives.map(alt => status(state, alt, level))
    return own === 'cr' || matches.includes('cr') ? 'cr' : own === 'ip' || matches.includes('ip') ? 'ip' : null
  }
  const ready = eligible.filter(skill => effectiveStatus(skill) === 'cr').length
  const ip = eligible.filter(skill => effectiveStatus(skill) === 'ip').length
  const total = event.id === 'vt' ? (level >= 4 && level <= 6 ? 2 : 1) : level >= 6 ? 6 : eligible.length
  const weighted = ready + ip * 0.5
  const percent = total ? Math.round(100 * Math.min(total, weighted) / total) : 0
  return { percent, ready, ip, total, description: event.id === 'vt'
    ? `${ready} competition-ready ${ready === 1 ? 'vault' : 'vaults'} · ${total} ${total === 1 ? 'vault' : 'different vaults'} needed`
    : level >= 6 ? `${ready} competition-ready skills (routine needs 6+)`
      : `${ready} of ${total} ${level <= 3 && event.id === 'ph' ? 'prescribed items' : 'required skills'} competition-ready` }
}
export function recentMarks(state: State) {
  return allSkills.flatMap(skill => Object.entries(state.marks[skill.id] ?? {}).flatMap(([level, row]) => row.cr ? [{ skill, level: +level, mark: row.cr }] : []))
    .sort((a, b) => b.mark.d.localeCompare(a.mark.d)).slice(0, 8)
}
