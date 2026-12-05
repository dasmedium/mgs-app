import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, CircleHelp, CloudDownload, CloudUpload, Medal, Pencil, Sparkles, X } from 'lucide-react'
import Draw from './Draw'
import { events, levelNames, recSkills, skillForProgressKey, validProgressKeys, vaultChart, ageEligibility, checklist, eligibilityDate, eventProgress, minAge, progressKey, type EventData, type Skill } from '@mgs/gymnastics'
import { formatDate, highestStatus, isPrescribedVault, loadState, recentMarks, status, statusKey, statusLevels, storageKey, today, validateState, type Stage, type State } from './state'
import { checkPin, coachActive, coachSessionMs, hashPin, validPin } from './coach'
import { addGroupFocusSkill, addGroupMember, ApiError, adultUnlock, apiToken, applyGroupAction, approveModeUpgrade, childDashboard as fetchChildDashboard, children as fetchChildren, clearApiToken, coachChildren as fetchCoachChildren, coachRoster as fetchCoachRoster, coaches as fetchCoaches, confirmCoach, createChild, createCoachCategory, createCoachGroup, createGroupInvitation, createInvitation, deleteCoachCategory, deleteCoachGroup, deleteGoal, deleteNote, downgradeMode, goals as fetchGoals, groupInvitationPreview, groupInvitations as fetchGroupInvitations, inbox as fetchInbox, invitationPreview, markAllInboxRead, markInboxRead, me, notes as fetchNotes, previewGroupAction, progress as fetchProgress, redeemGroupInvitation, redeemInvitation, register as registerAccount, removeGroupFocusSkill, removeGroupMember, requestModeUpgrade, revokeCoach, revokeGroupInvitation, revokeSkill, saveGoal, saveNote, setAccountPin, setProgress, signIn, signOut, signSkill, startChildSession, updateCoachCategory, updateCoachGroupDetails, type Account, type ChildProfile, type CoachGroupInvitation, type CoachLink, type CoachRoster, type CoachRosterGroup, type CreatedGroupInvitation, type CreatedInvitation, type GoalEntry, type GroupActionPreview, type GroupInvitationPreview, type InboxItem, type InvitationPreview, type NoteEntry, type ProgressEntry } from './api'

type SignDialog = { skill: Skill; event: EventData; level: number }
type EditStatus = (skill: Skill, level: number, next: Stage | null) => void
function roleLabel(skill: Skill, level: number) {
  const role = skill.roles[level]
  return role?.value ?? (role?.kind === 'Super Skill' ? 'SS' : role?.kind === 'Start value' ? role.value : role?.kind)
}
function eventForMode(event: EventData, mode?: 'rec' | 'competitive') {
  if (mode !== 'rec') return event
  return {
    ...event,
    skills: recSkills.filter(skill => skill.eventId === event.id).map(skill => ({ ...skill, roles: {} })),
    levels: [],
    scoring: [],
    groups: '',
  } as EventData
}
function progressForMode(state: State, event: EventData, mode?: 'rec' | 'competitive') {
  if (mode !== 'rec') return eventProgress(state, event)
  const skills = event.skills
  const ready = skills.filter(skill => status(state, skill, 0)?.s === 'comp').length
  const practicing = skills.filter(skill => ['prac', 'comp'].includes(status(state, skill, 0)?.s ?? '')).length
  const current = {
    ...checklist(state, event, 1),
    total: skills.length,
    ready,
    practicing,
    percent: skills.length ? Math.round(100 * ready / skills.length) : 0,
    practicingPercent: skills.length ? Math.round(100 * practicing / skills.length) : 0,
  }
  return {
    levels: Array.from({ length: 10 }, (_, index) => ({ ...current, level: index + 1 })),
    practicing: practicing ? 1 : 0,
    competing: ready ? 1 : 0,
    skillsReady: ready ? 1 : 0,
    eligible: ageEligibility({ dob: state.dob, meet: state.meet }),
    focus: 1,
    current,
    top: false,
  }
}
function trapDialogKeys(e: React.KeyboardEvent<HTMLDivElement>, close: () => void) {
  if (e.key === 'Escape') { e.preventDefault(); close() }
  if (e.key !== 'Tab') return
  const focusable = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')]
  const first = focusable[0], last = focusable[focusable.length - 1]
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}
function ranges(skill: Skill) {
  const parts: string[] = []
  let start = 0, end = 0, label = ''
  const flush = () => { if (start) parts.push(`${start}N${start === end ? '' : `–${end}N`} ${label}`) }
  for (let level = 1; level <= 11; level++) {
    const role = skill.roles[level]
    const next = role ? (role.kind === 'Super Skill' ? 'Super Skill' : role.kind === 'Start value' ? role.value! : role.kind) : ''
    if (next && next === label && level === end + 1) end = level
    else { flush(); start = next ? level : 0; end = level; label = next }
  }
  return parts.join(' · ')
}

function Ring({ value, color, size = 65 }: { value: number; color: string; size?: number }) {
  return <div className="ring" style={{ width: size, height: size, background: `conic-gradient(${color} ${value}%, #e9edea 0)` }} aria-label={`${value}% progress`}>
    <div className="ring-inside">{value}<span>%</span></div>
  </div>
}

function inboxLabel(item: InboxItem) {
  switch (item.type) {
    case 'goal_changed': return `${item.child.firstName}’s focus changed`
    case 'skill_note': return `A note was added for ${item.child.firstName}`
    case 'skill_note_removed': return `A note was removed for ${item.child.firstName}`
    case 'mode_upgrade_requested': return `Competitive mode was requested for ${item.child.firstName}`
    case 'coach_link_requested': return `A coach requested access to ${item.child.firstName}`
    case 'coach_link_confirmed': return `A coach was confirmed for ${item.child.firstName}`
    case 'coach_link_revoked': return `A coach was removed from ${item.child.firstName}’s profile`
    case 'group_invitation_received': return `${item.child.firstName} was invited to ${item.group?.name ?? 'a coach group'}${item.group?.mode === 'competitive' ? ' · Competitive group' : ''}`
    case 'group_invite_redeemed': return `A guardian joined ${item.child.firstName} to your group`
    default: return `There is an update for ${item.child.firstName}`
  }
}

function AdultInboxPanel({ sessionExpired }: { sessionExpired: () => void }) {
  const [items, setItems] = useState<InboxItem[]>([])
  const [unread, setUnread] = useState(0)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState<Set<string>>(() => new Set())
  const [actionBusy, setActionBusy] = useState('')

  const load = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await fetchInbox()
      setItems(result.items)
      setUnread(result.unread)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not load updates.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void load()
    const refresh = () => {
      if (document.visibilityState === 'visible') void load()
    }
    const timer = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const read = async (id: string) => {
    try {
      await markInboxRead(id)
      setItems(current => current.map(item => item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item))
      setUnread(current => Math.max(0, current - 1))
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not mark that update read.')
    }
  }
  const readAll = async () => {
    try {
      await markAllInboxRead()
      const now = new Date().toISOString()
      setItems(current => current.map(item => ({ ...item, readAt: item.readAt ?? now })))
      setUnread(0)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not mark updates read.')
    }
  }

  const confirm = async (item: InboxItem) => {
    if (actionBusy) return
    setActionBusy(item.id)
    setError('')
    try {
      await confirmCoach(item.childId, item.refId)
      setConfirmed(current => new Set(current).add(item.id))
      setItems(current => current.map(entry => entry.id === item.id ? { ...entry, resolved: true } : entry))
      if (!item.readAt) await read(item.id)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not confirm that coach.')
    } finally {
      setActionBusy('')
    }
  }
  const joinGroup = async (item: InboxItem) => {
    if (actionBusy) return
    setActionBusy(item.id)
    setError('')
    try {
      await redeemGroupInvitation(item.refId, item.childId)
      setItems(current => current.map(entry => entry.id === item.id ? { ...entry, resolved: true } : entry))
      if (!item.readAt) await read(item.id)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not join that group.')
    } finally {
      setActionBusy('')
    }
  }

  return <section className="adult-panel family-inbox" aria-labelledby="family-inbox-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">KEEP IN STEP</p><h3 id="family-inbox-title">Inbox</h3><p>Updates from your family’s profiles and coaching connections.</p></div>{unread > 0 && <button type="button" className="text-button" onClick={() => void readAll()}>Mark all read</button>}</div>
      {error && <p className="inline-error" role="alert">{error}</p>}
    {busy ? <p className="adult-panel-empty">Loading updates…</p> : items.length ? <ul className="inbox-list">{items.map(item => {
      const isRequest = item.type === 'coach_link_requested'
      const isGroupInvitation = item.type === 'group_invitation_received'
      const handled = isRequest && (item.resolved || confirmed.has(item.id))
      return <li key={item.id} className={item.readAt ? '' : 'unread'}>
        <div><strong>{inboxLabel(item)}</strong>{isGroupInvitation && item.group && <small className="inbox-context">Coach {item.group.coach.firstName} {item.group.coach.lastInitial} · {item.group.mode === 'competitive' ? 'Joining does not change Competitive mode.' : 'Joining adds this group to the profile.'}</small>}<time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></div>
        <div className="inbox-actions">
          {isRequest && !handled && <button type="button" className="button primary inbox-confirm" disabled={!!actionBusy} onClick={() => void confirm(item)}>{actionBusy === item.id ? 'Confirming…' : 'Confirm coach'}</button>}
          {isGroupInvitation && !item.resolved && <button type="button" className="button primary inbox-confirm" disabled={!!actionBusy} onClick={() => void joinGroup(item)}>{actionBusy === item.id ? 'Joining…' : 'Review invitation'}</button>}
          {handled && <span className="inbox-confirmed">Confirmed</span>}
          {isGroupInvitation && item.resolved && <span className="inbox-confirmed">Handled</span>}
          {!item.readAt && <button type="button" className="text-button" onClick={() => void read(item.id)}>Mark read</button>}
        </div>
      </li>
    })}</ul> : <p className="adult-panel-empty">No updates yet. Changes to goals, notes, and coaching links will appear here.</p>}
  </section>
}

function AdultGoalsPanel({ child, sessionExpired }: { child: ChildProfile; sessionExpired: () => void }) {
  const [goals, setGoals] = useState<GoalEntry[]>([])
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const [busySlot, setBusySlot] = useState<number | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await fetchGoals(child.id)
      setGoals(result.goals)
      setDrafts(Object.fromEntries(result.goals.map(goal => [goal.slot, goal.text])))
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not load focus slots.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => { void load() }, [child.id])

  const save = async (slot: number) => {
    const text = (drafts[slot] ?? '').trim()
    const existing = goals.find(goal => goal.slot === slot)
    if (!text && !existing) return
    setBusySlot(slot)
    setError('')
    try {
      if (!text) {
        await deleteGoal(child.id, slot, existing?.version)
        setGoals(current => current.filter(goal => goal.slot !== slot))
        setDrafts(current => ({ ...current, [slot]: '' }))
      } else {
        const result = await saveGoal(child.id, slot, text, existing?.version)
        setGoals(current => [...current.filter(goal => goal.slot !== slot), result.goal].sort((a, b) => a.slot - b.slot))
        setDrafts(current => ({ ...current, [slot]: result.goal.text }))
      }
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else if (reason instanceof ApiError && reason.code === 'version_conflict') {
        setError('That focus changed on another device. The latest version is loaded — save again to apply your change.')
        try {
          const latest = await fetchGoals(child.id)
          setGoals(latest.goals)
        } catch {
          // Keep the conflict message; the next save will surface any session error.
        }
      } else setError(reason instanceof Error ? reason.message : 'Could not save that focus.')
    } finally {
      setBusySlot(null)
    }
  }

  return <section className="adult-panel" aria-labelledby="adult-focus-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">{child.access === 'coach' ? 'COACHING GUIDANCE' : 'FAMILY GUIDANCE'}</p><h3 id="adult-focus-title">{child.access === 'coach' ? 'Focus plan' : 'My Focus'}</h3><p>Choose up to three simple places for this gymnast to put attention.</p></div></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {busy ? <p className="adult-panel-empty">Loading focus slots…</p> : <div className="goal-list">{[1, 2, 3].map(slot => <div className="goal-row" key={slot}><span className="goal-number">{slot}</span><input aria-label={`Focus ${slot}`} maxLength={200} placeholder={slot === 1 ? 'What would help this week?' : 'Add another focus'} value={drafts[slot] ?? ''} onChange={event => setDrafts(current => ({ ...current, [slot]: event.target.value }))}/><button type="button" className="button secondary" disabled={busySlot !== null} onClick={() => void save(slot)}>{busySlot === slot ? 'Saving…' : goals.some(goal => goal.slot === slot) && !(drafts[slot] ?? '').trim() ? 'Clear' : 'Save'}</button></div>)}</div>}
  </section>
}

