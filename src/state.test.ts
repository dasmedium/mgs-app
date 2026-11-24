import test from 'node:test'
import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { allSkills, events, type Skill } from './data'
import { ageEligibility, checklist, eligibilityDate, eventProgress } from './progress'
import { checkPin, coachActive, coachSessionMs, fallbackPinHash, hashPin, validPin } from './coach'
import { emptyState, highestStatus, legacyStorageKey, loadState, recentMarks, status, statusKey, statusLevels, storageKey, validateState, type Stage, type State } from './state'

const event = (id: string) => events.find(e => e.id === id)!
const skill = (id: string, name: string) => event(id).skills.find(s => s.name === name)!
const set = (state: State, sk: Skill, s: Stage, level = 0, d = '2026-11-24') => { state.status[statusKey(sk, level)] = { s, d, ...(s === 'comp' ? { i: 'LE' } : {}) } }

test('Floor 2N competition and 3N practicing use the same cross-level statuses', () => {
  const state = emptyState(), floor = event('fx')
  floor.skills.filter(s => s.roles[2]?.kind === 'SR').forEach(s => set(state, s, 'comp'))
  set(state, skill('fx', 'Arabesque hold'), 'comp')
  set(state, skill('fx', 'Forward roll'), 'comp')
  assert.equal(eventProgress(state, floor).competing, 2)
  assert.equal(checklist(state, floor, 2).total, 6)
  floor.skills.filter(s => s.roles[3]?.kind === 'SR').forEach(s => set(state, s, 'prac'))
  const p = eventProgress(state, floor)
  assert.deepEqual([p.practicing, p.competing, p.focus], [3, 2, 3])
  assert.deepEqual([p.current.ready, p.current.practicing, p.current.percent], [2, 6, 33])
})

test('mushroom 1N–3N uses only prescribed items, with no extras', () => {
  const state = emptyState(), mushroom = event('ph')
  assert.deepEqual([1, 2, 3].map(l => checklist(state, mushroom, l).total), [1, 2, 2])
  set(state, mushroom.skills[0], 'learn')
  assert.equal(checklist(state, mushroom, 1).items[0].value, 1 / 3)
  assert.equal(checklist(state, mushroom, 1).percent, 0)
  set(state, mushroom.skills[0], 'prac')
  assert.equal(eventProgress(state, mushroom).practicing, 1)
  set(state, mushroom.skills[0], 'comp')
  assert.equal(checklist(state, mushroom, 1).percent, 100)
})

test('duplicate write-ins form one SR requirement and its chosen skill cannot be an extra', () => {
  const state = emptyState(), floor = event('fx'), candidate = skill('fx', 'Candlestick')
  const before = checklist(state, floor, 4)
  assert.equal(before.total, 6)
  assert.equal(before.groups[0].items.length, 4)
  set(state, candidate, 'comp')
  let c = checklist(state, floor, 4)
  assert.equal(c.ready, 1)
  assert.equal(c.groups[0].items.find(i => i.skill === candidate)?.value, 1)
  assert.equal(c.groups[1].items.some(i => i.skill === candidate), false)
  const blanks = floor.skills.filter(s => s.writeIn)
  set(state, blanks[0], 'prac')
  set(state, blanks[1], 'comp')
  state.text[blanks[1].id] = { n: 'My non-acrobatic element' }
  c = checklist(state, floor, 4)
  assert.equal(c.total, 6)
  // Highest value wins; ties retain the original skill order.
  assert.equal(c.groups[0].items.filter(i => i.label.startsWith('Another non-acrobatic')).length, 1)
  const fresh = emptyState()
  set(fresh, blanks[1], 'comp')
  fresh.text = state.text
  assert.match(checklist(fresh, floor, 4).groups[0].items[0].label, /: My non-acrobatic element$/)
})

test('dismount alternatives fulfill the generic requirement once, without double-counting', () => {
  for (const id of ['pb', 'hb']) {
    const state = emptyState(), e = event(id), alternatives = e.skills.filter(s => s.alternative)
    set(state, alternatives[0], 'comp')
    let c = checklist(state, e, 2)
    assert.equal(c.total, 6)
    assert.equal(c.ready, 1)
    assert.equal(c.groups[0].items.filter(i => i.skill === alternatives[0]).length, 1)
    assert.equal(c.groups[1].items.some(i => i.skill === alternatives[0]), false)
    set(state, alternatives[1], 'prac')
    c = checklist(state, e, 2)
    assert.equal(c.groups[1].items[0].skill, alternatives[1])
  }
})

