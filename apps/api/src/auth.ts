import type { FastifyRequest } from 'fastify'
import type { Db } from './db'
import type { Config } from './config'
import { hashSecret, sha256, verifySecret } from './security'
import { newId, token as randomToken } from './ids'
import { AppError } from './errors'

export type AdultRole = 'parent' | 'coach'

export type AccountRow = {
  id: string
  email: string
  password_hash: string
  username: string
  first_name: string
  last_initial: string
  dob: string
  display_code: string
  created_at: string
  disabled_at: string | null
}

export type SessionContext = {
  sessionId: string
  account: AccountRow
  roles: AdultRole[]
  childProfileId: string | null
}

export type Deps = {
  db: Db
  config: Config
  now: () => Date
}

export const COOKIE_NAME = 'mgs_session'

export async function createSession(deps: Deps, accountId: string, childProfileId: string | null, ttlMs: number) {
  const raw = randomToken()
  const now = deps.now()
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString()
  await deps.db.query(
    `INSERT INTO sessions (id, account_id, child_profile_id, token_hash, created_at, expires_at) VALUES ($1, $2, $3, $4, $5, $6)`,
    [newId(), accountId, childProfileId, sha256(raw), now.toISOString(), expiresAt],
  )
  return { token: raw, expiresAt }
}

export async function revokeSession(db: Db, sessionId: string) {
  await db.query(`UPDATE sessions SET revoked_at = $2 WHERE id = $1`, [sessionId, new Date().toISOString()])
}

function bearer(req: FastifyRequest) {
  const header = req.headers.authorization
  if (typeof header !== 'string' || !/^Bearer /i.test(header)) return undefined
  return header.slice(7).trim()
}

function cookie(req: FastifyRequest) {
  const header = req.headers.cookie
  if (typeof header !== 'string') return undefined
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === COOKIE_NAME) return decodeURIComponent(rest.join('='))
  }
  return undefined
}

export function tokenFromRequest(req: FastifyRequest) {
  return bearer(req) ?? cookie(req)
}

export async function resolveSession(db: Db, req: FastifyRequest, now = new Date()): Promise<SessionContext> {
  const raw = tokenFromRequest(req)
  if (!raw) throw new AppError(401, 'not_authenticated', 'Sign in to continue.')
  const result = await db.query<AccountRow & { session_id: string; child_profile_id: string | null }>(
    `SELECT s.id AS session_id, s.child_profile_id, a.*
       FROM sessions s JOIN accounts a ON a.id = s.account_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > $2 AND a.disabled_at IS NULL`,
    [sha256(raw), now.toISOString()],
  )
  const row = result.rows[0]
  if (!row) throw new AppError(401, 'session_expired', 'Your session has ended. Sign in again.')
  const roles = await db.query<{ role: AdultRole }>(`SELECT role FROM account_roles WHERE account_id = $1`, [row.id])
  return {
    sessionId: row.session_id,
    account: row,
    roles: roles.rows.map(entry => entry.role),
    childProfileId: row.child_profile_id,
  }
}

export const isAdultSession = (ctx: SessionContext) => ctx.childProfileId === null

export function requireAdult(ctx: SessionContext) {
  if (!isAdultSession(ctx)) throw new AppError(403, 'adult_only', 'Switch to an adult account to do that.')
  return ctx
}

export function requireRole(ctx: SessionContext, role: AdultRole) {
  requireAdult(ctx)
  if (!ctx.roles.includes(role)) throw new AppError(403, 'role_required', `This action needs a ${role} account.`)
  return ctx
}

export function requirePin(ctx: SessionContext) {
  if (ctx.childProfileId) throw new AppError(403, 'adult_only', 'A parent or coach must enter the PIN.')
}

export function setSessionCookie(reply: { header: (name: string, value: string) => unknown }, raw: string, maxAgeSeconds: number, secure: boolean) {
  const parts = [`${COOKIE_NAME}=${encodeURIComponent(raw)}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSeconds}`]
  if (secure) parts.push('Secure')
  reply.header('set-cookie', parts.join('; '))
}

export function clearSessionCookie(reply: { header: (name: string, value: string) => unknown }, secure: boolean) {
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0']
  if (secure) parts.push('Secure')
  reply.header('set-cookie', parts.join('; '))
}

export function accountView(account: AccountRow, roles: AdultRole[]) {
  return {
    id: account.id,
    email: account.email,
    username: account.username,
    firstName: account.first_name,
    lastInitial: account.last_initial,
    dob: account.dob,
    displayCode: account.display_code,
    roles,
    createdAt: account.created_at,
  }
}

export async function verifyPassword(password: string, hash: string) {
  if (!verifySecret(password, hash)) throw new AppError(401, 'invalid_credentials', 'The email or password is incorrect.')
}

export { hashSecret }