function AdultNotesPanel({ child, sessionExpired }: { child: ChildProfile; sessionExpired: () => void }) {
  const [notes, setNotes] = useState<NoteEntry[]>([])
  const [selectedSkill, setSelectedSkill] = useState('')
  const [body, setBody] = useState('')
  const [pin, setPin] = useState('')
  const [editing, setEditing] = useState<NoteEntry | null>(null)
  const [removing, setRemoving] = useState(false)
  const [busy, setBusy] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const options = useMemo(() => [...validProgressKeys(child.mode)]
    .map(key => ({ key, skill: skillForProgressKey(key) }))
    .filter(entry => !!entry.skill && !notes.some(note => note.skillKey === entry.key)), [child.mode, notes])
  const skillName = (key: string) => skillForProgressKey(key)?.name ?? key
  const load = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await fetchNotes(child.id)
      setNotes(result.notes)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not load skill notes.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    setNotes([])
    setEditing(null)
    setBody('')
    setPin('')
    setSelectedSkill('')
    void load()
  }, [child.id, child.mode])

  const beginEdit = (note: NoteEntry) => {
    setEditing(note)
    setRemoving(false)
    setSelectedSkill(note.skillKey)
    setBody(note.body)
    setPin('')
    setError('')
  }
  const cancelEdit = () => {
    setEditing(null)
    setRemoving(false)
    setSelectedSkill('')
    setBody('')
    setPin('')
    setError('')
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const text = body.trim()
    if (!text || !selectedSkill) return
    if (editing && !pin) { setError('Enter your signing PIN to edit this note.'); return }
    setSaving(true)
    setError('')
    try {
      const result = await saveNote(child.id, selectedSkill, text, {
        ...(editing ? { pin, version: editing.version } : {}),
      })
      setNotes(current => [result.note, ...current.filter(note => note.skillKey !== result.note.skillKey)])
      cancelEdit()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not save that note.')
    } finally {
      setSaving(false)
    }
  }
  const remove = async () => {
    if (!editing) return
    if (!pin) { setError('Enter your signing PIN to remove this note.'); return }
    setSaving(true)
    setError('')
    try {
      await deleteNote(child.id, editing.skillKey, pin, editing.version)
      setNotes(current => current.filter(note => note.skillKey !== editing.skillKey))
      cancelEdit()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not remove that note.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="adult-panel" aria-labelledby="adult-notes-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">SKILL CONTEXT</p><h3 id="adult-notes-title">Notes</h3><p>Keep useful observations close to the skill, without turning practice into a score.</p></div></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {busy ? <p className="adult-panel-empty">Loading notes…</p> : <div className="notes-layout"><div className="note-list">{notes.length ? notes.map(note => <article className="note-item" key={note.skillKey}><div><h4>{skillName(note.skillKey)}{note.legacy && <small>From Rec</small>}</h4><p>{note.body}</p><p className="note-byline">{note.author.username}{note.lastEditedBy && note.lastEditedBy.username !== note.author.username ? ` · edited by ${note.lastEditedBy.username}` : ''}</p><time dateTime={note.updatedAt}>Updated {new Date(note.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time></div>{!note.legacy && <button type="button" className="text-button" onClick={() => beginEdit(note)}>Edit</button>}</article>) : <p className="adult-panel-empty">No notes yet. Add one when an observation will help next time.</p>}</div><form className="note-editor" onSubmit={submit}><div className="field"><label htmlFor="note-skill">Skill</label><select id="note-skill" disabled={!!editing} value={selectedSkill} onChange={event => setSelectedSkill(event.target.value)}><option value="">Choose a skill</option>{editing && <option value={editing.skillKey}>{skillName(editing.skillKey)}</option>}{options.map(option => <option key={option.key} value={option.key}>{option.skill?.name ?? option.key}</option>)}</select></div><label className="field">Observation <textarea required maxLength={2000} rows={4} value={body} onChange={event => setBody(event.target.value)} placeholder="What should the family remember?"/></label>{editing && <label className="field">Signing PIN <input required type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={event => setPin(event.target.value)}/></label>}<div className="note-actions"><button type="submit" className="button primary" disabled={saving || !selectedSkill}>{saving ? 'Saving…' : editing ? 'Save note' : 'Add note'}</button>{editing && <><button type="button" className="remove-button" disabled={saving} onClick={() => setRemoving(true)}>Remove</button>{removing && <button type="button" className="button secondary" disabled={saving} onClick={() => void remove()}>Confirm remove</button>}<button type="button" className="button secondary" onClick={cancelEdit}>Cancel</button></>}</div></form></div>}
  </section>
}

function CompetitiveModePanel({ child, sessionExpired, onChanged }: { child: ChildProfile; sessionExpired: () => void; onChanged?: () => void }) {
  const [pending, setPending] = useState(child.pendingMode === 'competitive')
  const [pin, setPin] = useState('')
  const [downgradeOpen, setDowngradeOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const guardian = child.access === 'guardian'
  useEffect(() => {
    setPending(child.pendingMode === 'competitive')
    setPin('')
    setDowngradeOpen(false)
    setError('')
  }, [child.id, child.mode, child.pendingMode])

  const request = async () => {
    if (busy) return
    setBusy('request')
    setError('')
    try {
      const result = await requestModeUpgrade(child.id)
      setPending(result.child.pendingMode === 'competitive')
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not request Competitive mode.')
    } finally { setBusy('') }
  }
  const approve = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!pin.trim() || busy) return
    setBusy('approve')
    setError('')
    try {
      await approveModeUpgrade(child.id, pin)
      setPin('')
      onChanged?.()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not approve Competitive mode.')
    } finally { setBusy('') }
  }

  const downgrade = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!pin.trim() || busy) return
    setBusy('downgrade')
    setError('')
    try {
      await downgradeMode(child.id, pin)
      setPin('')
      setDowngradeOpen(false)
      onChanged?.()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not return this profile to Rec.')
    } finally { setBusy('') }
  }

  if (child.mode === 'competitive') {
    if (!guardian) return null
    return <section className="adult-panel mode-upgrade-panel" aria-labelledby="mode-upgrade-title">
      <div className="adult-panel-heading"><div><p className="section-kicker">PROGRAM</p><h3 id="mode-upgrade-title">Competitive mode</h3><p>Competitive progress remains preserved if you return this profile to Rec. Your signing PIN is required.</p></div></div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {!downgradeOpen
        ? <button type="button" className="button secondary" disabled={!!busy} onClick={() => setDowngradeOpen(true)}>Return to Rec</button>
        : <form className="mode-approve-form" onSubmit={downgrade}>
          <p className="field-hint">This restores the saved Rec progress and notes. Competitive activity remains in the profile history.</p>
          <label className="field">Signing PIN <input type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={event => setPin(event.target.value)} placeholder="Enter your signing PIN" /></label>
          <div className="note-actions"><button type="submit" className="button primary" disabled={!!busy || !pin.trim()}>{busy === 'downgrade' ? 'Returning…' : 'Confirm return to Rec'}</button><button type="button" className="button secondary" disabled={!!busy} onClick={() => { setDowngradeOpen(false); setPin(''); setError('') }}>Cancel</button></div>
        </form>}
    </section>
  }

  return <section className="adult-panel mode-upgrade-panel" aria-labelledby="mode-upgrade-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">PROGRAM</p><h3 id="mode-upgrade-title">Competitive mode</h3><p>{guardian ? 'Rec profiles stay Rec until a guardian approves Competitive mode with their signing PIN.' : 'Ask the guardian to approve Competitive mode. A group membership alone never changes the program.'}</p></div></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {!pending
      ? <button type="button" className="button primary" disabled={!!busy} onClick={() => void request()}>{busy === 'request' ? 'Sending…' : guardian ? 'Enable Competitive mode' : 'Request Competitive mode'}</button>
      : guardian
        ? <form className="mode-approve-form" onSubmit={approve}><label className="field">Signing PIN <input type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={event => setPin(event.target.value)} placeholder="Enter your signing PIN" /></label><button type="submit" className="button primary" disabled={!!busy || !pin.trim()}>{busy === 'approve' ? 'Approving…' : 'Approve Competitive mode'}</button></form>
        : <p className="invite-status" role="status">Request sent. The guardian must approve it with their signing PIN.</p>}
  </section>
}

function AdultFeedbackPanel({ child, sessionExpired, onChanged }: { child: ChildProfile; sessionExpired: () => void; onChanged?: () => void }) {
  const who = child.access === 'coach' ? 'Coaching tools' : 'Adult tools'
  return <section className="adult-feedback" aria-label={`${who} for ${child.firstName}`}><AdultGoalsPanel child={child} sessionExpired={sessionExpired}/><CompetitiveModePanel child={child} sessionExpired={sessionExpired} onChanged={onChanged}/>{child.mode === 'competitive' && <AdultNotesPanel child={child} sessionExpired={sessionExpired}/>}</section>
}

const invitePathToken = () => {
  try {
    const match = window.location.pathname.match(/^\/invite\/([^/]+)\/?$/)
    if (match) return decodeURIComponent(match[1])
    return new URLSearchParams(window.location.search).get('invite') ?? ''
  } catch { return '' }
}

const joinPathToken = () => {
  try {
    const match = window.location.pathname.match(/^\/join\/([^/]+)\/?$/)
    if (match) return decodeURIComponent(match[1])
    return new URLSearchParams(window.location.search).get('join') ?? ''
  } catch { return '' }
}

const joinTokenKey = 'mgs-join-token-v1'
const readJoinToken = () => {
  const pathToken = joinPathToken()
  if (pathToken) {
    try { sessionStorage.setItem(joinTokenKey, pathToken) } catch { /* state still holds the token */ }
    return pathToken
  }
  try { return sessionStorage.getItem(joinTokenKey) ?? '' } catch { return '' }
}
const forgetJoinToken = () => {
  try { sessionStorage.removeItem(joinTokenKey) } catch { /* the in-memory token is cleared by the caller */ }
}

const extractInviteToken = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed, window.location.origin)
    const match = url.pathname.match(/\/invite\/([^/]+)/)
    if (match) return decodeURIComponent(match[1])
    const query = url.searchParams.get('invite')
    if (query) return query
  } catch { /* a bare code is not a URL */ }
  return trimmed.replace(/^mgs:\/\/invite\//, '')
}

const formatDateTime = (value: string) => new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// The API also returns a native deep link (mgs://invite). The web app shares a
// normal /invite/<token> URL so it opens in a browser and can be pasted in-app.
const inviteShareLink = (invitation: CreatedInvitation) => `${window.location.origin}/invite/${encodeURIComponent(invitation.token)}`

function AdultCoachesPanel({ child, sessionExpired }: { child: ChildProfile; sessionExpired: () => void }) {
  const [items, setItems] = useState<CoachLink[] | null>(null)
  const [email, setEmail] = useState('')
  const [created, setCreated] = useState<CreatedInvitation | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [about, setAbout] = useState('')

  const load = async () => {
    try {
      const result = await fetchCoaches(child.id)
      setItems(result.coaches)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not load coaching connections.')
      setItems([])
    }
  }
  useEffect(() => { setItems(null); setError(''); void load() }, [child.id])

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy('create')
    setError('')
    setCopied(false)
    try {
      const result = await createInvitation(child.id, email.trim() || undefined)
      setCreated(result.invitation)
      setEmail('')
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not create an invitation.')
    } finally { setBusy('') }
  }

  const confirm = async (coach: CoachLink) => {
    if (busy) return
    setBusy(coach.accountId)
    setError('')
    try {
      await confirmCoach(child.id, coach.accountId)
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not confirm that coach.')
    } finally { setBusy('') }
  }

  const remove = async (coach: CoachLink) => {
    if (busy) return
    setBusy(coach.accountId)
    setError('')
    try {
      await revokeCoach(child.id, coach.accountId)
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not remove that coach.')
    } finally { setBusy('') }
  }

  const copy = async () => {
    if (!created) return
    try {
      await navigator.clipboard.writeText(inviteShareLink(created))
      setCopied(true)
    } catch {
      setError('Could not copy the link. Select it and copy manually.')
    }
  }

  return <section className="adult-panel coaches-panel" aria-labelledby="coaches-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">SHARE WITH CARE</p><h3 id="coaches-title">Coaches</h3><p>Invite a coach you trust. A linked coach sees this gymnast’s skills, focus, and notes — never the family dashboard or other children.</p></div></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    <form className="invite-create" onSubmit={create}>
      <label className="field">Coach email <span className="field-hint">Optional. A targeted invitation activates as soon as that coach accepts it.</span><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="coach@example.com" /></label>
      <button type="submit" className="button primary" disabled={!!busy}>{busy === 'create' ? 'Creating…' : 'Create invitation'}</button>
    </form>
    {created && <div className="invite-result" role="status">
      <p><strong>Invitation ready</strong> · expires {formatDateTime(created.expiresAt)}{created.targeted ? ' · targeted' : ' · the coach’s request needs your confirmation'}</p>
      <div className="invite-share"><label className="field">Invitation link <input readOnly value={inviteShareLink(created)} onFocus={event => event.currentTarget.select()}/></label><button type="button" className="button secondary" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy link'}</button></div>
      <p className="field-hint">Share this privately. The link works once{created.targeted ? ' for the invited email.' : ' and expires after use.'}</p>
    </div>}
    {items === null ? <p className="adult-panel-empty">Loading coaching connections…</p> : items.length ? <ul className="coach-list">{items.map(coach => <li key={coach.accountId}>
      <div className="coach-identity"><strong>{coach.firstName} {coach.lastInitial}</strong><span>{coach.displayCode} · @{coach.username}</span><small>{coach.status === 'pending' ? 'Waiting for your confirmation' : 'Linked'}</small>{about === coach.accountId && <div className="coach-about"><p><strong>Display code</strong> {coach.displayCode}</p><p><strong>Linked</strong> {formatDateTime(coach.linkedAt)}</p><p>This is the identity shared with your family. Contact details stay private.</p></div>}</div>
      <div className="coach-actions"><button type="button" className="text-button" onClick={() => setAbout(current => current === coach.accountId ? '' : coach.accountId)}>{about === coach.accountId ? 'Hide' : 'About'}</button>{coach.status === 'pending' && <button type="button" className="button primary coach-confirm" disabled={!!busy} onClick={() => void confirm(coach)}>{busy === coach.accountId ? 'Working…' : 'Confirm'}</button>}<button type="button" className="remove-button" disabled={!!busy} onClick={() => void remove(coach)}>{busy === coach.accountId ? 'Working…' : 'Remove'}</button></div>
    </li>)}</ul> : <p className="adult-panel-empty">No coaches linked yet.</p>}
  </section>
}

function CoachInvitePanel({ initialToken = '', onLinked, onDismiss, sessionExpired }: { initialToken?: string; onLinked: (status: 'active' | 'pending') => void; onDismiss?: () => void; sessionExpired: () => void }) {
  const [input, setInput] = useState(initialToken)
  const [token, setToken] = useState(initialToken ? extractInviteToken(initialToken) : '')
  const [preview, setPreview] = useState<InvitationPreview | null>(null)
  const [status, setStatus] = useState<'active' | 'pending' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!token) { setPreview(null); return }
    let cancelled = false
    setBusy(true)
    setError('')
    invitationPreview(token).then(result => { if (!cancelled) setPreview(result.invitation) })
      .catch(reason => {
        if (cancelled) return
        if (reason instanceof ApiError && reason.status === 401) sessionExpired()
        else if (reason instanceof ApiError && (reason.status === 404 || reason.status === 410)) setError('That invitation was not found or has expired.')
        else setError(reason instanceof Error ? reason.message : 'Could not check that invitation.')
      })
      .finally(() => { if (!cancelled) setBusy(false) })
    return () => { cancelled = true }
  }, [token])

  const check = (event: React.FormEvent) => {
    event.preventDefault()
    setToken(extractInviteToken(input))
  }

  const accept = async () => {
    if (!preview || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await redeemInvitation(token)
      setStatus(result.status)
      onLinked(result.status)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not accept that invitation.')
    } finally { setBusy(false) }
  }

  return <section className="adult-panel coach-invite-panel" aria-labelledby="coach-invite-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">COACH ACCESS</p><h3 id="coach-invite-title">{initialToken ? 'Coach invitation' : 'Have an invitation?'}</h3><p>Paste the code or link a family shared. Nothing is visible until you accept; the family may still need to confirm.</p></div>{onDismiss && <button type="button" className="text-button" onClick={onDismiss}>Back to my account</button>}</div>
    <form className="invite-create" onSubmit={check}>
      <label className="field">Invitation code or link <input value={input} onChange={event => setInput(event.target.value)} placeholder="Paste a code or /invite/… link" /></label>
      <button type="submit" className="button primary" disabled={busy || !input.trim()}>{busy ? 'Checking…' : 'Check invitation'}</button>
    </form>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {status && <p className="invite-status" role="status">{status === 'active' ? 'You are linked. The gymnast will appear in your roster.' : 'Request sent. The family must confirm before the gymnast appears.'}</p>}
    {preview && <div className="invite-preview">
      <p className="section-kicker">INVITATION</p>
      <h4>{preview.child.firstName} {preview.child.lastInitial}</h4>
      <p>{preview.child.mode === 'rec' ? 'Rec' : 'Competitive'} profile · expires {formatDateTime(preview.expiresAt)}</p>
      {preview.canRedeem
        ? <button type="button" className="button primary" disabled={busy} onClick={() => void accept()}>{busy ? 'Accepting…' : 'Accept invitation'}</button>
        : <p className="inline-error">This invitation is for a coach account. Sign in with the coach account the family invited.</p>}
    </div>}
  </section>
}

function InviteLanding({ onAuth }: { onAuth: () => void }) {
  return <main className="account-start" id="main">
    <div className="account-start-mark">✦</div>
    <p className="section-kicker">COACH INVITATION</p>
    <h2>Sign in to continue</h2>
    <p className="account-start-copy">Use the coach account the family invited, or create one now. The invitation is kept until you accept it.</p>
    <button type="button" className="button primary" onClick={onAuth}>Sign in or create a coach account</button>
  </main>
}

function InviteChildGate({ onReturn }: { onReturn: () => void }) {
  return <main className="account-start" id="main">
    <div className="account-start-mark">✦</div>
    <p className="section-kicker">ADULT ACCOUNT NEEDED</p>
    <h2>Return to Adult view</h2>
    <p className="account-start-copy">This invitation belongs to the adult account. Return to Adult view to choose how to continue.</p>
    <button type="button" className="button primary" onClick={onReturn}>Return to Adult view</button>
  </main>
}

function GroupInviteLanding({ onAuth }: { onAuth: () => void }) {
  return <main className="account-start" id="main">
    <div className="account-start-mark">✦</div>
    <p className="section-kicker">GROUP INVITATION</p>
    <h2>Sign in to join</h2>
    <p className="account-start-copy">A coach shared a group invitation. Sign in to your guardian account, or create one, then choose which gymnast joins the group.</p>
    <button type="button" className="button primary" onClick={onAuth}>Sign in or create a guardian account</button>
  </main>
}