test('extras can come from lower levels but not higher-only skills or required skills', () => {
  const state = emptyState(), floor = event('fx')
  set(state, skill('fx', 'Arabesque hold'), 'comp')
  set(state, skill('fx', 'Forward roll'), 'prac')
  set(state, skill('fx', 'Candlestick'), 'comp') // first counts at 4N
  set(state, skill('fx', 'Headstand hold'), 'comp') // required at 2N
  const extras = checklist(state, floor, 2).groups[1].items
  assert.deepEqual(extras.map(i => i.skill?.name), ['Arabesque hold', 'Forward roll'])
})

test('6N–10N checklists enforce each Super Skill limit and pick highest stages first', () => {
  const state = emptyState(), floor = event('fx')
  floor.skills.forEach(s => set(state, s, 'comp'))
  for (let level = 6; level <= 10; level++) {
    const c = checklist(state, floor, level)
    assert.equal(c.total, 6)
    assert.ok(c.items.filter(i => i.skill?.roles[level]?.kind === 'Super Skill').length <= 10 - level)
    assert.equal(new Set(c.items.flatMap(i => i.skill ? [i.skill.id] : [])).size, c.ready)
  }
  const nine = checklist(state, floor, 9)
  assert.equal(nine.items.filter(i => i.skill?.roles[9].kind === 'Super Skill').length, 1)
  assert.ok(nine.ready < 6) // five or more marked Super Skills cannot fill forbidden slots
  const ranked = emptyState()
  floor.skills.filter(s => s.roles[6]?.kind === 'Super Skill').forEach(s => set(ranked, s, 'learn'))
  const ordinary = floor.skills.filter(s => s.roles[6] && s.roles[6].kind !== 'Super Skill')
  ordinary.forEach(s => set(ranked, s, 'comp'))
  assert.equal(checklist(ranked, floor, 6).items[0].value, 1)
})

test('prescribed vaults keep independent levels; chart vaults have a shared status', () => {
  const state = emptyState(), vault = event('vt'), front = skill('vt', 'Front handspring vault')
  assert.deepEqual(statusLevels(front), [3, 4, 5, 6])
  set(state, front, 'comp', 3)
  set(state, front, 'prac', 4)
  set(state, skill('vt', 'Handspring sideways ¼ turn'), 'learn', 4)
  assert.equal(checklist(state, vault, 3).percent, 100)
  assert.deepEqual(checklist(state, vault, 4).items.map(i => i.value), [2 / 3, 1 / 3])
  assert.equal(checklist(state, vault, 5).ready, 0)
  assert.equal(highestStatus(state, front)?.s, 'comp')
  const chart = vault.skills.find(s => s.name.startsWith('207 ·'))!
  assert.deepEqual(statusLevels(chart), [0])
  set(state, chart, 'comp')
  for (const l of Object.keys(chart.roles).map(Number)) assert.equal(status(state, chart, l)?.s, 'comp')
  for (const l of [1, 3, 4, 5, 6, 7, 10]) assert.equal(checklist(state, vault, l).total, l >= 4 && l <= 6 ? 2 : 1)
})

test('vault candidates prefer competing and never count the same chart number twice', () => {
  const state = emptyState(), vault = event('vt'), first = vault.skills.find(s => s.roles[7])!
  set(state, first, 'learn')
  const second = vault.skills.find(s => s !== first && s.roles[7])!
  set(state, second, 'comp')
  assert.equal(checklist(state, vault, 7).items[0].skill, second)
  const blanks = vault.skills.filter(s => s.writeIn)
  for (const [i, sk] of blanks.entries()) {
    state.text[sk.id] = { n: `509${i ? 'b' : 'a'} · My vault` }
    set(state, sk, 'comp')
  }
  assert.equal(checklist(state, vault, 9).total, 1)
})

