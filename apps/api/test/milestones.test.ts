import test from 'node:test'
import assert from 'node:assert/strict'
import { validProgressKeys } from '@mgs/gymnastics'
import { evaluateMilestones } from '../src/milestones'

const recKey = [...validProgressKeys('rec')][0]
const competitiveKey = [...validProgressKeys('competitive')][0]
const entry = (overrides: Partial<Parameters<typeof evaluateMilestones>[0][number]> = {}) => ({
  skillKey: recKey,
  stage: 'comp' as const,
  signedBy: 'adult-1',
  signedAt: '2026-11-29T12:00:00.000Z',
  legacy: false,
  sourceMode: 'rec' as const,
  ...overrides,
})

const earned = (results: ReturnType<typeof evaluateMilestones>, id: string) =>
  results.find(result => result.id === id)?.earned

test('milestones require signed, current evidence from the correct program', () => {
  const recResults = evaluateMilestones([entry()], 'rec')
  assert.equal(earned(recResults, 'first_star_skill'), true)
  assert.equal(recResults.find(result => result.id === 'first_star_skill')?.sourceMode, 'rec')
  assert.equal(earned(evaluateMilestones([entry({ signedBy: null })], 'rec'), 'first_star_skill'), false)
  assert.equal(earned(evaluateMilestones([entry({ signedAt: null })], 'rec'), 'first_star_skill'), false)
  assert.equal(earned(evaluateMilestones([entry({ stage: 'prac' })], 'rec'), 'first_star_skill'), false)
  assert.equal(earned(evaluateMilestones([entry({ sourceMode: null })], 'rec'), 'first_star_skill'), false)
  assert.equal(earned(evaluateMilestones([entry({ skillKey: 'not-a-real-skill' })], 'rec'), 'first_star_skill'), false)
})

test('Competitive sign-off excludes legacy Rec evidence and only applies in Competitive mode', () => {
  const competitive = entry({
    skillKey: competitiveKey,
    sourceMode: 'competitive',
  })
  assert.equal(earned(evaluateMilestones([competitive], 'competitive'), 'first_competitive_sign_off'), true)
  assert.equal(earned(evaluateMilestones([competitive], 'rec'), 'first_competitive_sign_off'), false)
  assert.equal(earned(evaluateMilestones([competitive, { ...competitive, legacy: true }], 'competitive'), 'first_competitive_sign_off'), true)
  assert.equal(earned(evaluateMilestones([{ ...competitive, sourceMode: 'rec', legacy: true }], 'competitive'), 'first_competitive_sign_off'), false)
})

test('reassessment can replace legacy evidence and changes current milestone eligibility', () => {
  const legacy = entry({ sourceMode: 'rec', legacy: true })
  const reassessed = entry({ sourceMode: 'competitive', legacy: false })
  assert.equal(earned(evaluateMilestones([legacy], 'competitive'), 'first_star_skill'), true)
  assert.equal(earned(evaluateMilestones([legacy], 'competitive'), 'first_competitive_sign_off'), false)
  assert.equal(earned(evaluateMilestones([reassessed], 'competitive'), 'first_competitive_sign_off'), true)
})