function GroupInvitePanel({ token, children, onJoined, onDismiss, sessionExpired }: {
  token: string
  children: ChildProfile[]
  onJoined: (childId: string, groupName: string, modeActivated: boolean) => void
  onDismiss: () => void
  sessionExpired: () => void
}) {
  const [preview, setPreview] = useState<GroupInvitationPreview | null>(null)
  const [childId, setChildId] = useState('')
  const [consent, setConsent] = useState(false)
  const [approveCompetitive, setApproveCompetitive] = useState(false)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const selectedChild = children.find(child => child.id === childId)
  const canOfferCompetitive = preview?.group.mode === 'competitive' && selectedChild?.mode === 'rec'

  useEffect(() => {
    let cancelled = false
    setBusy(true)
    setError('')
    groupInvitationPreview(token).then(result => { if (!cancelled) setPreview(result.invitation) })
      .catch(reason => {
        if (cancelled) return
        if (reason instanceof ApiError && reason.status === 401) sessionExpired()
        else if (reason instanceof ApiError && (reason.status === 404 || reason.status === 410)) setError('That group invitation was not found or has expired.')
        else setError(reason instanceof Error ? reason.message : 'Could not check that invitation.')
      })
      .finally(() => { if (!cancelled) setBusy(false) })
    return () => { cancelled = true }
  }, [token])

  const join = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!preview || !childId || !consent || busy) return
    const approving = canOfferCompetitive && approveCompetitive
    if (approving && !pin.trim()) {
      setError('Enter your signing PIN to approve Competitive mode, or uncheck the option.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await redeemGroupInvitation(token, childId, approving ? { approveCompetitive: true, pin } : {})
      onJoined(childId, result.group.name, result.modeActivated)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else if (reason instanceof ApiError && (reason.status === 404 || reason.status === 410)) setError('That group invitation is no longer valid.')
      else setError(reason instanceof Error ? reason.message : 'Could not join that group.')
    } finally { setBusy(false) }
  }

  return <section className="adult-panel group-invite-panel" aria-labelledby="group-invite-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">GROUP INVITATION</p><h3 id="group-invite-title">Join a coach’s group</h3><p>A linked coach invited a gymnast to a training group. Only a guardian can accept.</p></div><button type="button" className="text-button" onClick={onDismiss}>Not now</button></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    {!preview && busy && <p className="adult-panel-empty">Checking invitation…</p>}
    {preview && <>
      <div className="invite-preview">
        <p className="section-kicker">{preview.group.categoryName} · {preview.group.mode === 'competitive' ? 'Competitive group' : 'Rec group'}</p>
        <h4>{preview.group.name}</h4>
        <p>Coach {preview.coach.firstName} {preview.coach.lastInitial} · {preview.coach.displayCode} · expires {formatDateTime(preview.expiresAt)}</p>
      </div>
      {preview.canRedeem
        ? children.length
          ? <form className="group-join-form" onSubmit={join}>
            <label className="field">Which gymnast is joining?<select value={childId} onChange={event => { setChildId(event.target.value); setApproveCompetitive(false); setPin('') }}><option value="">Choose a gymnast</option>{children.map(child => <option key={child.id} value={child.id}>{child.firstName} {child.lastInitial} · {child.mode === 'rec' ? 'Rec' : 'Competitive'}</option>)}</select></label>
            <label className="consent-row"><input type="checkbox" aria-label="Guardian consent" checked={consent} onChange={event => setConsent(event.target.checked)}/><span>I’m this gymnast’s guardian and agree to share their first name, last initial, display code, and age with this coach. The coach never sees the birthday or family contact details.</span></label>
            {preview.group.mode === 'competitive' && selectedChild && <p className="field-hint">This is a Competitive group. Joining it does not change the gymnast’s program unless you approve Competitive mode below.</p>}
            {canOfferCompetitive && <label className="consent-row"><input type="checkbox" aria-label="Also approve Competitive mode" checked={approveCompetitive} onChange={event => { setApproveCompetitive(event.target.checked); if (!event.target.checked) setPin('') }}/><span><strong>Also approve Competitive mode</strong> for this gymnast. This uses your signing PIN and preserves their Rec history as read-only evidence.</span></label>}
            {canOfferCompetitive && approveCompetitive && <label className="field">Signing PIN <input type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={event => setPin(event.target.value)} placeholder="Enter your signing PIN" /></label>}
            {preview.group.mode === 'competitive' && selectedChild?.mode === 'competitive' && <p className="field-hint">This gymnast is already in Competitive mode.</p>}
            <button type="submit" className="button primary" disabled={busy || !childId || !consent}>{busy ? 'Joining…' : 'Join group'}</button>
          </form>
          : <p className="adult-panel-empty">Add a gymnast profile first, then reopen this invitation.</p>
        : <p className="inline-error">Only a guardian account can accept a group invitation. A coach cannot join a group this way.</p>}
    </>}
  </section>
}

