import { useEffect, useState } from 'react'
import { skillForProgressKey } from '@mgs/gymnastics'
import { practiceSession, practiceSessions, type PracticeSession } from '../../api'
import { restoreChildPosition } from '../../navigation'

export function PracticeHistory({ childId, sessionId, onOpen, revision = 0 }: { childId: string; sessionId?: string; onOpen?: (id: string) => void; revision?: number }) {
  const [sessions, setSessions] = useState<PracticeSession[]>([])
  const [next, setNext] = useState<number | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let cancelled = false
    setBusy(true); setError(''); setSessions([])
    const fetch = sessionId ? practiceSession(childId, sessionId).then(result => ({ sessions: [result.session], nextOffset: null })) : practiceSessions(childId)
    void fetch.then(result => {
      if (!cancelled) { setSessions(result.sessions); setNext(result.nextOffset); restoreChildPosition() }
    }).catch(reason => { if (!cancelled) setError(reason instanceof Error ? reason.message : 'Could not load practice.') })
      .finally(() => { if (!cancelled) setBusy(false) })
    return () => { cancelled = true }
  }, [childId, sessionId, revision, retry])
  const more = async () => {
    if (next === null || busy) return
    setBusy(true); setError('')
    try {
      const result = await practiceSessions(childId, next)
      setSessions(items => [...items, ...result.sessions]); setNext(result.nextOffset)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load more practice.') }
    finally { setBusy(false) }
  }
  return <section className="adult-panel practice-panel"><h3>{sessionId ? 'Practice session' : 'Practice history'}</h3>
    {error && <div role="alert"><p className="inline-error">{error}</p><button className="button secondary" onClick={() => setRetry(value => value + 1)}>Try again</button></div>}
    {busy && <p role="status">Loading practice…</p>}
    {!busy && !error && !sessions.length && <p>No practice logged yet. Start with the skills practiced today.</p>}
    <ul className="practice-history">{sessions.map(session => <li key={session.id}>
      <h4>{onOpen && !sessionId ? <button type="button" className="text-button" onClick={() => onOpen(session.id)}>{session.practiceDate}</button> : <time dateTime={session.practiceDate}>{session.practiceDate}</time>}</h4>
      <p>Recorded by {session.recorderRole === 'child' ? 'the gymnast' : `a ${session.recorderRole}`}{session.groupName ? ` · ${session.groupName}` : ''}</p>
      <ul>{session.skills.map(skill => <li key={skill.skillKey}>{skillForProgressKey(skill.skillKey)?.name ?? skill.skillKey}{skill.skillKey.includes('@') ? ` · ${skill.skillKey.split('@')[1]}N` : ''}</li>)}</ul>
    </li>)}</ul>
    {next !== null && <button type="button" className="button secondary" disabled={busy} onClick={() => void more()}>Load more practice</button>}
  </section>
}
