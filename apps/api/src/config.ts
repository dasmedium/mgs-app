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

function positiveNumber(value: string | undefined, fallback: number, name: string) {
  const parsed = Number(value ?? fallback)
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error(`${name} must be a positive number.`)
  return parsed
}

function publicAppUrl(env: NodeJS.ProcessEnv, nodeEnv: string) {
  const configured = env.PUBLIC_APP_URL ?? (nodeEnv === 'production' ? '' : 'http://localhost:8080')
  if (!configured) throw new Error('PUBLIC_APP_URL is required in production.')
  let url: URL
  try {
    url = new URL(configured)
  } catch {
    throw new Error('PUBLIC_APP_URL must be an absolute http(s) URL.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('PUBLIC_APP_URL must be an absolute http(s) URL.')
  }
  return configured.replace(/\/+$/, '')
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const nodeEnv = env.NODE_ENV ?? 'development'
  return {
    nodeEnv,
    port: Number(env.PORT ?? 3001),
    host: env.HOST ?? '0.0.0.0',
    databaseUrl: env.DATABASE_URL,
    autoMigrate: env.AUTO_MIGRATE !== 'false' && nodeEnv !== 'test',
    sessionTtlMs: positiveNumber(env.SESSION_TTL_MS, 30 * 86_400_000, 'SESSION_TTL_MS'),
    childSessionTtlMs: positiveNumber(env.CHILD_SESSION_TTL_MS, 12 * 3_600_000, 'CHILD_SESSION_TTL_MS'),
    invitationTtlMs: positiveNumber(env.INVITATION_TTL_MS, 7 * 86_400_000, 'INVITATION_TTL_MS'),
    groupInviteTtlMs: positiveNumber(env.GROUP_INVITE_TTL_MS, 24 * 3_600_000, 'GROUP_INVITE_TTL_MS'),
    appLinkBase: env.APP_LINK_BASE ?? 'mgs://invite',
    // QR codes must encode an absolute web URL. Production must set this explicitly
    // so a missing environment value cannot produce localhost links.
    publicAppUrl: publicAppUrl(env, nodeEnv),
    webOrigin: env.WEB_ORIGIN ?? '',
    cookieSecure: nodeEnv === 'production',
    rateLimitWindowMs: positiveNumber(env.RATE_LIMIT_WINDOW_MS, 60_000, 'RATE_LIMIT_WINDOW_MS'),
    rateLimitMax: positiveNumber(env.RATE_LIMIT_MAX, 20, 'RATE_LIMIT_MAX'),
  }
}