function GroupActionPanel({ group, sessionExpired, onChanged }: {
  group: CoachRosterGroup
  sessionExpired: () => void
  onChanged: () => Promise<void>
}) {
  const [focusDraft, setFocusDraft] = useState('')
  const [actionSkill, setActionSkill] = useState(group.focusSkills[0] ?? '')
  const [actionStage, setActionStage] = useState<'learn' | 'prac'>('prac')
  const [preview, setPreview] = useState<GroupActionPreview | null>(null)
  const [results, setResults] = useState<Array<{ childId: string; status: string; reason?: string }>>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const skillName = (key: string) => skillForProgressKey(key)?.name ?? key
  const focusOptions = group.focusSkills.length ? group.focusSkills : recSkills.map(skill => skill.id)

  const addFocus = async () => {
    if (!focusDraft || busy) return
    setBusy('focus')
    setError('')
    try {
      await addGroupFocusSkill(group.id, focusDraft)
      setFocusDraft('')
      setActionSkill(current => current || focusDraft)
      await onChanged()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not add that group focus.')
    } finally { setBusy('') }
  }

  const removeFocus = async (skillKey: string) => {
    if (busy) return
    setBusy('focus')
    setError('')
    try {
      await removeGroupFocusSkill(group.id, skillKey)
      if (actionSkill === skillKey) setActionSkill('')
      await onChanged()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not remove that group focus.')
    } finally { setBusy('') }
  }

  const previewAction = async () => {
    if (!actionSkill || busy) return
    setBusy('preview')
    setError('')
    setResults([])
    try {
      const result = await previewGroupAction(group.id, actionSkill, actionStage)
      setPreview(result.preview)
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not preview that group action.')
    } finally { setBusy('') }
  }

  const applyAction = async () => {
    if (!preview || busy) return
    const expected = preview.members.filter(member => member.eligible).map(member => ({
      childId: member.childId,
      version: member.currentVersion,
    }))
    if (!expected.length) return
    setBusy('apply')
    setError('')
    try {
      const result = await applyGroupAction(group.id, preview.skillKey, preview.stage, expected)
      setResults(result.results)
      setPreview(null)
      await onChanged()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not apply that group action.')
    } finally { setBusy('') }
  }

  return <div className="group-action-panel">
    <div className="group-action-heading"><div><h4>Group work</h4><p>Set shared focus skills, then preview unsigned Learn or Practice updates.</p></div><span>Safe bulk actions</span></div>
    {error && <p className="inline-error" role="alert">{error}</p>}
    <div className="group-focus-list">{group.focusSkills.length ? group.focusSkills.map(skillKey => <span key={skillKey} className="group-focus-chip">{skillName(skillKey)}<button type="button" aria-label={`Remove ${skillName(skillKey)} group focus`} disabled={!!busy} onClick={() => void removeFocus(skillKey)}>×</button></span>) : <small>No focus skills yet.</small>}</div>
    <div className="group-action-row">
      <select aria-label={`Add a focus skill to ${group.name}`} value={focusDraft} onChange={event => setFocusDraft(event.target.value)}><option value="">Add focus skill</option>{recSkills.filter(skill => !group.focusSkills.includes(skill.id)).map(skill => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select>
      <button type="button" className="button secondary" disabled={!!busy || !focusDraft} onClick={() => void addFocus()}>{busy === 'focus' ? 'Saving…' : 'Add focus'}</button>
    </div>
    <div className="group-action-row">
      <select aria-label={`Bulk skill for ${group.name}`} value={actionSkill} onChange={event => { setActionSkill(event.target.value); setPreview(null) }}><option value="">Choose skill to update</option>{focusOptions.map(skillKey => <option key={skillKey} value={skillKey}>{skillName(skillKey)}</option>)}</select>
      <select aria-label={`Bulk stage for ${group.name}`} value={actionStage} onChange={event => { setActionStage(event.target.value as 'learn' | 'prac'); setPreview(null) }}><option value="learn">Set Learning</option><option value="prac">Set Practicing</option></select>
      <button type="button" className="button secondary" disabled={!!busy || !actionSkill} onClick={() => void previewAction()}>{busy === 'preview' ? 'Checking…' : 'Preview'}</button>
    </div>
    {preview && <div className="group-action-preview" role="status"><strong>Preview: {skillName(preview.skillKey)} → {preview.stage === 'prac' ? 'Practicing' : 'Learning'}</strong><ul>{preview.members.map(member => <li key={member.childId} className={member.eligible ? 'eligible' : 'excluded'}><span>{member.child.firstName} {member.child.lastInitial}</span><small>{member.eligible ? member.currentStage ? `Currently ${member.currentStage}` : 'Not started' : member.reason?.replaceAll('_', ' ')}</small></li>)}</ul><button type="button" className="button primary" disabled={busy === 'apply' || !preview.members.some(member => member.eligible)} onClick={() => void applyAction()}>{busy === 'apply' ? 'Applying…' : 'Apply to eligible gymnasts'}</button></div>}
    {results.length > 0 && <p className="group-action-result">{results.filter(result => result.status === 'applied').length} applied · {results.filter(result => result.status === 'conflict').length} conflicts · {results.filter(result => result.status === 'skipped').length} skipped</p>}
  </div>
}

function CoachGroupsPanel({ sessionExpired }: { sessionExpired: () => void }) {
  const [roster, setRoster] = useState<CoachRoster | null>(null)
  const [children, setChildren] = useState<ChildProfile[]>([])
  const [invitations, setInvitations] = useState<CoachGroupInvitation[]>([])
  const [created, setCreated] = useState<CreatedGroupInvitation | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [newCategoryName, setNewCategoryName] = useState('')
  const [editingCategory, setEditingCategory] = useState('')
  const [editCategoryName, setEditCategoryName] = useState('')
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState('')
  const [groupName, setGroupName] = useState('')
  const [groupMode, setGroupMode] = useState<'rec' | 'competitive'>('rec')
  const [editingGroup, setEditingGroup] = useState('')
  const [editName, setEditName] = useState('')
  const [editMode, setEditMode] = useState<'rec' | 'competitive'>('rec')
  const [editCategoryId, setEditCategoryId] = useState('')
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState('')
  const [memberDrafts, setMemberDrafts] = useState<Record<string, string>>({})
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const load = async () => {
    try {
      const [rosterResult, inviteResult, childResult] = await Promise.all([
        fetchCoachRoster(),
        fetchGroupInvitations(),
        fetchCoachChildren(),
      ])
      setRoster(rosterResult)
      setInvitations(inviteResult.invitations)
      setChildren(childResult.children)
      setCategoryId(current => rosterResult.categories.some(category => category.id === current)
        ? current
        : rosterResult.categories[0]?.id ?? '')
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not load your groups.')
    }
  }
  useEffect(() => { void load() }, [])

  const addGroup = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !categoryId || !groupName.trim()) return
    setBusy('group')
    setError('')
    try {
      await createCoachGroup(categoryId, groupName.trim(), groupMode)
      setGroupName('')
      setGroupMode('rec')
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not create that group.')
    } finally { setBusy('') }
  }

  const addCategory = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !newCategoryName.trim()) return
    setBusy('category')
    setError('')
    try {
      const result = await createCoachCategory(newCategoryName.trim())
      setNewCategoryName('')
      setCategoryId(result.category.id)
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not create that category.')
    } finally { setBusy('') }
  }

  const startEditCategory = (category: { id: string; name: string; isDefault: boolean }) => {
    if (category.isDefault) return
    setEditingCategory(category.id)
    setEditCategoryName(category.name)
    setConfirmDeleteCategory('')
    setError('')
  }

  const saveCategory = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editingCategory || !editCategoryName.trim() || busy) return
    setBusy(`category-${editingCategory}`)
    setError('')
    try {
      await updateCoachCategory(editingCategory, editCategoryName.trim())
      setEditingCategory('')
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not update that category.')
    } finally { setBusy('') }
  }

  const removeCategory = async (categoryIdToDelete: string) => {
    if (busy) return
    setBusy(`category-${categoryIdToDelete}`)
    setError('')
    try {
      await deleteCoachCategory(categoryIdToDelete)
      setEditingCategory('')
      setConfirmDeleteCategory('')
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not delete that category.')
    } finally { setBusy('') }
  }

  const startEditGroup = (group: { id: string; name: string; mode: 'rec' | 'competitive'; categoryId?: string }) => {
    setEditingGroup(group.id)
    setEditName(group.name)
    setEditMode(group.mode)
    setEditCategoryId(group.categoryId ?? '')
    setConfirmDeleteGroup('')
    setError('')
  }

  const saveGroup = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!editingGroup || !editName.trim() || busy) return
    setBusy(`group-${editingGroup}`)
    setError('')
    try {
      await updateCoachGroupDetails(editingGroup, editName.trim(), editMode, editCategoryId)
      setEditingGroup('')
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not update that group.')
    } finally { setBusy('') }
  }

  const removeGroup = async (groupId: string) => {
    if (busy) return
    setBusy(`group-${groupId}`)
    setError('')
    try {
      await deleteCoachGroup(groupId)
      setEditingGroup('')
      setConfirmDeleteGroup('')
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not delete that group.')
    } finally { setBusy('') }
  }

  const makeInvitation = async (groupId: string, targetChildId?: string) => {
    if (busy) return
    setBusy(groupId)
    setError('')
    setCopied(false)
    try {
      const result = await createGroupInvitation(groupId, targetChildId)
      setCreated(result.invitation)
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not create a group invitation.')
    } finally { setBusy('') }
  }

  const revoke = async (invitation: CoachGroupInvitation) => {
    if (busy) return
    setBusy(invitation.id)
    setError('')
    try {
      await revokeGroupInvitation(invitation.id)
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not revoke that invitation.')
    } finally { setBusy('') }
  }

  const addMember = async (groupId: string) => {
    const childId = memberDrafts[groupId]
    if (!childId || busy) return
    setBusy(`member-${groupId}`)
    setError('')
    try {
      await addGroupMember(groupId, childId)
      setMemberDrafts(current => ({ ...current, [groupId]: '' }))
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not add that gymnast to the group.')
    } finally { setBusy('') }
  }

  const removeMember = async (groupId: string, childId: string) => {
    if (busy) return
    setBusy(`member-${groupId}`)
    setError('')
    try {
      await removeGroupMember(groupId, childId)
      await load()
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) sessionExpired()
      else setError(reason instanceof Error ? reason.message : 'Could not remove that gymnast from the group.')
    } finally { setBusy('') }
  }

  const copy = async () => {
    if (!created) return
    try {
      await navigator.clipboard.writeText(created.joinLink)
      setCopied(true)
    } catch {
      setError('Could not copy the link. Select it and copy manually.')
    }
  }

  const groups = roster?.categories.flatMap(category => category.groups.map(group => ({ ...group, categoryName: category.name }))) ?? []
  const statusLabel = (invitation: CoachGroupInvitation) => invitation.status === 'active' ? 'Open' : invitation.status === 'redeemed' ? 'Joined' : invitation.status === 'revoked' ? 'Revoked' : 'Expired'

  return <section className="adult-panel coach-groups-panel" aria-labelledby="coach-groups-title">
    <div className="adult-panel-heading"><div><p className="section-kicker">GROUPS</p><h3 id="coach-groups-title">Training groups</h3><p>Add a gymnast you already coach directly, or share a single-use QR code or link when a guardian needs to approve the connection.</p></div></div>
    {error && <p className="inline-error" role="alert">{error}</p>}

    {created && <div className="qr-card" role="status">
      <div className="qr-code" aria-label={`QR code for ${created.group.name}`} dangerouslySetInnerHTML={{ __html: created.qrSvg }}/>
      <div className="qr-details">
        <p className="section-kicker">{created.group.categoryName} · {created.group.mode === 'competitive' ? 'Competitive group' : 'Rec group'}</p>
        <h4>{created.group.name}</h4>
         <p className="field-hint">{created.targeted ? 'The intended guardian has a Family Inbox invitation. The link is a backup and will only work for that family.' : 'Scan with a phone camera, or share the link.'} Works once and expires {formatDateTime(created.expiresAt)}.</p>
        <div className="invite-share"><label className="field">Join link <input readOnly value={created.joinLink} onFocus={event => event.currentTarget.select()}/></label><button type="button" className="button secondary" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy link'}</button></div>
        <button type="button" className="text-button" onClick={() => { setCreated(null); setCopied(false) }}>Done</button>
      </div>
    </div>}

    <div className="category-management">
      <div className="section-title"><h4>Categories</h4><span>Organize groups without changing gymnast access</span></div>
      {roster?.categories.map(category => editingCategory === category.id
        ? <form className="category-edit-row" key={category.id} onSubmit={saveCategory}>
          <input value={editCategoryName} maxLength={60} aria-label={`Category name for ${category.name}`} onChange={event => setEditCategoryName(event.target.value)}/>
          <button type="submit" className="button primary" disabled={!!busy || !editCategoryName.trim()}>{busy === `category-${category.id}` ? 'Saving…' : 'Save'}</button>
          <button type="button" className="button secondary" disabled={!!busy} onClick={() => { setEditingCategory(''); setConfirmDeleteCategory('') }}>Cancel</button>
          {!category.isDefault && (confirmDeleteCategory === category.id
            ? <button type="button" className="remove-button" disabled={!!busy} onClick={() => void removeCategory(category.id)}>{busy === `category-${category.id}` ? 'Deleting…' : 'Confirm delete'}</button>
            : <button type="button" className="remove-button" disabled={!!busy} onClick={() => setConfirmDeleteCategory(category.id)}>Delete</button>)}
        </form>
        : <div className="category-row" key={category.id}><span><strong>{category.name}</strong>{category.isDefault && <small>Default</small>}</span>{!category.isDefault && <button type="button" className="text-button" disabled={!!busy} onClick={() => startEditCategory(category)}>Edit</button>}</div>)}
      <form className="category-create-row" onSubmit={addCategory}>
        <input value={newCategoryName} maxLength={60} aria-label="New category name" placeholder="New category name" onChange={event => setNewCategoryName(event.target.value)}/>
        <button type="submit" className="button secondary" disabled={!!busy || !newCategoryName.trim()}>{busy === 'category' ? 'Adding…' : 'Add category'}</button>
      </form>
    </div>

    <form className="invite-create group-create-form" onSubmit={addGroup}>
       <label className="field">Folder <span className="field-hint">Folders organize groups; they do not set a gymnast’s program.</span><select value={categoryId} onChange={event => setCategoryId(event.target.value)}>{roster?.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
      <label className="field">New group name <input value={groupName} maxLength={60} onChange={event => setGroupName(event.target.value)} placeholder="Tuesday squad"/></label>
       <label className="field">Group mode <span className="field-hint">This is group context only; it does not change a gymnast’s program.</span><select aria-label="Group mode" value={groupMode} onChange={event => setGroupMode(event.target.value as 'rec' | 'competitive')}><option value="rec">Rec</option><option value="competitive">Competitive</option></select></label>
      <button type="submit" className="button primary" disabled={!!busy || !categoryId || !groupName.trim()}>{busy === 'group' ? 'Adding…' : 'Add group'}</button>
    </form>

    {roster === null ? <p className="adult-panel-empty">Loading groups…</p> : groups.length
      ? <ul className="group-list">{groups.map(group => {
        const available = children.filter(child => !group.children.some(member => member.id === child.id))
        if (editingGroup === group.id) {
          return <li key={group.id}><form className="group-edit-form" onSubmit={saveGroup}>
            <div className="group-identity"><strong>Edit group</strong><span>{group.categoryName}</span></div>
            <label className="field">Name<input value={editName} maxLength={60} onChange={event => setEditName(event.target.value)} aria-label={`Group name for ${group.name}`} /></label>
             <label className="field">Group mode<select aria-label={`Group mode for ${group.name}`} value={editMode} onChange={event => setEditMode(event.target.value as 'rec' | 'competitive')}><option value="rec">Rec</option><option value="competitive">Competitive</option></select></label>
             <label className="field">Folder<select aria-label={`Group folder for ${group.name}`} value={editCategoryId} onChange={event => setEditCategoryId(event.target.value)}>{roster?.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <div className="group-edit-actions">
              <button type="submit" className="button primary" disabled={!!busy || !editName.trim()}>{busy === `group-${group.id}` ? 'Saving…' : 'Save'}</button>
              <button type="button" className="button secondary" disabled={!!busy} onClick={() => { setEditingGroup(''); setConfirmDeleteGroup('') }}>Cancel</button>
              {confirmDeleteGroup === group.id
                ? <button type="button" className="remove-button" disabled={!!busy} onClick={() => void removeGroup(group.id)}>{busy === `group-${group.id}` ? 'Deleting…' : 'Confirm delete'}</button>
                : <button type="button" className="remove-button" disabled={!!busy} onClick={() => setConfirmDeleteGroup(group.id)}>Delete</button>}
            </div>
          </form></li>
        }
        return <li key={group.id}>
          <div className="group-identity"><strong>{group.name}</strong><span>{group.mode === 'competitive' ? 'Competitive' : 'Rec'} group · {group.categoryName} · {group.children.length} {group.children.length === 1 ? 'gymnast' : 'gymnasts'}</span></div>
          <div className="group-controls">
            {group.children.length > 0 && <ul className="group-members">{group.children.map(child => <li key={child.id}><span>{child.firstName} {child.lastInitial}</span><button type="button" className="text-button" disabled={!!busy} onClick={() => void removeMember(group.id, child.id)}>{busy === `member-${group.id}` ? 'Working…' : 'Remove'}</button></li>)}</ul>}
            {available.length > 0 && <div className="group-member-add"><select aria-label={`Add a linked gymnast to ${group.name}`} value={memberDrafts[group.id] ?? ''} onChange={event => setMemberDrafts(current => ({ ...current, [group.id]: event.target.value }))}><option value="">Choose a linked gymnast</option>{available.map(child => <option key={child.id} value={child.id}>{child.firstName} {child.lastInitial}</option>)}</select><button type="button" className="button secondary" disabled={!!busy || !memberDrafts[group.id]} onClick={() => void addMember(group.id)}>{busy === `member-${group.id}` ? 'Adding…' : 'Add'}</button></div>}
            <button type="button" className="button secondary" disabled={!!busy} onClick={() => startEditGroup(group)}>Edit</button>
             {available.length > 0 && <div className="group-invite-target"><select aria-label={`Target a family for ${group.name}`} value={targetDrafts[group.id] ?? ''} onChange={event => setTargetDrafts(current => ({ ...current, [group.id]: event.target.value }))}><option value="">Target a linked family</option>{available.map(child => <option key={child.id} value={child.id}>{child.firstName} {child.lastInitial}</option>)}</select><button type="button" className="button secondary" disabled={!!busy || !targetDrafts[group.id]} onClick={() => void makeInvitation(group.id, targetDrafts[group.id])}>{busy === group.id ? 'Creating…' : 'Invite family'}</button></div>}
             <button type="button" className="button secondary" disabled={!!busy} onClick={() => void makeInvitation(group.id)}>{busy === group.id ? 'Creating…' : 'QR / link invite'}</button>
           </div>
           <GroupActionPanel group={group} sessionExpired={sessionExpired} onChanged={load}/>
         </li>
      })}</ul>
      : <p className="adult-panel-empty">No groups yet. Add one above to invite a gymnast.</p>}

    {invitations.length > 0 && <div className="invite-history">
      <h4>Recent group invitations</h4>
      <ul className="invite-list">{invitations.map(invitation => <li key={invitation.id}>
        <span className={`invite-badge ${invitation.status}`}>{statusLabel(invitation)}</span>
        <span className="invite-list-main"><strong>{invitation.groupName}</strong><small>{invitation.categoryName} · {formatDateTime(invitation.createdAt)}</small></span>
        {invitation.status === 'active' && <button type="button" className="remove-button" disabled={!!busy} onClick={() => void revoke(invitation)}>{busy === invitation.id ? 'Working…' : 'Revoke'}</button>}
      </li>)}</ul>
    </div>}
  </section>
}

function Overview({ state, select, mode, adultTools }: { state: State; select: (id: string) => void; mode?: 'rec' | 'competitive'; adultTools?: React.ReactNode }) {
  const catalogSkills = events.flatMap(event => eventForMode(event, mode).skills)
  const recent = mode === 'rec'
    ? catalogSkills.flatMap(skill => {
      const mark = status(state, skill, 0)
      return mark?.s === 'comp' ? [{ skill, level: 0, mark }] : []
    }).sort((a, b) => b.mark.d.localeCompare(a.mark.d)).slice(0, 8)
    : recentMarks(state)
  const totals = catalogSkills.reduce((acc, skill) => {
    const mark = highestStatus(state, skill)
    if (mark) acc[mark.s]++
    return acc
  }, { learn: 0, prac: 0, comp: 0 })
  return <main className="content" id="main">
    <div className="intro-row">
      <div><p className="section-kicker">YOUR SKILL BINDER</p><h2>{state.name.trim() ? `${state.name.trim().slice(0, 70)}’s journey` : 'Every skill starts somewhere.'}</h2><p className="muted">A place to practice, grow, and celebrate every sign-off.</p></div>
      <div className="little-star" aria-hidden="true">✳</div>
    </div>
    <div className="totals">
      <div className="total total-blue"><span className="total-icon">L</span><strong>{totals.learn}</strong><span>{mode === 'rec' ? 'Skills introduced' : 'Skills learning'}</span></div>
      <div className="total total-gold"><span className="total-icon">P</span><strong>{totals.prac}</strong><span>{mode === 'rec' ? 'Skills learning' : 'Skills practicing'}</span></div>
      <div className="total total-green"><span className="total-icon">★</span><strong>{totals.comp}</strong><span>{mode === 'rec' ? 'Star Skills' : 'Skills competing'}</span></div>
    </div>
    <div className="section-title"><h3>My events</h3><span>{mode === 'rec' ? 'A level-free foundation for every event' : 'Levels worked out from your skills'}</span></div>
    <div className="event-list">{events.map(rawEvent => {
      const event = eventForMode(rawEvent, mode)
      const p = progressForMode(state, event, mode), current = p.current
      return <button key={event.id} className="event-card" style={{ '--accent': event.color } as React.CSSProperties} onClick={() => select(event.id)}>
        <div className="event-card-main"><Ring value={current.percent} color={event.color} /><div className="event-card-title"><span className="event-index"><span className="dot" /> {event.short}</span><strong>{event.title}</strong>{mode === 'rec' ? <><span className="event-levels">Learning <b>{current.practicing}</b> · Star Skills <b>{current.ready}</b></span><small>{current.ready} of {current.total} skills approved as Star Skills</small></> : <><span className="event-levels">Practicing <b>{levelText(p.practicing)}</b> · Competing <b>{levelText(p.competing)}</b>{p.skillsReady > p.competing && <span className="age-waiting"> ({p.skillsReady}N skills ready; waiting on age)</span>}</span><small>{p.focus}N: {current.ready} of {current.total} signed off for competing</small>{p.focus > p.eligible.max && <span className="overview-age">{ageNote(state, p.focus)}</span>}{p.top && <small>Top level reached 🎉</small>}</>}</div><ArrowRight size={18} className="event-arrow"/></div>
        {mode !== 'rec' && <div className="ladder"><div className="ladder-caption"><span>THE LEVEL LADDER</span><span>1N → 10N</span></div><div className="ladder-bars">{p.levels.map(c => <div key={c.level} className={`ladder-step ${p.competing === c.level ? 'competing-level' : ''} ${p.practicing === c.level && p.practicing !== p.competing ? 'practicing-level' : ''} ${c.level > p.eligible.max ? 'too-young' : ''}`} title={`${c.level > p.eligible.max ? `age ${minAge(c.level)}+ · ` : ''}${c.level}N: ${c.practicingPercent}% practicing or better · ${c.percent}% competing`}><div className="ladder-track"><span className="ladder-practicing" style={{ height: `${c.practicingPercent}%` }}/><span className="ladder-competing" style={{ height: `${c.percent}%` }}/></div><span className="ladder-number">{c.level}</span></div>)}</div></div>}
      </button>
    })}</div>
    <section className="recent"><div className="section-title"><h3>{mode === 'rec' ? 'Recently approved Star Skills' : 'Recently approved for competition'}</h3><Medal size={19}/></div>
      {recent.length ? <ul>{recent.map(({ skill, level, mark }) => <li key={`${skill.id}-${level}`}><span className="recent-check"><Check size={15}/></span><span className="recent-name">{state.text[skill.id]?.n?.trim() || skill.name}<small>{events.find(e => e.id === skill.eventId)?.title}{level ? ` · ${level}N` : ''}</small></span><time dateTime={mark.d}>{formatDate(mark.d)}</time></li>)}</ul> : <p className="empty-recent">The first competition approval will show up here. You’ve got this! ★</p>}
    </section>
    {adultTools}
  </main>
}

const levelText = (level: number) => level ? `${level}N` : '–'
const ageNote = (state: State, level: number) => `🎂 Old enough to compete at ${level}N from ${formatDate(eligibilityDate(state.dob, level))}. He can keep practicing these skills before then.`

function Reference({ event, focus, eligible }: { event: EventData; focus: number; eligible: number }) {
  const vault = event.id === 'vt'
  return <div className="references">
    <details className="reference"><summary><span><span className="reference-icon">▤</span> Levels at a glance</span><ChevronDown size={17}/></summary>
      <div className="table-wrap"><table><thead><tr>{(vault ? ['Level', 'Min age', 'Vault(s)', 'How many', 'Landing judged', 'Tramp board'] : ['Level', 'Min age', 'Start value', 'Difficulty', 'Super Skills max', 'Bonus up to', 'Must include']).map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{event.levels.map((entry, index) => <tr key={index} className={`${index + 1 === focus ? 'focus-row' : ''} ${index + 1 > eligible ? 'age-ineligible' : ''}`} title={index + 1 > eligible ? `age ${minAge(index + 1)}+` : undefined}><th>{index + 1}N</th><td>{minAge(index + 1)}</td>{entry.split('|').map((value, i) => <td key={i}>{value || '—'}</td>)}</tr>)}</tbody></table></div>
      {!vault && event.groups && <p className="reference-foot"><strong>Element groups shown only here (no skill cards):</strong> {event.groups}</p>}
    </details>
    {vault && <details className="reference"><summary><span><span className="reference-icon">▦</span> Vault chart, 7N–10N</span><ChevronDown size={17}/></summary>
      <div className="table-wrap"><table className="chart-table"><thead><tr>{['#', 'Vault', '7N', '8N', '9N', '10N', 'Bonus'].map((h, i) => <th key={h} className={i >= 2 && i <= 5 && i + 5 > eligible ? 'age-ineligible' : ''}>{h}</th>)}</tr></thead><tbody>{vaultChart.map((row, i) => <Fragment key={row.number}><tr className={i === 0 || row.category !== vaultChart[i - 1].category ? 'chart-group' : 'visually-hidden'}><th colSpan={7}>{row.category}</th></tr><tr><th>{row.number}</th><td>{row.name}</td>{row.values.map((v, j) => <td key={j} className={`${j + 7 === focus ? 'focus-row' : ''} ${j + 7 > eligible ? 'age-ineligible' : ''}`}>{v}</td>)}<td>{row.bonus}</td></tr></Fragment>)}</tbody></table></div>
      <p className="reference-foot">Vaults with the same number but a different letter (a/b) count as the same vault. Values are from the handbook’s chart summary (p. 34). A few detail pages disagree: 509 at 8N; 517 at 8N–10N; 501 at 9N.</p>
    </details>}
    <details className="reference"><summary><span><span className="reference-icon">◎</span> How it’s scored</span><ChevronDown size={17}/></summary><ul className="scoring-list">{event.scoring.map((item, i) => <li key={i}>{item}</li>)}</ul></details>
    <details className="reference conflict"><summary><span><span className="reference-icon">⚠</span> Handbook conflicts to check</span><ChevronDown size={17}/></summary><p className="reference-foot">{event.flags}</p></details>
  </div>
}

function StatusControl({ skill, level, state, coach, edit, mode }: { skill: Skill; level: number; state: State; coach: boolean; edit: EditStatus; mode?: 'rec' | 'competitive' }) {
  const mark = status(state, skill, level)
  return <div className="status-control" role="group" aria-label={`${skill.name}${level ? `, ${level}N` : ''} status`}>
    {level > 0 && <p className="status-level">{level}N {roleLabel(skill, level)}</p>}
    <div className="status-buttons">
      {([null, 'learn', 'prac', 'comp'] as const).map(stage => <button key={stage ?? 'none'} type="button" aria-pressed={(mark?.s ?? null) === stage} className={`status-button status-${stage ?? 'none'} ${(mark?.s ?? null) === stage ? 'active' : ''}`} onClick={() => edit(skill, level, stage)}>
        {stage === null ? 'Not started' : stage === 'learn' ? (mode === 'rec' ? 'Introduced' : 'Learning') : stage === 'prac' ? (mode === 'rec' ? 'Learning' : 'Practicing') : mark?.s === 'comp' ? `✓ ${mode === 'rec' ? 'Star Skill' : 'Competing'}` : !coach ? `🔒 ${mode === 'rec' ? 'Star Skill' : 'Competing'}` : mode === 'rec' ? 'Star Skill' : 'Competing'}
      </button>)}
    </div>
    {mark && <p className={`status-detail ${mark.s === 'comp' ? 'approved' : ''}`}>{mark.s === 'comp' ? `${mode === 'rec' ? 'Star Skill approved' : 'Approved for competition'} · ${formatDate(mark.d)}${mark.i ? ` · ${mark.i}` : ''}` : `${mode === 'rec' ? (mark.s === 'prac' ? 'Learning' : 'Introduced') : (mark.s === 'prac' ? 'Practicing' : 'Learning')} since ${formatDate(mark.d)}`}</p>}
  </div>
}

function SkillCard({ skill, event, state, focus, coach, edit, setText, mode, note, canViewNote, canAddNote, canEditNote, onSaveNote }: {
  skill: Skill; event: EventData; state: State; focus: number; coach: boolean; edit: EditStatus;
  setText: (id: string, key: 'n' | 'm', value: string) => void; mode?: 'rec' | 'competitive';
  note?: NoteEntry; canViewNote?: boolean; canAddNote?: boolean; canEditNote?: boolean; onSaveNote?: (skillKey: string, body: string, options?: { pin?: string; version?: number }) => Promise<NoteEntry>;
}) {
  const [noteOpen, setNoteOpen] = useState(false)
  const [editingNote, setEditingNote] = useState(false)
  const [draft, setDraft] = useState('')
  const [notePin, setNotePin] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [noteError, setNoteError] = useState('')
  const saveInlineNote = async (event: React.FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || !onSaveNote || savingNote) return
    if (note && !notePin.trim()) {
      setNoteError('Enter your signing PIN to edit this note.')
      return
    }
    setSavingNote(true)
    setNoteError('')
    try {
      await onSaveNote(skill.id, text, note ? { pin: notePin, version: note.version } : undefined)
      setDraft('')
      setNotePin('')
      setEditingNote(false)
      setNoteOpen(false)
    } catch (reason) {
      setNoteError(reason instanceof Error ? reason.message : 'Could not save that note.')
    } finally { setSavingNote(false) }
  }
  const openNote = () => {
    setNoteOpen(open => !open)
    setEditingNote(false)
    setNoteError('')
    setNotePin('')
    if (note) setDraft(note.body)
  }
  return <article className={`skill-card ${skill.roles[focus] ? 'current-skill' : ''}`} style={{ '--accent': event.color } as React.CSSProperties}>
    <div className="skill-top">
      <Draw skill={skill} color={event.color} />
      <div className="skill-info">
        <span className="skill-label">{event.short.toUpperCase()} · Skill {skill.number}</span>
        {skill.writeIn ? <><label className="write-label" htmlFor={`${skill.id}-n`}>Skill name</label><input id={`${skill.id}-n`} className="text-input write-input" maxLength={500} value={state.text[skill.id]?.n ?? ''} onChange={e => setText(skill.id, 'n', e.target.value)} placeholder="Write in your skill" /><p className="skill-note">{skill.name}</p><label className="my-skill">{event.id === 'vt' ? 'Start value from chart' : 'Value'} <input className="text-input" maxLength={500} value={state.text[skill.id]?.m ?? ''} onChange={e => setText(skill.id, 'm', e.target.value)} placeholder={event.id === 'vt' ? 'e.g. 9N 10.0 · 10N 9.8' : 'Write in the value'} /></label></> : <><h4>{skill.name}</h4>{skill.note && <p className="skill-note">{skill.note}</p>}</>}
        {skill.mySkillField && <label className="my-skill">My skill <input className="text-input" maxLength={500} value={state.text[skill.id]?.m ?? ''} onChange={e => setText(skill.id, 'm', e.target.value)} placeholder="Write your variation" /></label>}
      </div>
    </div>
    <p className="counts"><strong>{event.id === 'vt' && Object.values(skill.roles).some(role => role.kind === 'Start value') ? 'Start value' : 'Where it counts'}</strong><span>{ranges(skill)}</span></p>
    {canViewNote && note && !canAddNote && <div className="skill-note-readonly"><span>Shared note</span><p>{note.body}</p>{note.legacy && <small>Read-only Rec note</small>}</div>}
    {canAddNote && <div className="skill-note-tools">
      <button type="button" className={`skill-note-bubble ${note ? 'has-note' : ''}`} aria-expanded={noteOpen} onClick={openNote}>{note ? 'Note' : 'Add note'}</button>
      {noteOpen && note && !editingNote && <div className="skill-note-popover"><p>{note.body}</p><small>{note.author.username}{note.lastEditedBy && note.lastEditedBy.username !== note.author.username ? ` · edited by ${note.lastEditedBy.username}` : ''}</small>{!note.legacy && canEditNote && <button type="button" className="text-button" onClick={() => { setEditingNote(true); setNoteError('') }}>Edit note</button>}{note.legacy && <small>Read-only Rec note</small>}</div>}
      {noteOpen && note && editingNote && <form className="skill-note-form" onSubmit={saveInlineNote}><textarea required maxLength={2000} rows={3} value={draft} onChange={event => setDraft(event.target.value)} /><input required type="password" inputMode="numeric" autoComplete="current-password" value={notePin} onChange={event => setNotePin(event.target.value)} placeholder="Signing PIN" aria-label="Signing PIN to edit note"/><div className="note-actions"><button type="submit" className="button primary" disabled={savingNote || !draft.trim() || !notePin.trim()}>{savingNote ? 'Saving…' : 'Save note'}</button><button type="button" className="button secondary" onClick={() => { setEditingNote(false); setNotePin(''); setNoteError('') }}>Cancel</button></div></form>}
      {noteOpen && !note && <form className="skill-note-form" onSubmit={saveInlineNote}><textarea required maxLength={2000} rows={3} value={draft} onChange={event => setDraft(event.target.value)} placeholder="What should the family remember?"/><div className="note-actions"><button type="submit" className="button primary" disabled={savingNote || !draft.trim()}>{savingNote ? 'Saving…' : 'Save note'}</button><button type="button" className="button secondary" onClick={() => setNoteOpen(false)}>Cancel</button></div></form>}
      {noteError && <p className="inline-error" role="alert">{noteError}</p>}
    </div>}
    {statusLevels(skill).map(level => <StatusControl key={level} skill={skill} level={level} state={state} coach={coach} edit={edit} mode={mode}/>)}
  </article>
}

function EventView({ event: rawEvent, state, coach, edit, setText, mode, notesChildId, canViewNotes = false, canAddNotes = false, canEditNotes = false }: {
  event: EventData; state: State; coach: boolean; edit: EditStatus;
  setText: (id: string, key: 'n' | 'm', value: string) => void; mode?: 'rec' | 'competitive'; notesChildId?: string;
  canViewNotes?: boolean; canAddNotes?: boolean; canEditNotes?: boolean;
}) {
  const event = eventForMode(rawEvent, mode)
  const [only, setOnly] = useState(false)
  const [notes, setNotes] = useState<NoteEntry[]>([])
  const [notesError, setNotesError] = useState('')
  useEffect(() => {
    if (!notesChildId) { setNotes([]); setNotesError(''); return }
    let cancelled = false
    fetchNotes(notesChildId).then(result => { if (!cancelled) setNotes(result.notes) })
      .catch(reason => { if (!cancelled) setNotesError(reason instanceof Error ? reason.message : 'Could not load skill notes.') })
    return () => { cancelled = true }
  }, [notesChildId])
  const saveInlineNote = async (skillKey: string, body: string, options?: { pin?: string; version?: number }) => {
    if (!notesChildId) throw new Error('Notes are not available here.')
    const result = await saveNote(notesChildId, skillKey, body, options)
    setNotes(current => [result.note, ...current.filter(note => note.skillKey !== result.note.skillKey)])
    return result.note
  }
  const p = progressForMode(state, event, mode), current = p.current
  const visible = event.skills.filter(skill => mode === 'rec' || !only || !!skill.roles[p.focus])
  const categories = [...new Set(visible.map(skill => skill.category))]
  return <main className="content event-view" id="main" style={{ '--accent': event.color } as React.CSSProperties}>
    <div className="event-hero"><div className="event-hero-icon" aria-hidden="true">{({ fx: '✳', ph: '◌', sr: '◎', vt: '↗', pb: 'Ⅱ', hb: '━' } as Record<string, string>)[event.id]}</div><div><p className="section-kicker">YOUR EVENT</p><h2>{event.title}</h2>{mode === 'rec' ? <div className="level-badges"><span className="level-badge practicing-badge">Learning {current.practicing} of {current.total}</span><span className="level-badge competing-badge">Star Skills {current.ready} of {current.total}</span></div> : <div className="level-badges"><span className="level-badge practicing-badge">Practicing {levelText(p.practicing)}</span><span className="level-badge competing-badge">Competing {levelText(p.competing)}</span>{p.skillsReady > p.competing && <span className="level-badge age-badge">{p.skillsReady}N skills ready · Old enough to compete at {p.skillsReady}N from {formatDate(eligibilityDate(state.dob, p.skillsReady))} (age {minAge(p.skillsReady)})</span>}</div>}</div><Ring value={current.percent} color={event.color} size={66}/></div>
    {mode === 'rec' ? <p className="level-explanation">Rec skills do not use levels. Mark a skill as learning, practicing, or a Star Skill when an adult approves it.</p> : <p className="level-explanation">Practicing level = highest level where every requirement is practicing or competing. Competing level = highest level where every requirement is signed off. The ring shows how much of {p.focus}N is signed off for competing.</p>}
    {mode !== 'rec' && <section className="checklist-card" aria-labelledby="checklist-title">
      <div className="checklist-header"><div><h3 id="checklist-title">{p.focus === p.practicing ? 'Practicing at' : 'Working toward'} <strong>Level {p.focus}N</strong></h3><p>{current.practicing} of {current.total} practicing or better · <strong>{current.ready} of {current.total} competing</strong></p>{p.top && <p>Top level reached 🎉</p>}</div><Ring value={current.percent} color={event.color}/></div>
      {p.focus > p.eligible.max && <p className="age-note">{ageNote(state, p.focus)}</p>}
      {current.groups.map(group => <div className="checklist-group" key={group.title}><h4>{group.title}</h4><ul>{group.items.map((item, i) => <li key={i} className={`checklist-item checklist-${item.value === 1 ? 'comp' : item.value >= 2 / 3 ? 'prac' : item.value ? 'learn' : 'none'}`}><span className="checklist-icon" aria-label={item.value === 1 ? 'Competing' : item.value >= 2 / 3 ? 'Practicing' : item.value ? 'Learning' : 'Not started'}>{item.value === 1 ? '✓' : item.value >= 2 / 3 ? 'P' : item.value ? 'L' : '○'}</span><span>{item.label}</span></li>)}</ul></div>)}
      {p.focus >= 6 && <p className="rough-note"><CircleHelp size={16}/> Rough guide: check with the coach that the four element groups are covered.</p>}
    </section>}
    {mode !== 'rec' && <Reference event={event} focus={p.focus} eligible={p.eligible.max} />}
    <div className="skill-heading"><div><h3>{mode === 'rec' ? 'Rec skill sign-offs' : 'Skill sign-offs'}</h3><p>{mode === 'rec' ? 'Learning: introduced · Practicing: working on it · Star Skill: adult-approved (PIN)' : 'Learning: introduced, lots of support · Practicing: minimal support · Competing: coach-approved (PIN)'}</p>{notesError && <p className="inline-error" role="alert">{notesError}</p>}</div>{mode !== 'rec' && <button className={`filter-button ${only ? 'active' : ''}`} aria-pressed={only} onClick={() => setOnly(!only)}>{only ? <Check size={15}/> : null} Only {p.focus}N skills</button>}</div>
    {categories.length ? categories.map(category => {
      const skills = visible.filter(skill => skill.category === category)
       return <section className="category" key={category}><div className="category-title"><h3>{category}</h3><span>{skills.length} {skills.length === 1 ? 'skill' : 'skills'}</span></div><div className="skills">{skills.map(skill => <SkillCard key={skill.id} skill={skill} event={event} state={state} focus={p.focus} coach={coach} edit={edit} setText={setText} mode={mode} note={notes.find(note => note.skillKey === skill.id)} canViewNote={canViewNotes} canAddNote={canAddNotes} canEditNote={canEditNotes} onSaveNote={saveInlineNote}/>)}</div></section>
    }) : <p className="empty-recent">No skills at this level yet. Turn off the filter to see every skill.</p>}
  </main>
}

function ApprovalModal({ dialog, state, close, save, remove }: { dialog: SignDialog; state: State; close: () => void; save: (d: string, i: string) => void; remove: () => void }) {
  const mark = status(state, dialog.skill, dialog.level), existing = mark?.s === 'comp' ? mark : undefined
  const [date, setDate] = useState(existing?.d ?? today())
  const [initials, setInitials] = useState(existing?.i ?? state.initials)
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => { first.current?.focus() }, [])
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="sign-title" onKeyDown={e => trapDialogKeys(e, close)}>
      <button className="modal-close" aria-label="Close" onClick={close}><X size={19}/></button>
      <span className="modal-symbol" style={{ background: '#dcf5e7', color: '#168450' }}>★</span>
      <h2 id="sign-title">{existing ? 'Edit competition approval' : 'Approve for competition'}</h2>
      <p className="modal-subtitle">{state.text[dialog.skill.id]?.n?.trim() || dialog.skill.name}</p>
      <div className="modal-context"><span style={{ color: dialog.event.color }}>{dialog.event.title}</span>{isPrescribedVault(dialog.skill) && <span>{dialog.level}N</span>}<span>Competing</span></div>
      <form onSubmit={e => { e.preventDefault(); if (date) save(date, initials.trim()) }}>
        <label className="field">Date <input ref={first} type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
        <label className="field">Coach initials <input type="text" maxLength={30} autoComplete="off" placeholder="Optional" value={initials} onChange={e => setInitials(e.target.value)}/></label>
        <div className="modal-actions"><button type="submit" className="button primary">{existing ? 'Save' : 'Approve'}</button>{existing && <button type="button" className="remove-button" onClick={remove}>Remove approval</button>}<button type="button" className="button secondary" onClick={close}>Cancel</button></div>
      </form>
    </div>
  </div>
}

