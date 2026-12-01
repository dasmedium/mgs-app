import test from 'node:test'
import assert from 'node:assert/strict'
import { Pool } from 'pg'
import { recSkills } from '@mgs/gymnastics'
import { buildApp } from '../src/app'
import { loadConfig } from '../src/config'
import { createDb } from '../src/db'
import { migrate } from '../src/migrations'

const databaseUrl = process.env.MGS_TEST_DATABASE_URL

type CallOptions = { token?: string; body?: unknown }

async function postgresHarness() {
  assert.ok(databaseUrl)
  const parsed = new URL(databaseUrl)
  const databaseName = parsed.pathname.slice(1)
  if (!/(^|[-_])test($|[-_])/i.test(databaseName)) {
    throw new Error('MGS_TEST_DATABASE_URL must point to a database whose name contains "test".')
  }
  const pool = new Pool({ connectionString: databaseUrl })
  const db = createDb(pool)
  await migrate(db)
  const app = buildApp({
    db,
    config: loadConfig({ NODE_ENV: 'test', DATABASE_URL: databaseUrl }),
    now: () => new Date('2026-11-28T12:00:00.000Z'),
  })
  const call = async (method: string, url: string, options: CallOptions = {}) => {
    const response = await app.inject({
      method: method as never,
      url,
      headers: options.token ? { authorization: `Bearer ${options.token}` } : {},
      ...(options.body === undefined ? {} : { payload: options.body as never }),
    })
    return {
      status: response.statusCode,
      body: response.body ? response.json() : undefined,
    }
  }
  return { app, pool, db, call }
}

async function register(
  call: Awaited<ReturnType<typeof postgresHarness>>['call'],
  input: { role: 'parent' | 'coach'; pin?: string; tag: string },
) {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const email = `${input.role}-${suffix}@example.com`
  const response = await call('POST', '/v1/auth/register', {
    body: {
      email,
      password: 'correct-horse-battery',
      username: `pgtest${input.tag}${input.role}${Math.random().toString(36).slice(2, 6)}`,
      firstName: input.role === 'parent' ? 'Parent' : 'Coach',
      lastInitial: 'T',
      dob: '1988-02-02',
      roles: [input.role],
      ...(input.pin ? { pin: input.pin } : {}),
    },
  })
  assert.equal(response.status, 201)
  return { ...response.body as { token: string; account: { id: string; username: string } }, email }
}

function testRunTag() {
  return `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`
}

async function cleanup(pool: Pool, tag: string) {
  const pattern = `pgtest${tag}%`
  await pool.query(
    `DELETE FROM child_profiles
      WHERE owner_account_id IN (SELECT id FROM accounts WHERE username LIKE $1)`,
    [pattern],
  )
  await pool.query(`DELETE FROM accounts WHERE username LIKE $1`, [pattern])
}

test('PostgreSQL allows only one concurrent invitation redemption', { skip: !databaseUrl }, async () => {
  const { app, pool, call } = await postgresHarness()
  const runTag = testRunTag()
  try {
    const parent = await register(call, { role: 'parent', pin: '1234', tag: runTag })
    const coachOne = await register(call, { role: 'coach', tag: runTag })
    const coachTwo = await register(call, { role: 'coach', tag: runTag })
    const child = await call('POST', '/v1/children', {
      token: parent.token,
      body: {
        firstName: 'Sam',
        lastInitial: 'K',
        dob: '2016-05-05',
        division: 'boys',
        avatarKey: 'pixel-art-1',
      },
    })
    assert.equal(child.status, 201)
    const childId = child.body.child.id as string
    const invitation = await call('POST', `/v1/children/${childId}/invitations`, { token: parent.token, body: {} })
    assert.equal(invitation.status, 201)

    const results = await Promise.all([
      call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, { token: coachOne.token }),
      call('POST', `/v1/invitations/${invitation.body.invitation.token}/redeem`, { token: coachTwo.token }),
    ])
    assert.deepEqual(results.map(result => result.status).sort((a, b) => a - b), [201, 409])
    assert.equal(results.filter(result => result.body?.status === 'pending').length, 1)
  } finally {
    await app.close()
    // The test database is isolated, but remove this run's principals so a
    // developer can safely rerun the suite against the same test database.
    await cleanup(pool, runTag)
    await pool.end()
  }
})

test('PostgreSQL never lets a concurrent unsigned update erase a sign-off', { skip: !databaseUrl }, async () => {
  const { app, pool, call } = await postgresHarness()
  const runTag = testRunTag()
  try {
    const parent = await register(call, { role: 'parent', pin: '1234', tag: runTag })
    const child = await call('POST', '/v1/children', {
      token: parent.token,
      body: {
        firstName: 'Alex',
        lastInitial: 'R',
        dob: '2016-05-05',
        division: 'boys',
        avatarKey: 'pixel-art-1',
      },
    })
    assert.equal(child.status, 201)
    const childId = child.body.child.id as string
    const skillKey = recSkills[0].id
    const childSession = await call('POST', `/v1/children/${childId}/session`, { token: parent.token })
    assert.equal(childSession.status, 201)
    const initial = await call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
      token: childSession.body.token,
      body: { stage: 'learn' },
    })
    assert.equal(initial.status, 200)
    const unlocked = await call('POST', '/v1/auth/adult-unlock', {
      token: childSession.body.token,
      body: { pin: '1234' },
    })
    assert.equal(unlocked.status, 200)
    // Adult unlock revokes the child session, and starting a child session
    // revokes the adult session used to start it. Use a separate adult session
    // to open a fresh child session while keeping the unlocked token for signing.
    const secondAdult = await call('POST', '/v1/auth/sign-in', {
      body: { email: parent.email, password: 'correct-horse-battery' },
    })
    assert.equal(secondAdult.status, 200)
    const freshChildSession = await call('POST', `/v1/children/${childId}/session`, { token: secondAdult.body.token })
    assert.equal(freshChildSession.status, 201)

    const results = await Promise.all([
      call('POST', `/v1/children/${childId}/skills/${skillKey}/sign`, {
        token: unlocked.body.token,
        body: { pin: '1234' },
      }),
      call('PUT', `/v1/children/${childId}/progress/${skillKey}`, {
        token: freshChildSession.body.token,
        body: { stage: 'prac' },
      }),
    ])
    assert.equal(results[0].status, 200)
    assert.ok([200, 409].includes(results[1].status))

    const progress = await call('GET', `/v1/children/${childId}/progress`, { token: unlocked.body.token })
    const entry = progress.body.entries.find((item: { skillKey: string }) => item.skillKey === skillKey)
    assert.equal(entry.stage, 'comp')
    assert.equal(entry.signedBy.username, parent.account.username)
  } finally {
    await app.close()
    await cleanup(pool, runTag)
    await pool.end()
  }
})
