import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const url = process.env.APP_URL || 'http://localhost:8080'
const key = 'gym-signoff-v1', oldKey = 'nga-mens-skills-v1'
const fallbackPinHash = pin => {
  let hash = 0
  for (const char of `nga-tracker:${pin}`) hash = Math.imul(hash, 31) + char.charCodeAt(0) | 0
  return `d${(hash >>> 0).toString(16)}`
}
let expectedPinHash = createHash('sha256').update('nga-tracker:0123').digest('hex')
const origin = new URL(url).origin
const host = new URL(url).hostname
const browser = await chromium.launch({
  headless: true,
  args: origin.startsWith('http://') && !['localhost', '127.0.0.1', '[::1]'].includes(host)
    ? [`--unsafely-treat-insecure-origin-as-secure=${origin}`]
    : [],
})
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
await context.addInitScript(async () => {
  try {
     if (window.location.origin === 'null' || localStorage.getItem('mgs-old-cache-seeded')) return
    const oldCache = await caches.open('gymnastics-skills-v1')
    await oldCache.put('/v1/legacy-private', new Response('old private response', {
      headers: { 'Content-Type': 'application/json' },
    }))
     localStorage.setItem('mgs-old-cache-seeded', 'yes')
  } catch { /* about:blank and opaque initialization documents have no storage. */ }
})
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
const blank = () => ({ name: 'Test Gymnast', level: 0, dob: '', meet: '', status: {}, text: {}, initials: 'LE', pin: expectedPinHash, marks: {} })
const signIn = async () => {
  await dialog().getByLabel('Coach PIN', { exact: true }).fill('0123')
  await dialog().getByRole('button', { name: 'Sign in', exact: true }).click()
}

