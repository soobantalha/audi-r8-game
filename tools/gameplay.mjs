import { enterGame } from './enter.mjs'
// End-to-end checks use a disposable Chrome context with local checkpoint fixtures.
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 960, height: 540 } })
const errors = [],
  assets = []
p.on('console', (m) => {
  if (m.type() === 'error') {
    console.error(m.text())
    errors.push(m.text())
  }
})
p.on('pageerror', (e) => errors.push(e.message))
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url())
  if (r.url().endsWith('.ktx2')) assets.push(r.url().split('/').pop())
})
const click = async (id) =>
  p
    .locator('[data-act="' + id + '"]')
    .first()
    .click()
const wait = (ms) => p.waitForTimeout(ms)
const shot = async (name) => {
  await wait(600)
  await p.screenshot({ path: '.qa/check-' + name + '.jpg', quality: 94 })
}
const file = async (data) => {
  await click('profile')
  await p
    .locator('#file')
    .setInputFiles({
      name: 'check.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await p.locator('.home').waitFor()
}
const url = process.env.TEST_URL || 'http://127.0.0.1:4896/'
try {
  await p.goto(url, { waitUntil: 'networkidle' })
  await enterGame(p)
  await p.locator('#boot').waitFor({ state: 'detached' })
  const original = {
    setup: true,
    version: 2,
    quality: 7,
    adaptive: false,
    run: { s: 680, d: 24, angle: 0, mode: 0, valid: true },
  }
  await file(original)
  await click('continue')
  await shot('spur')
  assert.match(await p.locator('#region').textContent(), /Spur/)
  await p.keyboard.down('w')
  await wait(550)
  await p.keyboard.up('w')
  await p.keyboard.press('Escape')
  await p.locator('.pause').waitFor()
  const position = () => p.evaluate(() => JSON.parse(localStorage.getItem('aurevolt-drive')).run.s)
  const paused = await position()
  await wait(360)
  await click('save')
  assert.equal(await position(), paused)
  await click('home')
  for (const [mode, end] of [
    [1, 1510],
    [2, 1080],
    [3, 3310],
    [4, 4820],
    [5, 210],
  ]) {
    await file({
      ...original,
      run: { s: end - 1.5, d: 0, angle: 0, mode, valid: true, gate: 5, time: 67 },
    })
    await click('continue')
    await p.keyboard.down('w')
    await p.locator('[data-act=restart]').waitFor({ timeout: 60000 })
    await p.keyboard.up('w')
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('aurevolt-drive')))
    assert.equal(save.wins, 1)
    assert.ok(save.best[mode] >= 67)
    assert.equal(save.run.valid, false)
    console.log('Completed mode', mode, save.best[mode])
    if (mode === 3) await shot('result')
    await click('home')
  }
  await click('modes')
  await click('mode-6')
  await shot('cruise')
  await click('pause')
  await click('home')
  await click('modes')
  await click('mode-5')
  await shot('precision')
  await click('pause')
  await click('home')
  await click('modes')
  await click('mode-2')
  await p.locator('#count:not(:empty)').waitFor()
  await shot('trial')
  await click('pause')
  await click('conditions')
  await p.selectOption('[data-field=weather]', '7')
  await click('back')
  await click('resume')
  await shot('snow')
  console.log('KTX2 assets', assets)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
