import { z } from 'zod'

export const programModeSchema = z.enum(['rec', 'competitive'])
export const divisionSchema = z.enum(['boys', 'girls', 'all'])
export const stageSchema = z.enum(['learn', 'prac', 'comp'])
export const unsignedStageSchema = z.enum(['learn', 'prac'])
export const adultRoleSchema = z.enum(['parent', 'coach'])

export const pinSchema = z.string().regex(/^\d{4,12}$/, 'Use 4 to 12 digits.')
export const emailSchema = z.string().trim().toLowerCase().email().max(254)
export const usernameSchema = z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{2,23}$/, 'Use 3–24 lowercase letters, numbers, or underscores, starting with a letter.')
export const lastInitialSchema = z.string().trim().regex(/^\p{L}$/u, 'Use exactly one letter.')
export const displayNameSchema = z.string().trim().min(1).max(80)
export const avatarKeySchema = z.string().trim().regex(/^[a-z0-9-]{1,60}$/)
export const skillKeySchema = z.string().trim().regex(/^[a-z0-9@-]{1,140}$/)
export const uuidSchema = z.string().uuid()
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const [y, m, d] = value.split('-').map(Number)
  const parsed = new Date(`${value}T12:00:00Z`)
  return parsed.getUTCFullYear() === y && parsed.getUTCMonth() === m - 1 && parsed.getUTCDate() === d
}, 'Use a real calendar date.')

const passwordSchema = z.string().min(10, 'Use at least 10 characters.').max(200)

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  username: usernameSchema,
  firstName: displayNameSchema,
  lastInitial: lastInitialSchema,
  dob: isoDateSchema,
  roles: z.array(adultRoleSchema).min(1).max(2),
  pin: pinSchema.optional(),
})

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
})

export const adultUnlockSchema = z.object({
  pin: pinSchema,
})

export const setPinSchema = z.object({
  password: z.string().min(1).max(200),
  pin: pinSchema,
})

export const createChildSchema = z.object({
  firstName: displayNameSchema,
  lastInitial: lastInitialSchema,
  dob: isoDateSchema,
  mode: programModeSchema.default('rec'),
  division: divisionSchema,
  avatarKey: avatarKeySchema,
})

export const updateChildSchema = z.object({
  firstName: displayNameSchema.optional(),
  lastInitial: lastInitialSchema.optional(),
  avatarKey: avatarKeySchema.optional(),
})

export const createInvitationSchema = z.object({
  targetEmail: emailSchema.optional(),
})

export const redeemInvitationSchema = z.object({
  invitationToken: z.string().min(20).max(200),
})

export const confirmCoachSchema = z.object({
  accountId: uuidSchema,
})

export const setStageSchema = z.object({
  stage: unsignedStageSchema.nullable(),
  version: z.number().int().nonnegative().optional(),
})

export const signSkillSchema = z.object({
  pin: pinSchema,
  requestId: uuidSchema.optional(),
})

export const revokeSignSchema = z.object({
  pin: pinSchema,
  stage: unsignedStageSchema.nullable(),
  version: z.number().int().nonnegative().optional(),
})

export const createApprovalRequestSchema = z.object({
  skillKey: skillKeySchema,
  targetAccountId: uuidSchema,
})

export const decideApprovalSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  pin: pinSchema.optional(),
})

export const goalSchema = z.object({
  text: z.string().trim().min(1).max(200),
  version: z.number().int().nonnegative().optional(),
})

export const deleteGoalSchema = z.object({
  version: z.number().int().nonnegative().optional(),
})

export const noteSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  pin: pinSchema.optional(),
  mode: z.enum(['edit', 'replace']).default('edit'),
  version: z.number().int().nonnegative().optional(),
})

export const deleteNoteSchema = z.object({
  pin: pinSchema,
  version: z.number().int().nonnegative().optional(),
})

export const coachDescriptionSchema = z.object({
  description: z.string().trim().max(500).default(''),
})

export const coachCategorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  mode: programModeSchema.default('rec'),
})

export const coachCategoryUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  mode: programModeSchema.optional(),
})

export const coachGroupSchema = z.object({
  name: z.string().trim().min(1).max(60),
  mode: programModeSchema.optional(),
})

export const coachGroupUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  mode: programModeSchema.optional(),
  categoryId: uuidSchema.optional(),
})

export const rosterMembershipSchema = z.object({
  childId: uuidSchema,
})

export const groupInvitationCreateSchema = z.object({
  groupId: uuidSchema,
  targetChildId: uuidSchema.optional(),
  targetGuardianAccountId: uuidSchema.optional(),
}).refine(value => !value.targetGuardianAccountId || value.targetChildId, {
  message: 'A guardian target requires a child target.',
  path: ['targetGuardianAccountId'],
})

export const groupFocusSkillSchema = z.object({
  skillKey: skillKeySchema,
})

export const groupActionPreviewSchema = z.object({
  action: z.literal('set_stage'),
  skillKey: skillKeySchema,
  stage: unsignedStageSchema,
  childIds: z.array(uuidSchema).max(200).optional(),
})

