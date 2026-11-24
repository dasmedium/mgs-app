import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleHelp, CloudDownload, CloudUpload, Medal, Pencil, Sparkles, X } from 'lucide-react'
import Draw from './Draw'
import { events, levelNames, type EventData, type Skill } from './data'
import { vaultChart } from './vault-chart'
import { emptyState, loadState, progress, recentMarks, status, storageKey, validateState, type State } from './state'

type SignDialog = { skill: Skill; event: EventData; level: number; row: 'ip' | 'cr' }
const today = () => {
  const d = new Date(), local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}
const formatDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number)
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(y, m - 1, day))
}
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
    for (const row of Object.values(state.marks[skill.id] ?? {})) {
      if (row.ip) acc.ip++
      if (row.cr) acc.cr++
    }
    return acc
  }, { ip: 0, cr: 0 })
  return <main className="content" id="main">
    <div className="intro-row">
      <div><p className="section-kicker">YOUR SKILL BINDER</p><h2>{state.name.trim() ? `${state.name.trim().slice(0, 70)}’s journey` : 'Every skill starts somewhere.'}</h2><p className="muted">A place to practice, grow, and celebrate every sign-off.</p></div>
      <div className="little-star" aria-hidden="true">✳</div>
    </div>
    <div className="totals">
      <div className="total total-gold"><span className="total-icon">◔</span><strong>{totals.ip}</strong><span>In progress</span></div>
      <div className="total total-green"><span className="total-icon">★</span><strong>{totals.cr}</strong><span>Competition-ready</span></div>
    </div>
    <div className="section-title"><h3>My events</h3><span>{state.level ? `Tracking level ${state.level}N` : 'Set your level above to follow along'}</span></div>
    <div className="event-list">{events.map(event => {
      const current = progress(state, event, state.level)
      return <button key={event.id} className="event-card" style={{ '--accent': event.color } as React.CSSProperties} onClick={() => select(event.id)}>
        <div className="event-card-main"><Ring value={current.percent} color={event.color} /><div className="event-card-title"><span className="event-index"><span className="dot" /> {event.short}</span><strong>{event.title}</strong><small>{state.level ? current.description : 'Pick a level to see your progress'}</small></div><ArrowRight size={18} className="event-arrow"/></div>
        <div className="ladder"><div className="ladder-caption"><span>THE LEVEL LADDER</span><span>1N → 10N</span></div><div className="ladder-bars">{levelNames.map((name, i) => <div key={name} className={`ladder-step ${state.level === i + 1 ? 'selected' : ''}`} title={`${name}: ${progress(state, event, i + 1).percent}%`}><div className="ladder-track"><span style={{ height: `${progress(state, event, i + 1).percent}%` }} /></div><span className="ladder-number">{i + 1}</span></div>)}</div></div>
      </button>
    })}</div>
    <section className="recent"><div className="section-title"><h3>Recent competition-ready sign-offs</h3><Medal size={19}/></div>
      {recent.length ? <ul>{recent.map(({ skill, level, mark }) => <li key={`${skill.id}-${level}`}><span className="recent-check"><Check size={15}/></span><span className="recent-name">{state.text[skill.id]?.n?.trim() || skill.name}<small>{events.find(e => e.id === skill.eventId)?.title} · {level}N</small></span><time dateTime={mark.d}>{formatDate(mark.d)}</time></li>)}</ul> : <p className="empty-recent">The first competition-ready sign-off will show up here. You’ve got this! ★</p>}
    </section>
  </main>
}

