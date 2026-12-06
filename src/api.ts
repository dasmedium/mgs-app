import type { ChildDashboardResponse, GroupPracticePreview, PracticeInput, PracticeResult, PracticeSession, SkillActivity } from '@mgs/contracts'
export type { PracticeSession, GroupPracticePreview, ChildActivityTarget, MySkill, SkillActivity } from '@mgs/contracts'

export type Account = {
  id: string
  email: string
  username: string
  firstName: string
  lastInitial: string
  dob: string
  displayCode: string
  roles: Array<'parent' | 'coach'>
}

export type ChildProfile = {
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

export type ProgressEntry = {
  skillKey: string
  stage: 'learn' | 'prac' | 'comp'
  signedAt: string | null
  signedBy: { username: string | null } | null
  legacy: boolean
  sourceMode: 'rec' | 'competitive' | null
  version: number
  updatedAt: string
}

export type GoalEntry = {
  slot: number
  text: string
  version: number
  updatedAt: string
}

export type NoteEntry = {
  skillKey: string
  body: string
  legacy: boolean
  sourceMode: 'rec' | 'competitive' | null
  author: { username: string; avatarKey: string }
  lastEditedBy: { username: string; avatarKey: string } | null
  createdAt: string
  updatedAt: string
  version: number
  canEdit: boolean
  canDelete: boolean
}

export type InboxItem = {
  id: string
  type: string
  childId: string
  child: { firstName: string; lastInitial: string }
  refType: string
  refId: string
  createdAt: string
  readAt: string | null
  resolved: boolean
  requestStatus?: 'pending' | 'approved' | 'withdrawn'
  group?: {
    name: string
    mode: 'rec' | 'competitive'
    coach: { accountId: string; firstName: string; lastInitial: string; displayCode: string }
  }
}

export type CoachLink = {
  accountId: string
  username: string
  firstName: string
  lastInitial: string
  displayCode: string
  status: 'pending' | 'active'
  linkedAt: string
}

export type InvitationPreview = {
  child: { firstName: string; lastInitial: string; mode: 'rec' | 'competitive'; division: 'boys' | 'girls' | 'all' }
  expiresAt: string
  targeted: boolean
  canRedeem: boolean
}

export type CreatedInvitation = {
  id: string
  token: string
  deepLink: string
  expiresAt: string
  targeted: boolean
}

export type CoachRosterChild = {
  id: string
  firstName: string
  lastInitial: string
  displayCode: string
  avatarKey: string
}

export type CoachRosterGroup = {
  id: string
  categoryId?: string
  name: string
  mode: 'rec' | 'competitive'
  children: CoachRosterChild[]
  focusSkills: string[]
}

export type CoachRosterCategory = {
  id: string
  name: string
  isDefault: boolean
  mode: 'rec' | 'competitive'
  groups: CoachRosterGroup[]
}

export type CoachRoster = {
  categories: CoachRosterCategory[]
}

export type CoachGroupInvitation = {
  id: string
  groupId: string
  groupName: string
  groupMode: 'rec' | 'competitive'
  categoryName: string
  createdAt: string
  expiresAt: string
  redeemedAt: string | null
  status: 'active' | 'redeemed' | 'revoked' | 'expired'
}

export type CreatedGroupInvitation = {
  id: string
  token: string
  joinLink: string
  qrSvg: string
  expiresAt: string
  group: { id: string; name: string; mode: 'rec' | 'competitive'; categoryName: string }
  coach: { firstName: string; lastInitial: string; displayCode: string }
  targeted: boolean
  targetChildId: string | null
}

export type GroupInvitationPreview = {
  group: { id: string; name: string; mode: 'rec' | 'competitive'; categoryName: string }
  coach: { firstName: string; lastInitial: string; displayCode: string }
  expiresAt: string
  canRedeem: boolean
}

type ErrorPayload = { error?: { code?: string; message?: string } }

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const tokenKey = 'mgs-api-session-v1'
const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export function apiToken() {
  return sessionStorage.getItem(tokenKey) ?? localStorage.getItem(tokenKey)
}

function saveToken(token: string) {
  sessionStorage.setItem(tokenKey, token)
  localStorage.removeItem(tokenKey)
}

export function clearApiToken() {
  sessionStorage.removeItem(tokenKey)
  localStorage.removeItem(tokenKey)
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body !== undefined) headers.set('Content-Type', 'application/json')
  const token = apiToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    cache: 'no-store',
    headers,
    credentials: 'include',
  })
  const text = await response.text()
  let payload: unknown
  try { payload = text ? JSON.parse(text) : undefined } catch { payload = undefined }
  if (!response.ok) {
    const error = (payload ?? {}) as ErrorPayload
    throw new ApiError(response.status, error.error?.message ?? `Request failed (${response.status}).`, error.error?.code)
  }
  return payload as T
}

