import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const url = process.env.APP_URL || 'http://localhost:8080'
const key = 'gym-signoff-v1', oldKey = 'nga-mens-skills-v1'
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
const page = await context.newPage()
const errors = []
page.on('pageerror', error => errors.push(error.message))
const tab = name => page.getByRole('navigation').getByRole('button', { name, exact: true })
const skill = name => page.locator('.skill-card').filter({ has: page.getByRole('heading', { name, exact: true }) })
const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)
const dialog = () => page.getByRole('dialog')
const restore = async state => {
  await page.locator('input[type="file"]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(state)) })
  await dialog().getByRole('button', { name: 'Restore backup', exact: true }).click()
}
const stage = (s, d = '2026-11-24') => ({ s, d, ...(s === 'comp' ? { i: 'LE' } : {}) })
const blank = () => ({ name: 'Test Gymnast', level: 0, dob: '', meet: '', status: {}, text: {}, initials: 'LE', pin: createHash('sha256').update('nga-tracker:0123').digest('hex'), marks: {} })
const signIn = async () => {
  await dialog().getByLabel('Coach PIN', { exact: true }).fill('0123')
  await dialog().getByRole('button', { name: 'Sign in', exact: true }).click()
}

try {
  await page.clock.install({ time: new Date('2026-11-24T12:00:00') })
  await page.goto(url, { waitUntil: 'networkidle' })
  assert.equal(await page.title(), 'My Gymnastics Skills')
  await page.getByLabel('Gymnast’s name').fill('Test Gymnast')
  await page.getByRole('combobox', { name: 'Competing level', exact: true }).selectOption('2')
  await tab('Floor Exercise').click()
  const headstand = skill('Headstand hold')
  assert.equal(await page.locator('.sign-grid').count(), 0)
  await headstand.getByRole('button', { name: 'Learning', exact: true }).click()
  assert.match(await headstand.innerText(), /Learning since Nov 24, 2026/)
  await headstand.getByRole('button', { name: 'Practicing', exact: true }).click()
  const before = await saved()
  await headstand.getByRole('button', { name: 'Practicing', exact: true }).click()
  assert.deepEqual((await saved()).status, before.status)

  // A locked Competing action first sets a PIN, then continues to approval.
  await headstand.getByRole('button', { name: '🔒 Competing', exact: true }).click()
  await dialog().getByLabel('Coach PIN', { exact: true }).fill('123')
  await dialog().getByRole('button', { name: 'Set PIN', exact: true }).click()
  assert.equal(await dialog().getByRole('alert').innerText(), 'Use 4 to 12 digits.')
  await dialog().getByLabel('Coach PIN', { exact: true }).fill('0123')
  await dialog().getByLabel('Repeat PIN').fill('0124')
  await dialog().getByRole('button', { name: 'Set PIN', exact: true }).click()
  assert.equal(await dialog().getByRole('alert').innerText(), "The two PINs don't match.")
  await dialog().getByLabel('Repeat PIN').fill('0123')
  await dialog().getByRole('button', { name: 'Set PIN', exact: true }).click()
  await dialog().getByRole('heading', { name: 'Approve for competition' }).waitFor()
  assert.equal(await dialog().getByLabel('Date', { exact: true }).inputValue(), '2026-11-24')
  await dialog().getByLabel('Coach initials').fill('LE')
  await dialog().getByRole('button', { name: 'Approve', exact: true }).click()
  await headstand.getByRole('button', { name: '✓ Competing', exact: true }).waitFor()
  assert.match(await headstand.innerText(), /Approved for competition · Nov 24, 2026 · LE/)
  assert.equal((await saved()).pin, createHash('sha256').update('nga-tracker:0123').digest('hex'))
  assert.ok(!JSON.stringify(await saved()).includes('"0123"'))

  // Locking, incorrect PIN, cancellation, editing and removing an approval.
  await page.getByRole('button', { name: '🔓 Coach mode · tap to lock', exact: true }).click()
  await headstand.getByRole('button', { name: 'Practicing', exact: true }).click()
  await dialog().getByLabel('Coach PIN', { exact: true }).fill('9999')
  await dialog().getByRole('button', { name: 'Sign in', exact: true }).click()
  assert.equal(await dialog().getByRole('alert').innerText(), "That PIN isn't right.")
  await dialog().getByRole('button', { name: 'Cancel', exact: true }).click()
  assert.equal((await saved()).status['fx-headstand-hold'].s, 'comp')
  await headstand.getByRole('button', { name: '✓ Competing', exact: true }).click()
  await signIn()
  await dialog().getByRole('heading', { name: 'Edit competition approval' }).waitFor()
  await dialog().getByRole('button', { name: 'Remove approval', exact: true }).click()
  assert.equal((await saved()).status['fx-headstand-hold'].s, 'prac')
  await headstand.getByRole('button', { name: 'Competing', exact: true }).click()
  assert.equal(await dialog().getByLabel('Coach initials').inputValue(), 'LE')
  await dialog().getByRole('button', { name: 'Approve', exact: true }).click()

  // Expiry is fixed, and saving an already-open dialog rechecks coach mode.
  await headstand.getByRole('button', { name: '✓ Competing', exact: true }).click()
  await dialog().getByLabel('Coach initials').fill('AB')
  await page.clock.fastForward(15 * 60_000 + 30_000)
  await page.getByRole('button', { name: '🔒 Coach sign-in', exact: true }).waitFor()
  await dialog().getByRole('button', { name: 'Save', exact: true }).click()
  await dialog().getByRole('heading', { name: 'Coach sign-in', exact: true }).waitFor()
  await signIn()
  await headstand.getByText('Approved for competition · Nov 24, 2026 · AB', { exact: true }).waitFor()
  await page.getByRole('button', { name: '🔓 Coach mode · tap to lock', exact: true }).click()
  await headstand.getByRole('button', { name: 'Not started', exact: true }).click()
  await signIn()
  assert.equal((await saved()).status['fx-headstand-hold'], undefined)

  // Floor: four 2N requirements + two lower-level extras; then four 3N skills.
  const floor = blank()
  for (const id of ['fx-headstand-hold', 'fx-handstand-forward-roll', 'fx-cartwheel-step-in-backward', 'fx-roundoff-rebound', 'fx-arabesque-hold', 'fx-forward-roll']) floor.status[id] = stage('comp')
  await restore(floor)
  await tab('Overview').click()
  const floorCard = page.locator('.event-card').filter({ hasText: 'Floor Exercise' })
  assert.match(await floorCard.innerText(), /Competing 2N/)
  for (const id of ['fx-back-extension-roll-to-prone', 'fx-kick-handstand-1-2-turn', 'fx-cartwheel-step-out-forward', 'fx-roundoff-back-handspring-rebound']) floor.status[id] = stage('prac')
  await restore(floor)
  assert.match(await floorCard.innerText(), /Practicing 3N · Competing 2N/)
  assert.match(await floorCard.innerText(), /3N: 2 of 6 signed off for competing/)
  await tab('Floor Exercise').click()
  assert.match(await page.locator('.checklist-header').innerText(), /Practicing at Level 3N/)
  assert.equal(await page.locator('.checklist-card .ring').getAttribute('aria-label'), '33% progress')
  await page.getByRole('button', { name: 'Only 3N skills', exact: true }).click()
  assert.equal(await page.locator('.skill-card').count(), 4)
  assert.equal(await page.locator('.skill-card:not(.current-skill)').count(), 0)

  // Age cap with the exact supplied birthday/meet scenario.
  const age = blank()
  age.dob = '2018-03-10'
  age.meet = '2026-12-12'
  for (const id of ['fx-front-handspring-step-out-front-handspring', 'fx-roundoff-back-handspring-back-salto-t-p-s', 'fx-salto-with-1-2-twist-t-p-s', 'fx-blank-1', 'fx-headstand-hold', 'fx-forward-roll']) age.status[id] = stage('comp')
  await restore(age)
  assert.match(await page.locator('.age-summary').innerText(), /Age 8 on Dec 12, 2026 · old enough for 1N–4N/)
  assert.match(await page.locator('.level-badges').innerText(), /Competing 4N/)
  assert.match(await page.locator('.age-badge').innerText(), /5N skills ready · Old enough to compete at 5N from Mar 10, 2027 \(age 9\)/)
  assert.match(await page.locator('.age-note').innerText(), /Mar 10, 2027/)
  await page.locator('summary').filter({ hasText: 'Levels at a glance' }).click()
  assert.equal(await page.locator('.reference table').first().getByRole('columnheader', { name: 'Min age', exact: true }).count(), 1)
  assert.equal(await page.locator('tr.age-ineligible').count(), 6)

  // Prescribed vault rows remain independent; chart vaults use one control.
  await tab('Vault').click()
  const frontVault = skill('Front handspring vault')
  assert.equal(await frontVault.locator('.status-control').count(), 4)
  assert.deepEqual(await frontVault.locator('.status-level').allTextContents(), ['3N Vault', '4N Vault', '5N Choice', '6N Choice'])
  const chartVault = page.locator('.skill-card').filter({ hasText: '207 ·' }).first()
  assert.equal(await chartVault.locator('.status-control').count(), 1)
  await frontVault.getByRole('group', { name: /, 3N status$/ }).getByRole('button', { name: 'Learning', exact: true }).click()
  assert.equal((await saved()).status['vt-front-handspring-vault@3'].s, 'learn')
  assert.equal((await saved()).status['vt-front-handspring-vault@4'], undefined)
  await chartVault.getByRole('button', { name: 'Practicing', exact: true }).click()
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal(await page.getByLabel('Gymnast’s name').inputValue(), 'Test Gymnast')
  await tab('Overview').click()
  assert.equal(await page.locator('.recent li').count(), 6)
  assert.match(await page.locator('.total-blue').innerText(), /1/)
  assert.match(await page.locator('.total-gold').innerText(), /1/)
  assert.match(await page.locator('.total-green').innerText(), /6/)

  // Backup/restore includes dates, statuses and PIN hash, never an unlocked session.
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up', exact: true }).click()])
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.equal(backup.dob, '2018-03-10')
  assert.equal(backup.meet, '2026-12-12')
  assert.ok(backup.status['vt-front-handspring-vault@3'])
  await page.getByLabel('Gymnast’s name').fill('Changed')
  await restore(backup)
  assert.equal(await page.getByLabel('Gymnast’s name').inputValue(), 'Test Gymnast')
  await page.getByRole('button', { name: '🔒 Coach sign-in', exact: true }).waitFor()
  await tab('Vault').click()
  for (const width of [320, 390, 1050]) {
    await page.setViewportSize({ width, height: 844 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width}px viewport has horizontal overflow`)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const buttonWidth = await frontVault.locator('.status-button').first().evaluate(el => el.getBoundingClientRect().width)
  assert.ok(buttonWidth >= 44, `status target is ${buttonWidth}px wide`)
  if (process.env.SCREENSHOT_PATH) await page.screenshot({ path: process.env.SCREENSHOT_PATH, fullPage: true })

  // Migration reads the actual previous key and writes back the new format once.
  await page.evaluate(({ key, oldKey }) => {
    localStorage.removeItem(key)
    localStorage.setItem(oldKey, JSON.stringify({
      name: 'Legacy Gymnast', level: 3, initials: 'LE', text: {},
      marks: {
        'fx-candlestick': { 3: { cr: { d: '2026-10-01', i: 'LE' } } },
        'fx-headstand-hold': { 3: { cr: { d: '2026-10-02', i: 'AB' } }, 4: { cr: { d: '2026-10-03', i: 'XX', from: 3 } } },
      },
    }))
  }, { key, oldKey })
  await page.reload({ waitUntil: 'networkidle' })
  const migrated = await saved()
  assert.deepEqual(migrated.status['fx-candlestick'], { s: 'comp', d: '2026-10-01', i: 'LE' })
  assert.deepEqual(migrated.status['fx-headstand-hold'], { s: 'comp', d: '2026-10-02', i: 'AB' })
  await page.reload({ waitUntil: 'networkidle' })
  assert.deepEqual((await saved()).status, migrated.status)
  await tab('Floor Exercise').click()
  assert.match(await skill('Candlestick').innerText(), /Approved for competition · Oct 1, 2026 · LE/)
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, { timeout: 10000 })
  await page.reload({ waitUntil: 'networkidle' })
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(await page.title(), 'My Gymnastics Skills')
  assert.deepEqual(errors, [])
  console.log('Browser checks passed: statuses, PIN, expiry, approval removal, computed levels, age, vaults, migration, backup/restore, responsive layout and offline.')
} finally {
  await browser.close()
}
