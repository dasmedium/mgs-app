import type { FastifyRequest } from 'fastify'
import type { Deps, SessionContext } from './auth'
import { conflict } from './errors'
import { isUniqueViolation } from './errors'
import { sha256 } from './security'

export type IdempotentResult = { status: number; body: unknown }

function fingerprintValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(fingerprintValue)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !['pin', 'password', 'token'].includes(key.toLowerCase()))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, child]) => [key, fingerprintValue(child)]),
  )
}

/**
 * Replays a completed response for the same account, route, and key. A
 * concurrent duplicate is rejected instead of running twice.
 */
export async function idempotent(
  deps: Deps,
  ctx: SessionContext,
  req: FastifyRequest,
  route: string,
  run: () => Promise<IdempotentResult>,
): Promise<IdempotentResult> {
  const header = req.headers['idempotency-key']
  if (typeof header !== 'string' || !header.trim()) return run()
  const key = header.trim()
  if (key.length > 120) throw conflict('invalid_idempotency_key', 'Use a shorter idempotency key.')
  const requestHash = sha256(JSON.stringify({
    route,
    params: req.params ?? null,
    body: fingerprintValue(req.body ?? null),
  }))
  const existing = await deps.db.query<{ state: string; status_code: number | null; response_body: string | null; request_hash: string | null }>(
    `SELECT state, status_code, response_body, request_hash FROM idempotency_keys WHERE account_id = $1 AND key = $2 AND route = $3`,
    [ctx.account.id, key, route],
  )
  const row = existing.rows[0]
  if (row && row.request_hash !== requestHash) {
    throw conflict('idempotency_key_reuse', 'That idempotency key was already used for a different request.')
  }
  if (row?.state === 'completed' && row.response_body) {
    return { status: Number(row.status_code ?? 200), body: JSON.parse(row.response_body) }
  }
  if (row) throw conflict('request_in_progress', 'That request is already being processed.')
  try {
    await deps.db.query(
      `INSERT INTO idempotency_keys (account_id, key, route, request_hash, state, created_at)
       VALUES ($1, $2, $3, $4, 'in_progress', $5)`,
      [ctx.account.id, key, route, requestHash, deps.now().toISOString()],
    )
  } catch (error) {
    if (isUniqueViolation(error)) throw conflict('request_in_progress', 'That request is already being processed.')
    throw error
  }
  try {
    const result = await run()
    await deps.db.query(
      `UPDATE idempotency_keys SET state = 'completed', status_code = $4, response_body = $5
        WHERE account_id = $1 AND key = $2 AND route = $3`,
      [ctx.account.id, key, route, result.status, JSON.stringify(result.body)],
    )
    return result
  } catch (error) {
    await deps.db.query(`DELETE FROM idempotency_keys WHERE account_id = $1 AND key = $2 AND route = $3`, [ctx.account.id, key, route])
    throw error
  }
}