function PinModal({ pinHash, remote = false, hasRemotePin = true, close, signedIn }: { pinHash: string; remote?: boolean; hasRemotePin?: boolean; close: () => void; signedIn: (hash?: string, pin?: string) => void }) {
  const [pin, setPin] = useState(''), [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const setup = !pinHash && !remote, mounted = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError('')
    if (setup && !validPin(pin)) { setError('Use 4 to 12 digits.'); return }
    if (setup && pin !== confirmation) { setError("The two PINs don't match."); return }
    if (remote && !hasRemotePin) { setError('Set a signing PIN on your account before approving skills.'); return }
    setBusy(true)
    try {
      if (remote) {
        if (mounted.current) signedIn(undefined, pin)
      } else if (setup) {
        const hash = await hashPin(pin)
        if (mounted.current) signedIn(hash)
      } else if (await checkPin(pin, pinHash)) {
        if (mounted.current) signedIn(undefined, pin)
      } else if (mounted.current) setError("That PIN isn't right.")
    } catch {
      if (mounted.current) setError('Could not check the PIN. Please try again.')
    } finally { if (mounted.current) setBusy(false) }
  }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pin-title" onKeyDown={e => trapDialogKeys(e, close)}>
      <button className="modal-close" aria-label="Close" onClick={close}><X size={19}/></button><span className="modal-symbol">🔒</span>
       <h2 id="pin-title">{setup ? 'Set coach PIN' : 'Coach sign-in'}</h2><p className="modal-subtitle">{remote ? 'Use your account signing PIN. It is never saved in the browser.' : 'Coach mode lasts 15 minutes. The PIN is a speed bump, not real security.'}</p>
        <form onSubmit={submit} noValidate>
        <label className="field">Coach PIN <input autoFocus type="password" inputMode="numeric" autoComplete={setup ? 'new-password' : 'current-password'} value={pin} onChange={e => setPin(e.target.value)} aria-invalid={!!error} aria-describedby={error ? 'pin-error' : undefined}/></label>
        {setup && <label className="field">Repeat PIN <input type="password" inputMode="numeric" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)}/></label>}
        {error && <p id="pin-error" className="inline-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="submit" disabled={busy} className="button primary">{busy ? 'Checking…' : setup ? 'Set PIN' : 'Sign in'}</button><button type="button" className="button secondary" onClick={close}>Cancel</button></div>
      </form>
    </div>
  </div>
}

