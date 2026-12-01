export type Config = {
  nodeEnv: string
  port: number
  host: string
  databaseUrl?: string
  autoMigrate: boolean
  sessionTtlMs: number
  childSessionTtlMs: number
  invitationTtlMs: number
  groupInviteTtlMs: number
  appLinkBase: string
  publicAppUrl: string
  webOrigin: string
  cookieSecure: boolean
  rateLimitWindowMs: number
  rateLimitMax: number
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
    groupInviteTtlMs: Number(env.GROUP_INVITE_TTL_MS ?? 24 * 3_600_000),
    appLinkBase: env.APP_LINK_BASE ?? 'mgs://invite',
    // QR codes must encode an absolute web URL. Set PUBLIC_APP_URL in deployments
    // where the public origin is not http://localhost:8080.
    publicAppUrl: (env.PUBLIC_APP_URL ?? 'http://localhost:8080').replace(/\/+$/, ''),
    webOrigin: env.WEB_ORIGIN ?? '',
    cookieSecure: nodeEnv === 'production',
    rateLimitWindowMs: Number(env.RATE_LIMIT_WINDOW_MS ?? 60_000),
    rateLimitMax: Number(env.RATE_LIMIT_MAX ?? 20),
  }
}
