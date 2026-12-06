import test from 'node:test'
import assert from 'node:assert/strict'
import { childRouteHash, parseChildRoute, type ChildRoute } from './navigation'

test('child navigation round-trips exact assets and isolates profile identity', () => {
  const routes: ChildRoute[] = [
    { kind: 'home' }, { kind: 'activity' }, { kind: 'celebrations' }, { kind: 'practice' }, { kind: 'browse' },
    { kind: 'session', sessionId: 'session-1' },
    { kind: 'event', eventId: 'vt', target: { kind: 'note', skillKey: 'vt-1@9', curriculumKey: 'competitive-boys' } },
  ]
  for (const route of routes) {
    assert.deepEqual(parseChildRoute(childRouteHash('child-a', route), 'child-a'), route)
    assert.deepEqual(parseChildRoute(childRouteHash('child-a', route), 'child-b'), { kind: 'home' })
  }
  assert.deepEqual(parseChildRoute('#child=a&view=event&event=unknown', 'a'), { kind: 'home' })
})
