import type { ChildActivityTarget } from '@mgs/contracts'

export type ChildRoute =
  | { kind: 'home' | 'activity' | 'celebrations' | 'practice' | 'browse' }
  | { kind: 'event'; eventId: string; target?: Extract<ChildActivityTarget, { kind: 'skill' | 'note' }> }
  | { kind: 'session'; sessionId: string }

export function childRouteHash(childId: string, route: ChildRoute) {
  const params = new URLSearchParams({ child: childId, view: route.kind })
  if (route.kind === 'event') {
    params.set('event', route.eventId)
    if (route.target) {
      params.set('skill', route.target.skillKey)
      params.set('curriculum', route.target.curriculumKey)
      params.set('asset', route.target.kind)
    }
  }
  if (route.kind === 'session') params.set('session', route.sessionId)
  return `#${params}`
}

export function parseChildRoute(hash: string, childId: string): ChildRoute {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (params.get('child') !== childId) return { kind: 'home' }
  const kind = params.get('view')
  if (kind === 'event' && ['fx', 'ph', 'sr', 'vt', 'pb', 'hb'].includes(params.get('event') ?? '')) {
    const key = params.get('skill'), curriculum = params.get('curriculum'), asset = params.get('asset')
    return { kind, eventId: params.get('event')!, ...(key && curriculum && (asset === 'skill' || asset === 'note')
      ? { target: { kind: asset, skillKey: key, curriculumKey: curriculum } } : {}) }
  }
  if (kind === 'session' && /^[a-zA-Z0-9-]{1,100}$/.test(params.get('session') ?? '')) return { kind, sessionId: params.get('session')! }
  if (kind === 'activity' || kind === 'celebrations' || kind === 'practice' || kind === 'browse') return { kind }
  return { kind: 'home' }
}

export function navigateChild(childId: string, route: ChildRoute) {
  history.replaceState({ ...history.state, childScroll: window.scrollY }, '')
  history.pushState({ childScroll: 0, childExpanded: [], childDepth: (Number(history.state?.childDepth) || 0) + 1 }, '', childRouteHash(childId, route))
  window.dispatchEvent(new Event('childnavigate'))
  window.scrollTo({ top: 0, behavior: 'instant' })
}

export function restoreChildPosition() {
  const top = Number(history.state?.childScroll) || 0
  requestAnimationFrame(() => window.scrollTo({ top, behavior: 'instant' }))
}
