import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, ChevronDown, MessageCircle, Trophy, Users } from 'lucide-react'
import { events, skillForProgressKey, validProgressKeys } from '@mgs/gymnastics'
import type { ChildDashboardResponse, ChildActivityTarget, MySkill, SkillActivity } from '@mgs/contracts'
import { ApiError, childActivity, childDashboard, markInboxRead, type ChildProfile } from '../api'
import { navigateChild, parseChildRoute, restoreChildPosition, type ChildRoute } from '../navigation'
import { PracticeLogForm } from './practice/PracticeLogForm'
import { PracticeHistory } from './practice/PracticeHistory'
import { Avatar } from './Avatar'
import { SkillThumbnail } from './SkillThumbnail'

const nameFor = (key: string) => `${skillForProgressKey(key)?.name ?? key}${key.includes('@') ? ` · ${key.split('@')[1]}N` : ''}`

export function ChildTabs({ childId }: { childId: string }) {
  const [route, setRoute] = useState(() => parseChildRoute(location.hash, childId))
  useEffect(() => {
    const sync = () => setRoute(parseChildRoute(location.hash, childId))
    sync()
    window.addEventListener('childnavigate', sync); window.addEventListener('popstate', sync); window.addEventListener('hashchange', sync)
    return () => { window.removeEventListener('childnavigate', sync); window.removeEventListener('popstate', sync); window.removeEventListener('hashchange', sync) }
  }, [childId])
  const tabs = [{ kind: 'home', label: 'Home' }, { kind: 'browse', label: 'All skills' }, { kind: 'practice', label: 'Practice' }, { kind: 'activity', label: 'Notifications' }] as const
  return <>{tabs.map(tab => {
    const active = route.kind === tab.kind || (tab.kind === 'browse' && route.kind === 'event') || (tab.kind === 'practice' && route.kind === 'session')
    return <button type="button" key={tab.kind} className={active ? 'selected' : ''} aria-current={active ? 'page' : undefined} onClick={() => navigateChild(childId, { kind: tab.kind })}>{tab.label}</button>
  })}</>
}
function activityLabel(item: SkillActivity) {
  switch (item.type) {
    case 'stage_learn': return 'Now learning'
    case 'stage_prac': return 'Now practicing'
    case 'stage_cleared': return 'Progress reset'
    case 'skill_signed': return 'Adult sign-off added'
    case 'skill_revoked': return 'Adult sign-off removed'
    case 'skill_note': return 'Shared note updated'
    case 'skill_note_removed': return 'Shared note removed'
    case 'group_focus': return 'Added to group focus'
    case 'practice_logged': return 'Practice recorded'
    case 'goal_changed': return 'Your focus changed'
    case 'mode_activated': return 'Competitive mode activated'
    case 'mode_downgraded': return 'Returned to Rec'
    default: return 'Profile update'
  }
}