function Reference({ event }: { event: EventData }) {
  const vault = event.id === 'vt'
  return <div className="references">
    <details className="reference"><summary><span><span className="reference-icon">▤</span> Levels at a glance</span><ChevronDown size={17}/></summary>
      <div className="table-wrap"><table><thead><tr>{(vault ? ['Level', 'Vault(s)', 'How many', 'Landing judged', 'Tramp board'] : ['Level', 'Start value', 'Difficulty', 'Super Skills max', 'Bonus up to', 'Must include']).map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{event.levels.map((entry, index) => <tr key={index}><th>{index + 1}N</th>{entry.split('|').map((value, i) => <td key={i}>{value || '—'}</td>)}</tr>)}</tbody></table></div>
      {!vault && event.groups && <p className="reference-foot"><strong>Element groups shown only here (no skill cards):</strong> {event.groups}</p>}
    </details>
    {vault && <details className="reference"><summary><span><span className="reference-icon">▦</span> Vault chart, 7N–10N</span><ChevronDown size={17}/></summary>
      <div className="table-wrap"><table className="chart-table"><thead><tr>{['#', 'Vault', '7N', '8N', '9N', '10N', 'Bonus'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{vaultChart.map((row, i) => <><tr key={`${i}-group`} className={i === 0 || row.category !== vaultChart[i - 1].category ? 'chart-group' : 'visually-hidden'}><th colSpan={7}>{row.category}</th></tr><tr key={row.number}><th>{row.number}</th><td>{row.name}</td>{row.values.map((v, j) => <td key={j}>{v}</td>)}<td>{row.bonus}</td></tr></>)}</tbody></table></div>
      <p className="reference-foot">Vaults with the same number but a different letter (a/b) count as the same vault. Values are from the handbook’s chart summary (p. 34). A few detail pages disagree: 509 at 8N; 517 at 8N–10N; 501 at 9N.</p>
    </details>}
    <details className="reference"><summary><span><span className="reference-icon">◎</span> How it’s scored</span><ChevronDown size={17}/></summary><ul className="scoring-list">{event.scoring.map((item, i) => <li key={i}>{item}</li>)}</ul></details>
    <details className="reference conflict"><summary><span><span className="reference-icon">⚠</span> Handbook conflicts to check</span><ChevronDown size={17}/></summary><p className="reference-foot">{event.flags}</p></details>
  </div>
}

function SkillCard({ skill, event, state, edit, setText }: { skill: Skill; event: EventData; state: State; edit: (skill: Skill, level: number, row: 'ip' | 'cr') => void; setText: (id: string, key: 'n' | 'm', value: string) => void }) {
  const myLevel = state.level
  return <article className={`skill-card ${skill.roles[myLevel] ? 'current-skill' : ''}`} style={{ '--accent': event.color } as React.CSSProperties}>
    <div className="skill-top">
      <Draw skill={skill} color={event.color} />
      <div className="skill-info">
        <span className="skill-label">{event.short.toUpperCase()} · Skill {skill.number}</span>
        {skill.writeIn ? <><label className="write-label" htmlFor={`${skill.id}-n`}>Skill name</label><input id={`${skill.id}-n`} className="text-input write-input" maxLength={500} value={state.text[skill.id]?.n ?? ''} onChange={e => setText(skill.id, 'n', e.target.value)} placeholder="Write in your skill" /><p className="skill-note">{skill.name}</p><label className="my-skill">{event.id === 'vt' ? 'Start value from chart' : 'Value'} <input className="text-input" maxLength={500} value={state.text[skill.id]?.m ?? ''} onChange={e => setText(skill.id, 'm', e.target.value)} placeholder={event.id === 'vt' ? 'e.g. 9N 10.0 · 10N 9.8' : 'Write in the value'} /></label></> : <><h4>{skill.name}</h4>{skill.note && <p className="skill-note">{skill.note}</p>}</>}
        {skill.mySkillField && <label className="my-skill">My skill <input className="text-input" maxLength={500} value={state.text[skill.id]?.m ?? ''} onChange={e => setText(skill.id, 'm', e.target.value)} placeholder="Write your variation" /></label>}
      </div>
    </div>
    <p className="counts"><strong>{event.id === 'vt' && Object.values(skill.roles).some(role => role.kind === 'Start value') ? 'Start value' : 'Where it counts'}</strong><span>{ranges(skill)}</span></p>
    <div className="grid-label">Tap a box to sign off</div>
    <div className="sign-grid" style={{ '--accent': event.color } as React.CSSProperties}>
      <span className="grid-row-label corner" />
      {levelNames.map((name, i) => <div key={name} className={`grid-heading ${skill.roles[i + 1] ? 'required' : ''} ${myLevel === i + 1 ? 'mine' : ''}`}><span>{name}</span><small>{roleLabel(skill, i + 1) || '·'}</small></div>)}
      {(['ip', 'cr'] as const).map(row => <div className="grid-row" key={row}>
        <span className={`grid-row-label ${row}`}>{row === 'ip' ? 'In progress' : 'Comp. ready'}</span>
        {levelNames.map((name, i) => {
          const mark = state.marks[skill.id]?.[i + 1]?.[row]
          return <button key={name} type="button" className={`mark-box ${mark ? `signed ${row}` : ''} ${skill.roles[i + 1] ? 'required' : ''} ${myLevel === i + 1 ? 'mine' : ''}`} onClick={() => edit(skill, i + 1, row)} aria-label={`${skill.name}, ${name}, ${row === 'ip' ? 'In progress' : 'Competition-ready'}: ${mark ? `signed ${formatDate(mark.d)}${mark.i ? ` by ${mark.i}` : ''}. Edit sign-off` : 'sign off'}`} title={mark ? `${formatDate(mark.d)}${mark.i ? ` · ${mark.i}` : ''}` : `Sign off ${name}`}>
            {mark ? <><Check size={12} strokeWidth={3}/><span>{mark.i || formatDate(mark.d).replace(/, \d{4}/, '')}</span></> : null}
          </button>
        })}
      </div>)}
    </div>
  </article>
}

function EventView({ event, state, edit, setText }: { event: EventData; state: State; edit: (skill: Skill, level: number, row: 'ip' | 'cr') => void; setText: (id: string, key: 'n' | 'm', value: string) => void }) {
  const [only, setOnly] = useState(false)
  const p = progress(state, event, state.level)
  const visible = event.skills.filter(skill => !only || !!skill.roles[state.level] || !!state.marks[skill.id]?.[state.level]?.ip || !!state.marks[skill.id]?.[state.level]?.cr)
  const categories = [...new Set(visible.map(skill => skill.category))]
  return <main className="content event-view" id="main" style={{ '--accent': event.color } as React.CSSProperties}>
    <div className="event-hero"><div className="event-hero-icon" aria-hidden="true">{({ fx: '✳', ph: '◌', sr: '◎', vt: '↗', pb: 'Ⅱ', hb: '━' } as Record<string, string>)[event.id]}</div><div><p className="section-kicker">YOUR EVENT</p><h2>{event.title}</h2><p>{state.level ? `${state.level}N · ${p.description}` : p.description}</p></div><Ring value={p.percent} color={event.color} size={66}/></div>
    {state.level >= 6 && event.id !== 'vt' && <p className="rough-note"><CircleHelp size={16}/> A rough guide: element-group coverage isn’t checked.</p>}
    <Reference event={event} />
    <div className="skill-heading"><div><h3>Skill sign-offs</h3><p><span className="legend-swatch required"/> shaded = required at that level <span className="legend-swatch ip"/> gold = In progress <span className="legend-swatch cr"/> green = Competition-ready</p></div><button className={`filter-button ${only ? 'active' : ''}`} disabled={!state.level} aria-pressed={only} onClick={() => setOnly(!only)}>{only ? <Check size={15}/> : null} Only my level’s skills</button></div>
    {categories.length ? categories.map(category => {
      const skills = visible.filter(skill => skill.category === category)
      return <section className="category" key={category}><div className="category-title"><h3>{category}</h3><span>{skills.length} {skills.length === 1 ? 'skill' : 'skills'}</span></div><div className="skills">{skills.map(skill => <SkillCard key={skill.id} skill={skill} event={event} state={state} edit={(s, l, r) => edit(s, l, r)} setText={setText}/>)}</div></section>
    }) : <p className="empty-recent">No skills at this level yet. Turn off the filter to see every skill.</p>}
  </main>
}

function SignoffModal({ dialog, state, close, save, remove }: { dialog: SignDialog; state: State; close: () => void; save: (d: string, i: string) => void; remove: () => void }) {
  const existing = state.marks[dialog.skill.id]?.[dialog.level]?.[dialog.row]
  const [date, setDate] = useState(existing?.d ?? today())
  const [initials, setInitials] = useState(existing?.i ?? state.initials)
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => { first.current?.focus() }, [])
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="sign-title" onKeyDown={e => trapDialogKeys(e, close)}>
      <button className="modal-close" aria-label="Close" onClick={close}><X size={19}/></button>
      <span className="modal-symbol" style={{ background: dialog.row === 'cr' ? '#dcf5e7' : '#fff3d7', color: dialog.row === 'cr' ? '#168450' : '#9b6500' }}>{dialog.row === 'cr' ? '★' : '◔'}</span>
      <h2 id="sign-title">{existing ? 'Edit sign-off' : 'Sign off a skill'}</h2>
      <p className="modal-subtitle">{state.text[dialog.skill.id]?.n?.trim() || dialog.skill.name}</p>
      <div className="modal-context"><span style={{ color: dialog.event.color }}>{dialog.event.title}</span><span>{dialog.level}N</span><span>{dialog.row === 'ip' ? 'In progress' : 'Competition-ready'}</span></div>
      <form onSubmit={e => { e.preventDefault(); if (date) save(date, initials.trim()) }}>
        <label className="field">Date <input ref={first} type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
        <label className="field">Coach’s initials <input type="text" maxLength={30} autoComplete="off" placeholder="Optional" value={initials} onChange={e => setInitials(e.target.value)}/></label>
        <div className="modal-actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button type="submit" className="button primary">{existing ? 'Save' : 'Sign off'}</button></div>
      </form>
      {existing && <button type="button" className="remove-button" onClick={remove}>Remove sign-off</button>}
    </div>
  </div>
}

function App() {
  const initial = useRef(loadState())
  const [state, setState] = useState<State>(initial.current.state)
  const [tab, setTab] = useState('overview')
  const [dialog, setDialog] = useState<SignDialog | null>(null)
  const [restore, setRestore] = useState<State | null>(null)
  const [toast, setToast] = useState('')
  const [saveMessage, setSaveMessage] = useState(initial.current.error || 'Saved on this device')
  const [saveError, setSaveError] = useState(!!initial.current.error)
  const fileInput = useRef<HTMLInputElement>(null)
  const restoreButton = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const navigate = (id: string) => { setTab(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  useEffect(() => {
    if (state === initial.current.state) return
    try { localStorage.setItem(storageKey, JSON.stringify(state)); setSaveMessage('Saved on this device'); setSaveError(false) }
    catch { setSaveMessage('Not saved — device storage is unavailable. Back up your data now.'); setSaveError(true) }
  }, [state])
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 3400); return () => clearTimeout(timer) }, [toast])
  useEffect(() => { if (!dialog && !restore) previousFocus.current?.focus() }, [dialog, restore])
  const update = (fn: (old: State) => State) => setState(fn)
  const setText = (id: string, key: 'n' | 'm', value: string) => update(old => ({ ...old, text: { ...old.text, [id]: { ...old.text[id], [key]: value } } }))
  const edit = (skill: Skill, level: number, row: 'ip' | 'cr') => {
    previousFocus.current = document.activeElement as HTMLElement
    setDialog({ skill, event: events.find(event => event.id === skill.eventId)!, level, row })
  }
  const saveMark = (d: string, i: string) => {
    if (!dialog) return
    const { skill, level, row } = dialog
    const isNew = !state.marks[skill.id]?.[level]?.[row]
    update(old => ({ ...old, initials: i || old.initials, marks: { ...old.marks, [skill.id]: { ...old.marks[skill.id], [level]: { ...old.marks[skill.id]?.[level], [row]: { d, i } } } } }))
    setDialog(null)
    if (isNew) setToast(row === 'cr' ? '★ Competition-ready! Amazing!' : 'In progress. Keep going!')
  }
  const removeMark = () => {
    if (!dialog) return
    const { skill, level, row } = dialog
    update(old => {
      const marks = { ...old.marks }, levels = { ...marks[skill.id] }, rows = { ...levels[level] }
      delete rows[row]
      if (Object.keys(rows).length) levels[level] = rows
      else delete levels[level]
      if (Object.keys(levels).length) marks[skill.id] = levels
      else delete marks[skill.id]
      return { ...old, marks }
    })
    setDialog(null)
    setToast('Sign-off removed.')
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
  return <div className="app">
    <header className="site-header"><div className="header-inner">
      <div className="brand"><span className="brand-icon">✳</span><div><h1>My Gymnastics Skills</h1><span>One skill at a time. All the way up.</span></div></div>
      <div className="profile-fields">
        <label>Gymnast’s name <span className="input-wrap"><Pencil size={15}/><input type="text" maxLength={200} placeholder="Add a name" value={state.name} onChange={e => update(old => ({ ...old, name: e.target.value }))}/></span></label>
        <label>My level <span className="select-wrap"><select value={state.level} onChange={e => update(old => ({ ...old, level: Number(e.target.value) }))}><option value={0}>Not set</option>{levelNames.map((level, i) => <option key={level} value={i + 1}>{level}</option>)}</select><ChevronDown size={16}/></span></label>
      </div>
      <div className={`save-status ${saveError ? 'error' : ''}`} role="status"><span className="save-dot"/>{saveMessage}</div>
    </div></header>
    <nav className="tabs" aria-label="Event tabs"><div className="tab-inner">
      <button aria-current={tab === 'overview' ? 'page' : undefined} className={tab === 'overview' ? 'selected' : ''} onClick={() => navigate('overview')}><Sparkles size={16}/> Overview</button>
      {events.map(event => <button key={event.id} aria-current={tab === event.id ? 'page' : undefined} className={tab === event.id ? 'selected' : ''} style={{ '--accent': event.color } as React.CSSProperties} onClick={() => navigate(event.id)}><span className="tab-dot"/> {event.title}</button>)}
    </div></nav>
    {active ? <EventView key={active.id} event={active} state={state} edit={edit} setText={setText}/> : <Overview state={state} select={navigate}/>}
    <footer className="footer"><div className="footer-inner"><div><strong>Keep your progress close.</strong><p>Saved on this device. Back up your skills if you change devices or clear your browser.</p></div><div className="footer-buttons"><button onClick={backup}><CloudDownload size={17}/> Back up</button><button ref={restoreButton} onClick={() => { previousFocus.current = restoreButton.current; fileInput.current?.click() }}><CloudUpload size={17}/> Restore</button><input type="file" accept=".json,application/json" ref={fileInput} hidden onChange={e => openRestore(e.target.files?.[0])}/></div></div><p className="source-note">Based on the NGA Men’s Technical Handbook (Aug 2026) and draft judging worksheets built from it. This is not an official NGA form.</p></footer>
    {dialog && <SignoffModal key={`${dialog.skill.id}-${dialog.level}-${dialog.row}`} dialog={dialog} state={state} close={() => setDialog(null)} save={saveMark} remove={removeMark}/>}
    {restore && <div className="modal-backdrop"><div className="modal confirm-modal" role="dialog" aria-modal="true" aria-labelledby="restore-title" onKeyDown={e => trapDialogKeys(e, () => setRestore(null))}>
      <button autoFocus className="modal-close" onClick={() => setRestore(null)} aria-label="Close"><X size={19}/></button><span className="modal-symbol"><CloudUpload size={25}/></span><h2 id="restore-title">Replace your saved skills?</h2><p className="modal-subtitle">Restoring this backup will replace the name, level, notes and all sign-offs currently on this device. Back up first if you want to keep them.</p><div className="modal-actions"><button className="button secondary" onClick={() => setRestore(null)}>Cancel</button><button className="button primary" onClick={() => { setState(restore); setRestore(null); setToast('Backup restored.'); }}>Restore backup</button></div>
    </div></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </div>
}
export default App