try {
  await page.clock.install({ time: new Date('2026-11-24T12:00:00') })
  await page.goto(url, { waitUntil: 'networkidle' })
  if (!await page.evaluate(() => !!globalThis.crypto?.subtle)) expectedPinHash = fallbackPinHash('0123')
  assert.equal(await page.title(), 'My Gymnastics Skills')
  await page.getByLabel('Gymnast’s name').fill('Test Gymnast')
  assert.equal(await page.getByText('Local only', { exact: true }).count(), 1)
  assert.equal(await page.getByRole('combobox', { name: 'Competing level', exact: true }).count(), 0)
  assert.equal(await page.getByLabel('First meet', { exact: true }).count(), 0)
  await page.getByRole('group', { name: 'Local-only program', exact: true }).getByRole('button', { name: 'Competitive', exact: true }).click()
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
   assert.equal((await saved()).pin, expectedPinHash)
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
  assert.equal(await page.locator('.checklist-disclosure[open]').count(), 0)
  await page.getByRole('button', { name: 'Open level requirements', exact: true }).click()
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

   // Authenticated child handoff: the adult session is revoked, a new tab
   // cannot recover Family view, and the server-verified PIN returns to Adult.
   const authPage = await context.newPage()
   const authErrors = []
   authPage.on('pageerror', error => authErrors.push(error.message))
   const authDialog = () => authPage.getByRole('dialog')
   const username = `browser${Date.now().toString(36)}`
   await authPage.goto(url, { waitUntil: 'networkidle' })
   await authPage.getByRole('button', { name: 'Sign in to create a synced profile', exact: true }).click()
   await authDialog().getByRole('button', { name: 'Need an account? Create one', exact: true }).click()
   await authDialog().getByLabel('First name', { exact: true }).fill('Browser Parent')
   await authDialog().getByLabel('Last initial', { exact: true }).fill('P')
   await authDialog().getByLabel('Birthday', { exact: true }).fill('1988-02-02')
   await authDialog().getByLabel('Username').fill(username)
   await authDialog().getByLabel('Email', { exact: true }).fill(`${username}@example.com`)
   await authDialog().getByLabel('Password', { exact: true }).fill('correct-horse-battery')
   await authDialog().getByLabel('Signing PIN').fill('1234')
   await authDialog().getByRole('button', { name: 'Create account', exact: true }).click()
   await authPage.getByRole('heading', { name: 'Start a gymnast profile', exact: true }).waitFor()
   await authPage.locator('#main').getByLabel('First name', { exact: true }).fill('Browser Child')
   await authPage.locator('#main').getByLabel('Last initial', { exact: true }).fill('C')
   await authPage.locator('#main').getByLabel('Birthday', { exact: true }).fill('2016-05-05')
   await authPage.getByRole('button', { name: 'Create profile', exact: true }).click()
   await authPage.getByRole('heading', { name: 'Everyone’s journey', exact: true }).waitFor()
   await authPage.getByRole('button', { name: /Browser Child C/ }).click()
   await authPage.getByRole('button', { name: 'Open child view', exact: true }).click()
   await authPage.getByRole('button', { name: 'Return to Adult view', exact: true }).waitFor()
   assert.equal(await authPage.getByRole('combobox', { name: 'Gymnast profile', exact: true }).count(), 0)

   const isolatedPage = await context.newPage()
   await isolatedPage.goto(url, { waitUntil: 'networkidle' })
   assert.equal(await isolatedPage.getByRole('button', { name: 'Sign in to create a synced profile', exact: true }).count(), 1)
   assert.equal(await isolatedPage.getByRole('heading', { name: 'Everyone’s journey', exact: true }).count(), 0)
   await isolatedPage.close()

   await authPage.getByRole('button', { name: 'Return to Adult view', exact: true }).click()
   await authDialog().getByLabel('Signing PIN', { exact: true }).fill('9999')
   await authDialog().getByRole('button', { name: 'Return to Adult view', exact: true }).click()
   assert.equal(await authDialog().getByRole('alert').innerText(), "That PIN isn’t right.")
   await authDialog().getByLabel('Signing PIN', { exact: true }).fill('1234')
   await authDialog().getByRole('button', { name: 'Return to Adult view', exact: true }).click()
   await authPage.getByRole('button', { name: 'Change signing PIN', exact: true }).waitFor()
   assert.equal(await authPage.getByRole('button', { name: 'Return to Adult view', exact: true }).count(), 0)

    // Adult goals write through the account-backed endpoints and survive reload.
    // Notes are edited from the skill card while the profile is Rec-only.
    await authPage.getByLabel('Focus 1', { exact: true }).fill('Steady cartwheel')
    await authPage.locator('.goal-row').filter({ has: authPage.getByLabel('Focus 1', { exact: true }) }).getByRole('button', { name: 'Save', exact: true }).click()
    assert.equal(await authPage.getByRole('heading', { name: 'Notes', exact: true }).count(), 0)

   // Move the synthetic profile to Competitive through the manual adult flow.
   await authPage.getByRole('button', { name: 'Enable Competitive mode', exact: true }).click()
   await authPage.getByLabel('Signing PIN', { exact: true }).fill('1234')
   await authPage.getByRole('button', { name: 'Approve Competitive mode', exact: true }).click()
   await authPage.getByRole('heading', { name: 'Notes', exact: true }).waitFor()
   await authPage.getByLabel('Skill', { exact: true }).selectOption('fx-cartwheel-step-in-backward')
   await authPage.getByLabel('Observation', { exact: true }).fill('Keep the leading hand steady.')
    await authPage.getByRole('button', { name: 'Add note', exact: true }).click()
    await authPage.getByText('Keep the leading hand steady.', { exact: true }).waitFor()
    // Competitive notes stay editable with the existing note form.
    await authPage.getByRole('button', { name: 'Edit', exact: true }).waitFor()
    await authPage.getByRole('button', { name: 'Floor Exercise', exact: true }).click()
    const linkedNoteSkill = authPage.locator('.skill-card').filter({ has: authPage.getByRole('heading', { name: 'Cartwheel step-in backward', exact: true }) })
    await linkedNoteSkill.getByRole('button', { name: 'Note', exact: true }).click()
    await linkedNoteSkill.getByRole('button', { name: 'Edit note', exact: true }).click()
    await linkedNoteSkill.locator('textarea').fill('Keep the leading hand steady and finish tall.')
    await linkedNoteSkill.getByLabel('Signing PIN to edit note', { exact: true }).fill('1234')
     await linkedNoteSkill.getByRole('button', { name: 'Save note', exact: true }).click()
      await linkedNoteSkill.getByText('Keep the leading hand steady and finish tall.', { exact: true }).waitFor()
      await authPage.getByRole('button', { name: 'Overview', exact: true }).click()
      await authPage.getByLabel('Skill', { exact: true }).selectOption('vt-front-handspring-vault@3')
      await authPage.getByLabel('Observation', { exact: true }).fill('Keep the Level 3 landing balanced.')
      await authPage.getByRole('button', { name: 'Add note', exact: true }).click()
      await authPage.getByText('Keep the Level 3 landing balanced.', { exact: true }).waitFor()
      await authPage.getByRole('button', { name: 'Open child view', exact: true }).click()
      await authPage.getByRole('button', { name: /^Floor Exercise/ }).click()
      await authPage.getByRole('button', { name: /^Cartwheel step-in backward/ }).click()
     const childNoteSkill = authPage.locator('.skill-card').filter({ has: authPage.getByRole('heading', { name: 'Cartwheel step-in backward', exact: true }) })
     await childNoteSkill.getByText('Keep the leading hand steady and finish tall.', { exact: true }).waitFor()
     assert.equal(await childNoteSkill.getByRole('button', { name: 'Edit note', exact: true }).count(), 0)
      assert.equal(await childNoteSkill.getByLabel('Signing PIN to edit note', { exact: true }).count(), 0)
      assert.ok(await childNoteSkill.locator('.status-button').count() >= 3, 'Child View should offer unsigned stage controls')
      await childNoteSkill.getByRole('button', { name: 'Learning', exact: true }).first().click()
      await childNoteSkill.getByRole('button', { name: 'Practicing', exact: true }).first().click()
      await authPage.waitForFunction(() => document.activeElement?.classList.contains('skill-note-readonly'))
      await authPage.waitForFunction(() => {
        const rect = document.activeElement?.getBoundingClientRect()
        return rect && rect.top >= 55 && rect.bottom <= innerHeight
      })
      const noteBox = await childNoteSkill.locator('.skill-note-readonly').boundingBox()
      assert.ok(noteBox.y >= 55 && noteBox.y < 844, 'Deep-linked note is visible below sticky navigation')
      await authPage.reload({ waitUntil: 'networkidle' })
      await authPage.waitForFunction(() => document.activeElement?.id === 'note-fx-cartwheel-step-in-backward')
      await authPage.goBack()
      await authPage.getByRole('button', { name: /^Floor Exercise/ }).waitFor()
      assert.equal(await authPage.getByRole('button', { name: /^Floor Exercise/ }).getAttribute('aria-expanded'), 'true')
      await authPage.getByRole('button', { name: 'Log practice', exact: true }).click()
      await authPage.getByLabel('Practice date', { exact: true }).fill('2026-11-24')
      await authPage.getByLabel('Find a skill', { exact: true }).fill('cartwheel step-in backward')
      await authPage.getByRole('button', { name: /Add Cartwheel step-in backward/i }).click()
      await authPage.getByRole('button', { name: 'Save practice', exact: true }).click()
      await authPage.getByText('Practice saved.', { exact: true }).waitFor()
      await authPage.locator('.practice-history').getByText('Cartwheel step-in backward', { exact: true }).waitFor()
      await authPage.getByRole('button', { name: 'Home', exact: true }).click()
      await authPage.getByRole('heading', { name: 'My skills', exact: true }).waitFor()
      await authPage.clock.runFor(4000)
      for (const width of [320, 390, 1050]) {
        await authPage.setViewportSize({ width, height: 844 })
        assert.ok(await authPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Child board overflows at ${width}px`)
        if (process.env.CHILD_SCREENSHOT_PATH && width !== 320) await authPage.screenshot({
          path: width === 390 ? process.env.CHILD_SCREENSHOT_PATH : process.env.CHILD_SCREENSHOT_PATH.replace('.png', '-desktop.png'),
          fullPage: true, animations: 'disabled', style: '.toast{visibility:hidden}',
        })
      }
      await authPage.setViewportSize({ width: 390, height: 844 })
      await authPage.locator('.child-destinations').getByRole('button', { name: /Notifications/ }).click()
      await authPage.getByRole('heading', { name: 'Notifications', exact: true }).waitFor()
      await authPage.getByRole('button', { name: /Shared note updated/ }).filter({ hasText: 'Cartwheel step-in backward' }).first().click()
      await childNoteSkill.getByText('Keep the leading hand steady and finish tall.', { exact: true }).waitFor()
      await authPage.getByRole('button', { name: 'Home', exact: true }).click()
      await authPage.getByRole('button', { name: /Celebrations/ }).click()
      await authPage.getByRole('heading', { name: 'Celebrations', exact: true }).waitFor()
      await authPage.getByRole('button', { name: 'Home', exact: true }).click()
      await authPage.getByRole('button', { name: /^Vault/ }).click()
      await authPage.getByRole('button', { name: /^Front handspring vault/ }).click()
      await authPage.waitForFunction(() => document.activeElement?.id === 'note-vt-front-handspring-vault@3')
      await authPage.getByText('Keep the Level 3 landing balanced.', { exact: true }).waitFor()
     await authPage.getByRole('button', { name: 'Return to Adult view', exact: true }).click()
     const adultUnlock = authPage.getByRole('dialog', { name: 'Return to Adult view', exact: true })
     await adultUnlock.getByLabel('Signing PIN', { exact: true }).fill('1234')
     await adultUnlock.getByRole('button', { name: 'Return to Adult view', exact: true }).click()
     await adultUnlock.waitFor({ state: 'hidden' })
     await authPage.getByRole('button', { name: 'Overview', exact: true }).click()
    await authPage.getByRole('button', { name: 'Return to Rec', exact: true }).click()
    await authPage.getByLabel('Signing PIN', { exact: true }).fill('1234')
    await authPage.getByRole('button', { name: 'Confirm return to Rec', exact: true }).click()
    await authPage.locator('.account-controls').getByText('Rec profile', { exact: false }).waitFor()
    await authPage.reload({ waitUntil: 'networkidle' })
    await authPage.getByRole('button', { name: /Browser Child C/ }).click()
    assert.equal(await authPage.getByLabel('Focus 1', { exact: true }).inputValue(), 'Steady cartwheel')

    await authPage.evaluate(() => sessionStorage.setItem('mgs-api-session-v1', 'expired-test-token'))
   await authPage.reload({ waitUntil: 'networkidle' })
   await authPage.getByRole('heading', { name: 'Sign in to continue', exact: true }).waitFor()
   assert.match(await authPage.locator('.session-ended-state').innerText(), /private family data is hidden/)
   await authPage.close()
   assert.deepEqual(authErrors, [])

   // Coach signup is available in the UI and lands on a coach-specific empty state.
   const coachTag = `coach${Date.now().toString(36)}`
   const coachContext = await browser.newContext({ viewport: { width: 1280, height: 900 } })
   const coachPage = await coachContext.newPage()
   const coachErrors = []
   coachPage.on('pageerror', error => coachErrors.push(error.message))
   await coachPage.goto(url, { waitUntil: 'networkidle' })
   await coachPage.getByRole('button', { name: 'Sign in to create a synced profile', exact: true }).click()
   const coachDialog = coachPage.getByRole('dialog')
   await coachDialog.getByRole('button', { name: 'Need an account? Create one', exact: true }).click()
   await coachDialog.getByRole('button', { name: 'Coach', exact: true }).click()
   await coachDialog.getByRole('heading', { name: 'Create a coach account', exact: true }).waitFor()
   assert.match(await coachDialog.innerText(), /guardian links you/)
   await coachDialog.getByLabel('First name', { exact: true }).fill('Coach')
   await coachDialog.getByLabel('Last initial', { exact: true }).fill('C')
   await coachDialog.getByLabel('Birthday', { exact: true }).fill('1990-01-01')
   await coachDialog.getByLabel('Username').fill(coachTag)
   await coachDialog.getByLabel('Email', { exact: true }).fill(`${coachTag}@example.com`)
   await coachDialog.getByLabel('Password', { exact: true }).fill('correct-horse-battery')
   await coachDialog.getByLabel('Signing PIN').fill('4321')
   await coachDialog.getByRole('button', { name: 'Create account', exact: true }).click()
   await coachPage.getByText('COACH ACCOUNT', { exact: true }).waitFor()
   const coachToken = await coachPage.evaluate(() => sessionStorage.getItem('mgs-api-session-v1'))
   const coachIdentity = await (await fetch(`${origin}/v1/me`, { headers: { Authorization: `Bearer ${coachToken}` } })).json()
   assert.deepEqual(coachIdentity.account.roles, ['coach'])
   await coachPage.getByText('COACH ACCOUNT', { exact: true }).waitFor()
   await coachPage.getByRole('heading', { name: 'No linked gymnasts yet', exact: true }).waitFor()
   assert.match(await coachPage.locator('.account-start').innerText(), /Ask a family to share a coach invitation/)
   assert.equal(await coachPage.getByText('FAMILY ACCOUNT', { exact: true }).count(), 0)
   assert.equal(await coachPage.getByRole('button', { name: '＋ Add child', exact: true }).count(), 0)
   assert.equal(await coachPage.getByRole('button', { name: 'Export snapshot', exact: true }).count(), 0)
   assert.equal(await coachPage.getByRole('combobox', { name: 'Gymnast profile', exact: true }).count(), 0)
   assert.match(await coachPage.locator('.account-controls').innerText(), /Coach home/)
   assert.deepEqual(coachErrors, [])
   await coachPage.close()
   await coachContext.close()

   // Phase C: guardian invitation -> coach redemption -> confirmation -> roster.
   const phaseTag = Date.now().toString(36)
   const apiCall = async (method, path, body, token) => {
     const response = await fetch(`${origin}${path}`, {
       method,
       headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
       body: body === undefined ? undefined : JSON.stringify(body),
     })
     const text = await response.text()
     return { status: response.status, body: text ? JSON.parse(text) : undefined }
   }
   const guardianRegistration = await apiCall('POST', '/v1/auth/register', {
     email: `guardian${phaseTag}@example.com`, password: 'correct-horse-battery', username: `guardian${phaseTag}`,
     firstName: 'Phase Guardian', lastInitial: 'G', dob: '1988-02-02', roles: ['parent'], pin: '1234',
   })
   assert.equal(guardianRegistration.status, 201)
   const phaseChild = await apiCall('POST', '/v1/children', {
     firstName: 'Phase Child', lastInitial: 'C', dob: '2016-05-05', division: 'boys', avatarKey: 'star',
   }, guardianRegistration.body.token)
   assert.equal(phaseChild.status, 201)

   const guardianContext = await browser.newContext({ viewport: { width: 1280, height: 900 } })
   await guardianContext.addInitScript(token => sessionStorage.setItem('mgs-api-session-v1', token), guardianRegistration.body.token)
   const guardianPage = await guardianContext.newPage()
   const guardianErrors = []
   guardianPage.on('pageerror', error => guardianErrors.push(error.message))
   await guardianPage.goto(url, { waitUntil: 'networkidle' })
    await guardianPage.getByRole('heading', { name: 'Everyone’s journey', exact: true }).waitFor()
    assert.ok(await guardianPage.locator('.family-cards').evaluate(el =>
      el.getBoundingClientRect().bottom < document.querySelector('.family-inbox').getBoundingClientRect().top),
    'Family inbox must follow the children')
   await guardianPage.getByRole('button', { name: /Phase Child C/ }).click()
   await guardianPage.getByRole('heading', { name: 'Coaches', exact: true }).waitFor()
   await guardianPage.getByRole('button', { name: 'Create invitation', exact: true }).click()
   await guardianPage.getByLabel('Invitation link', { exact: true }).waitFor()
   const inviteLink = await guardianPage.getByLabel('Invitation link', { exact: true }).inputValue()
   assert.equal(new URL(inviteLink).origin, origin)
   const inviteToken = inviteLink.split('/invite/')[1]
   assert.ok(inviteToken && inviteToken.length > 10)

   // The coach opens the shared /invite link; the token is removed from the URL after load.
   const inviteContext = await browser.newContext({ viewport: { width: 1280, height: 900 } })
   await inviteContext.addInitScript(token => sessionStorage.setItem('mgs-api-session-v1', token), coachToken)
   const invitePage = await inviteContext.newPage()
   const inviteErrors = []
   invitePage.on('pageerror', error => inviteErrors.push(error.message))
   await invitePage.goto(inviteLink, { waitUntil: 'networkidle' })
   await invitePage.getByRole('heading', { name: 'Coach invitation', exact: true }).waitFor()
   await invitePage.waitForFunction(() => location.pathname === '/')
   await invitePage.getByRole('heading', { name: 'Phase Child C', exact: true }).waitFor()
   await invitePage.getByRole('button', { name: 'Accept invitation', exact: true }).click()
   await invitePage.getByText('Access requested. The family must confirm before the gymnast appears.', { exact: true }).waitFor()
   await invitePage.getByRole('heading', { name: 'No linked gymnasts yet', exact: true }).waitFor()

   // The guardian confirms from the actionable inbox, then the coach roster fills.
   await guardianPage.getByRole('combobox', { name: 'Gymnast profile', exact: true }).selectOption('')
   await guardianPage.getByText('A coach requested access to Phase Child', { exact: true }).waitFor()
   await guardianPage.getByRole('button', { name: 'Confirm coach', exact: true }).click()
   await guardianPage.getByText('Confirmed', { exact: true }).waitFor()

   await invitePage.reload({ waitUntil: 'networkidle' })
   await invitePage.getByRole('combobox', { name: 'Gymnast profile', exact: true }).waitFor()
   assert.match(await invitePage.locator('.account-controls').innerText(), /Coach home/)
   await invitePage.getByRole('combobox', { name: 'Gymnast profile', exact: true }).selectOption({ label: 'Phase Child C' })
   await invitePage.locator('.intro-row h2').filter({ hasText: 'Phase Child C' }).waitFor()
   assert.equal(await invitePage.getByRole('heading', { name: 'Coaches', exact: true }).count(), 0)
    assert.equal(await invitePage.getByRole('button', { name: 'Export snapshot', exact: true }).count(), 0)
    await invitePage.getByRole('button', { name: 'Request Competitive mode', exact: true }).click()
    await invitePage.getByRole('button', { name: 'Withdraw request', exact: true }).click()
    await invitePage.getByRole('button', { name: 'Request Competitive mode', exact: true }).waitFor()
    await guardianPage.reload({ waitUntil: 'networkidle' })
    await guardianPage.getByText('Withdrawn', { exact: true }).waitFor()

   // The guardian removes the coach; access disappears on the coach's next load.
   await guardianPage.getByRole('button', { name: /Phase Child C/ }).click()
   await guardianPage.getByRole('heading', { name: 'Coaches', exact: true }).waitFor()
   await guardianPage.getByText('Linked', { exact: true }).waitFor()
   await guardianPage.locator('.coach-actions').getByRole('button', { name: 'Remove', exact: true }).click()
   await guardianPage.getByText('No coaches linked yet.', { exact: true }).waitFor()
   await invitePage.reload({ waitUntil: 'networkidle' })
   await invitePage.getByRole('heading', { name: 'No linked gymnasts yet', exact: true }).waitFor()

   // A signed-in guardian who opens an invite link sees coach-only guidance and can leave.
   await guardianPage.getByRole('button', { name: 'Create invitation', exact: true }).click()
   await guardianPage.getByLabel('Invitation link', { exact: true }).waitFor()
   const secondLink = await guardianPage.getByLabel('Invitation link', { exact: true }).inputValue()
   const guardianProbe = await guardianContext.newPage()
   guardianProbe.on('pageerror', error => guardianErrors.push(error.message))
   await guardianProbe.goto(secondLink, { waitUntil: 'networkidle' })
   await guardianProbe.getByRole('heading', { name: 'Coach invitation', exact: true }).waitFor()
   await guardianProbe.getByText('This invitation is for a coach account. Sign in with the coach account the family invited.', { exact: true }).waitFor()
    await guardianProbe.getByRole('button', { name: 'Back to my account', exact: true }).click()
    await guardianProbe.getByRole('heading', { name: 'Everyone’s journey', exact: true }).waitFor()
    await guardianProbe.close()
    assert.deepEqual(guardianErrors, [])

    // Phase C2: coach creates a group and a guardian redeems the single-use
    // QR/link invitation for a selected gymnast.
    await invitePage.getByRole('heading', { name: 'Training groups', exact: true }).waitFor()
    await invitePage.getByLabel('New group name', { exact: true }).fill('Tuesday Squad')
      await invitePage.getByLabel('Category', { exact: true }).selectOption({ label: 'Competitive · Competitive' })
      assert.equal(await invitePage.getByLabel('Group mode', { exact: true }).count(), 0)
    await invitePage.getByRole('button', { name: 'Add group', exact: true }).click()
    await invitePage.getByText('Tuesday Squad', { exact: true }).waitFor()
    const groupRow = invitePage.locator('.group-list li').filter({ hasText: 'Tuesday Squad' })
    await groupRow.getByRole('button', { name: 'QR / link invite', exact: true }).click()
    await invitePage.getByLabel('Join link', { exact: true }).waitFor()
    const groupLink = await invitePage.getByLabel('Join link', { exact: true }).inputValue()
    assert.equal(new URL(groupLink).origin, origin)
    assert.ok(groupLink.includes('/join/'))

    const groupJoinPage = await guardianContext.newPage()
    groupJoinPage.on('pageerror', error => guardianErrors.push(error.message))
    await groupJoinPage.goto(groupLink, { waitUntil: 'networkidle' })
    await groupJoinPage.getByRole('heading', { name: 'Join a coach’s group', exact: true }).waitFor()
    await groupJoinPage.waitForFunction(() => location.pathname === '/')
    await groupJoinPage.locator('.group-join-form select').selectOption({ label: 'Phase Child C · Rec' })
    await groupJoinPage.getByLabel('Guardian consent', { exact: true }).check()
    await groupJoinPage.getByLabel('Also approve Competitive mode', { exact: true }).check()
    await groupJoinPage.getByLabel('Signing PIN', { exact: true }).fill('1234')
    await groupJoinPage.getByRole('button', { name: 'Join group', exact: true }).click()
    await groupJoinPage.getByText(/Joined Tuesday Squad and activated Competitive mode\./).waitFor()
    await groupJoinPage.close()

    await invitePage.reload({ waitUntil: 'networkidle' })
    await invitePage.getByText('Recent group invitations', { exact: true }).waitFor()
    await invitePage.getByText('Joined', { exact: true }).waitFor()
    assert.equal(await invitePage.getByText('Tuesday Squad', { exact: true }).count() > 0, true)

    // The redeemed group link now appears as a linked gymnast. Reloading the
    // coach page proves the membership is durable, then the coach adds the same
    // already-linked gymnast to a second group without another invitation.
    await invitePage.reload({ waitUntil: 'networkidle' })
    await invitePage.getByRole('combobox', { name: 'Gymnast profile', exact: true }).selectOption({ label: 'Phase Child C' })
    await invitePage.getByRole('heading', { name: 'Training groups', exact: true }).waitFor()
    const joinedGroup = invitePage.locator('.group-list li').filter({ hasText: 'Tuesday Squad' })
    await joinedGroup.getByText('Competitive group', { exact: false }).waitFor()
    await joinedGroup.getByText('Phase Child C', { exact: false }).waitFor()

    await invitePage.getByLabel('New group name', { exact: true }).fill('Wednesday Squad')
    await invitePage.getByRole('button', { name: 'Add group', exact: true }).click()
    const secondGroup = invitePage.locator('.group-list li').filter({ hasText: 'Wednesday Squad' })
    await secondGroup.waitFor()
    await secondGroup.getByLabel('Add a linked gymnast to Wednesday Squad', { exact: true }).selectOption({ label: 'Phase Child C' })
    await secondGroup.getByRole('button', { name: 'Add', exact: true }).click()
      await secondGroup.locator('.group-members').getByText('Phase Child C', { exact: false }).waitFor()

     // Selected bulk updates and practice records remain separate operations.
     await secondGroup.getByLabel('Add a focus skill to Wednesday Squad', { exact: true }).selectOption('fx-headstand-hold')
     await secondGroup.getByRole('button', { name: 'Add focus', exact: true }).click()
     await secondGroup.getByLabel('Bulk skill for Wednesday Squad', { exact: true }).selectOption('fx-headstand-hold')
     await secondGroup.getByLabel('Bulk stage for Wednesday Squad', { exact: true }).selectOption('prac')
     await secondGroup.getByRole('button', { name: 'Preview', exact: true }).click()
     const stagePreview = secondGroup.locator('.group-action-preview').first()
     await stagePreview.getByRole('checkbox').uncheck()
     assert.equal(await stagePreview.getByRole('button', { name: 'Apply to 0 gymnasts', exact: true }).isDisabled(), true)
     await stagePreview.getByRole('checkbox').check()
     await stagePreview.getByRole('button', { name: 'Apply to 1 gymnasts', exact: true }).click()
     await secondGroup.getByText('1 applied · 0 conflicts · 0 skipped', { exact: true }).waitFor()
     await secondGroup.getByRole('button', { name: 'Log group practice', exact: true }).click()
     await secondGroup.getByLabel('Group practice date', { exact: true }).fill('2026-11-28')
     await secondGroup.getByRole('button', { name: 'Preview practice', exact: true }).click()
     const practicePreview = secondGroup.locator('.group-practice .group-action-preview')
     await practicePreview.getByRole('checkbox').uncheck()
     assert.equal(await practicePreview.getByRole('button', { name: 'Save practice for 0 gymnasts', exact: true }).isDisabled(), true)
     await practicePreview.getByRole('checkbox').check()
     await practicePreview.getByRole('button', { name: 'Save practice for 1 gymnasts', exact: true }).click()
     await secondGroup.getByText('1 gymnasts recorded. 0 skipped.', { exact: true }).waitFor()

    assert.deepEqual(guardianErrors, [])
    assert.deepEqual(inviteErrors, [])
   await invitePage.close()
   await inviteContext.close()
   await guardianPage.close()
   await guardianContext.close()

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
  const cacheState = await page.evaluate(async endpoint => {
    try { await fetch(endpoint, { cache: 'no-store' }) } catch { /* API may be unavailable in local-only runs. */ }
    const names = await caches.keys()
    const urls = (await Promise.all(names.map(async name => (await caches.open(name)).keys())))
      .flat()
      .map(request => request.url)
    return { names, urls }
  }, `${url}/v1/health`)
  assert.ok(cacheState.names.includes('gymnastics-skills-v2'))
  assert.ok(!cacheState.names.includes('gymnastics-skills-v1'), 'old service-worker cache was not migrated')
  assert.ok(!cacheState.urls.some(entry => entry.includes('/v1/')), 'private API response was cached by the service worker')
  await page.reload({ waitUntil: 'networkidle' })
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(await page.title(), 'My Gymnastics Skills')
  assert.deepEqual(errors, [])
  console.log('Browser checks passed: statuses, PIN, expiry, approval removal, computed levels, age, vaults, coach empty state, coach invitations and roster, migration, backup/restore, responsive layout and offline.')
} finally {
  await browser.close()
}
