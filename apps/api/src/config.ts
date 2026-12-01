export type Config = {
  nodeEnv: string
  port: number
  host: string
  databaseUrl?: string
  autoMigrate: boolean
  sessionTtlMs: number
  childSessionTtlMs: number
  invitationTtlMs: number
  appLinkBase: string
  webOrigin: string
  cookieSecure: boolean
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const nodeEnv = env.NODE_ENV ?? 'development'
  return {
    nodeEnv,
    port: Number(env.PORT ?? 3001),
    host: env.HOST ?? '0.0.0.0',
    databaseUrl: env.DATABASE_URL,
    autoMigrate: env.AUTO_MIGRATE !== 'false' && nodeEnv !== 'test',
    sessionTtlMs: Number(env.SESSION_TTL_MS ?? 30 * 86_400_000),
    childSessionTtlMs: Number(env.CHILD_SESSION_TTL_MS ?? 12 * 3_600_000),
    invitationTtlMs: Number(env.INVITATION_TTL_MS ?? 7 * 86_400_000),
    appLinkBase: env.APP_LINK_BASE ?? 'mgs://invite',
    webOrigin: env.WEB_ORIGIN ?? '',
    cookieSecure: nodeEnv === 'production',
  }
}