export async function me() {
  return request<{
    account: Account
    hasPin: boolean
    session: { childProfileId: string | null }
    child?: ChildProfile
  }>('/v1/me')
}

export async function signIn(email: string, password: string) {
  const result = await request<{ token: string; account: Account }>('/v1/auth/sign-in', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  saveToken(result.token)
  return result
}

export async function adultUnlock(pin: string) {
  const result = await request<{ token: string; expiresAt: string; account: Account }>('/v1/auth/adult-unlock', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  })
  saveToken(result.token)
  return result
}

export async function register(input: {
  email: string
  password: string
  username: string
  firstName: string
  lastInitial: string
  dob: string
  roles: Array<'parent' | 'coach'>
  pin?: string
}) {
  const result = await request<{ token: string; account: Account }>('/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  saveToken(result.token)
  return result
}

export async function signOut() {
  const token = apiToken()
  try { await request('/v1/auth/sign-out', { method: 'POST' }) } finally {
    if (apiToken() === token) clearApiToken()
  }
}

export async function setAccountPin(password: string, pin: string) {
  return request<{ hasPin: boolean }>('/v1/me/pin', {
    method: 'PUT',
    body: JSON.stringify({ password, pin }),
  })
}

export async function children() {
  return request<{ children: ChildProfile[] }>('/v1/children')
}

export async function coachChildren() {
  return request<{ children: ChildProfile[] }>('/v1/coach/children')
}

export async function createChild(input: {
  firstName: string
  lastInitial: string
  dob: string
  division: 'boys' | 'girls' | 'all'
  avatarKey: string
}) {
  return request<{ child: ChildProfile }>('/v1/children', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function startChildSession(childId: string) {
  const result = await request<{ token: string; expiresAt: string; child: ChildProfile }>(
    `/v1/children/${encodeURIComponent(childId)}/session`,
    { method: 'POST' },
  )
  saveToken(result.token)
  return result
}

export async function progress(childId: string) {
  return request<{
    mode: 'rec' | 'competitive'
    pendingMode: 'rec' | 'competitive' | null
    entries: ProgressEntry[]
  }>(`/v1/children/${encodeURIComponent(childId)}/progress`)
}

export async function childDashboard(childId: string) {
  return request<ChildDashboardResponse>(`/v1/children/${encodeURIComponent(childId)}/dashboard`)
}

export async function goals(childId: string) {
  return request<{ goals: GoalEntry[] }>(`/v1/children/${encodeURIComponent(childId)}/goals`)
}

export async function saveGoal(childId: string, slot: number, text: string, version?: number) {
  return request<{ goal: GoalEntry }>(`/v1/children/${encodeURIComponent(childId)}/goals/${slot}`, {
    method: 'PUT',
    body: JSON.stringify({ text, ...(version === undefined ? {} : { version }) }),
  })
}

export async function deleteGoal(childId: string, slot: number, version?: number) {
  return request<{ deleted: boolean }>(`/v1/children/${encodeURIComponent(childId)}/goals/${slot}`, {
    method: 'DELETE',
    body: JSON.stringify(version === undefined ? {} : { version }),
  })
}

export async function notes(childId: string) {
  return request<{ notes: NoteEntry[] }>(`/v1/children/${encodeURIComponent(childId)}/notes`)
}

export async function saveNote(childId: string, skillKey: string, body: string, options: {
  pin?: string
  version?: number
  mode?: 'edit' | 'replace'
} = {}) {
  return request<{ note: NoteEntry }>(
    `/v1/children/${encodeURIComponent(childId)}/skills/${encodeURIComponent(skillKey)}/note`,
    {
      method: 'PUT',
      body: JSON.stringify({
        body,
        ...(options.pin ? { pin: options.pin } : {}),
        ...(options.version === undefined ? {} : { version: options.version }),
        ...(options.mode ? { mode: options.mode } : {}),
      }),
    },
  )
}

export async function deleteNote(childId: string, skillKey: string, pin: string, version?: number) {
  return request<{ deleted: boolean }>(
    `/v1/children/${encodeURIComponent(childId)}/skills/${encodeURIComponent(skillKey)}/note`,
    {
      method: 'DELETE',
      body: JSON.stringify({ pin, ...(version === undefined ? {} : { version }) }),
    },
  )
}

export async function inbox() {
  return request<{ items: InboxItem[]; unread: number }>('/v1/inbox')
}

export async function markInboxRead(id: string) {
  return request<{ read: boolean }>(`/v1/inbox/${encodeURIComponent(id)}/read`, { method: 'POST' })
}

export async function markAllInboxRead() {
  return request<{ read: boolean }>('/v1/inbox/read-all', { method: 'POST' })
}

export async function setProgress(childId: string, skillKey: string, stage: 'learn' | 'prac' | null, version?: number) {
  return request<{ entry: ProgressEntry | null }>(
    `/v1/children/${encodeURIComponent(childId)}/progress/${encodeURIComponent(skillKey)}`,
    { method: 'PUT', body: JSON.stringify({ stage, ...(version === undefined ? {} : { version }) }) },
  )
}

export async function signSkill(childId: string, skillKey: string, pin: string) {
  return request<{ entry: ProgressEntry }>(
    `/v1/children/${encodeURIComponent(childId)}/skills/${encodeURIComponent(skillKey)}/sign`,
    { method: 'POST', body: JSON.stringify({ pin }) },
  )
}

export async function revokeSkill(childId: string, skillKey: string, pin: string, stage: 'learn' | 'prac' | null, version?: number) {
  return request<{ entry: ProgressEntry | null }>(
    `/v1/children/${encodeURIComponent(childId)}/skills/${encodeURIComponent(skillKey)}/revoke`,
    { method: 'POST', body: JSON.stringify({ pin, stage, ...(version === undefined ? {} : { version }) }) },
  )
}

export async function createInvitation(childId: string, targetEmail?: string) {
  return request<{ invitation: CreatedInvitation }>(`/v1/children/${encodeURIComponent(childId)}/invitations`, {
    method: 'POST',
    body: JSON.stringify(targetEmail ? { targetEmail } : {}),
  })
}

export async function invitationPreview(token: string) {
  return request<{ invitation: InvitationPreview }>(`/v1/invitations/${encodeURIComponent(token)}`)
}

export async function redeemInvitation(token: string) {
  return request<{ status: 'pending' | 'active' }>(`/v1/invitations/${encodeURIComponent(token)}/redeem`, {
    method: 'POST',
  })
}

export async function coaches(childId: string) {
  return request<{ coaches: CoachLink[] }>(`/v1/children/${encodeURIComponent(childId)}/coaches`)
}

export async function confirmCoach(childId: string, accountId: string) {
  return request<{ status: 'active' }>(
    `/v1/children/${encodeURIComponent(childId)}/coaches/${encodeURIComponent(accountId)}/confirm`,
    { method: 'POST', body: JSON.stringify({ accountId }) },
  )
}

export async function revokeCoach(childId: string, accountId: string) {
  return request<{ status: 'revoked' }>(
    `/v1/children/${encodeURIComponent(childId)}/coaches/${encodeURIComponent(accountId)}`,
    { method: 'DELETE' },
  )
}

export async function coachRoster() {
  return request<CoachRoster>('/v1/coach/roster')
}

export async function createCoachGroup(categoryId: string, name: string) {
  return request<{ group: { id: string; name: string; mode: 'rec' | 'competitive'; children: CoachRosterChild[] } }>(
    `/v1/coach/categories/${encodeURIComponent(categoryId)}/groups`,
    { method: 'POST', body: JSON.stringify({ name }) },
  )
}

export async function addGroupMember(groupId: string, childId: string) {
  return request<{ added: boolean }>(`/v1/coach/groups/${encodeURIComponent(groupId)}/children`, {
    method: 'POST',
    body: JSON.stringify({ childId }),
  })
}

export async function removeGroupMember(groupId: string, childId: string) {
  return request<{ removed: boolean }>(
    `/v1/coach/groups/${encodeURIComponent(groupId)}/children/${encodeURIComponent(childId)}`,
    { method: 'DELETE' },
  )
}

export async function addGroupFocusSkill(groupId: string, skillKey: string) {
  return request<{ focusSkill: { skillKey: string } }>(
    `/v1/coach/groups/${encodeURIComponent(groupId)}/focus-skills`,
    { method: 'POST', body: JSON.stringify({ skillKey }) },
  )
}

export async function removeGroupFocusSkill(groupId: string, skillKey: string) {
  return request<{ removed: boolean }>(
    `/v1/coach/groups/${encodeURIComponent(groupId)}/focus-skills/${encodeURIComponent(skillKey)}`,
    { method: 'DELETE' },
  )
}

export type GroupActionMember = {
  childId: string
  child: { firstName: string; lastInitial: string }
  currentStage: 'learn' | 'prac' | 'comp' | null
  currentVersion: number | null
  eligible: boolean
  reason: string | null
}

export type GroupActionPreview = {
  action: 'set_stage'
  skillKey: string
  stage: 'learn' | 'prac'
  members: GroupActionMember[]
}

export async function previewGroupAction(groupId: string, skillKey: string, stage: 'learn' | 'prac') {
  return request<{ preview: GroupActionPreview }>(
    `/v1/coach/groups/${encodeURIComponent(groupId)}/actions/preview`,
    { method: 'POST', body: JSON.stringify({ action: 'set_stage', skillKey, stage }) },
  )
}

export async function applyGroupAction(groupId: string, skillKey: string, stage: 'learn' | 'prac', expected: Array<{ childId: string; version: number | null }>) {
  return request<{
    auditId: string
    results: Array<{ childId: string; status: 'applied' | 'skipped' | 'conflict'; reason?: string; version?: number }>
  }>(
    `/v1/coach/groups/${encodeURIComponent(groupId)}/actions`,
    { method: 'POST', body: JSON.stringify({ action: 'set_stage', skillKey, stage, expected }) },
  )
}

export async function updateCoachGroupDetails(groupId: string, name: string, categoryId: string) {
  return request<{ group: { id: string; name: string; mode: 'rec' | 'competitive'; categoryId: string } }>(
    `/v1/coach/groups/${encodeURIComponent(groupId)}`,
    { method: 'PATCH', body: JSON.stringify({ name, categoryId }) },
  )
}

export async function createCoachCategory(name: string, mode: 'rec' | 'competitive') {
  return request<{ category: CoachRosterCategory }>('/v1/coach/categories', {
    method: 'POST',
    body: JSON.stringify({ name, mode }),
  })
}

export async function updateCoachCategory(categoryId: string, name: string, mode?: 'rec' | 'competitive') {
  return request<{ category: CoachRosterCategory }>(`/v1/coach/categories/${encodeURIComponent(categoryId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name, mode }),
  })
}

export async function deleteCoachCategory(categoryId: string) {
  return request<{ deleted: boolean }>(`/v1/coach/categories/${encodeURIComponent(categoryId)}`, { method: 'DELETE' })
}

export async function deleteCoachGroup(groupId: string) {
  return request<{ deleted: boolean }>(`/v1/coach/groups/${encodeURIComponent(groupId)}`, { method: 'DELETE' })
}

export async function groupInvitations() {
  return request<{ invitations: CoachGroupInvitation[] }>('/v1/coach/group-invitations')
}

export async function createGroupInvitation(groupId: string, targetChildId?: string) {
  return request<{ invitation: CreatedGroupInvitation }>(
    `/v1/coach/groups/${encodeURIComponent(groupId)}/invitations`,
    { method: 'POST', body: JSON.stringify({ groupId, ...(targetChildId ? { targetChildId } : {}) }) },
  )
}

export async function revokeGroupInvitation(id: string) {
  return request<{ status: 'revoked' }>(
    `/v1/coach/group-invitations/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  )
}

export async function groupInvitationPreview(token: string) {
  return request<{ invitation: GroupInvitationPreview }>(`/v1/group-invitations/${encodeURIComponent(token)}`)
}

export async function redeemGroupInvitation(token: string, childId: string, options: { approveCompetitive?: boolean; pin?: string } = {}) {
  return request<{
    status: 'active'
    childMode: 'rec' | 'competitive'
    modeActivated: boolean
    group: { id: string; name: string; mode: 'rec' | 'competitive'; categoryName: string }
  }>(
    `/v1/group-invitations/${encodeURIComponent(token)}/redeem`,
    { method: 'POST', body: JSON.stringify({ childId, ...options }) },
  )
}

export async function requestModeUpgrade(childId: string) {
  return request<{ child: ChildProfile; request: ModeRequest | null }>(`/v1/children/${encodeURIComponent(childId)}/mode-upgrade`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export type ModeRequest = { id: string; createdAt: string; version: number; canWithdraw: boolean }
export function modeRequest(childId: string) {
  return request<{ request: ModeRequest | null }>(`/v1/children/${encodeURIComponent(childId)}/mode-upgrade`)
}
export function withdrawModeRequest(childId: string, requestId: string) {
  return request(`/v1/children/${encodeURIComponent(childId)}/mode-upgrade/${encodeURIComponent(requestId)}`, { method: 'DELETE' })
}

export async function approveModeUpgrade(childId: string, pin: string, requestId: string) {
  return request<{ child: ChildProfile }>(`/v1/children/${encodeURIComponent(childId)}/mode-upgrade/approve`, {
    method: 'POST',
    body: JSON.stringify({ pin, requestId }),
  })
}

export function logPractice(childId: string, input: PracticeInput & { submissionId: string }) {
  return request<{ sessionId: string; results: PracticeResult[] }>(`/v1/children/${encodeURIComponent(childId)}/practice-sessions`, { method: 'POST', body: JSON.stringify(input) })
}
export function practiceSessions(childId: string, offset = 0) {
  return request<{ sessions: PracticeSession[]; nextOffset: number | null }>(`/v1/children/${encodeURIComponent(childId)}/practice-sessions?offset=${offset}`)
}
export function practiceSession(childId: string, sessionId: string) {
  return request<{ session: PracticeSession }>(`/v1/children/${encodeURIComponent(childId)}/practice-sessions/${encodeURIComponent(sessionId)}`)
}
export function previewGroupPractice(groupId: string, input: PracticeInput) {
  return request<{ preview: GroupPracticePreview }>(`/v1/coach/groups/${encodeURIComponent(groupId)}/practice-sessions/preview`, { method: 'POST', body: JSON.stringify(input) })
}
export function logGroupPractice(groupId: string, input: PracticeInput & { submissionId: string; childIds: string[] }) {
  return request<{ sessionId: string; results: PracticeResult[] }>(`/v1/coach/groups/${encodeURIComponent(groupId)}/practice-sessions`, { method: 'POST', body: JSON.stringify(input) })
}
export function childActivity(childId: string, offset = 0) {
  return request<{ items: SkillActivity[]; nextOffset: number | null }>(`/v1/children/${encodeURIComponent(childId)}/activity?offset=${offset}`)
}

export async function downgradeMode(childId: string, pin: string) {
  return request<{ child: ChildProfile }>(`/v1/children/${encodeURIComponent(childId)}/mode-downgrade`, {
    method: 'POST',
    body: JSON.stringify({ pin, confirm: true }),
  })
}
