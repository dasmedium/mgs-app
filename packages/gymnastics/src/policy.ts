import { allSkills, type Skill } from './data'
import { recSkills } from './rec'
import { statusKey, statusLevels, type Stage } from './core'

/**
 * Program mode and division are independent. A division selects a curriculum;
 * it is never inferred from a child's name, avatar, or gender identity.
 */
export type ProgramMode = 'rec' | 'competitive'
export type Division = 'boys' | 'girls' | 'all'

export type Curriculum = {
  key: string
  mode: ProgramMode
  division: Division
  program: string
  label: string
  status: 'published' | 'unavailable'
  note?: string
}

/**
 * Only reviewed content may be selected for a profile. Girls and all-gender
 * entries stay unavailable until their catalogs and rules are reviewed.
 */
export const curricula: Curriculum[] = [
  {
    key: 'competitive-boys-nga-2026.08',
    mode: 'competitive',
    division: 'boys',
    program: 'NGA Men',
    label: 'Competitive · Boys · NGA Men (Aug 2026)',
    status: 'published',
  },
  {
    key: 'rec-boys-nga-2026.08',
    mode: 'rec',
    division: 'boys',
    program: 'NGA Men (Rec)',
    label: 'Rec · Boys',
    status: 'published',
  },
  {
    key: 'competitive-girls-nga',
    mode: 'competitive',
    division: 'girls',
    program: 'NGA Women',
    label: 'Competitive · Girls',
    status: 'unavailable',
    note: 'The Women’s catalog and scoring rules have not been reviewed yet.',
  },
  {
    key: 'rec-girls-nga',
    mode: 'rec',
    division: 'girls',
    program: 'NGA Women (Rec)',
    label: 'Rec · Girls',
    status: 'unavailable',
    note: 'The Women’s Rec catalog has not been reviewed yet.',
  },
  {
    key: 'competitive-all-nga',
    mode: 'competitive',
    division: 'all',
    program: 'All Gender',
    label: 'Competitive · All Gender',
    status: 'unavailable',
    note: 'All-gender content requires an explicit, reviewed curriculum.',
  },
  {
    key: 'rec-all-nga',
    mode: 'rec',
    division: 'all',
    program: 'All Gender (Rec)',
    label: 'Rec · All Gender',
    status: 'unavailable',
    note: 'All-gender content requires an explicit, reviewed curriculum.',
  },
]

export const defaultCurriculumKey = 'rec-boys-nga-2026.08'

export function curriculumByKey(key: string) {
  return curricula.find(curriculum => curriculum.key === key)
}

export function curriculumFor(mode: ProgramMode, division: Division) {
  return curricula.find(curriculum => curriculum.mode === mode && curriculum.division === division)
}

export function publishedCurriculumFor(mode: ProgramMode, division: Division) {
  const curriculum = curriculumFor(mode, division)
  return curriculum?.status === 'published' ? curriculum : undefined
}

export const progressionLabels: Record<ProgramMode, Record<Stage, string>> = {
  competitive: { learn: 'Learning', prac: 'Practicing', comp: 'Competing' },
  rec: { learn: 'Introduced', prac: 'Learning', comp: 'Star Skill' },
}

export const stageLabels = (mode: ProgramMode) => progressionLabels[mode]

/** Only the signed stage needs an authorized adult and PIN. */
export const isSignedStage = (stage: Stage) => stage === 'comp'

/**
 * Rec removes NGA levels, so every skill has one progress entry. Competitive
 * keeps the existing level-specific entries for prescribed vaults.
 */
export function progressKey(mode: ProgramMode, skill: Skill, level = 0) {
  return mode === 'rec' ? skill.id : statusKey(skill, level)
}

export function progressLevels(mode: ProgramMode, skill: Skill) {
  return mode === 'rec' ? [0] : statusLevels(skill)
}

const keyCache = new Map<ProgramMode, Set<string>>()

export function validProgressKeys(mode: ProgramMode): Set<string> {
  const cached = keyCache.get(mode)
  if (cached) return cached
  const keys = new Set<string>()
  if (mode === 'rec') {
    for (const skill of recSkills) keys.add(skill.id)
  } else {
    for (const skill of allSkills) for (const level of progressLevels(mode, skill)) keys.add(progressKey(mode, skill, level))
  }
  keyCache.set(mode, keys)
  return keys
}

export function skillForProgressKey(key: string) {
  return allSkills.find(skill => key === skill.id || key.startsWith(`${skill.id}@`))
}

export function eventCatalogFor(mode: ProgramMode) {
  return mode === 'rec' ? 'rec' : 'competitive'
}
