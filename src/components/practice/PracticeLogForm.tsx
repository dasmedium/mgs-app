import { useMemo, useRef, useState } from 'react'
import { events, skillForProgressKey, validProgressKeys } from '@mgs/gymnastics'
import { Search, X } from 'lucide-react'
import { logPractice, type ChildProfile } from '../../api'
import { today } from '../../state'

export function SkillPicker({ selected, onChange }: { selected: string[]; onChange: (keys: string[]) => void }) {
  const [query, setQuery] = useState('')
  const keys = [...validProgressKeys('competitive')]
  const label = (key: string) => `${skillForProgressKey(key)?.name ?? key}${key.includes('@') ? ` · ${key.split('@')[1]}N` : ''}`
  const [showAll, setShowAll] = useState(false)
  const matches = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    return keys.filter(key => {
      if (selected.includes(key)) return false
      const skill = skillForProgressKey(key)
      const event = skill ? events.find(item => item.id === skill.eventId) : undefined
      const searchable = `${label(key)} ${event?.title ?? ''} ${event?.short ?? ''}`.toLocaleLowerCase()
      return !normalized || searchable.includes(normalized)
    })
  }, [keys, query, selected])
  const visible = showAll || query.trim() ? matches : matches.slice(0, 8)
  return <div className="practice-skill-picker">
    <label className="field skill-search-label" htmlFor="practice-skill-search"><span>Find a skill</span><span className="skill-search-wrap"><Search size={17} aria-hidden="true"/><input id="practice-skill-search" type="search" value={query} onChange={event => { setQuery(event.target.value); setShowAll(false) }} placeholder="Search by skill, event, or level" autoComplete="off"/>{query && <button type="button" className="skill-search-clear" aria-label="Clear skill search" onClick={() => setQuery('')}><X size={16}/></button>}</span></label>
    {selected.length > 0 && <div className="practice-selected-block"><p className="practice-picker-heading">{selected.length} {selected.length === 1 ? 'skill' : 'skills'} selected</p><ul className="practice-selected">{selected.map(key => <li key={key}><span>{label(key)}</span><button type="button" className="text-button" aria-label={`Remove ${label(key)} from practice`} onClick={() => onChange(selected.filter(item => item !== key))}>Remove</button></li>)}</ul></div>}
    <div className="practice-results" aria-live="polite">
      {!matches.length ? <p className="practice-picker-empty">{query.trim() ? 'No matching skills. Try an apparatus, skill name, or level.' : 'All available skills are selected.'}</p> : <ul aria-label="Matching skills">{visible.map(key => <li key={key}><button type="button" aria-label={`Add ${label(key)} to practice`} onClick={() => { onChange([...selected, key]); setQuery(''); setShowAll(false) }}><span><strong>{label(key)}</strong><small>{events.find(item => item.id === skillForProgressKey(key)?.eventId)?.title ?? 'Skill'}</small></span><span aria-hidden="true">＋</span></button></li>)}</ul>}
      {!query.trim() && !showAll && matches.length > visible.length && <button type="button" className="text-button practice-show-more" onClick={() => setShowAll(true)}>Show {matches.length - visible.length} more skills</button>}
    </div>
  </div>
}

export function PracticeLogForm({ child, focusKeys = [], onSaved }: { child: ChildProfile; focusKeys?: string[]; onSaved: () => void }) {
  const [date, setDate] = useState(today())
  const [skills, setSkills] = useState<string[]>(focusKeys.filter(key => validProgressKeys('competitive').has(key)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const submission = useRef(crypto.randomUUID())
  const change = () => { submission.current = crypto.randomUUID(); setSaved(false); setError('') }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !skills.length) return
    setBusy(true)
    setError('')
    try {
      await logPractice(child.id, { practiceDate: date, skillKeys: skills, submissionId: submission.current })
      setSaved(true)
      setSkills([])
      submission.current = crypto.randomUUID()
      onSaved()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Practice could not be saved. Try again.') }
    finally { setBusy(false) }
  }
  return <section className="adult-panel practice-panel"><h3>Log practice</h3><p>Record what {child.access === 'child' ? 'you' : child.firstName} practiced. This does not change assessed progress or sign-offs.</p>
    <form onSubmit={submit}><fieldset disabled={busy}>
      <label className="field">Practice date<input type="date" required max={today()} value={date} onChange={event => { setDate(event.target.value); change() }}/></label>
      <SkillPicker selected={skills} onChange={keys => { setSkills(keys); change() }}/>
      {error && <p className="inline-error" role="alert">{error}</p>}
      {saved && <p role="status" className="practice-success">Practice saved.</p>}
      <button type="submit" className="button primary" disabled={busy || !skills.length}>{busy ? 'Saving practice…' : 'Save practice'}</button>
    </fieldset></form>
  </section>
}