export const groupActionApplySchema = z.object({
  action: z.literal('set_stage'),
  skillKey: skillKeySchema,
  stage: unsignedStageSchema,
  expected: z.array(z.object({
    childId: uuidSchema,
    version: z.number().int().nonnegative().nullable(),
  })).min(1).max(200).refine(items => new Set(items.map(item => item.childId)).size === items.length, 'Choose each gymnast once.'),
})

export const redeemGroupInvitationSchema = z.object({
  childId: uuidSchema,
  approveCompetitive: z.boolean().optional(),
  pin: pinSchema.optional(),
})

export const upgradeModeSchema = z.object({})

export const approveModeSchema = z.object({
  pin: pinSchema,
  requestId: uuidSchema,
})

export const downgradeModeSchema = z.object({
  pin: pinSchema,
  confirm: z.literal(true),
})

export const childSessionSchema = z.object({})

export const practiceInputSchema = z.object({
  practiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
    const date = new Date(`${value}T12:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }, 'Choose a valid practice date.'),
  skillKeys: z.array(skillKeySchema).min(1).max(100).refine(keys => new Set(keys).size === keys.length, 'Choose each skill once.'),
})
export const practiceCreateSchema = practiceInputSchema.extend({ submissionId: uuidSchema })
export const groupPracticeCreateSchema = practiceCreateSchema.extend({
  childIds: z.array(uuidSchema).min(1).max(200).refine(ids => new Set(ids).size === ids.length, 'Choose each gymnast once.'),
})
export type PracticeInput = z.infer<typeof practiceInputSchema>
export type PracticeSession = {
  id: string
  practiceDate: string
  recordedAt: string
  recorderRole: 'child' | 'guardian' | 'coach'
  groupName: string | null
  skills: Array<{ skillKey: string; curriculumKey: string }>
}
export type PracticeResult = { childId: string; status: 'recorded' | 'skipped'; reason?: string }
export type GroupPracticePreview = {
  members: Array<{ childId: string; firstName: string; lastInitial: string; eligible: boolean; reason: string | null }>
}
export type ChildActivityTarget =
  | { kind: 'skill' | 'note'; skillKey: string; curriculumKey: string }
  | { kind: 'practice'; sessionId: string }
  | { kind: 'profile' }
export type SkillActivity = {
  id: string
  type: string
  occurredAt: string
  skillKey: string | null
  target: ChildActivityTarget | null
  readAt: string | null
}
export type MySkill = {
  skillKey: string
  curriculumKey: string
  eventId: string
  updatedAt: string
  hasNote: boolean
  stageChanged: boolean
  lastPracticeDate: string | null
  focusGroups: string[]
}

export type ChildDashboardResponse = {
  child: {
    id: string
    displayCode: string
    firstName: string
    lastInitial: string
    dob?: string
    avatarKey: string
    mode: 'rec' | 'competitive'
    pendingMode: 'rec' | 'competitive' | null
    division: 'boys' | 'girls' | 'all'
    curriculumKey: string
    access: 'guardian' | 'coach' | 'child'
  }
  focus: {
    slot: number
    text: string
    version: number
    updatedAt: string
  } | null
  goals: Array<{
    slot: number
    text: string
    version: number
    updatedAt: string
  }>
  progress: {
    mode: 'rec' | 'competitive'
    pendingMode: 'rec' | 'competitive' | null
    division: 'boys' | 'girls' | 'all'
    curriculumKey: string
    entries: Array<{
      skillKey: string
      stage: 'learn' | 'prac' | 'comp'
      signedAt: string | null
      signedBy: { username: string | null } | null
      legacy: boolean
      sourceMode: 'rec' | 'competitive' | null
      version: number
      updatedAt: string
    }>
  }
  coaches: Array<{
    accountId: string
    username: string
    firstName: string
    lastInitial: string
    displayCode: string
  }>
  groups: Array<{
    id: string
    name: string
    categoryName: string
    mode: 'rec' | 'competitive'
    coach: {
      accountId: string
      firstName: string
      lastInitial: string
      displayCode: string
    }
  }>
  updates: Array<{
    id: string
    type: string
    childId: string
    refType: string
    refId: string
    createdAt: string
    readAt: string | null
  }>
  milestones: Array<{
    id: 'first_star_skill' | 'first_competitive_sign_off'
    title: string
    description: string
    earned: boolean
    sourceMode: 'rec' | 'competitive' | null
  }>
  milestoneRuleVersion: string
  mySkills: MySkill[]
}

export const importLegacySchema = z.object({
  backup: z.unknown(),
  dryRun: z.boolean().default(false),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type SignInInput = z.infer<typeof signInSchema>
export type CreateChildInput = z.infer<typeof createChildSchema>
export type ProgramMode = z.infer<typeof programModeSchema>
export type Division = z.infer<typeof divisionSchema>
export type Stage = z.infer<typeof stageSchema>
export type AdultRole = z.infer<typeof adultRoleSchema>
