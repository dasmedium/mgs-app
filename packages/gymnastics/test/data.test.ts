import test from 'node:test'
import assert from 'node:assert/strict'
import { allSkills, events, levelNames } from '../src/data'
import { defaultCurriculumKey, validProgressKeys } from '../src/policy'
import { recSkills } from '../src/rec'
import { vaultChart } from '../src/vault-chart'

const event = (id: string) => events.find(e => e.id === id)!
const skill = (id: string, name: string) => event(id).skills.find(s => s.name === name)!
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

test('Rec uses a distinct foundational catalog and unlevelled progress keys', () => {
  assert.ok(recSkills.length > 0)
  assert.ok(recSkills.length < allSkills.length)
  assert.ok(recSkills.every(skill => !skill.id.includes('blank')))
  assert.ok(!('roles' in recSkills[0]))
  assert.ok(recSkills.every(skill => !/[0-9]+N|Super Skill|Start value|Element Group|SR|EG/i.test(`${skill.name} ${skill.category}`)))
  assert.ok([...validProgressKeys('rec')].every(key => !key.includes('@')))
  assert.equal(defaultCurriculumKey, 'rec-boys-nga-2026.08')
})
