import { useRef, useState } from 'react'
import type { PracticeResult } from '@mgs/contracts'
import { logGroupPractice, previewGroupPractice, type CoachRosterGroup, type GroupPracticePreview } from '../../api'
import { today } from '../../state'
import { SkillPicker } from './PracticeLogForm'
import { Avatar } from '../Avatar'

export function GroupPracticePanel({ group }: { group: CoachRosterGroup }) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(today())
  const [skills, setSkills] = useState(group.focusSkills)
  const [preview, setPreview] = useState<GroupPracticePreview | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const [outcomes, setOutcomes] = useState<PracticeResult[]>([])
  const submission = useRef(crypto.randomUUID())
  const invalidate = () => { setPreview(null); setResult(''); setOutcomes([]); submission.current = crypto.randomUUID() }
  const check = async () => {
    if (busy || !skills.length) return
    setBusy(true); setError(''); setResult('')
    try {
      const result = await previewGroupPractice(group.id, { practiceDate: date, skillKeys: skills })
      setPreview(result.preview); setSelected(result.preview.members.filter(member => member.eligible).map(member => member.childId))
      submission.current = crypto.randomUUID()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not preview practice.') }
    finally { setBusy(false) }
  }
  const save = async () => {
    if (busy || !preview || !selected.length) return
    setBusy(true); setError('')
    try {
      const response = await logGroupPractice(group.id, { practiceDate: date, skillKeys: skills, childIds: selected, submissionId: submission.current })
      setResult(`${response.results.filter(item => item.status === 'recorded').length} gymnasts recorded. ${response.results.filter(item => item.status === 'skipped').length} skipped.`)
      setOutcomes(response.results)
      setPreview(null)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Practice could not be saved. Try again.') }
    finally { setBusy(false) }
  }
  return <section className="group-practice">
    <button type="button" className="button secondary" disabled={busy} aria-expanded={open} onClick={() => {
      if (!open) { setSkills(group.focusSkills); invalidate() }
      setOpen(value => !value)
    }}>Log group practice</button>
    {open && <div><p>Record a dated practice, without changing assessed stages. Focus skills are suggestions; confirm what was actually practiced.</p>
      <fieldset disabled={busy}>
        <label className="field">Group practice date<input type="date" required max={today()} value={date} onChange={event => { setDate(event.target.value); invalidate() }}/></label>
        <SkillPicker selected={skills} onChange={keys => { setSkills(keys); invalidate() }}/>
        <button type="button" className="button secondary" disabled={busy || !skills.length || !date} onClick={() => void check()}>Preview practice</button>
        {preview && <div className="group-action-preview"><h5>Confirm practice on {date}</h5><p>{skills.length} skills for each selected gymnast. Uncheck anyone absent.</p>
          <div className="note-actions"><button type="button" className="text-button" onClick={() => { setSelected(preview.members.filter(member => member.eligible).map(member => member.childId)); submission.current = crypto.randomUUID() }}>Select all eligible</button><button type="button" className="text-button" onClick={() => { setSelected([]); submission.current = crypto.randomUUID() }}>Clear selection</button></div>
          <ul>{preview.members.map(member => <li key={member.childId}><label className="member-selection"><input type="checkbox" disabled={!member.eligible} checked={selected.includes(member.childId)} onChange={event => { setSelected(ids => event.target.checked ? [...ids, member.childId] : ids.filter(id => id !== member.childId)); submission.current = crypto.randomUUID() }}/><Avatar seed={`child:${member.childId}`} label={`${member.firstName} ${member.lastInitial}`} size="small"/>{member.firstName} {member.lastInitial}</label>{member.reason && <small>{member.reason.replaceAll('_', ' ')}</small>}</li>)}</ul>
          <button type="button" className="button primary" disabled={!selected.length || busy} onClick={() => void save()}>Save practice for {selected.length} gymnasts</button>
        </div>}
      </fieldset>
    </div>}
    {busy && <p role="status">Checking practice…</p>}
    {error && <p className="inline-error" role="alert">{error}</p>}
    {result && <p role="status">{result}</p>}
    {outcomes.length > 0 && <ul className="practice-outcomes">{outcomes.map(item => <li key={item.childId}>{group.children.find(child => child.id === item.childId)?.firstName ?? 'Gymnast'}: {item.status}{item.reason ? ` · ${item.reason.replaceAll('_', ' ')}` : ''}</li>)}</ul>}
  </section>
}