test('age is completed years on the meet day, or today, with no upper age limit', () => {
  assert.deepEqual(ageEligibility({ dob: '2018-03-10', meet: '2026-12-12' }), { age: 8, max: 4, date: '2026-12-12' })
  assert.equal(ageEligibility({ dob: '2018-03-10', meet: '' }, '2027-03-09').max, 4)
  assert.equal(ageEligibility({ dob: '2018-03-10', meet: '' }, '2027-03-10').max, 5)
  assert.equal(ageEligibility({ dob: '2023-03-10', meet: '2026-12-12' }).max, 0)
  assert.equal(ageEligibility({ dob: '', meet: '' }).max, 10)
  assert.equal(ageEligibility({ dob: '1980-03-10', meet: '' }, '2026-11-24').max, 10)
  assert.equal(eligibilityDate('2018-03-10', 5), '2027-03-10')
  assert.equal(ageEligibility({ dob: '2020-02-29', meet: '2025-02-28' }).age, 4)
  assert.equal(eligibilityDate('2020-02-29', 1), '2025-03-01')
})

test('competing level is capped at age while practicing and skills readiness are not', () => {
  const state = emptyState(), floor = event('fx')
  state.dob = '2018-03-10'
  state.meet = '2026-12-12'
  floor.skills.filter(s => s.roles[5]?.kind === 'SR' && !s.writeIn).forEach(s => set(state, s, 'comp'))
  set(state, floor.skills.find(s => s.writeIn)!, 'comp')
  set(state, skill('fx', 'Headstand hold'), 'comp')
  set(state, skill('fx', 'Forward roll'), 'comp')
  const p = eventProgress(state, floor)
  assert.deepEqual([p.practicing, p.skillsReady, p.competing, p.focus], [5, 5, 4, 5])
  state.dob = '2023-03-10'
  assert.equal(eventProgress(state, floor).competing, 0)
})

test('focus uses fallback only with no completed level, otherwise practicing or next level', () => {
  const state = emptyState(), mushroom = event('ph')
  assert.equal(eventProgress(state, mushroom).focus, 1)
  state.level = 7
  assert.equal(eventProgress(state, mushroom).focus, 7)
  set(state, mushroom.skills[0], 'prac')
  assert.equal(eventProgress(state, mushroom).focus, 1)
  set(state, mushroom.skills[0], 'comp')
  assert.equal(eventProgress(state, mushroom).focus, 2)
  const vault = event('vt'), chart = vault.skills.find(s => s.roles[10])!
  set(state, chart, 'comp')
  assert.equal(eventProgress(state, vault).focus, 10)
  assert.equal(eventProgress(state, vault).top, true)
})

test('migration retains highest own stage, ignores carried approvals, and is idempotent', () => {
  const state = emptyState(), candle = skill('fx', 'Candlestick'), head = skill('fx', 'Headstand hold')
  state.marks[candle.id] = { 3: { cr: { d: '2026-10-20', i: 'LE' } }, 4: { ip: { d: '2026-11-24', i: 'AB', s: 'prac' } } }
  state.marks[head.id] = { 3: { cr: { d: '2026-10-21', i: 'AB' } }, 4: { cr: { d: '2026-11-24', i: 'XX', from: 3 } } }
  const front = skill('vt', 'Front handspring vault')
  state.marks[front.id] = { 3: { cr: { d: '2026-10-20', i: 'LE' } }, 4: { cr: { d: '2026-10-20', i: 'LE', from: 3 }, ip: { d: '2026-11-24', i: '', s: 'prac' } }, 5: { ip: { d: '2026-11-24', i: '' } } }
  const legacy = { ...state, status: undefined }
  const migrated = validateState(JSON.parse(JSON.stringify(legacy)))
  assert.deepEqual(migrated.status[candle.id], { s: 'comp', d: '2026-10-20', i: 'LE' })
  assert.deepEqual(migrated.status[head.id], { s: 'comp', d: '2026-10-21', i: 'AB' })
  assert.equal(status(migrated, front, 3)?.s, 'comp')
  assert.equal(status(migrated, front, 4)?.s, 'prac')
  assert.equal(status(migrated, front, 5)?.s, 'learn')
  assert.deepEqual(migrated.marks, state.marks)
  assert.deepEqual(validateState(migrated), migrated)
  migrated.status = {}
  assert.deepEqual(validateState(migrated).status, {}) // an explicit empty status must not remigrate
})