function AuthModal({ close, signedIn }: { close: () => void; signedIn: (account: Account) => void }) {
  const [mode, setMode] = useState<'sign-in' | 'register'>('sign-in')
  const [role, setRole] = useState<'parent' | 'coach'>('parent')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastInitial, setLastInitial] = useState('')
  const [dob, setDob] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = mode === 'sign-in'
        ? await signIn(email, password)
        : await registerAccount({ email, password, username, firstName, lastInitial, dob, roles: [role], ...(pin ? { pin } : {}) })
      signedIn(result.account)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not connect to the account service.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
    <div className="modal auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title" onKeyDown={event => trapDialogKeys(event, close)}>
      <button className="modal-close" aria-label="Close" onClick={close}><X size={19}/></button>
      <span className="modal-symbol" style={{ background: '#e7f1ff', color: '#3569b8' }}>↗</span>
      <h2 id="auth-title">{mode === 'sign-in' ? 'Sign in to sync' : role === 'coach' ? 'Create a coach account' : 'Create a family account'}</h2>
      <p className="modal-subtitle">{mode === 'sign-in'
        ? 'Your progress stays available on this device, and your account keeps it with your family.'
        : role === 'coach'
          ? 'A coach sees a gymnast only after that gymnast’s guardian links you.'
          : 'Your progress stays available on this device, and your account keeps it with your family.'}</p>
       <form onSubmit={submit}>
        {mode === 'register' && <div className="role-choice" role="group" aria-label="Account type">
          <button type="button" className={role === 'parent' ? 'selected' : ''} aria-pressed={role === 'parent'} onClick={() => setRole('parent')}>Parent / Guardian</button>
          <button type="button" className={role === 'coach' ? 'selected' : ''} aria-pressed={role === 'coach'} onClick={() => setRole('coach')}>Coach</button>
        </div>}
        {mode === 'register' && <div className="auth-grid">
          <label className="field">First name <input required value={firstName} onChange={event => setFirstName(event.target.value)} /></label>
          <label className="field">Last initial <input required maxLength={1} value={lastInitial} onChange={event => setLastInitial(event.target.value)} /></label>
          <label className="field auth-wide">Birthday <input required type="date" value={dob} onChange={event => setDob(event.target.value)} /></label>
           <label className="field auth-wide">Username <span className="field-hint">3–24 lowercase letters, numbers, or underscores; no hyphens.</span><input required autoCapitalize="none" pattern="[a-z][a-z0-9_]{2,23}" title="Use 3–24 lowercase letters, numbers, or underscores, starting with a letter." value={username} onChange={event => setUsername(event.target.value)} placeholder={role === 'coach' ? 'your_coach_name' : 'your_family_name'} /></label>
        </div>}
        <label className="field">Email <input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label className="field">Password <input required type="password" minLength={mode === 'register' ? 10 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} /></label>
        {mode === 'register' && <label className="field">Signing PIN <span className="field-hint">{role === 'coach' ? 'Used to edit notes and co-sign skills. You can add it later.' : 'Optional for now; you can add it later.'}</span><input type="password" inputMode="numeric" minLength={4} maxLength={12} value={pin} onChange={event => setPin(event.target.value)} /></label>}
        {error && <p className="inline-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="submit" disabled={busy} className="button primary">{busy ? 'Working…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}</button><button type="button" className="button secondary" onClick={close}>Cancel</button></div>
      </form>
      <button className="auth-switch" type="button" onClick={() => { setMode(mode === 'sign-in' ? 'register' : 'sign-in'); setError('') }}>{mode === 'sign-in' ? 'Need an account? Create one' : 'Already have an account? Sign in'}</button>
    </div>
  </div>
}

function AdultUnlockModal({ close, fallback, unlocked }: { close: () => void; fallback: () => void; unlocked: (account: Account) => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await adultUnlock(pin)
      unlocked(result.account)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify the signing PIN.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="adult-unlock-title" onKeyDown={event => trapDialogKeys(event, close)}>
      <button className="modal-close" aria-label="Close" onClick={close}><X size={19}/></button>
      <span className="modal-symbol">🔒</span>
      <h2 id="adult-unlock-title">Return to Adult view</h2>
      <p className="modal-subtitle">Use your account signing PIN to unlock the family controls. The PIN is checked by the server and is never saved in the browser.</p>
      <form onSubmit={submit} noValidate>
        <label className="field">Signing PIN <input autoFocus required type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={event => setPin(event.target.value)} aria-invalid={!!error} aria-describedby={error ? 'adult-unlock-error' : undefined}/></label>
        {error && <p id="adult-unlock-error" className="inline-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="submit" disabled={busy} className="button primary">{busy ? 'Checking…' : 'Return to Adult view'}</button><button type="button" className="button secondary" onClick={fallback}>Use password instead</button><button type="button" className="button secondary" onClick={close}>Cancel</button></div>
      </form>
    </div>
  </div>
}

function PinSetupModal({ close, saved }: { close: () => void; saved: () => void }) {
  const [password, setPassword] = useState('')
  const [pin, setPin] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (!validPin(pin)) { setError('Use 4 to 12 digits.'); return }
    if (pin !== confirmation) { setError("The two PINs don't match."); return }
    setBusy(true)
    try {
      await setAccountPin(password, pin)
      saved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update your signing PIN.')
    } finally {
      setBusy(false)
    }
  }
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pin-setup-title" onKeyDown={event => trapDialogKeys(event, close)}>
      <button className="modal-close" aria-label="Close" onClick={close}><X size={19}/></button>
      <span className="modal-symbol">🔒</span>
      <h2 id="pin-setup-title">Set signing PIN</h2>
      <p className="modal-subtitle">Your password confirms the account change. The PIN is used for adult skill approvals.</p>
      <form onSubmit={submit} noValidate>
        <label className="field">Account password <input required type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label className="field">New signing PIN <input required type="password" inputMode="numeric" autoComplete="new-password" value={pin} onChange={event => setPin(event.target.value)} /></label>
        <label className="field">Repeat signing PIN <input required type="password" inputMode="numeric" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
        {error && <p className="inline-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="submit" disabled={busy} className="button primary">{busy ? 'Saving…' : 'Save PIN'}</button><button type="button" className="button secondary" onClick={close}>Cancel</button></div>
      </form>
    </div>
  </div>
}

function ChildSetup({ created, close, modal = false }: { created: (child: ChildProfile) => void; close?: () => void; modal?: boolean }) {
  const [firstName, setFirstName] = useState('')
  const [lastInitial, setLastInitial] = useState('')
  const [dob, setDob] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await createChild({
        firstName,
        lastInitial,
        dob,
        division: 'boys',
        avatarKey: 'pixel-art-1',
      })
      created(result.child)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create the gymnast profile.')
    } finally {
      setBusy(false)
    }
  }

  const content = <>
     <div className="account-start-mark">✳</div>
     <p className="section-kicker">FAMILY ACCOUNT</p>
     <h2>{modal ? 'Add another gymnast' : 'Start a gymnast profile'}</h2>
     <p className="account-start-copy">Profiles begin in Rec mode. A parent can approve Competitive mode later when the time is right.</p>
     <form className="account-start-form" onSubmit={submit}>
       <label className="field">First name <input required value={firstName} onChange={event => setFirstName(event.target.value)} /></label>
       <label className="field">Last initial <input required maxLength={1} value={lastInitial} onChange={event => setLastInitial(event.target.value)} /></label>
       <label className="field">Birthday <input required type="date" value={dob} onChange={event => setDob(event.target.value)} /></label>
       {error && <p className="inline-error" role="alert">{error}</p>}
       <button className="button primary" disabled={busy} type="submit">{busy ? 'Creating…' : 'Create profile'}</button>
     </form>
    </>
  return modal
    ? <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close?.() }}>
      <div className="modal child-setup-modal" role="dialog" aria-modal="true" aria-labelledby="child-setup-title" onKeyDown={event => trapDialogKeys(event, () => close?.())}>
        <button className="modal-close" aria-label="Close" onClick={() => close?.()}><X size={19}/></button>
        <div id="child-setup-title">{content}</div>
      </div>
    </div>
    : <main className="account-start" id="main">{content}</main>
}

function familyProgressSummary(child: ChildProfile, entries: ProgressEntry[]) {
  const active = entries.filter(entry => child.mode !== 'competitive' || !entry.legacy)
  const total = child.mode === 'rec' ? recSkills.length : validProgressKeys('competitive').size
  const approved = active.filter(entry => entry.stage === 'comp').length
  const practicing = active.filter(entry => entry.stage === 'prac').length
  const introduced = active.filter(entry => entry.stage === 'learn').length
  return {
    total,
    approved,
    practicing,
    introduced,
    percent: total ? Math.round(100 * approved / total) : 0,
  }
}

function FamilyDashboard({ children, select, addChild, sessionExpired, coachTools }: { children: ChildProfile[]; select: (id: string) => void; addChild?: () => void; sessionExpired: () => void; coachTools?: React.ReactNode }) {
  const [entries, setEntries] = useState<Record<string, ProgressEntry[]>>({})
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void Promise.all(children.map(async child => {
      try {
        const result = await fetchProgress(child.id)
        return { id: child.id, entries: result.entries }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) sessionExpired()
        return { id: child.id, entries: null }
      }
    })).then(results => {
      if (cancelled) return
      const next: Record<string, ProgressEntry[]> = {}
      const errors = new Set<string>()
      for (const result of results) {
        if (result.entries) next[result.id] = result.entries
        else errors.add(result.id)
      }
      setEntries(next)
      setFailed(errors)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [children])

  return <main className="content family-dashboard" id="main">
    <div className="intro-row">
      <div><p className="section-kicker">YOUR FAMILY</p><h2>Everyone’s journey</h2><p className="muted">Choose a gymnast to open their full skills overview.</p></div>
      <div className="little-star" aria-hidden="true">✳</div>
    </div>
    <AdultInboxPanel sessionExpired={sessionExpired}/>
    {coachTools}
    <div className="family-heading"><div><h3>Your gymnasts</h3><p className="muted">{children.length} {children.length === 1 ? 'profile' : 'profiles'} · New profiles start in Rec</p></div>{addChild && <button className="button primary" type="button" onClick={addChild}>＋ Add child</button>}</div>
    <div className="family-cards">{children.map((child, index) => {
      const summary = familyProgressSummary(child, entries[child.id] ?? [])
      const hasData = !loading && !failed.has(child.id)
      const accent = ['#db6b4d', '#3f8f83', '#7a68b3', '#d18a2e'][index % 4]
      return <button key={child.id} type="button" className="family-child-card" style={{ '--accent': accent } as React.CSSProperties} onClick={() => select(child.id)}>
        <div className="family-card-top"><span className="family-avatar" aria-hidden="true">{child.firstName.slice(0, 1).toUpperCase()}</span><span className={`family-mode ${child.mode}`}>{child.mode === 'rec' ? 'Rec' : 'Competitive'}</span></div>
        <h3>{child.firstName} {child.lastInitial}</h3>
        <p className="family-card-subtitle">{hasData ? `${summary.approved} ${child.mode === 'rec' ? 'Star Skills' : 'competing skills'}` : failed.has(child.id) ? 'Progress unavailable' : 'Loading progress…'}</p>
        <div className="family-progress-track" aria-hidden="true"><span style={{ width: `${hasData ? summary.percent : 0}%` }}/></div>
        <div className="family-card-stats">{hasData ? <><span><strong>{summary.introduced + summary.practicing}</strong> learning</span><span><strong>{summary.percent}%</strong> approved</span></> : <span>Open profile for details</span>}<ArrowRight size={17}/></div>
      </button>
    })}</div>
  </main>
}

function AccountEmptyState({ canCreate, isCoach = false, inviteEntry }: { canCreate: boolean; isCoach?: boolean; inviteEntry?: React.ReactNode }) {
  return <main className={`account-start ${isCoach && inviteEntry ? 'account-start-with-panel' : ''}`} id="main">
    <div className="account-start-mark">✳</div>
    <p className="section-kicker">{isCoach ? 'COACH ACCOUNT' : 'FAMILY ACCOUNT'}</p>
    <h2>{isCoach ? 'No linked gymnasts yet' : 'No gymnast profiles yet'}</h2>
    <p className="account-start-copy">{isCoach
      ? 'Ask a family to share a coach invitation. A gymnast appears here after their guardian confirms the link.'
      : canCreate ? 'Add a gymnast profile to begin tracking Rec skills and family progress.' : 'This account does not have permission to create gymnast profiles. Ask the parent account owner to add one.'}</p>
    {inviteEntry}
  </main>
}

function SessionEndedState({ signIn, continueGuest }: { signIn: () => void; continueGuest: () => void }) {
  return <main className="account-start session-ended-state" id="main">
    <div className="account-start-mark">!</div>
    <p className="section-kicker">ACCOUNT SESSION ENDED</p>
    <h2>Sign in to continue</h2>
    <p className="account-start-copy">Your account session ended, so private family data is hidden until you authenticate again.</p>
    <div className="modal-actions"><button type="button" className="button primary" onClick={signIn}>Sign in again</button><button type="button" className="button secondary" onClick={continueGuest}>Continue with local progress</button></div>
  </main>
}

type ChildDashboardData = Awaited<ReturnType<typeof fetchChildDashboard>>

function childUpdateLabel(type: string) {
  switch (type) {
    case 'goal_changed': return 'Your focus was updated.'
    case 'star_skill_signed': return 'A Star Skill was approved.'
    case 'skill_signed': return 'A skill was signed off for competition.'
    case 'skill_revoked': return 'A skill approval was changed.'
    case 'mode_activated': return 'Competitive mode is ready.'
    case 'skill_note': return 'A coach added a skill note.'
    default: return 'There is an update for your profile.'
  }
}

