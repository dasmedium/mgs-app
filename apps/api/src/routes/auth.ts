import type { FastifyInstance } from 'fastify'
import { adultUnlockSchema, registerSchema, setPinSchema, signInSchema } from '@mgs/contracts'
import type { AdultRole, AccountRow, Deps, SessionContext } from '../auth'
import {
  accountView, clearSessionCookie, createSession, hashSecret, requireAdult, resolveSession,
  revokeSession, setSessionCookie, verifyPassword,
} from '../auth'
import { childAccess, childView, verifyPin } from '../authorization'
import { displayCode, newId } from '../ids'
import { AppError, conflict, isUniqueViolation } from '../errors'
import { parse } from '../http'
import { hashSecret as hashPinSecret } from '../security'

const normalizedRoles = (roles: AdultRole[]) => [...new Set(roles)] as AdultRole[]

async function mePayload(deps: Deps, ctx: SessionContext) {
  const pin = await deps.db.query(`SELECT 1 FROM pin_credentials WHERE account_id = $1`, [ctx.account.id])
  const payload: Record<string, unknown> = {
    account: accountView(ctx.account, ctx.roles),
    hasPin: pin.rows.length > 0,
    session: { childProfileId: ctx.childProfileId },
  }
  if (ctx.childProfileId) {
    const access = await childAccess(deps.db, ctx, ctx.childProfileId)
    payload.child = childView(access, ctx)
  }
  return payload
}

export function registerAuthRoutes(app: FastifyInstance, deps: Deps) {
  app.post('/v1/auth/register', async (req, reply) => {
    const input = parse(registerSchema, req.body)
    const roles = normalizedRoles(input.roles)
    const taken = await deps.db.query(`SELECT 1 FROM accounts WHERE email = $1 OR username = $2`, [input.email, input.username])
    if (taken.rows.length) throw conflict('account_exists', 'That email or username is already in use.')

    let code = displayCode()
    for (let attempt = 0; attempt < 8; attempt++) {
      const exists = await deps.db.query(`SELECT 1 FROM accounts WHERE display_code = $1`, [code])
      if (!exists.rows.length) break
      code = displayCode()
    }

    const accountId = newId()
    const now = deps.now().toISOString()
    try {
      await deps.db.transaction(async tx => {
        await tx.query(
          `INSERT INTO accounts (id, email, password_hash, username, first_name, last_initial, dob, display_code, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [accountId, input.email, hashSecret(input.password), input.username, input.firstName, input.lastInitial, input.dob, code, now],
        )
        for (const role of roles) await tx.query(`INSERT INTO account_roles (account_id, role) VALUES ($1, $2)`, [accountId, role])
        if (input.pin) {
          await tx.query(
            `INSERT INTO pin_credentials (account_id, verifier, updated_at) VALUES ($1, $2, $3)`,
            [accountId, hashPinSecret(input.pin), now],
          )
        }
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('account_exists', 'That email or username is already in use.')
      throw error
    }

    const session = await createSession(deps, accountId, null, deps.config.sessionTtlMs)
    const account = await deps.db.query<AccountRow>(`SELECT * FROM accounts WHERE id = $1`, [accountId])
    setSessionCookie(reply, session.token, Math.floor(deps.config.sessionTtlMs / 1000), deps.config.cookieSecure)
    reply.status(201)
    return { token: session.token, expiresAt: session.expiresAt, account: accountView(account.rows[0], roles) }
  })

  app.post('/v1/auth/sign-in', async (req, reply) => {
    const input = parse(signInSchema, req.body)
    const result = await deps.db.query<AccountRow>(`SELECT * FROM accounts WHERE email = $1 AND disabled_at IS NULL`, [input.email])
    const account = result.rows[0]
    if (!account) throw new AppError(401, 'invalid_credentials', 'The email or password is incorrect.')
    await verifyPassword(input.password, account.password_hash)
    const roleRows = await deps.db.query<{ role: AdultRole }>(`SELECT role FROM account_roles WHERE account_id = $1`, [account.id])
    const roles = roleRows.rows.map(row => row.role)
    const session = await createSession(deps, account.id, null, deps.config.sessionTtlMs)
    setSessionCookie(reply, session.token, Math.floor(deps.config.sessionTtlMs / 1000), deps.config.cookieSecure)
    return { token: session.token, expiresAt: session.expiresAt, account: accountView(account, roles) }
  })

  app.post('/v1/auth/adult-unlock', async (req, reply) => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    if (!ctx.childProfileId) throw new AppError(403, 'child_only', 'Adult unlock is only available from Child view.')
    const input = parse(adultUnlockSchema, req.body)
    await verifyPin(deps, ctx.account.id, input.pin)
    const session = await createSession(deps, ctx.account.id, null, deps.config.sessionTtlMs)
    await revokeSession(deps.db, ctx.sessionId)
    setSessionCookie(reply, session.token, Math.floor(deps.config.sessionTtlMs / 1000), deps.config.cookieSecure)
    return { token: session.token, expiresAt: session.expiresAt, account: accountView(ctx.account, ctx.roles) }
  })

  app.post('/v1/auth/sign-out', async (req, reply) => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    await revokeSession(deps.db, ctx.sessionId)
    // A bearer sign-out can race a newer sign-in. The old response must not
    // clear the newer session cookie; the revoked old cookie is harmless.
    if (typeof req.headers.authorization !== 'string' || !/^Bearer /i.test(req.headers.authorization)) {
      clearSessionCookie(reply, deps.config.cookieSecure)
    }
    reply.status(204)
    return null
  })

  app.get('/v1/me', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    return mePayload(deps, ctx)
  })

  app.put('/v1/me/pin', async req => {
    const ctx = requireAdult(await resolveSession(deps.db, req, deps.now()))
    const input = parse(setPinSchema, req.body)
    await verifyPassword(input.password, ctx.account.password_hash)
    const verifier = hashPinSecret(input.pin)
    await deps.db.query(
      `INSERT INTO pin_credentials (account_id, verifier, failed_attempts, locked_until, updated_at)
       VALUES ($1, $2, 0, NULL, $3)
       ON CONFLICT (account_id) DO UPDATE SET verifier = $2, failed_attempts = 0, locked_until = NULL, updated_at = $3`,
      [ctx.account.id, verifier, deps.now().toISOString()],
    )
    return { hasPin: true }
  })
}
