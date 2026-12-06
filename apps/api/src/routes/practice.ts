import type { FastifyInstance } from 'fastify'
import { groupPracticeCreateSchema, practiceCreateSchema, practiceInputSchema } from '@mgs/contracts'
import type { Deps } from '../auth'
import { requireRole, resolveSession } from '../auth'
import { childAccess } from '../authorization'
import { AppError, notFound } from '../errors'
import { parse, stringParam } from '../http'
import { practiceHistory, practiceMembers, savePractice, validatePracticeDate } from '../practice'

function offsetFrom(query: unknown) {
  const value = (query as { offset?: string }).offset ?? '0'
  if (!/^\d{1,7}$/.test(value)) throw new AppError(400, 'invalid_offset', 'Choose a valid history page.')
  return Number(value)
}

export function registerPracticeRoutes(app: FastifyInstance, deps: Deps) {
  app.post('/v1/children/:id/practice-sessions', async (req, reply) => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const childId = stringParam((req.params as { id: string }).id, 'child id')
    await childAccess(deps.db, ctx, childId)
    const input = parse(practiceCreateSchema, req.body)
    validatePracticeDate(input, deps.now())
    const result = await deps.db.transaction(tx => savePractice(tx, ctx, input, [childId], deps.now().toISOString()))
    reply.status(201)
    return result
  })
  app.get('/v1/children/:id/practice-sessions', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const childId = stringParam((req.params as { id: string }).id, 'child id')
    await childAccess(deps.db, ctx, childId)
    const offset = offsetFrom(req.query)
    const sessions = await practiceHistory(deps.db, childId, offset)
    return { sessions: sessions.slice(0, 20), nextOffset: sessions.length > 20 ? offset + 20 : null }
  })
  app.get('/v1/children/:id/practice-sessions/:sessionId', async req => {
    const ctx = await resolveSession(deps.db, req, deps.now())
    const params = req.params as { id: string; sessionId: string }
    await childAccess(deps.db, ctx, params.id)
    const sessions = await practiceHistory(deps.db, params.id, 0, params.sessionId)
    if (!sessions[0]) throw notFound('That practice session was not found.')
    return { session: sessions[0] }
  })
  app.post('/v1/coach/groups/:id/practice-sessions/preview', async req => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const groupId = stringParam((req.params as { id: string }).id, 'group id')
    const input = parse(practiceInputSchema, req.body)
    validatePracticeDate(input, deps.now())
    const result = await practiceMembers(deps.db, ctx, groupId, input)
    return { preview: { members: result.members.map(({ curriculumKey: _key, ...member }) => member) } }
  })
  app.post('/v1/coach/groups/:id/practice-sessions', async (req, reply) => {
    const ctx = requireRole(await resolveSession(deps.db, req, deps.now()), 'coach')
    const groupId = stringParam((req.params as { id: string }).id, 'group id')
    const input = parse(groupPracticeCreateSchema, req.body)
    validatePracticeDate(input, deps.now())
    const result = await deps.db.transaction(async tx => {
      const group = await practiceMembers(tx, ctx, groupId, input)
      return savePractice(tx, ctx, input, input.childIds, deps.now().toISOString(), { id: groupId, name: group.name })
    })
    reply.status(201)
    return result
  })
}
