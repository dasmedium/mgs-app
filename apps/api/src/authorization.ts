import type { Db, Queryable } from './db'
import type { SessionContext } from './auth'
import { isAdultSession } from './auth'
import { AppError, notFound, forbidden } from './errors'
import { ageYears, newId } from './ids'
import { PIN_LOCK_MS, PIN_MAX_ATTEMPTS, verifySecret } from './security'
import { today } from '@mgs/gymnastics'
import type { Deps } from './auth'
import type { Curriculum } from '@mgs/gymnastics'
import { curriculumByKey } from '@mgs/gymnastics'

export type ChildRow = {
  id: string
  owner_account_id: string
  first_name: string
  last_initial: string
  dob: string
  display_code: string
  avatar_key: string
  mode: 'rec' | 'competitive'
  pending_mode: 'rec' | 'competitive' | null
  division: 'boys' | 'girls' | 'all'
  curriculum_key: string
  created_at: string
  archived_at: string | null
}

export type ChildAccess = {
  child: ChildRow
  guardian: boolean
  coach: boolean
  coachDescription?: string
  viaChildSession: boolean
}

export async function loadChild(db: Db | Queryable, childId: string) {
  const result = await db.query<ChildRow>(`SELECT * FROM child_profiles WHERE id = $1 AND archived_at IS NULL`, [childId])
  const child = result.rows[0]
  if (!child) throw notFound('That child profile was not found.')
  return child
}

export async function childAccess(db: Db | Queryable, ctx: SessionContext, childId: string): Promise<ChildAccess> {
  const child = await loadChild(db, childId)
  if (ctx.childProfileId) {
    if (ctx.childProfileId !== childId) throw notFound('That child profile was not found.')
    return { child, guardian: false, coach: false, viaChildSession: true }
  }
  const guardian = await db.query(`SELECT 1 FROM guardian_links WHERE child_id = $1 AND account_id = $2`, [childId, ctx.account.id])
  const coach = await db.query<{ status: string; private_description: string }>(
    `SELECT status, private_description FROM coach_links WHERE child_id = $1 AND coach_account_id = $2 AND status = 'active' AND revoked_at IS NULL`,
    [childId, ctx.account.id],
  )
  const isCoach = coach.rows.length > 0
  if (guardian.rows.length === 0 && !isCoach) throw notFound('That child profile was not found.')
  return {
    child,
    guardian: guardian.rows.length > 0,
    coach: isCoach,
    coachDescription: isCoach ? coach.rows[0].private_description : undefined,
    viaChildSession: false,
  }
}

export function requireGuardian(access: ChildAccess) {
  if (!access.guardian) throw forbidden('Only a parent account can do that.')
}

export function requireAdultAccess(ctx: SessionContext) {
  if (!isAdultSession(ctx)) throw forbidden('A parent or coach must do that.')
}

export function childView(access: ChildAccess, ctx: SessionContext) {
  const child = access.child
  const viewerIsGuardian = access.guardian
  const viewerIsChild = access.viaChildSession
  return {
    id: child.id,
    displayCode: child.display_code,
    firstName: child.first_name,
    lastInitial: child.last_initial,
    ...(viewerIsGuardian || viewerIsChild ? { dob: child.dob } : { age: ageYears(child.dob, today()) }),
    avatarKey: child.avatar_key,
    mode: child.mode,
    pendingMode: child.pending_mode,
    division: child.division,
    curriculumKey: child.curriculum_key,
    createdAt: child.created_at,
    access: viewerIsChild ? 'child' : viewerIsGuardian ? 'guardian' : 'coach',
    ...(access.coachDescription !== undefined && !viewerIsGuardian ? { coachDescription: access.coachDescription } : {}),
  }
}

export function curriculumForChild(child: ChildRow): Curriculum {
  const curriculum = curriculumByKey(child.curriculum_key)
  if (!curriculum) throw new AppError(500, 'curriculum_missing', 'This profile has an unknown curriculum.')
  return curriculum
}

export async function verifyPin(deps: Deps, accountId: string, pin: string) {
  const result = await deps.db.query<{ verifier: string; failed_attempts: number; locked_until: string | null }>(
    `SELECT verifier, failed_attempts, locked_until FROM pin_credentials WHERE account_id = $1`,
    [accountId],
  )
  const credential = result.rows[0]
  if (!credential) throw new AppError(409, 'pin_not_set', 'Set a signing PIN before approving skills.')
  const now = deps.now()
  if (credential.locked_until && credential.locked_until > now.toISOString()) {
    throw new AppError(423, 'pin_locked', 'Too many incorrect PIN attempts. Try again later.')
  }
  if (!verifySecret(pin, credential.verifier)) {
    const attempts = Number(credential.failed_attempts) + 1
    const lockedUntil = attempts >= PIN_MAX_ATTEMPTS ? new Date(now.getTime() + PIN_LOCK_MS).toISOString() : null
    await deps.db.query(
      `UPDATE pin_credentials SET failed_attempts = $2, locked_until = $3 WHERE account_id = $1`,
      [accountId, attempts, lockedUntil],
    )
    if (lockedUntil) throw new AppError(423, 'pin_locked', 'Too many incorrect PIN attempts. Try again later.')
    throw new AppError(403, 'invalid_pin', 'That PIN isn’t right.')
  }
  await deps.db.query(`UPDATE pin_credentials SET failed_attempts = 0, locked_until = NULL WHERE account_id = $1`, [accountId])
}

export async function addInbox(tx: Queryable, input: {
  adultRecipientId?: string
  childRecipientId?: string
  childId: string
  type: string
  refType: string
  refId: string
  now: string
}) {
  if (!!input.adultRecipientId === !!input.childRecipientId) throw new Error('Inbox items need exactly one recipient.')
  await tx.query(
    `INSERT INTO inbox_items (id, adult_recipient_id, child_recipient_id, child_id, type, ref_type, ref_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [newId(), input.adultRecipientId ?? null, input.childRecipientId ?? null, input.childId, input.type, input.refType, input.refId, input.now],
  )
}

export async function recordProgressEvent(tx: Queryable, input: {
  childId: string
  skillKey: string
  fromStage: string | null
  toStage: string | null
  actorAccountId?: string | null
  actorChildId?: string | null
  method: string
  now: string
}) {
  await tx.query(
    `INSERT INTO progress_events (id, child_id, skill_key, from_stage, to_stage, actor_account_id, actor_child_id, method, occurred_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [newId(), input.childId, input.skillKey, input.fromStage, input.toStage, input.actorAccountId ?? null, input.actorChildId ?? null, input.method, input.now],
  )
}
