import test from 'node:test'
import assert from 'node:assert/strict'
import { allSkills, events, levelNames } from './data'
import { vaultChart } from './vault-chart'
import { emptyState, progress, recentMarks, status, validateState } from './state'
import type { State } from './state'

const event = (id: string) => events.find(e => e.id === id)!
const skill = (id: string, name: string) => event(id).skills.find(s => s.name === name)!
const mark = (state: State, id: string, level: number, row: 'ip' | 'cr', date = '2026-08-10') => {
  state.marks[id] ??= {}
  state.marks[id][level] ??= {}
  state.marks[id][level][row] = { d: date, i: 'AB' }
}
test('six events, levels, stable unique IDs, skill numbering and exact chart subset', () => {
  assert.deepEqual(events.map(e => [e.id, e.skills.length]), [['fx', 43], ['ph', 37], ['sr', 31], ['vt', 43], ['pb', 40], ['hb', 35]])
  assert.deepEqual(levelNames, ['1N','2N','3N','4N','5N','6N','7N','8N','9N','10N'])
  assert.equal(new Set(allSkills.map(s => s.id)).size, allSkills.length)
  for (const e of events) {
    assert.equal(e.levels.length, 10)
    e.skills.forEach((s, index) => { assert.equal(s.number, index + 1); assert.equal(s.eventId, e.id); assert.ok(s.category) })
  }
  assert.deepEqual(event('fx').skills.filter(s => s.writeIn).map(s => s.id), ['fx-blank-1', 'fx-blank-2'])
  assert.deepEqual(event('vt').skills.filter(s => s.writeIn).map(s => s.id), ['vt-blank-1', 'vt-blank-2'])
  assert.equal(vaultChart.length, 71)
  assert.equal(event('vt').skills.filter(s => s.category !== 'Prescribed vaults (1N–6N)' && s.category !== 'Other chart vaults (9N–10N)').length, 36)
  assert.equal(vaultChart.find(row => row.number === '509')?.values[1], '9.9')
  assert.equal(skill('vt', '102 · Handspring front tuck 1/1 / Cuervo tuck ½').roles[7], undefined)
  assert.equal(skill('vt', '102 · Handspring front tuck 1/1 / Cuervo tuck ½').roles[8]?.value, '10.0')
  assert.ok(vaultChart.some(row => row.number === '420'))
  assert.ok(!event('vt').skills.some(s => s.name.startsWith('420 ·')))
})
test('SR and prescribed-item progress weights only eligible candidates', () => {
  const s = emptyState(), e = event('ph')
  assert.equal(progress(s, e, 1).total, 1)
  assert.equal(progress(s, e, 2).total, 2)
  const first = e.skills[0]
  mark(s, first.id, 1, 'ip')
  assert.equal(progress(s, e, 1).percent, 50)
  mark(s, first.id, 1, 'cr')
  assert.deepEqual([progress(s, e, 1).percent, progress(s, e, 1).ready, progress(s, e, 1).ip], [100, 1, 0])
  mark(s, first.id, 2, 'cr') // unrelated role; cannot advance 2N
  assert.equal(progress(s, e, 2).percent, 0)
  assert.equal(status(s, first, 1), 'cr')
})
test('named dismount alternatives satisfy the generic SR slot only once', () => {
  for (const id of ['pb', 'hb']) {
    const e = event(id), s = emptyState(), firstAlt = e.skills.find(sk => sk.alternative)!
    const level = id === 'pb' ? 1 : 2, before = progress(s, e, level)
    mark(s, firstAlt.id, level, 'cr')
    assert.equal(progress(s, e, level).total, before.total)
    assert.equal(progress(s, e, level).ready, 1)
    const second = e.skills.find(sk => sk.alternative && sk !== firstAlt)!
    mark(s, second.id, level, 'cr')
    assert.equal(progress(s, e, level).ready, 1)
    assert.equal(progress(s, e, 6).total, 6)
  }
})
test('element-group levels cap at six and warn that group coverage is not checked', () => {
  const e = event('fx'), s = emptyState()
  const candidates = e.skills.filter(sk => sk.roles[6])
  candidates.slice(0, 5).forEach(sk => mark(s, sk.id, 6, 'cr'))
  mark(s, candidates[5].id, 6, 'ip')
  assert.equal(progress(s, e, 6).percent, 92)
  assert.match(progress(s, e, 6).description, /routine needs 6\+/)
  candidates.slice(5, 9).forEach(sk => mark(s, sk.id, 6, 'cr'))
  assert.equal(progress(s, e, 6).percent, 100)
  assert.equal(progress(s, e, 10).total, 6)
})
test('vault needs two different eligible vaults at 4N–6N and one otherwise', () => {
  const e = event('vt'), s = emptyState()
  for (const level of [1, 3, 4, 5, 6, 7, 10]) {
    assert.equal(progress(s, e, level).total, level >= 4 && level <= 6 ? 2 : 1)
  }
  mark(s, e.skills[2].id, 4, 'cr')
  assert.equal(progress(s, e, 4).percent, 50)
  mark(s, e.skills[3].id, 4, 'cr')
  assert.equal(progress(s, e, 4).percent, 100)
  mark(s, e.skills[4].id, 4, 'cr') // 5N–6N choice, not eligible at 4N
  assert.equal(progress(s, e, 4).ready, 2)
  mark(s, skill('vt', '201 · Handspring / Yamashita').id, 7, 'cr')
  assert.equal(progress(s, e, 7).percent, 100)
})
test('backup validation round-trips and rejects unknown skill IDs and malformed dates', () => {
  const s = emptyState()
  s.name = 'A'
  s.level = 7
  s.text['fx-blank-1'] = { n: 'My skill', m: 'A' }
  mark(s, skill('fx', 'Arabesque hold').id, 1, 'cr')
  assert.deepEqual(validateState(JSON.parse(JSON.stringify(s))), s)
  assert.throws(() => validateState({ ...s, marks: { unknown: { 1: { cr: { d: '2026-08-10', i: 'A' } } } } }), /unknown skill/)
  assert.throws(() => validateState({ ...s, marks: { [skill('fx', 'Arabesque hold').id]: { 1: { ip: { d: '2026-02-30', i: 'A' } } } } }), /invalid date/)
  assert.throws(() => validateState({ ...s, level: 11 }), /valid skills backup/)
})
test('recent competition-ready sign-offs sort by date and return eight', () => {
  const s = emptyState()
  allSkills.slice(0, 10).forEach((sk, i) => mark(s, sk.id, 1, 'cr', `2026-08-${String(i + 1).padStart(2, '0')}`))
  assert.equal(recentMarks(s).length, 8)
  assert.equal(recentMarks(s)[0].mark.d, '2026-08-10')
  assert.equal(recentMarks(s)[7].mark.d, '2026-08-03')
})
