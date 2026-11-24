import { Fragment, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, CircleHelp, CloudDownload, CloudUpload, Medal, Pencil, Sparkles, X } from 'lucide-react'
import Draw from './Draw'
import { events, levelNames, type EventData, type Skill } from './data'
import { vaultChart } from './vault-chart'
import { formatDate, highestStatus, isPrescribedVault, loadState, recentMarks, status, statusKey, statusLevels, storageKey, today, validateState, type Stage, type State } from './state'
import { ageEligibility, eligibilityDate, eventProgress, minAge } from './progress'
import { checkPin, coachActive, coachSessionMs, hashPin, validPin } from './coach'

type SignDialog = { skill: Skill; event: EventData; level: number }
type EditStatus = (skill: Skill, level: number, next: Stage | null) => void
function roleLabel(skill: Skill, level: number) {
  const role = skill.roles[level]
  return role?.value ?? (role?.kind === 'Super Skill' ? 'SS' : role?.kind === 'Start value' ? role.value : role?.kind)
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

function Overview({ state, select }: { state: State; select: (id: string) => void }) {
  const recent = recentMarks(state)
  const totals = events.flatMap(event => event.skills).reduce((acc, skill) => {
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
      <div className="total total-blue"><span className="total-icon">L</span><strong>{totals.learn}</strong><span>Skills learning</span></div>
      <div className="total total-gold"><span className="total-icon">P</span><strong>{totals.prac}</strong><span>Skills practicing</span></div>
      <div className="total total-green"><span className="total-icon">★</span><strong>{totals.comp}</strong><span>Skills competing</span></div>
    </div>
    <div className="section-title"><h3>My events</h3><span>Levels worked out from your skills</span></div>
    <div className="event-list">{events.map(event => {
      const p = eventProgress(state, event), current = p.current
      return <button key={event.id} className="event-card" style={{ '--accent': event.color } as React.CSSProperties} onClick={() => select(event.id)}>
        <div className="event-card-main"><Ring value={current.percent} color={event.color} /><div className="event-card-title"><span className="event-index"><span className="dot" /> {event.short}</span><strong>{event.title}</strong><span className="event-levels">Practicing <b>{levelText(p.practicing)}</b> · Competing <b>{levelText(p.competing)}</b>{p.skillsReady > p.competing && <span className="age-waiting"> ({p.skillsReady}N skills ready; waiting on age)</span>}</span><small>{p.focus}N: {current.ready} of {current.total} signed off for competing</small>{p.focus > p.eligible.max && <span className="overview-age">{ageNote(state, p.focus)}</span>}{p.top && <small>Top level reached 🎉</small>}</div><ArrowRight size={18} className="event-arrow"/></div>
        <div className="ladder"><div className="ladder-caption"><span>THE LEVEL LADDER</span><span>1N → 10N</span></div><div className="ladder-bars">{p.levels.map(c => <div key={c.level} className={`ladder-step ${p.competing === c.level ? 'competing-level' : ''} ${p.practicing === c.level && p.practicing !== p.competing ? 'practicing-level' : ''} ${c.level > p.eligible.max ? 'too-young' : ''}`} title={`${c.level > p.eligible.max ? `age ${minAge(c.level)}+ · ` : ''}${c.level}N: ${c.practicingPercent}% practicing or better · ${c.percent}% competing`}><div className="ladder-track"><span className="ladder-practicing" style={{ height: `${c.practicingPercent}%` }}/><span className="ladder-competing" style={{ height: `${c.percent}%` }}/></div><span className="ladder-number">{c.level}</span></div>)}</div></div>
      </button>
    })}</div>
    <section className="recent"><div className="section-title"><h3>Recently approved for competition</h3><Medal size={19}/></div>
      {recent.length ? <ul>{recent.map(({ skill, level, mark }) => <li key={`${skill.id}-${level}`}><span className="recent-check"><Check size={15}/></span><span className="recent-name">{state.text[skill.id]?.n?.trim() || skill.name}<small>{events.find(e => e.id === skill.eventId)?.title}{level ? ` · ${level}N` : ''}</small></span><time dateTime={mark.d}>{formatDate(mark.d)}</time></li>)}</ul> : <p className="empty-recent">The first competition approval will show up here. You’ve got this! ★</p>}
    </section>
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

function StatusControl({ skill, level, state, coach, edit }: { skill: Skill; level: number; state: State; coach: boolean; edit: EditStatus }) {
  const mark = status(state, skill, level)
  return <div className="status-control" role="group" aria-label={`${skill.name}${level ? `, ${level}N` : ''} status`}>
    {level > 0 && <p className="status-level">{level}N {roleLabel(skill, level)}</p>}
    <div className="status-buttons">
      {([null, 'learn', 'prac', 'comp'] as const).map(stage => <button key={stage ?? 'none'} type="button" aria-pressed={(mark?.s ?? null) === stage} className={`status-button status-${stage ?? 'none'} ${(mark?.s ?? null) === stage ? 'active' : ''}`} onClick={() => edit(skill, level, stage)}>
        {stage === null ? 'Not started' : stage === 'learn' ? 'Learning' : stage === 'prac' ? 'Practicing' : mark?.s === 'comp' ? '✓ Competing' : !coach ? '🔒 Competing' : 'Competing'}
      </button>)}
    </div>
    {mark && <p className={`status-detail ${mark.s === 'comp' ? 'approved' : ''}`}>{mark.s === 'comp' ? `Approved for competition · ${formatDate(mark.d)}${mark.i ? ` · ${mark.i}` : ''}` : `${mark.s === 'prac' ? 'Practicing' : 'Learning'} since ${formatDate(mark.d)}`}</p>}
  </div>
}

function SkillCard({ skill, event, state, focus, coach, edit, setText }: { skill: Skill; event: EventData; state: State; focus: number; coach: boolean; edit: EditStatus; setText: (id: string, key: 'n' | 'm', value: string) => void }) {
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
    {statusLevels(skill).map(level => <StatusControl key={level} skill={skill} level={level} state={state} coach={coach} edit={edit}/>)}
  </article>
}

function EventView({ event, state, coach, edit, setText }: { event: EventData; state: State; coach: boolean; edit: EditStatus; setText: (id: string, key: 'n' | 'm', value: string) => void }) {
  const [only, setOnly] = useState(false)
  const p = eventProgress(state, event), current = p.current
  const visible = event.skills.filter(skill => !only || !!skill.roles[p.focus])
  const categories = [...new Set(visible.map(skill => skill.category))]
  return <main className="content event-view" id="main" style={{ '--accent': event.color } as React.CSSProperties}>
    <div className="event-hero"><div className="event-hero-icon" aria-hidden="true">{({ fx: '✳', ph: '◌', sr: '◎', vt: '↗', pb: 'Ⅱ', hb: '━' } as Record<string, string>)[event.id]}</div><div><p className="section-kicker">YOUR EVENT</p><h2>{event.title}</h2><div className="level-badges"><span className="level-badge practicing-badge">Practicing {levelText(p.practicing)}</span><span className="level-badge competing-badge">Competing {levelText(p.competing)}</span>{p.skillsReady > p.competing && <span className="level-badge age-badge">{p.skillsReady}N skills ready · Old enough to compete at {p.skillsReady}N from {formatDate(eligibilityDate(state.dob, p.skillsReady))} (age {minAge(p.skillsReady)})</span>}</div></div><Ring value={current.percent} color={event.color} size={66}/></div>
    <p className="level-explanation">Practicing level = highest level where every requirement is practicing or competing. Competing level = highest level where every requirement is signed off. The ring shows how much of {p.focus}N is signed off for competing.</p>
    <section className="checklist-card" aria-labelledby="checklist-title">
      <div className="checklist-header"><div><h3 id="checklist-title">{p.focus === p.practicing ? 'Practicing at' : 'Working toward'} <strong>Level {p.focus}N</strong></h3><p>{current.practicing} of {current.total} practicing or better · <strong>{current.ready} of {current.total} competing</strong></p>{p.top && <p>Top level reached 🎉</p>}</div><Ring value={current.percent} color={event.color}/></div>
      {p.focus > p.eligible.max && <p className="age-note">{ageNote(state, p.focus)}</p>}
      {current.groups.map(group => <div className="checklist-group" key={group.title}><h4>{group.title}</h4><ul>{group.items.map((item, i) => <li key={i} className={`checklist-item checklist-${item.value === 1 ? 'comp' : item.value >= 2 / 3 ? 'prac' : item.value ? 'learn' : 'none'}`}><span className="checklist-icon" aria-label={item.value === 1 ? 'Competing' : item.value >= 2 / 3 ? 'Practicing' : item.value ? 'Learning' : 'Not started'}>{item.value === 1 ? '✓' : item.value >= 2 / 3 ? 'P' : item.value ? 'L' : '○'}</span><span>{item.label}</span></li>)}</ul></div>)}
      {p.focus >= 6 && <p className="rough-note"><CircleHelp size={16}/> Rough guide: check with the coach that the four element groups are covered.</p>}
    </section>
    <Reference event={event} focus={p.focus} eligible={p.eligible.max} />
    <div className="skill-heading"><div><h3>Skill sign-offs</h3><p>Learning: introduced, lots of support · Practicing: minimal support · Competing: coach-approved (PIN)</p></div><button className={`filter-button ${only ? 'active' : ''}`} aria-pressed={only} onClick={() => setOnly(!only)}>{only ? <Check size={15}/> : null} Only {p.focus}N skills</button></div>
    {categories.length ? categories.map(category => {
      const skills = visible.filter(skill => skill.category === category)
      return <section className="category" key={category}><div className="category-title"><h3>{category}</h3><span>{skills.length} {skills.length === 1 ? 'skill' : 'skills'}</span></div><div className="skills">{skills.map(skill => <SkillCard key={skill.id} skill={skill} event={event} state={state} focus={p.focus} coach={coach} edit={edit} setText={setText}/>)}</div></section>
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

function PinModal({ pinHash, close, signedIn }: { pinHash: string; close: () => void; signedIn: (hash?: string) => void }) {
  const [pin, setPin] = useState(''), [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const setup = !pinHash, mounted = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError('')
    if (setup && !validPin(pin)) { setError('Use 4 to 12 digits.'); return }
    if (setup && pin !== confirmation) { setError("The two PINs don't match."); return }
    setBusy(true)
    try {
      if (setup) {
        const hash = await hashPin(pin)
        if (mounted.current) signedIn(hash)
      } else if (await checkPin(pin, pinHash)) {
        if (mounted.current) signedIn()
      } else if (mounted.current) setError("That PIN isn't right.")
    } catch {
      if (mounted.current) setError('Could not check the PIN. Please try again.')
    } finally { if (mounted.current) setBusy(false) }
  }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pin-title" onKeyDown={e => trapDialogKeys(e, close)}>
      <button className="modal-close" aria-label="Close" onClick={close}><X size={19}/></button><span className="modal-symbol">🔒</span>
      <h2 id="pin-title">{setup ? 'Set coach PIN' : 'Coach sign-in'}</h2><p className="modal-subtitle">Coach mode lasts 15 minutes. The PIN is a speed bump, not real security.</p>
      <form onSubmit={submit} noValidate>
        <label className="field">Coach PIN <input autoFocus type="password" inputMode="numeric" autoComplete={setup ? 'new-password' : 'current-password'} value={pin} onChange={e => setPin(e.target.value)} aria-invalid={!!error} aria-describedby={error ? 'pin-error' : undefined}/></label>
        {setup && <label className="field">Repeat PIN <input type="password" inputMode="numeric" autoComplete="new-password" value={confirmation} onChange={e => setConfirmation(e.target.value)}/></label>}
        {error && <p id="pin-error" className="inline-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="submit" disabled={busy} className="button primary">{busy ? 'Checking…' : setup ? 'Set PIN' : 'Sign in'}</button><button type="button" className="button secondary" onClick={close}>Cancel</button></div>
      </form>
    </div>
  </div>
}

function App() {
  const [initial] = useState(loadState)
  const [state, setState] = useState<State>(initial.state)
  const [tab, setTab] = useState('overview')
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
  const navigate = (id: string) => { setTab(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  useEffect(() => {
    if (state === initial.state && !initial.needsSave) return
    try { localStorage.setItem(storageKey, JSON.stringify(state)); setSaveMessage('Saved on this device'); setSaveError(false) }
    catch { setSaveMessage('Not saved — device storage is unavailable. Back up your data now.'); setSaveError(true) }
  }, [state])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 3400); return () => clearTimeout(timer) }, [toast])
  useEffect(() => { if (!dialog && !restore && !pinOpen) previousFocus.current?.focus() }, [dialog, restore, pinOpen])
  useEffect(() => {
    const check = () => {
      refreshDate(today())
      if (coachUntil && !coachActive(coachUntil)) { setCoachUntil(0); setToast('Coach mode locked. Sign in again to approve skills.') }
    }
    const timer = window.setInterval(check, 30_000)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); window.removeEventListener('focus', check); document.removeEventListener('visibilitychange', check) }
  }, [coachUntil])
  const update = (fn: (old: State) => State) => setState(fn)
  const setText = (id: string, key: 'n' | 'm', value: string) => update(old => ({ ...old, text: { ...old.text, [id]: { ...old.text[id], [key]: value } } }))
  const requireCoach = (action: () => void) => {
    if (coachActive(coachUntil)) action()
    else {
      if (!dialog) previousFocus.current = document.activeElement as HTMLElement
      pendingCoachAction.current = action
      setPinOpen(true)
    }
  }
  const changeStatus = (skill: Skill, level: number, next: Stage | null) => {
    update(old => {
      const key = statusKey(skill, level)
      if ((old.status[key]?.s ?? null) === next) return old
      const statuses = { ...old.status }
      if (next) statuses[key] = { s: next, d: today() }
      else delete statuses[key]
      return { ...old, status: statuses }
    })
    if (next) setToast(next === 'learn' ? 'Learning. Keep going!' : 'Practicing. Nice progress!')
  }
  const edit: EditStatus = (skill, level, next) => {
    const current = status(state, skill, level)?.s ?? null
    if (current === next && next !== 'comp') return
    if (next === 'comp') {
      previousFocus.current = document.activeElement as HTMLElement
      requireCoach(() => setDialog({ skill, event: events.find(event => event.id === skill.eventId)!, level }))
    } else if (current === 'comp') requireCoach(() => changeStatus(skill, level, next))
    else changeStatus(skill, level, next)
  }
  const saveApproval = (d: string, i: string) => {
    if (!dialog) return
    const { skill, level } = dialog
    requireCoach(() => {
      update(old => ({ ...old, initials: i, status: { ...old.status, [statusKey(skill, level)]: { s: 'comp', d, i } } }))
      setDialog(null)
      setToast('★ Approved for competition!')
    })
  }
  const removeApproval = () => {
    if (!dialog) return
    const { skill, level } = dialog
    requireCoach(() => {
      changeStatus(skill, level, 'prac')
      setDialog(null)
    })
  }
  const backup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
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
  const coach = coachActive(coachUntil), eligibility = ageEligibility(state)
  return <div className="app">
    <header className="site-header"><div className="header-inner">
      <div className="brand"><span className="brand-icon">✳</span><div><h1>My Gymnastics Skills</h1><span>One skill at a time. All the way up.</span></div></div>
      <div className="profile-fields">
        <div className="gymnast-profile">
          <label>Gymnast’s name <span className="input-wrap"><Pencil size={15}/><input type="text" maxLength={200} placeholder="Add a name" value={state.name} onChange={e => update(old => ({ ...old, name: e.target.value }))}/></span></label>
          <div className="date-fields"><label>Birthday <input className="profile-date" type="date" value={state.dob} onChange={e => update(old => ({ ...old, dob: e.target.value }))}/></label><label title="Age counts on the first day of competition">First meet <input className="profile-date" type="date" title="Age counts on the first day of competition" value={state.meet} onChange={e => update(old => ({ ...old, meet: e.target.value }))}/></label></div>
          <p className="age-summary">{eligibility.age === null ? 'Add a birthday to check age eligibility.' : <>Age <strong>{eligibility.age}</strong> on {formatDate(eligibility.date)} · {eligibility.max ? <>old enough for <strong>{eligibility.max === 1 ? '1N' : `1N–${eligibility.max}N`}</strong></> : 'not old enough for 1N yet'}</>}</p>
        </div>
        <div className="coach-profile"><label>Competing level <span className="select-wrap"><select value={state.level} onChange={e => update(old => ({ ...old, level: Number(e.target.value) }))}><option value={0}>Not set</option>{levelNames.map((level, i) => <option key={level} value={i + 1}>{level}</option>)}</select><ChevronDown size={16}/></span></label>
          <button type="button" className={`coach-button ${coach ? 'unlocked' : ''}`} onClick={() => {
            if (coach) { setCoachUntil(0); setToast('Coach mode locked.') }
            else { previousFocus.current = document.activeElement as HTMLElement; pendingCoachAction.current = null; setPinOpen(true) }
          }}>{coach ? '🔓 Coach mode · tap to lock' : state.pin ? '🔒 Coach sign-in' : '🔒 Set coach PIN'}</button>
        </div>
      </div>
      <div className={`save-status ${saveError ? 'error' : ''}`} role="status"><span className="save-dot"/>{saveMessage}</div>
    </div></header>
    <nav className="tabs" aria-label="Event tabs"><div className="tab-inner">
      <button aria-current={tab === 'overview' ? 'page' : undefined} className={tab === 'overview' ? 'selected' : ''} onClick={() => navigate('overview')}><Sparkles size={16}/> Overview</button>
      {events.map(event => <button key={event.id} aria-current={tab === event.id ? 'page' : undefined} className={tab === event.id ? 'selected' : ''} style={{ '--accent': event.color } as React.CSSProperties} onClick={() => navigate(event.id)}><span className="tab-dot"/> {event.title}</button>)}
    </div></nav>
    {active ? <EventView key={active.id} event={active} state={state} coach={coach} edit={edit} setText={setText}/> : <Overview state={state} select={navigate}/>}
    <footer className="footer"><div className="footer-inner"><div><strong>Keep your progress close.</strong><p>Saved on this device. Back up your skills if you change devices or clear your browser.</p></div><div className="footer-buttons"><button onClick={backup}><CloudDownload size={17}/> Back up</button><button ref={restoreButton} onClick={() => { previousFocus.current = restoreButton.current; fileInput.current?.click() }}><CloudUpload size={17}/> Restore</button><input type="file" accept=".json,application/json" ref={fileInput} hidden onChange={e => openRestore(e.target.files?.[0])}/></div></div><p className="source-note">Based on the NGA Men’s Technical Handbook (Aug 2026) and draft judging worksheets built from it. This is not an official NGA form.</p></footer>
    {dialog && !pinOpen && <ApprovalModal key={`${dialog.skill.id}-${dialog.level}`} dialog={dialog} state={state} close={() => setDialog(null)} save={saveApproval} remove={removeApproval}/>}
    {pinOpen && <PinModal pinHash={state.pin} close={() => { setPinOpen(false); pendingCoachAction.current = null }} signedIn={hash => {
      if (hash) update(old => ({ ...old, pin: hash }))
      setCoachUntil(Date.now() + coachSessionMs)
      setPinOpen(false)
      setToast('Coach mode on for 15 minutes.')
      const action = pendingCoachAction.current
      pendingCoachAction.current = null
      action?.()
    }}/>}
    {restore && <div className="modal-backdrop"><div className="modal confirm-modal" role="dialog" aria-modal="true" aria-labelledby="restore-title" onKeyDown={e => trapDialogKeys(e, () => setRestore(null))}>
      <button autoFocus className="modal-close" onClick={() => setRestore(null)} aria-label="Close"><X size={19}/></button><span className="modal-symbol"><CloudUpload size={25}/></span><h2 id="restore-title">Replace your saved skills?</h2><p className="modal-subtitle">Restoring this backup will replace the profile, dates, coach PIN, notes and all skill statuses currently on this device. Back up first if you want to keep them.</p><div className="modal-actions"><button className="button secondary" onClick={() => setRestore(null)}>Cancel</button><button className="button primary" onClick={() => { setState(restore); setCoachUntil(0); pendingCoachAction.current = null; setRestore(null); setToast('Backup restored.'); }}>Restore backup</button></div>
    </div></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>
}
export default App
