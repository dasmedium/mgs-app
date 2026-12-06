import Fastify from 'fastify'
import type { Deps } from './auth'
import { AppError } from './errors'
import { registerAuthRoutes } from './routes/auth'
import { registerChildrenRoutes } from './routes/children'
import { registerCoachingRoutes } from './routes/coaching'
import { registerDashboardRoutes } from './routes/dashboard'
import { registerFeedbackRoutes } from './routes/feedback'
import { registerInboxRoutes } from './routes/inbox'
import { registerProgressRoutes } from './routes/progress'
import { registerPracticeRoutes } from './routes/practice'

export function buildApp(deps: Deps) {
  const app = Fastify({
    logger: deps.config.nodeEnv !== 'test',
    bodyLimit: 1_000_000,
    disableRequestLogging: deps.config.nodeEnv === 'test',
  })
  app.addHook('onRequest', async (request, reply) => {
    if (request.url === '/v1' || request.url.startsWith('/v1/')) {
      reply.header('Cache-Control', 'no-store')
      reply.header('Pragma', 'no-cache')
    }
    const origin = request.headers.origin
    if (origin && deps.config.webOrigin.split(',').map(value => value.trim()).includes(origin)) {
      reply.header('Access-Control-Allow-Origin', origin)
      reply.header('Access-Control-Allow-Credentials', 'true')
      reply.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key')
      reply.header('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS')
      reply.header('Vary', 'Origin')
    }
    if (request.method === 'OPTIONS') {
      reply.status(204).send()
    }
  })

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      reply.status(error.status).send({ error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } })
      return
    }
    if ('validation' in error && error.validation) {
      reply.status(400).send({ error: { code: 'invalid_request', message: 'Check the request and try again.' } })
      return
    }
    request.log.error(error)
    reply.status(500).send({ error: { code: 'internal', message: 'Something went wrong.' } })
  })

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({ error: { code: 'not_found', message: 'Not found.' } })
  })

  app.get('/healthz', async () => ({ ok: true }))
  app.get('/v1/health', async () => ({ ok: true }))

  registerAuthRoutes(app, deps)
  registerChildrenRoutes(app, deps)
  registerDashboardRoutes(app, deps)
  registerCoachingRoutes(app, deps)
  registerProgressRoutes(app, deps)
  registerPracticeRoutes(app, deps)
  registerFeedbackRoutes(app, deps)
  registerInboxRoutes(app, deps)

  return app
}
