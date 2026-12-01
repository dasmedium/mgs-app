import { validProgressKeys } from '@mgs/gymnastics'

export const MILESTONE_RULE_VERSION = 'v1'

export type MilestoneId = 'first_star_skill' | 'first_competitive_sign_off'

export type VerifiedProgress = {
  skillKey: string
  stage: 'learn' | 'prac' | 'comp'
  signedBy: string | null
  signedAt: string | null
  legacy: boolean
  sourceMode: 'rec' | 'competitive' | null
}

export type MilestoneResult = {
  id: MilestoneId
  title: string
  description: string
  earned: boolean
  sourceMode: 'rec' | 'competitive' | null
}

function isVerified(entry: VerifiedProgress) {
  return entry.stage === 'comp' && !!entry.signedBy && !!entry.signedAt
}

export function evaluateMilestones(entries: VerifiedProgress[], mode: 'rec' | 'competitive'): MilestoneResult[] {
  const recKeys = validProgressKeys('rec')
  const competitiveKeys = validProgressKeys('competitive')
  const starSkill = entries.find(entry =>
    isVerified(entry) &&
    entry.sourceMode === 'rec' &&
    recKeys.has(entry.skillKey),
  )
  const competitiveSignOff = mode === 'competitive' && entries.find(entry =>
    isVerified(entry) &&
    !entry.legacy &&
    entry.sourceMode === 'competitive' &&
    competitiveKeys.has(entry.skillKey),
  )
  return [
    {
      id: 'first_star_skill',
      title: 'First Star Skill',
      description: 'Your first adult-approved Rec skill.',
      earned: !!starSkill,
      sourceMode: starSkill?.sourceMode ?? null,
    },
    {
      id: 'first_competitive_sign_off',
      title: 'First Competitive Sign-off',
      description: 'Your first active Competitive skill approval.',
      earned: !!competitiveSignOff,
      sourceMode: competitiveSignOff ? competitiveSignOff.sourceMode : null,
    },
  ]
}