test('backups round-trip and reject malformed statuses, dates, keys and PIN hashes', () => {
  const state = emptyState(), first = allSkills[0]
  set(state, first, 'comp')
  state.text[first.id] = { n: 'My skill', m: 'A' }
  assert.deepEqual(validateState(JSON.parse(JSON.stringify(state))), state)
  assert.throws(() => validateState({ ...state, status: { unknown: { s: 'comp', d: '2026-11-24' } } }), /unknown skill/)
  assert.throws(() => validateState({ ...state, status: { [first.id]: { s: 'comp', d: '2026-02-30' } } }), /invalid status/)
  assert.throws(() => validateState({ ...state, dob: '2026-02-30' }), /invalid date/)
  assert.throws(() => validateState({ ...state, meet: 'invalid' }), /invalid date/)
  assert.throws(() => validateState({ ...state, pin: '1234' }), /PIN hash/)
  assert.throws(() => validateState({ ...state, level: 11 }), /valid skills backup/)
  assert.throws(() => validateState({ ...state, status: { [`${first.id}@3`]: { s: 'comp', d: '2026-11-24' } } }), /invalid status level/)
  const vault = skill('vt', 'Front handspring vault')
  assert.throws(() => validateState({ ...state, status: { [vault.id]: { s: 'comp', d: '2026-11-24' } } }), /invalid status level/)
})

test('local loading checks the old storage key, flags migration for saving, and leaves broken data alone', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => values.get(key) ?? null } })
  try {
    values.set(legacyStorageKey, JSON.stringify({ ...emptyState(), name: 'Legacy', status: undefined }))
    assert.equal(loadState().state.name, 'Legacy')
    assert.equal(loadState().needsSave, true)
    values.set(storageKey, JSON.stringify({ ...emptyState(), name: 'New' }))
    assert.equal(loadState().state.name, 'New')
    assert.equal(loadState().needsSave, false)
    values.set(storageKey, '{broken')
    assert.match(loadState().error!, /Nothing has been overwritten/)
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('recent approvals sort by date, limit to eight, and include vault levels only where prescribed', () => {
  const state = emptyState()
  allSkills.slice(0, 10).forEach((sk, i) => set(state, sk, 'comp', 0, `2026-11-${String(i + 1).padStart(2, '0')}`))
  const front = skill('vt', 'Front handspring vault')
  set(state, front, 'comp', 5)
  const recent = recentMarks(state)
  assert.equal(recent.length, 8)
  assert.equal(recent[0].level, 5)
  assert.equal(recent[1].level, 0)
  assert.equal(recent[1].mark.d, '2026-11-10')
})

test('PIN length, SHA-256 namespace, fallback verification and fixed session duration', async () => {
  for (const pin of ['123', '1234567890123', 'abcd', '12 34', '１２３４']) assert.equal(validPin(pin), false)
  for (const pin of ['0000', '123456789012']) assert.equal(validPin(pin), true)
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: webcrypto })
  try {
    const hash = await hashPin('0123')
    const digest = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode('nga-tracker:0123'))
    assert.equal(hash, Buffer.from(digest).toString('hex'))
    assert.equal(await checkPin('0123', hash), true)
    assert.equal(await checkPin('1234', hash), false)
    const fallback = fallbackPinHash('0123')
    assert.match(fallback, /^d[0-9a-f]+$/)
    assert.equal(await checkPin('0123', fallback), true)
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined })
    assert.equal(await hashPin('0123'), fallback)
    assert.equal(await checkPin('0123', fallback), true)
  } finally {
    if (original) Object.defineProperty(globalThis, 'crypto', original)
    else Reflect.deleteProperty(globalThis, 'crypto')
  }
  assert.equal(coachSessionMs, 900_000)
  assert.equal(coachActive(100 + coachSessionMs, 100 + coachSessionMs - 1), true)
  assert.equal(coachActive(100 + coachSessionMs, 100 + coachSessionMs), false)
})
