import test from 'node:test'
import assert from 'node:assert/strict'
import { createChild, harness, registerAdult } from './helpers'

test('registers an adult, signs in, and creates a Rec child', async () => {
  const { call } = await harness()
  const parent = await registerAdult(call, { roles: ['parent'] })
  assert.equal(parent.response.status, 201)
  assert.ok(parent.token)

  const me = await call('GET', '/v1/me', { token: parent.token })
  assert.equal(me.status, 200)
  assert.equal(me.body.hasPin, true)
  assert.deepEqual(me.body.account.roles, ['parent'])

  const child = await createChild(call, parent.token!)
  assert.equal(child.status, 201)
  assert.equal(child.body.child.mode, 'rec')
  assert.equal(child.body.child.pendingMode, null)
  assert.equal(child.body.child.access, 'guardian')
  assert.equal(child.body.child.displayCode.length, 5)
})