function ChildHome({ child, state, dashboard, select }: {
  child: ChildProfile
  state: State
  dashboard: ChildDashboardData
  select: (id: string) => void
}) {
  const homeState = useMemo(() => {
    const statuses: State['status'] = {}
    for (const entry of dashboard.progress.entries) {
      if (child.mode === 'competitive' && entry.legacy) continue
      statuses[entry.skillKey] = {
        s: entry.stage,
        d: (entry.signedAt ?? entry.updatedAt).slice(0, 10),
        ...(entry.signedBy?.username ? { i: entry.signedBy.username } : {}),
      }
    }
    return { ...state, status: statuses }
  }, [child.mode, dashboard.progress.entries, state])
  const goals = dashboard.goals ?? (dashboard.focus ? [dashboard.focus] : [])
  const eventCards = events.map(rawEvent => {
    const event = eventForMode(rawEvent, child.mode)
    const progress = progressForMode(homeState, event, child.mode)
    return { event, progress }
  })
  const earnedMilestones = dashboard.milestones.filter(milestone => milestone.earned)
  const updateTime = (value: string) => {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  }

  return <main className="child-home" id="main">
    <section className="child-welcome">
      <div>
        <p className="section-kicker">YOUR PRACTICE BOARD</p>
        <h2>Keep finding your next best move.</h2>
        <p>Everything here is just for {child.firstName}. Take your time, notice what is changing, and come back when you are ready.</p>
      </div>
      <div className="child-home-avatar" aria-hidden="true">{child.firstName.slice(0, 1).toUpperCase()}</div>
    </section>

    <section className="child-focus-card" aria-labelledby="child-focus-title">
      <div className="child-focus-star" aria-hidden="true">✳</div>
      <div className="child-focus-copy">
        <p className="section-kicker">MY FOCUS</p>
        {goals.length
          ? <ul className="child-focus-list">{goals.map(goal => <li key={goal.slot}>
            <h3 id={goal === goals[0] ? 'child-focus-title' : undefined}>{goal.text}</h3>
            <span className="child-focus-slot" aria-label={`Focus ${goal.slot}`}>Focus {goal.slot}</span>
          </li>)}</ul>
          : <><h3 id="child-focus-title">Choose one thing to explore</h3><p>When a parent or coach adds a goal, it will appear here. You can still explore any skill below.</p></>}
      </div>
      {!goals.length && <span className="child-focus-slot" aria-label="No focus assigned">Open</span>}
    </section>

     <section className="child-home-section" aria-labelledby="child-skills-title">
       <div className="child-section-heading"><div><h3 id="child-skills-title">My skills</h3><p>Pick an event and see what is waiting for you there.</p></div><span className="child-section-mark" aria-hidden="true">↗</span></div>
       <div className="child-skills-grid">{eventCards.map(({ event, progress }) => <button key={event.id} type="button" className="child-event-tile" style={{ '--accent': event.color } as React.CSSProperties} onClick={() => select(event.id)}>
        <span className="child-event-symbol" aria-hidden="true">{({ fx: '✳', ph: '◌', sr: '◎', vt: '↗', pb: 'Ⅱ', hb: '━' } as Record<string, string>)[event.id]}</span>
        <span className="child-event-name">{event.title}</span>
        <span className="child-event-progress">{child.mode === 'rec' ? `${progress.current.ready} Star Skills` : `${progress.current.ready} signed off`}</span>
        <ArrowRight size={16} aria-hidden="true" />
       </button>)}</div>
     </section>

     <section className="child-home-section child-connections" aria-labelledby="child-connections-title">
       <div className="child-section-heading"><div><h3 id="child-connections-title">My coaches and groups</h3><p>These are the coaches and groups connected to your profile.</p></div><span className="child-section-mark" aria-hidden="true">⌂</span></div>
       <div className="child-connections-grid">
         <div className="child-connection-column"><h4>Coaches</h4>{dashboard.coaches.length ? <ul>{dashboard.coaches.map(coach => <li key={coach.accountId}><span className="child-connection-avatar" aria-hidden="true">{coach.firstName.slice(0, 1).toUpperCase()}</span><span><strong>{coach.firstName} {coach.lastInitial}</strong><small>Coach code {coach.displayCode}</small></span></li>)}</ul> : <p className="child-connection-empty">No coach is connected yet.</p>}</div>
         <div className="child-connection-column"><h4>Groups</h4>{dashboard.groups.length ? <ul>{dashboard.groups.map(group => <li key={group.id}><span className={`child-group-mark ${group.mode}`} aria-hidden="true">{group.mode === 'competitive' ? 'C' : 'R'}</span><span><strong>{group.name}</strong><small>{group.mode === 'competitive' ? 'Competitive group' : 'Rec group'} · Folder: {group.categoryName}</small><small>Coach: {group.coach.firstName} {group.coach.lastInitial}</small></span></li>)}</ul> : <p className="child-connection-empty">No group memberships yet.</p>}</div>
       </div>
     </section>

     <section className="child-lower-grid">
      <div className="child-home-section child-celebrations" aria-labelledby="child-celebrations-title">
        <div className="child-section-heading"><div><h3 id="child-celebrations-title">Celebrations</h3><p>Small signs of progress count.</p></div><span className="child-section-mark" aria-hidden="true">★</span></div>
        {earnedMilestones.length ? <div className="child-milestone-list">{earnedMilestones.map(milestone => <article className="child-milestone" key={milestone.id}><span aria-hidden="true">★</span><div><h4>{milestone.title}{milestone.sourceMode === 'rec' && child.mode === 'competitive' ? <small className="child-milestone-source">From Rec</small> : null}</h4><p>{milestone.description}</p></div></article>)}</div> : <div className="child-empty-celebration"><span aria-hidden="true">✦</span><p>Your first {child.mode === 'rec' ? 'Star Skill' : 'sign-off'} will show up here.</p><small>No pressure. Progress is allowed to take practice.</small></div>}
      </div>
      <div className="child-home-section child-updates" aria-labelledby="child-updates-title">
        <div className="child-section-heading"><div><h3 id="child-updates-title">What’s new</h3><p>Recent changes to your profile.</p></div><span className="child-section-mark" aria-hidden="true">⌁</span></div>
        {dashboard.updates.length ? <ul>{dashboard.updates.map(update => <li key={update.id} className={update.readAt ? '' : 'unread'}><span className="child-update-dot" aria-hidden="true"/><div><p>{childUpdateLabel(update.type)}</p><time dateTime={update.createdAt}>{updateTime(update.createdAt)}</time></div></li>)}</ul> : <div className="child-updates-empty"><p>Nothing new yet.</p><small>Approved skills and profile updates will land here.</small></div>}
      </div>
    </section>
  </main>
}

function ChildHomeLoader({ child, state, select, sessionExpired }: {
  child: ChildProfile
  state: State
  select: (id: string) => void
  sessionExpired: () => void
}) {
  const [dashboard, setDashboard] = useState<ChildDashboardData | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const load = () => {
    let cancelled = false
    setBusy(true)
    setError('')
    void fetchChildDashboard(child.id).then(result => {
      if (!cancelled) setDashboard(result)
    }).catch(reason => {
      if (reason instanceof ApiError && reason.status === 401) {
        sessionExpired()
        return
      }
      if (!cancelled) setError(reason instanceof Error ? reason.message : 'Could not load your practice board.')
    }).finally(() => {
      if (!cancelled) setBusy(false)
    })
    return () => { cancelled = true }
  }
  useEffect(() => load(), [child.id])

  if (busy && !dashboard) return <main className="child-home child-home-state" id="main"><div className="child-state-symbol" aria-hidden="true">✳</div><h2>Setting up your practice board…</h2><p>Your private progress is loading.</p></main>
  if (error && !dashboard) return <main className="child-home child-home-state" id="main"><div className="child-state-symbol error" aria-hidden="true">!</div><h2>Your board needs another try.</h2><p>{error}</p><button type="button" className="button primary" onClick={() => { void load() }}>Try again</button></main>
  if (!dashboard) return null
  return <ChildHome child={child} state={state} dashboard={dashboard} select={select}/>
}

