import { type EventData, type Skill } from './data'
import { status, statusValue, today, type ProgressState } from './core'

export const minAge = (level: number) => level + 4
export function eligibilityDate(dob: string, level: number) {
  const [year, month, day] = dob.split('-').map(Number), y = year + minAge(level)
  // A leap-day birthday reaches the required age on March 1 in a non-leap year.
  const date = new Date(y, month - 1, day)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export function ageEligibility(state: { dob: string; meet: string }, currentDate = today()) {
  const date = state.meet || currentDate
  if (!state.dob) return { age: null, max: 10, date }
  const [y, m, d] = state.dob.split('-').map(Number), [ry, rm, rd] = date.split('-').map(Number)
  const age = ry - y - (rm < m || (rm === m && rd < d) ? 1 : 0)
  return { age, max: Math.max(0, Math.min(10, age - 4)), date }
}

export type ChecklistItem = { label: string; value: number; skill?: Skill }
export type ChecklistGroup = { title: string; items: ChecklistItem[] }
export type Checklist = {
  level: number; groups: ChecklistGroup[]; items: ChecklistItem[]
  total: number; ready: number; practicing: number; percent: number; practicingPercent: number
}
const displayName = (state: Pick<ProgressState, 'text'>, skill: Skill) => state.text[skill.id]?.n?.trim() || skill.name
export const superSkillMax = (level: number) => Math.max(0, 10 - level)

/** A single checklist drives both level qualification and every progress display. */
export function checklist(state: ProgressState, event: EventData, level: number): Checklist {
  const value = (skill: Skill) => statusValue(status(state, skill, level))
  const ranked = (skills: Skill[]) => skills.filter(s => value(s) > 0).sort((a, b) => value(b) - value(a))
  const item = (skill: Skill): ChecklistItem => ({ label: displayName(state, skill), skill, value: value(skill) })
  const slots = (skills: Skill[], count: number, empty: (index: number) => string) => Array.from({ length: count }, (_, i) => skills[i] ? item(skills[i]) : { label: empty(i), value: 0 })
  const groups: ChecklistGroup[] = []
  if (event.id === 'vt') {
    const count = level >= 4 && level <= 6 ? 2 : 1
    // a/b chart variants are one vault, even when entered on two write-in cards.
    const seen = new Set<string>()
    const vaults = ranked(event.skills.filter(s => s.roles[level])).filter(skill => {
      const number = displayName(state, skill).match(/^(\d{3})[ab]?\b/i)?.[1] ?? skill.id
      if (seen.has(number)) return false
      seen.add(number)
      return true
    })
    groups.push({ title: count === 2 ? '2 different vaults' : '1 vault', items: slots(vaults, count, i => count === 2 ? `Vault ${i + 1}` : level >= 7 ? 'A vault from the chart' : 'A vault') })
  } else if (level >= 6) {
    let supers = 0
    const skills = ranked(event.skills.filter(s => s.roles[level])).filter(skill => {
      if (skill.roles[level].kind !== 'Super Skill') return true
      return ++supers <= superSkillMax(level)
    })
    groups.push({ title: `6 competing skills (4 element groups + 2–4 more · up to ${superSkillMax(level)} Super Skills)`, items: slots(skills, 6, i => `Skill ${i + 1}`) })
  } else {
    const prescribed = event.id === 'ph' && level <= 3
    const required = event.skills.filter(s => s.roles[level] && s.roles[level].kind !== 'Super Skill' && !s.alternative)
    const used = new Set(required.map(s => s.id)), kinds = new Set<string>(), requiredItems: ChecklistItem[] = []
    for (const skill of required) {
      if (skill.writeIn) {
        const kind = `${skill.category}:${skill.name}`
        if (kinds.has(kind)) continue
        kinds.add(kind)
        const candidates = event.skills.filter(s => (!used.has(s.id) && s.category === skill.category && s.roles[level]?.kind === 'Super Skill')
          || (s.writeIn && s.category === skill.category && s.name === skill.name))
        const chosen = ranked(candidates).find(s => !requiredItems.some(i => i.skill?.id === s.id))
        if (chosen) used.add(chosen.id)
        requiredItems.push({
          label: skill.name + (chosen && (!chosen.writeIn || state.text[chosen.id]?.n?.trim()) ? `: ${displayName(state, chosen)}` : ''),
          value: chosen ? value(chosen) : 0, skill: chosen,
        })
      } else if (skill.name === 'Dismount (at least Super Skill value)') {
        const chosen = ranked([skill, ...event.skills.filter(s => s.alternative && s.roles[level])])[0]
        if (chosen) used.add(chosen.id)
        requiredItems.push({ label: skill.name + (chosen && chosen !== skill ? `: ${chosen.name}` : ''), value: chosen ? value(chosen) : 0, skill: chosen ?? skill })
      } else requiredItems.push(item(skill))
    }
    groups.push({ title: prescribed ? 'Prescribed items' : 'Required skills', items: requiredItems })
    if (!prescribed) {
      const extras = ranked(event.skills.filter(s => !used.has(s.id) && Object.keys(s.roles).some(l => +l <= level)))
      groups.push({ title: 'Plus 2 more skills (routine needs 2–4 extra)', items: slots(extras, 2, i => `Extra skill ${i + 1}`) })
    }
  }
  const items = groups.flatMap(g => g.items), total = items.length
  const ready = items.filter(i => i.value === 1).length, practicing = items.filter(i => i.value >= 2 / 3).length
  return { level, groups, items, total, ready, practicing, percent: total ? Math.round(100 * ready / total) : 0, practicingPercent: total ? Math.round(100 * practicing / total) : 0 }
}

export function eventProgress(state: ProgressState, event: EventData, currentDate = today()) {
  const levels = Array.from({ length: 10 }, (_, i) => checklist(state, event, i + 1))
  const practicing = levels.filter(c => c.total > 0 && c.practicing === c.total).at(-1)?.level ?? 0
  const skillsReady = levels.filter(c => c.total > 0 && c.ready === c.total).at(-1)?.level ?? 0
  const eligible = ageEligibility({ dob: state.dob ?? '', meet: state.meet ?? '' }, currentDate)
  const competing = Math.min(skillsReady, eligible.max)
  const focus = practicing > competing ? practicing : practicing || competing ? Math.min(10, Math.max(practicing, competing) + 1) : state.level || 1
  return { levels, practicing, competing, skillsReady, eligible, focus, current: levels[focus - 1], top: practicing === 10 }
}
