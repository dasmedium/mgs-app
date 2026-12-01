import { allSkills, type Skill } from './data'

/**
 * This allowlist is the reviewed Rec catalog. It is deliberately explicit:
 * adding a competitive skill requires a curriculum review rather than merely
 * adding a low-level role to the NGA catalog.
 */
const reviewedRecSkillIds = [
  'fx-arabesque-hold', 'fx-headstand-hold', 'fx-forward-roll', 'fx-backward-roll',
  'fx-handstand-forward-roll', 'fx-back-extension-roll-to-prone', 'fx-cartwheel-step-in-backward',
  'fx-kick-handstand-1-2-turn', 'fx-cartwheel-step-out-forward', 'fx-roundoff-rebound',
  'fx-roundoff-back-handspring-rebound',
  'ph-1-4-circle-then-3-4-circle-showing-both-positions', 'ph-11-2-or-more-circles',
  'ph-finish-through-rear-support-and-dismount-from-rear-support', 'ph-31-2-or-more-circles',
  'sr-basic-swing', 'sr-muscle-up', 'sr-pull-up-hold', 'sr-swing-to-inverted-hang',
  'sr-l-hang-hold-2-seconds', 'sr-german-hang-drop', 'sr-salto-dismount-tuck-pike-or-straight',
  'vt-stretch-jump-underarm-reach-kick-handstand-flat-back-to-resi', 'vt-handspring-flat-back-to-resi',
  'vt-front-handspring-vault',
  'pb-upper-arm-tuck-hold', 'pb-upper-arm-swing', 'pb-support-swing', 'pb-tuck-hold',
  'pb-l-hold', 'pb-long-hang-tap-swing', 'pb-straddle-front-uprise', 'pb-kip-to-upper-arm-or-a-kip',
  'pb-dismount-at-least-super-skill-value',
  'hb-pull-up-hold', 'hb-two-tap-swings', 'hb-tap-swing-1-2-turn', 'hb-double-hand-hop',
  'hb-spotted-pullover', 'hb-cast-45-below-horizontal', 'hb-pullover', 'hb-back-hip-circle',
  'hb-dismount-at-least-super-skill-value',
] as const

export type RecSkill = Pick<Skill, 'id' | 'eventId' | 'name' | 'category' | 'number'>

const skillsById = new Map(allSkills.map(skill => [skill.id, skill]))

export const recSkills: RecSkill[] = reviewedRecSkillIds.map(id => {
  const skill = skillsById.get(id)
  if (!skill) throw new Error(`Missing reviewed Rec skill: ${id}`)
  return {
    id: skill.id,
    eventId: skill.eventId,
    name: skill.name.includes('at least Super Skill value') ? 'Dismount' : skill.name,
    category: skill.category.replace(/\s*\([^)]*\)/g, ''),
    number: skill.number,
  }
})