function ChildActivity({ child, open }: { child: ChildProfile; open: (target: ChildActivityTarget) => void }) {
  const [items, setItems] = useState<SkillActivity[]>([])
  const [next, setNext] = useState<number | null>(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const load = async (offset = 0) => {
    setBusy(true); setError('')
    try {
      const result = await childActivity(child.id, offset)
      setItems(current => offset ? [...current, ...result.items] : result.items)
      setNext(result.nextOffset)
      restoreChildPosition()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load updates.') }
    finally { setBusy(false) }
  }
  useEffect(() => { void load() }, [child.id])
  const visit = (item: SkillActivity) => {
    if (item.id.startsWith('inbox:') && !item.readAt) void markInboxRead(item.id.slice(6)).catch(() => {})
    if (item.target) open(item.target)
  }
  return <section className="child-home-section"><h2>Notifications</h2><p>Skill changes, notes and practice from the last 30 days.</p>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {!busy && !error && !items.length && <p>Nothing new yet. Your next practice or skill update will appear here.</p>}
    <ul className="child-activity-list">{items.map(item => <li key={item.id}>
      {item.target ? <button type="button" onClick={() => visit(item)}>{item.skillKey ? <SkillThumbnail skillKey={item.skillKey}/> : <span className="notification-icon" aria-hidden="true">•</span>}<span><strong>{activityLabel(item)}</strong>{item.skillKey && <span>{nameFor(item.skillKey)}</span>}<time dateTime={item.occurredAt}>{new Date(item.occurredAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></span><ArrowRight size={18}/></button>
        : <div><strong>{activityLabel(item)}</strong>{item.skillKey && <span>{nameFor(item.skillKey)}</span>}<time dateTime={item.occurredAt}>{new Date(item.occurredAt).toLocaleDateString()}</time></div>}
    </li>)}</ul>
    {busy && <p role="status">Loading updates…</p>}
    {(next !== null || error) && <button type="button" className="button secondary" disabled={busy} onClick={() => void load(next ?? 0)}>{error ? 'Try again' : 'Load more updates'}</button>}
  </section>
}

function MySkills({ skills, open, browse }: { skills: MySkill[]; open: (target: ChildActivityTarget) => void; browse: () => void }) {
  const [expanded, setExpanded] = useState<string[]>(() => history.state?.childExpanded ?? [])
  const toggle = (id: string) => {
    setExpanded(current => {
      const next = current.includes(id) ? current.filter(value => value !== id) : [...current, id]
      history.replaceState({ ...history.state, childExpanded: next }, '')
      return next
    })
  }
  return <section className="child-home-section my-skills"><h3>My skills</h3><p>What you’re working on, and what changed recently.</p>
    {!skills.length && <p className="child-quiet">No recent skill updates. When your coach adds a focus or your progress changes, it will appear here.</p>}
    {events.map(event => {
      const related = skills.filter(skill => skill.eventId === event.id)
      if (!related.length) return null
      const isOpen = expanded.includes(event.id)
      const noteCount = related.filter(skill => skill.hasNote).length
      const practiceCount = related.filter(skill => skill.lastPracticeDate).length
      const focusCount = related.filter(skill => skill.focusGroups.length).length
      const summary = [practiceCount ? `${practiceCount} practiced` : '', focusCount ? `${focusCount} in focus` : '', noteCount ? `${noteCount} with new notes` : '', related.some(skill => skill.stageChanged) ? 'Progress updated' : ''].filter(Boolean).join(' · ')
      return <div className="my-skills-event" key={event.id} style={{ '--accent': event.color } as React.CSSProperties}>
        <button type="button" className="my-skills-toggle" aria-expanded={isOpen} aria-controls={`my-skills-${event.id}`} onClick={() => toggle(event.id)}>
          <span className="tab-dot" aria-hidden="true"/><span><strong>{event.title}</strong><small>{summary}</small></span><ChevronDown size={20} className={isOpen ? 'expanded' : ''}/>
        </button>
        {isOpen && <ul id={`my-skills-${event.id}`} className="my-skills-items">{related.map(skill => <li key={skill.skillKey}>
          <button type="button" onClick={() => open({ kind: skill.hasNote ? 'note' : 'skill', skillKey: skill.skillKey, curriculumKey: skill.curriculumKey })}><SkillThumbnail skillKey={skill.skillKey}/><span><strong>{nameFor(skill.skillKey)}</strong>
            <small>{[skill.lastPracticeDate ? `Practiced ${skill.lastPracticeDate}` : '', skill.focusGroups.length ? `Focus: ${skill.focusGroups.join(', ')}` : '', skill.hasNote ? 'New shared note' : '', skill.stageChanged ? 'Progress updated' : ''].filter(Boolean).join(' · ')}</small>
          </span><ArrowRight size={18}/></button>
        </li>)}</ul>}
      </div>
    })}
    <button type="button" className="text-button child-browse" onClick={browse}><BookOpen size={17}/> Browse all skills</button>
  </section>
}

export function ChildBoard({ child, sessionExpired, renderEvent }: {
  child: ChildProfile; sessionExpired: () => void;
  renderEvent: (route: Extract<ChildRoute, { kind: 'event' }>) => ReactNode
}) {
  const [route, setRoute] = useState(() => parseChildRoute(location.hash, child.id))
  const [dashboard, setDashboard] = useState<ChildDashboardResponse | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (new URLSearchParams(location.hash.slice(1)).get('child') !== child.id) {
      history.replaceState({ childDepth: 0 }, '', `#${new URLSearchParams({ child: child.id, view: 'home' })}`)
    }
    const sync = () => setRoute(parseChildRoute(location.hash, child.id))
    sync()
    window.addEventListener('popstate', sync); window.addEventListener('childnavigate', sync); window.addEventListener('hashchange', sync)
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener('childnavigate', sync); window.removeEventListener('hashchange', sync) }
  }, [child.id])
  useEffect(() => {
    let cancelled = false
    void childDashboard(child.id).then(result => {
      if (!cancelled) { setDashboard(result); setError(''); if (route.kind !== 'event') restoreChildPosition() }
    }).catch(reason => {
      if (cancelled) return
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not load your board.')
    })
    return () => { cancelled = true }
  }, [child.id, revision, route.kind])
  const go = (destination: ChildRoute) => navigateChild(child.id, destination)
  const open = (target: ChildActivityTarget) => {
    if (target.kind === 'practice') go({ kind: 'session', sessionId: target.sessionId })
    else if (target.kind === 'skill' || target.kind === 'note') {
      const skill = skillForProgressKey(target.skillKey)
      if (skill) go({ kind: 'event', eventId: skill.eventId, target })
    } else go({ kind: 'home' })
  }
  const back = () => {
    if (Number(history.state?.childDepth) > 0) history.back()
    else go({ kind: 'home' })
  }
  const backButton = <button type="button" className="text-button child-back" onClick={back}><ArrowLeft size={18}/> Back</button>
  if (route.kind === 'event') {
    if (route.target && (route.target.curriculumKey !== child.curriculumKey || !validProgressKeys(child.mode).has(route.target.skillKey)
      || skillForProgressKey(route.target.skillKey)?.eventId !== route.eventId)) {
      return <main className="child-home" id="main">{backButton}<h2>This skill is from a different program</h2><p>Your history is preserved. Browse the skills in your current program instead.</p><button type="button" className="button secondary" onClick={() => go({ kind: 'browse' })}>Browse current skills</button></main>
    }
    return <>{backButton}{renderEvent(route)}</>
  }
  return <main className="child-home" id="main">
    {route.kind !== 'home' && backButton}
    {error && <div role="alert"><p className="inline-error">{error}</p><button type="button" className="button secondary" onClick={() => setRevision(value => value + 1)}>Try again</button></div>}
    {!dashboard && !error && <p role="status">Loading your practice board…</p>}
    {route.kind === 'activity' ? <ChildActivity child={child} open={open}/>
      : route.kind === 'practice' ? <>{child.mode === 'competitive' && dashboard && <PracticeLogForm child={child} focusKeys={dashboard.mySkills.filter(skill => skill.focusGroups.length).map(skill => skill.skillKey)} onSaved={() => setRevision(value => value + 1)}/>}<PracticeHistory childId={child.id} revision={revision} onOpen={sessionId => go({ kind: 'session', sessionId })}/></>
      : route.kind === 'session' ? <PracticeHistory childId={child.id} sessionId={route.sessionId}/>
      : route.kind === 'celebrations' ? <section className="child-home-section"><h2>Celebrations</h2><p>Your adult-approved achievements stay here.</p>{dashboard?.milestones.filter(item => item.earned).length ? dashboard.milestones.filter(item => item.earned).map(item => <article className="child-milestone" key={item.id}><Trophy size={25}/><div><h3>{item.title}</h3><p>{item.description}</p></div></article>) : <p>Your first sign-off will appear here. There’s time to practice.</p>}</section>
      : route.kind === 'browse' ? <section className="child-home-section"><h2>Browse all skills</h2><p>Choose an apparatus. You can update unsigned Competitive skills; adult sign-offs stay protected.</p><div className="child-browse-list">{events.map(event => <button type="button" className="button secondary" key={event.id} onClick={() => go({ kind: 'event', eventId: event.id })}>{event.title}<ArrowRight size={18}/></button>)}</div></section>
      : dashboard && <>
        <section className="practice-welcome"><div><h2>{child.firstName}’s practice board</h2><p>Your focus, practice and progress, one skill at a time.</p></div><Avatar seed={`child:${child.id}:${child.avatarKey}`} label={`${child.firstName} ${child.lastInitial}`} size="large"/></section>
        {dashboard.goals.length > 0 && <section className="child-focus-summary"><h3>My focus</h3><ul>{dashboard.goals.map(goal => <li key={goal.slot}>{goal.text}</li>)}</ul></section>}
        {child.mode === 'competitive' && <button type="button" className="button primary child-log-practice" onClick={() => go({ kind: 'practice' })}><CalendarDays size={21}/> Log practice</button>}
        <MySkills skills={dashboard.mySkills} open={open} browse={() => go({ kind: 'browse' })}/>
        <div className="child-destinations">
          <button type="button" aria-expanded={false} onClick={() => go({ kind: 'activity' })}><MessageCircle size={24}/><span><strong>Notifications</strong><small>Open skill updates and shared notes</small></span><ChevronDown size={20}/></button>
          <button type="button" aria-expanded={false} onClick={() => go({ kind: 'celebrations' })}><Trophy size={24}/><span><strong>Celebrations</strong><small>{dashboard.milestones.filter(item => item.earned).length} earned achievements</small></span><ArrowRight size={20}/></button>
        </div>
        <details className="child-connections-details"><summary><Users size={20}/> My coaches and groups</summary><div>
          <h3>Coaches</h3>{dashboard.coaches.length ? <ul>{dashboard.coaches.map(coach => <li className="person-row" key={coach.accountId}><Avatar seed={`account:${coach.accountId}`} label={`${coach.firstName} ${coach.lastInitial}`} size="small"/><span>{coach.firstName} {coach.lastInitial}</span></li>)}</ul> : <p>No coach is connected yet.</p>}
          <h3>Groups</h3>{dashboard.groups.length ? <ul>{dashboard.groups.map(group => <li className="person-row" key={group.id}><Avatar seed={`account:${group.coach.accountId}`} label={`${group.coach.firstName} ${group.coach.lastInitial}`} size="small"/><span><strong>{group.name}</strong> · {group.categoryName} · Coach {group.coach.firstName} {group.coach.lastInitial}</span></li>)}</ul> : <p>No group memberships yet.</p>}
        </div></details>
      </>}
  </main>
}
