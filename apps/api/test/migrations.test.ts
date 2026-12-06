import test from 'node:test'
import assert from 'node:assert/strict'
import { newDb } from 'pg-mem'
import type { Pool } from 'pg'
import { createDb } from '../src/db'
import { migrations, migrate } from '../src/migrations'
import { buildApp } from '../src/app'
import { loadConfig } from '../src/config'
import { normalizeDefaultCategories } from '../src/category-migration'
import { harness, registerAdult } from './helpers'

test('v9 upgrade preserves mixed group identities, links and focus; migration reruns do not duplicate requests', async () => {
  const mem = newDb({ autoCreateForeignKeyIndices: true, noAstCoverageCheck: true })
  const { Pool: MemPool } = mem.adapters.createPg()
  const pool = new MemPool() as unknown as Pool
  const db = createDb(pool)
  for (const migration of migrations.filter(item => item.version <= 9)) {
    for (const statement of migration.statements) await db.query(statement)
    await db.query(`INSERT INTO schema_migrations (version, applied_at) VALUES ($1, $2)`, [migration.version, '2026-11-28T12:00:00.000Z'])
  }
  const app = buildApp({ db, config: loadConfig({ NODE_ENV: 'test' }), now: () => new Date('2026-11-28T12:00:00.000Z') })
  try {
    const registration = await app.inject({ method: 'POST', url: '/v1/auth/register', payload: {
      email: 'migration@example.com', password: 'correct-horse-battery', username: 'migrationtest', firstName: 'Migration',
      lastInitial: 'T', dob: '1988-02-02', roles: ['parent', 'coach'], pin: '1234',
    } })
    assert.equal(registration.statusCode, 201)
    const { token, account } = registration.json()
    const created = await app.inject({ method: 'POST', url: '/v1/children', headers: { authorization: `Bearer ${token}` }, payload: {
      firstName: 'Sam', lastInitial: 'T', dob: '2016-05-05', division: 'boys', avatarKey: 'star',
    } })
    assert.equal(created.statusCode, 201)
    const childId = created.json().child.id
    await db.query(`UPDATE child_profiles SET pending_mode = 'competitive' WHERE id = $1`, [childId])
    for (const [id, name] of [['mixed', 'Team'], ['collision', 'Team (Rec)'], ['empty', 'Empty custom']]) {
      await db.query(`INSERT INTO coach_categories (id, coach_account_id, name, is_default, created_at) VALUES ($1, $2, $3, $4, $5)`,
        [id, account.id, name, id === 'mixed' ? 1 : 0, '2026-11-28T12:00:00.000Z'])
    }
    for (const [id, mode] of [['rec-group', 'rec'], ['comp-group', 'competitive']]) {
      await db.query(`INSERT INTO coach_groups (id, category_id, name, mode, created_at) VALUES ($1, 'mixed', $2, $3, $4)`, [id, id, mode, '2026-11-28T12:00:00.000Z'])
    }
    await db.query(`INSERT INTO coach_group_members (group_id, child_id, created_at) VALUES ('rec-group', $1, $2)`, [childId, '2026-11-28T12:00:00.000Z'])
    await db.query(`INSERT INTO coach_group_focus_skills (group_id, skill_key, created_at) VALUES ('rec-group', 'fx-headstand-hold', $1)`, ['2026-11-28T12:00:00.000Z'])
    await db.query(`INSERT INTO coach_group_invitations (id, group_id, coach_account_id, token_hash, created_at, expires_at) VALUES ('invite', 'comp-group', $1, 'hash', $2, $3)`,
      [account.id, '2026-11-28T12:00:00.000Z', '2026-12-28T12:00:00.000Z'])
    await migrate(db)
    await migrate(db)
    const groups = await db.query<{ id: string; mode: string }>(`SELECT g.id, c.mode FROM coach_groups g JOIN coach_categories c ON c.id = g.category_id ORDER BY g.id`)
    assert.deepEqual(groups.rows, [{ id: 'comp-group', mode: 'competitive' }, { id: 'rec-group', mode: 'rec' }])
    assert.equal((await db.query(`SELECT group_id FROM coach_group_invitations WHERE id = 'invite'`)).rows[0].group_id, 'comp-group')
    assert.equal((await db.query(`SELECT group_id FROM coach_group_members WHERE child_id = $1`, [childId])).rows[0].group_id, 'rec-group')
    assert.equal((await db.query(`SELECT COUNT(*)::int AS count FROM coach_group_focus_skills`)).rows[0].count, 1)
    assert.equal((await db.query(`SELECT mode FROM child_profiles WHERE id = $1`, [childId])).rows[0].mode, 'rec')
    const requests = await db.query(`SELECT requested_by, status FROM mode_upgrade_requests WHERE child_id = $1`, [childId])
    assert.deepEqual(requests.rows, [{ requested_by: null, status: 'pending' }])
    assert.equal((await db.query(`SELECT mode FROM coach_categories WHERE id = 'empty'`)).rows[0].mode, 'rec')
    await assert.rejects(db.query(`SELECT mode FROM coach_groups`))
  } finally { await app.close(); await pool.end() }
})

test('legacy built-in Team becomes Competitive without retyping its Rec groups', async () => {
  const { db, call } = await harness()
  const coach = await registerAdult(call, { roles: ['coach'] })
  await db.query(
    `INSERT INTO coach_categories (id, coach_account_id, name, mode, is_default, created_at) VALUES ('legacy-team', $1, 'Team', 'rec', 1, '2026-11-28T12:00:00.000Z')`,
    [coach.account.id],
  )
  await db.query(`INSERT INTO coach_groups (id, category_id, name, created_at) VALUES ('legacy-rec', 'legacy-team', 'Existing Rec', '2026-11-28T12:00:00.000Z')`)
  await db.transaction(normalizeDefaultCategories)
  await db.transaction(normalizeDefaultCategories)
  const group = await db.query<{ mode: string }>(`SELECT c.mode FROM coach_groups g JOIN coach_categories c ON c.id = g.category_id WHERE g.id = 'legacy-rec'`)
  assert.equal(group.rows[0].mode, 'rec')
  const roster = await call('GET', '/v1/coach/roster', { token: coach.token })
  assert.ok(roster.body.categories.some((item: any) => item.name === 'Competitive' && item.isDefault && item.mode === 'competitive'))
  assert.ok(roster.body.categories.some((item: any) => item.name === 'Rec' && item.isDefault && item.mode === 'rec'))
  assert.equal(roster.body.categories.flatMap((item: any) => item.groups).length, 1)
})
