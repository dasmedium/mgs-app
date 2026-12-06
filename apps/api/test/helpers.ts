import { newDb } from 'pg-mem'
import type { Pool } from 'pg'
import { buildApp } from '../src/app'
import { loadConfig } from '../src/config'
import { createDb } from '../src/db'
import { migrate } from '../src/migrations'

export type CallOptions = { token?: string; body?: unknown; key?: string }

let sequence = 0

export async function harness() {
  const mem = newDb({ autoCreateForeignKeyIndices: true, noAstCoverageCheck: true })
  const { Pool: MemPool } = mem.adapters.createPg()
  const pool = new MemPool() as unknown as Pool
  const db = createDb(pool)
  await migrate(db)
  let time = new Date('2026-11-28T12:00:00.000Z')
  const app = buildApp({ db, config: loadConfig({ NODE_ENV: 'test' }), now: () => time })

  const call = async (method: string, url: string, options: CallOptions = {}) => {
    const headers: Record<string, string> = {}
    if (options.token) headers.authorization = `Bearer ${options.token}`
    if (options.key) headers['idempotency-key'] = options.key
    const response = await app.inject({
      method: method as never,
      url,
      headers,
      ...(options.body === undefined ? {} : { payload: options.body as never }),
    })
    let body: any = undefined
    try { body = response.body ? response.json() : undefined } catch { body = response.body }
    return { status: response.statusCode, body, headers: response.headers }
  }

  return {
    app,
    db,
    call,
    advance: (ms: number) => { time = new Date(time.getTime() + ms) },
  }
}

export function unique(prefix: string) {
  sequence += 1
  return `${prefix}${sequence}${Date.now().toString(36).slice(-4)}`
}

export async function registerAdult(
  call: Awaited<ReturnType<typeof harness>>['call'],
  options: { roles?: Array<'parent' | 'coach'>; pin?: string; username?: string; email?: string } = {},
) {
  const username = options.username ?? unique('user').toLowerCase()
  const email = options.email ?? `${username}@example.com`
  const response = await call('POST', '/v1/auth/register', {
    body: {
      email,
      password: 'correct-horse-battery',
      username,
      firstName: 'Test',
      lastInitial: 'A',
      dob: '1988-02-02',
      roles: options.roles ?? ['parent'],
      pin: 'pin' in options ? options.pin : '0123',
    },
  })
  return { response, token: response.body?.token as string | undefined, account: response.body?.account, email, username }
}

export async function createChild(
  call: Awaited<ReturnType<typeof harness>>['call'],
  token: string,
  overrides: Record<string, unknown> = {},
) {
  return call('POST', '/v1/children', {
    token,
    body: {
      firstName: 'Sam',
      lastInitial: 'K',
      dob: '2016-05-05',
      division: 'boys',
      avatarKey: 'pixel-art-1',
      ...overrides,
    },
  })
}

export async function pendingRequestId(call: Awaited<ReturnType<typeof harness>>['call'], token: string, childId: string) {
  const result = await call('GET', `/v1/children/${childId}/mode-upgrade`, { token })
  return result.body.request.id as string
}
