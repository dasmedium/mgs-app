import { Pool } from 'pg'
import { loadConfig } from './config'
import { createDb } from './db'
import { migrate } from './migrations'

const config = loadConfig()
if (!config.databaseUrl) throw new Error('DATABASE_URL is required.')

const pool = new Pool({ connectionString: config.databaseUrl })
try {
  await migrate(createDb(pool))
  console.log('Database schema is up to date.')
} finally {
  await pool.end()
}