function App() {
  const [initial] = useState(loadState)
  const [state, setState] = useState<State>(initial.state)
  const [account, setAccount] = useState<Account | null>(null)
  const [sessionEnded, setSessionEnded] = useState(false)
  const [cloudChildren, setCloudChildren] = useState<ChildProfile[]>([])
  const [selectedChildId, setSelectedChildId] = useState('')
  const [remoteEntries, setRemoteEntries] = useState<ProgressEntry[]>([])
  const [remoteProgressChildId, setRemoteProgressChildId] = useState<string | null>(null)
  const [adultSession, setAdultSession] = useState(false)
  const [childSessionId, setChildSessionId] = useState<string | null>(null)
  const [remoteHasPin, setRemoteHasPin] = useState(false)
  const [remotePin, setRemotePin] = useState('')
  const [authOpen, setAuthOpen] = useState(false)
  const [inviteToken, setInviteToken] = useState(() => invitePathToken())
  const [joinToken, setJoinToken] = useState(() => readJoinToken())
  const [adultUnlockOpen, setAdultUnlockOpen] = useState(false)
  const [pinSetupOpen, setPinSetupOpen] = useState(false)
  const [childSetupOpen, setChildSetupOpen] = useState(false)
  const [accountBusy, setAccountBusy] = useState(false)
  const [tab, setTab] = useState('overview')
  const [localMode, setLocalMode] = useState<'rec' | 'competitive'>(() => {
    try { return localStorage.getItem('mgs-local-view-mode-v1') === 'competitive' ? 'competitive' : 'rec' }
    catch { return 'rec' }
  })
  const [dialog, setDialog] = useState<SignDialog | null>(null)
  const [restore, setRestore] = useState<State | null>(null)
  const [toast, setToast] = useState('')
  const [saveMessage, setSaveMessage] = useState(initial.error || 'Saved on this device')
  const [saveError, setSaveError] = useState(!!initial.error)
  const [coachUntil, setCoachUntil] = useState(0)
  const [pinOpen, setPinOpen] = useState(false)
  const [, refreshDate] = useState(today)
  const pendingCoachAction = useRef<(() => void) | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const restoreButton = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const selectedChildIdRef = useRef('')
  const sessionGeneration = useRef(0)
  const remoteViewGeneration = useRef(0)
  const remoteChild = cloudChildren.find(child => child.id === selectedChildId)
  const remoteMode = remoteChild?.mode
  const viewMode = remoteMode ?? (!account ? localMode : 'rec')
  const canCreateChild = !!account && adultSession && account.roles.includes('parent')
  const isCoachAccount = !!account && account.roles.includes('coach')
  selectedChildIdRef.current = selectedChildId
  const displayState = useMemo(() => {
    if (!remoteChild) return state
    const statuses: State['status'] = {}
    const entries = remoteProgressChildId === remoteChild.id ? remoteEntries : []
    for (const entry of entries) {
      if (remoteChild.mode === 'competitive' && entry.legacy) continue
      const date = (entry.signedAt ?? entry.updatedAt).slice(0, 10)
      statuses[entry.skillKey] = { s: entry.stage, d: date, ...(entry.signedBy?.username ? { i: entry.signedBy.username } : {}) }
    }
    return {
      ...state,
      name: `${remoteChild.firstName} ${remoteChild.lastInitial}`,
      dob: remoteChild.dob ?? (remoteChild.access === 'coach' ? '' : state.dob),
      meet: '',
      level: 0,
      initials: '',
      pin: '',
      marks: {},
      text: {},
      status: statuses,
    }
  }, [remoteChild, remoteEntries, remoteProgressChildId, state])
  const navigate = (id: string) => { setTab(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const chooseLocalMode = (mode: 'rec' | 'competitive') => {
    setLocalMode(mode)
    try { localStorage.setItem('mgs-local-view-mode-v1', mode) } catch { /* local progress still works without this preference */ }
  }

  const clearAccountView = () => {
    setAccount(null)
    setAdultSession(false)
    setChildSessionId(null)
    setCloudChildren([])
    setSelectedChildId('')
    setRemoteEntries([])
    setRemoteProgressChildId(null)
    setRemotePin('')
    setCoachUntil(0)
    setDialog(null)
    setPinOpen(false)
    setAdultUnlockOpen(false)
    setPinSetupOpen(false)
    setChildSetupOpen(false)
  }

  const signOutFromApp = () => {
    const generation = ++sessionGeneration.current
    setSessionEnded(false)
    clearAccountView()
    setToast('Signing out…')
    void signOut().finally(() => {
      if (generation === sessionGeneration.current) setToast('Signed out. Local progress remains on this device.')
    })
  }

  const endAccountSession = () => {
    sessionGeneration.current += 1
    clearApiToken()
    clearAccountView()
    setSessionEnded(true)
    setAccountBusy(false)
    setToast('Your account session ended. Sign in again to sync.')
  }

  const openChildView = async () => {
    if (!remoteChild || !adultSession || childSessionId) return
    const childId = remoteChild.id
    const generation = sessionGeneration.current
    setAccountBusy(true)
    try {
      const childSession = await startChildSession(childId)
      if (generation !== sessionGeneration.current) {
        if (apiToken() === childSession.token) clearApiToken()
        return
      }
      setToast(`Opening ${remoteChild.firstName}’s view…`)
      await loadCloud()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) endAccountSession()
      else setToast(error instanceof Error ? error.message : 'Could not open the child view.')
    } finally {
      setAccountBusy(false)
    }
  }

  const loadCloud = async () => {
    if (!apiToken()) return
    const generation = ++sessionGeneration.current
    setAccountBusy(true)
    try {
      const identity = await me()
      const result = identity.session.childProfileId && identity.child
        ? { children: [identity.child] }
        : identity.account.roles.includes('coach') ? await fetchCoachChildren() : await fetchChildren()
      if (generation !== sessionGeneration.current) return
      setAccount(identity.account)
      setSessionEnded(false)
      setAdultSession(identity.session.childProfileId === null)
      setChildSessionId(identity.session.childProfileId)
      setRemoteHasPin(identity.hasPin)
      setCloudChildren(result.children)
      setSelectedChildId(current => identity.session.childProfileId
        ?? (result.children.some(child => child.id === current) ? current : ''))
      setSaveMessage('Connected to your account')
      setSaveError(false)
    } catch (error) {
      if (generation !== sessionGeneration.current) return
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        endAccountSession()
      } else {
        setToast(error instanceof Error ? error.message : 'Could not load your account.')
      }
    } finally {
      if (generation === sessionGeneration.current) setAccountBusy(false)
    }
  }

  const handleInviteLinked = (status: 'active' | 'pending') => {
    setInviteToken('')
    setToast(status === 'active'
      ? 'Invitation accepted. Loading the linked gymnast…'
      : 'Access requested. The family must confirm before the gymnast appears.')
    void loadCloud()
  }

  const handleGroupJoined = (childId: string, groupName: string, modeActivated: boolean) => {
    setJoinToken('')
    forgetJoinToken()
    setSelectedChildId(childId)
    setTab('overview')
    setToast(modeActivated
      ? `Joined ${groupName} and activated Competitive mode.`
      : `Joined ${groupName}. The coach can now include this gymnast in the group.`)
    void loadCloud()
  }

  useEffect(() => {
    if (!invitePathToken() && !joinPathToken()) return
    try { window.history.replaceState(null, '', '/') } catch { /* the code stays in React state */ }
  }, [])

  useEffect(() => {
    if (apiToken()) void loadCloud()
  }, [])

  useEffect(() => {
    remoteViewGeneration.current += 1
    if (!remoteChild) {
      setRemoteEntries([])
      setRemoteProgressChildId(null)
      return
    }
    let cancelled = false
    setAccountBusy(true)
    setRemoteEntries([])
    setRemoteProgressChildId(null)
    fetchProgress(remoteChild.id).then(result => {
      if (!cancelled) {
        setRemoteEntries(result.entries)
        setRemoteProgressChildId(remoteChild.id)
      }
    }).catch(error => {
      if (error instanceof ApiError && error.status === 401) {
        endAccountSession()
      } else if (!cancelled) setToast(error instanceof Error ? error.message : 'Could not load this profile.')
    }).finally(() => {
      if (!cancelled) setAccountBusy(false)
    })
    return () => { cancelled = true }
  }, [remoteChild?.id])
  useEffect(() => {
    if (state === initial.state && !initial.needsSave) return
    if (account) return
    try { localStorage.setItem(storageKey, JSON.stringify(state)); setSaveMessage('Saved on this device'); setSaveError(false) }
    catch { setSaveMessage('Not saved — device storage is unavailable. Back up your data now.'); setSaveError(true) }
  }, [account, state])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 3400); return () => clearTimeout(timer) }, [toast])
  useEffect(() => { if (!dialog && !restore && !pinOpen) previousFocus.current?.focus() }, [dialog, restore, pinOpen])
  useEffect(() => {
    const check = () => {
      refreshDate(today())
       if (coachUntil && !coachActive(coachUntil)) { setCoachUntil(0); setRemotePin(''); setToast('Coach mode locked. Sign in again to approve skills.') }
    }
    const timer = window.setInterval(check, 30_000)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); window.removeEventListener('focus', check); document.removeEventListener('visibilitychange', check) }
  }, [coachUntil])
  const update = (fn: (old: State) => State) => setState(fn)
  const setText = (id: string, key: 'n' | 'm', value: string) => {
    if (remoteChild) return
    update(old => ({ ...old, text: { ...old.text, [id]: { ...old.text[id], [key]: value } } }))
  }
  const remoteKey = (skill: Skill, level: number) => remoteChild ? progressKey(remoteChild.mode, skill, level) : statusKey(skill, level)
  const remoteVersion = (key: string) => remoteProgressChildId === remoteChild?.id ? remoteEntries.find(entry => entry.skillKey === key)?.version : undefined
  const applyRemoteEntry = (childId: string, entry: ProgressEntry | null, key: string, viewGeneration = remoteViewGeneration.current) => {
    if (selectedChildIdRef.current !== childId || viewGeneration !== remoteViewGeneration.current) return
    setRemoteEntries(current => entry ? [...current.filter(item => item.skillKey !== key), entry] : current.filter(item => item.skillKey !== key))
  }
  const requireCoach = (action: () => void) => {
    if (coachActive(coachUntil)) action()
    else {
      if (!dialog) previousFocus.current = document.activeElement as HTMLElement
      pendingCoachAction.current = action
      setPinOpen(true)
    }
  }
  const changeStatus = (skill: Skill, level: number, next: Stage | null) => {
    const key = statusKey(skill, level)
    if (remoteChild && next !== 'comp') {
      const apiKey = remoteKey(skill, level)
      const childId = remoteChild.id
      const viewGeneration = remoteViewGeneration.current
      void setProgress(childId, apiKey, next, remoteVersion(apiKey)).then(result => {
        applyRemoteEntry(childId, result.entry, apiKey, viewGeneration)
      }).catch(error => {
        if (selectedChildIdRef.current !== childId || viewGeneration !== remoteViewGeneration.current) return
        setToast(error instanceof Error ? error.message : 'Could not save that skill.')
        if (selectedChildIdRef.current === childId && viewGeneration === remoteViewGeneration.current) {
          void fetchProgress(childId).then(result => {
            if (selectedChildIdRef.current === childId && viewGeneration === remoteViewGeneration.current) {
              setRemoteEntries(result.entries)
              setRemoteProgressChildId(childId)
            }
          })
        }
      })
    } else {
      update(old => {
        if ((old.status[key]?.s ?? null) === next) return old
        const statuses = { ...old.status }
        if (next) statuses[key] = { s: next, d: today() }
        else delete statuses[key]
        return { ...old, status: statuses }
      })
    }
    if (next) setToast(next === 'learn' ? 'Learning. Keep going!' : 'Practicing. Nice progress!')
  }
  const edit: EditStatus = (skill, level, next) => {
    const current = status(displayState, skill, level)?.s ?? null
    if (current === next && next !== 'comp') return
    if (childSessionId && (next === 'comp' || current === 'comp')) {
      setToast('An adult must approve or change a sign-off.')
      return
    }
    if (next === 'comp') {
      previousFocus.current = document.activeElement as HTMLElement
      requireCoach(() => setDialog({ skill, event: events.find(event => event.id === skill.eventId)!, level }))
    } else if (current === 'comp') requireCoach(() => changeStatus(skill, level, next))
    else changeStatus(skill, level, next)
  }
  const saveApproval = (d: string, i: string) => {
    if (!dialog) return
    if (childSessionId) {
      setDialog(null)
      setToast('An adult must approve a sign-off.')
      return
    }
    const { skill, level } = dialog
    requireCoach(() => {
      if (remoteChild) {
         if (!remotePin) { setToast('Enter your account PIN before approving a skill.'); return }
         const key = remoteKey(skill, level)
         const childId = remoteChild.id
         const viewGeneration = remoteViewGeneration.current
         void signSkill(childId, key, remotePin).then(result => {
           if (selectedChildIdRef.current !== childId || viewGeneration !== remoteViewGeneration.current) return
           applyRemoteEntry(childId, result.entry, key, viewGeneration)
           setDialog(null)
           setToast('★ Approved for competition!')
         }).catch(error => {
           if (selectedChildIdRef.current === childId && viewGeneration === remoteViewGeneration.current) setToast(error instanceof Error ? error.message : 'Could not approve that skill.')
         })
        return
      }
      update(old => ({ ...old, initials: i, status: { ...old.status, [statusKey(skill, level)]: { s: 'comp', d, i } } }))
      setDialog(null)
      setToast('★ Approved for competition!')
    })
  }
  const removeApproval = () => {
    if (!dialog) return
    const { skill, level } = dialog
    requireCoach(() => {
      if (remoteChild) {
         if (!remotePin) { setToast('Enter your account PIN before changing an approval.'); return }
         const key = remoteKey(skill, level)
         const childId = remoteChild.id
         const viewGeneration = remoteViewGeneration.current
         void revokeSkill(childId, key, remotePin, 'prac', remoteVersion(key)).then(result => {
           if (selectedChildIdRef.current !== childId || viewGeneration !== remoteViewGeneration.current) return
           applyRemoteEntry(childId, result.entry, key, viewGeneration)
           setDialog(null)
           setToast('Approval removed.')
         }).catch(error => {
           if (selectedChildIdRef.current === childId && viewGeneration === remoteViewGeneration.current) setToast(error instanceof Error ? error.message : 'Could not remove that approval.')
         })
        return
      }
      changeStatus(skill, level, 'prac')
      setDialog(null)
    })
  }
  const backup = () => {
    const blob = new Blob([JSON.stringify(displayState, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `gymnastics-skills-backup-${today()}.json`; a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const openRestore = async (file?: File) => {
    if (!file) return
    try {
      if (file.size > 5_000_000) throw new Error('This backup file is too large.')
      const candidate = validateState(JSON.parse(await file.text()))
      setRestore(candidate)
    } catch (err) { setToast(err instanceof Error ? err.message : 'Could not open that backup. Choose a valid JSON backup.') }
    if (fileInput.current) fileInput.current.value = ''
  }
  const active = events.find(event => event.id === tab)
  const coach = coachActive(coachUntil), eligibility = ageEligibility(displayState)
  return <div className="app">
    <header className="site-header"><div className="header-inner">
      <div className="brand"><span className="brand-icon">✳</span><div><h1>My Gymnastics Skills</h1><span>One skill at a time. All the way up.</span></div></div>
      <div className="profile-fields">
        <div className="gymnast-profile">
          <label>Gymnast’s name {!account && <span aria-hidden="true" className="local-only-badge">Local only</span>}<span className="input-wrap"><Pencil size={15}/><input type="text" maxLength={200} placeholder={isCoachAccount && !remoteChild ? 'No gymnast selected' : 'Add a name'} value={displayState.name} readOnly={!!remoteChild || isCoachAccount} onChange={e => update(old => ({ ...old, name: e.target.value }))}/></span></label>
            {!isCoachAccount && <div className={`date-fields ${viewMode === 'competitive' && !remoteChild ? 'has-meet' : ''}`}><label>Birthday <input className="profile-date" type="date" value={displayState.dob} readOnly={!!remoteChild} onChange={e => update(old => ({ ...old, dob: e.target.value }))}/></label>{viewMode === 'competitive' && !remoteChild && <label title="Age counts on the first day of competition">First meet <input className="profile-date" type="date" title="Age counts on the first day of competition" value={state.meet} onChange={e => update(old => ({ ...old, meet: e.target.value }))}/></label>}</div>}
            {!isCoachAccount && viewMode === 'competitive' && !remoteChild && <p className="age-summary">{eligibility.age === null ? 'Add a birthday to check age eligibility.' : <>Age <strong>{eligibility.age}</strong> on {formatDate(eligibility.date)} · {eligibility.max ? <>old enough for <strong>{eligibility.max === 1 ? '1N' : `1N–${eligibility.max}N`}</strong></> : 'not old enough for 1N yet'}</>}</p>}
        </div>
        <div className="coach-profile">{remoteChild ? <label>Program <span className="select-wrap"><span>{remoteMode === 'rec' ? 'Rec' : 'Competitive'}</span></span></label> : account ? <label>Program <span className="select-wrap"><span>{isCoachAccount ? 'Coach account' : 'Choose a profile'}</span></span></label> : <><label>Local-only program <span className="local-mode-switch" role="group" aria-label="Local-only program"><button type="button" className={localMode === 'rec' ? 'selected' : ''} aria-pressed={localMode === 'rec'} onClick={() => chooseLocalMode('rec')}>Rec</button><button type="button" className={localMode === 'competitive' ? 'selected' : ''} aria-pressed={localMode === 'competitive'} onClick={() => chooseLocalMode('competitive')}>Competitive</button></span></label>{localMode === 'competitive' && <label>Competing level <span className="select-wrap"><select aria-label="Competing level" value={displayState.level} onChange={e => update(old => ({ ...old, level: Number(e.target.value) }))}><option value={0}>Not set</option>{levelNames.map((level, i) => <option key={level} value={i + 1}>{level}</option>)}</select><ChevronDown size={16}/></span></label>}</>}
           {!childSessionId && <button type="button" className={`coach-button ${coach ? 'unlocked' : ''}`} onClick={() => {
             if (coach) { setCoachUntil(0); setRemotePin(''); setToast('Coach mode locked.') }
             else { previousFocus.current = document.activeElement as HTMLElement; pendingCoachAction.current = null; setPinOpen(true) }
         }}>{coach ? '🔓 Coach mode · tap to lock' : remoteChild ? '🔒 Account PIN' : state.pin ? '🔒 Coach sign-in' : '🔒 Set coach PIN'}</button>}
       </div>
      </div>
         {account && childSessionId ? <div className="account-controls"><span>{remoteChild?.firstName ?? account.firstName} · Child view</span><button type="button" onClick={() => setAdultUnlockOpen(true)}>Return to Adult view</button><button type="button" onClick={signOutFromApp}>Sign out</button></div> : account ? <div className="account-controls"><span>{account.firstName} · {remoteChild ? (remoteChild.mode === 'rec' ? 'Rec profile' : 'Competitive profile') : isCoachAccount ? 'Coach home' : 'Family dashboard'}</span>{(!isCoachAccount || cloudChildren.length > 0) && <select aria-label="Gymnast profile" value={selectedChildId} onChange={event => { setSelectedChildId(event.target.value); setTab('overview') }}><option value="">{isCoachAccount ? 'Coach home' : 'Family dashboard'}</option>{cloudChildren.map(child => <option key={child.id} value={child.id}>{child.firstName} {child.lastInitial}</option>)}</select>}{remoteChild?.access === 'guardian' && <button type="button" disabled={accountBusy} onClick={() => void openChildView()}>Open child view</button>}{canCreateChild && <button type="button" onClick={() => setChildSetupOpen(true)}>＋ Add child</button>}<button type="button" onClick={() => setPinSetupOpen(true)}>{remoteHasPin ? 'Change signing PIN' : 'Set signing PIN'}</button><button type="button" onClick={signOutFromApp}>Sign out</button></div> : <button type="button" className="sync-button" onClick={() => setAuthOpen(true)}>Sign in to create a synced profile</button>}
      <div className={`save-status ${saveError ? 'error' : ''}`} role="status"><span className="save-dot"/>{saveMessage}</div>
    </div></header>
    <nav className="tabs" aria-label="Event tabs"><div className="tab-inner">
      <button aria-current={tab === 'overview' ? 'page' : undefined} className={tab === 'overview' ? 'selected' : ''} onClick={() => navigate('overview')}><Sparkles size={16}/> Overview</button>
      {events.map(event => <button key={event.id} aria-current={tab === event.id ? 'page' : undefined} className={tab === event.id ? 'selected' : ''} style={{ '--accent': event.color } as React.CSSProperties} onClick={() => navigate(event.id)}><span className="tab-dot"/> {event.title}</button>)}
    </div></nav>
      {sessionEnded ? <SessionEndedState signIn={() => setAuthOpen(true)} continueGuest={() => { setSessionEnded(false); setToast('Continuing with local progress.') }}/> : joinToken && childSessionId ? <InviteChildGate onReturn={() => setAdultUnlockOpen(true)}/> : joinToken && !account ? <GroupInviteLanding onAuth={() => setAuthOpen(true)}/> : joinToken ? <GroupInvitePanel token={joinToken} children={cloudChildren} onJoined={handleGroupJoined} onDismiss={() => { setJoinToken(''); forgetJoinToken() }} sessionExpired={endAccountSession}/> : inviteToken && childSessionId ? <InviteChildGate onReturn={() => setAdultUnlockOpen(true)}/> : inviteToken && !account ? <InviteLanding onAuth={() => setAuthOpen(true)}/> : inviteToken ? <CoachInvitePanel initialToken={inviteToken} onLinked={handleInviteLinked} onDismiss={() => setInviteToken('')} sessionExpired={endAccountSession}/> : account && childSessionId ? active ? <EventView key={active.id} event={active} state={displayState} mode={viewMode} coach={coach} edit={edit} setText={setText} notesChildId={remoteChild?.id} canViewNotes={!!remoteChild} canAddNotes={!!remoteChild && !childSessionId && remoteChild.mode === 'competitive'} canEditNotes={!!remoteChild && !childSessionId && remoteChild.mode === 'competitive'}/> : remoteChild ? <ChildHomeLoader child={remoteChild} state={displayState} select={navigate} sessionExpired={endAccountSession}/> : <main className="child-home child-home-state" id="main"><h2>Your child view is loading.</h2></main> : account && !remoteChild && !cloudChildren.length && canCreateChild ? <ChildSetup created={child => { setCloudChildren([child]); setToast('Gymnast profile created.') }}/> : account && !remoteChild && !cloudChildren.length ? <AccountEmptyState canCreate={canCreateChild} isCoach={isCoachAccount} inviteEntry={isCoachAccount ? <><CoachInvitePanel onLinked={handleInviteLinked} sessionExpired={endAccountSession}/><CoachGroupsPanel sessionExpired={endAccountSession}/></> : undefined}/> : account && !remoteChild ? <FamilyDashboard children={cloudChildren} select={childId => { setSelectedChildId(childId); setTab('overview'); window.scrollTo({ top: 0, behavior: 'smooth' }) }} addChild={canCreateChild ? () => setChildSetupOpen(true) : undefined} sessionExpired={endAccountSession} coachTools={isCoachAccount ? <CoachGroupsPanel sessionExpired={endAccountSession}/> : undefined}/> : active ? <EventView key={active.id} event={active} state={displayState} mode={viewMode} coach={coach} edit={edit} setText={setText} notesChildId={adultSession && remoteChild ? remoteChild.id : undefined} canViewNotes={!!remoteChild} canAddNotes={!!remoteChild && !!adultSession && remoteChild.mode === 'competitive'} canEditNotes={!!remoteChild && !!adultSession && remoteChild.mode === 'competitive'}/> : <Overview state={displayState} mode={viewMode} select={navigate} adultTools={account && adultSession && remoteChild ? <><AdultFeedbackPanel child={remoteChild} sessionExpired={endAccountSession} onChanged={() => void loadCloud()}/>{remoteChild.access === 'guardian' && <AdultCoachesPanel child={remoteChild} sessionExpired={endAccountSession}/>}{remoteChild.access === 'coach' && <CoachGroupsPanel sessionExpired={endAccountSession}/>}</> : undefined}/>}
      <footer className="footer"><div className="footer-inner"><div><strong>Keep your progress close.</strong><p>{childSessionId ? 'This child view shows only this gymnast’s account-backed progress.' : account ? (isCoachAccount ? 'Your coach account shows only gymnasts whose guardians have linked you.' : 'Your signed-in profile is backed up to your family account. Export a local snapshot if needed.') : 'Saved on this device. Back up your skills if you change devices or clear your browser.'}</p></div>{!childSessionId && !isCoachAccount && <div className="footer-buttons"><button onClick={backup}><CloudDownload size={17}/> {account ? 'Export snapshot' : 'Back up'}</button>{!account && <><button ref={restoreButton} onClick={() => { previousFocus.current = restoreButton.current; fileInput.current?.click() }}><CloudUpload size={17}/> Restore</button><input type="file" accept=".json,application/json" ref={fileInput} hidden onChange={e => openRestore(e.target.files?.[0])}/></>}</div>}</div><p className="source-note">Based on the NGA Men’s Technical Handbook (Aug 2026) and draft judging worksheets built from it. This is not an official NGA form.</p></footer>
     {dialog && !pinOpen && <ApprovalModal key={`${dialog.skill.id}-${dialog.level}`} dialog={dialog} state={displayState} close={() => setDialog(null)} save={saveApproval} remove={removeApproval}/>}
     {pinOpen && <PinModal pinHash={remoteChild ? 'remote' : state.pin} remote={!!remoteChild} hasRemotePin={remoteHasPin} close={() => { setPinOpen(false); pendingCoachAction.current = null }} signedIn={(hash, pin) => {
       if (hash) update(old => ({ ...old, pin: hash }))
       if (pin) setRemotePin(pin)
       setCoachUntil(Date.now() + coachSessionMs)
      setPinOpen(false)
      setToast('Coach mode on for 15 minutes.')
      const action = pendingCoachAction.current
      pendingCoachAction.current = null
       action?.()
     }}/>}
       {adultUnlockOpen && <AdultUnlockModal close={() => setAdultUnlockOpen(false)} fallback={() => { setAdultUnlockOpen(false); setAuthOpen(true) }} unlocked={() => { setAdultUnlockOpen(false); void loadCloud() }}/>}
        {authOpen && <AuthModal close={() => setAuthOpen(false)} signedIn={() => { setSessionEnded(false); setAuthOpen(false); void loadCloud() }}/>}
      {pinSetupOpen && <PinSetupModal close={() => setPinSetupOpen(false)} saved={() => { setRemoteHasPin(true); setPinSetupOpen(false); setToast('Signing PIN saved.') }}/>}
      {childSetupOpen && <ChildSetup modal close={() => setChildSetupOpen(false)} created={child => { setCloudChildren(current => [...current, child]); setChildSetupOpen(false); setSelectedChildId(''); setTab('overview'); setToast('Gymnast profile created.') }}/>}
    {restore && <div className="modal-backdrop"><div className="modal confirm-modal" role="dialog" aria-modal="true" aria-labelledby="restore-title" onKeyDown={e => trapDialogKeys(e, () => setRestore(null))}>
      <button autoFocus className="modal-close" onClick={() => setRestore(null)} aria-label="Close"><X size={19}/></button><span className="modal-symbol"><CloudUpload size={25}/></span><h2 id="restore-title">Replace your saved skills?</h2><p className="modal-subtitle">Restoring this backup will replace the profile, dates, coach PIN, notes and all skill statuses currently on this device. Back up first if you want to keep them.</p><div className="modal-actions"><button className="button secondary" onClick={() => setRestore(null)}>Cancel</button><button className="button primary" onClick={() => { setState(restore); setCoachUntil(0); pendingCoachAction.current = null; setRestore(null); setToast('Backup restored.'); }}>Restore backup</button></div>
    </div></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>
}
export default App
