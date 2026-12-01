import { Pool } from 'pg'
import { buildApp } from './app'
import { loadConfig } from './config'
import { createDb } from './db'
import { migrate } from './migrations'

const config = loadConfig()
if (!config.databaseUrl) throw new Error('DATABASE_URL is required.')

const db = createDb(new Pool({ connectionString: config.databaseUrl, max: 10 }))
if (config.autoMigrate) await migrate(db)

const app = buildApp({ db, config, now: () => new Date() })

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'shutting down')
  await app.close()
  process.exit(0)
}
process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))

await app.listen({ port: config.port, host: config.host })
