import { chromium } from 'playwright-core'
import { bay, lane } from '../src/places.ts'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.setDefaultTimeout(60000)
  const button = (act) => page.locator('[data-act="' + act + '"]').first()
  const tap = async (act) => button(act).tap()
  const shot = async (name) => {
    await page.waitForTimeout(550)
    await page.screenshot({ path: '.qa/' + name + '.jpg', quality: 94 })
    console.log(name)
  }
  const saved = async () => page.evaluate(() => JSON.parse(localStorage.getItem('aurevolt-drive')))
  await page.goto('http://127.0.0.1:4896/', { waitUntil: 'networkidle' })
  await page.waitForSelector('#boot', { state: 'detached' })
  assert.equal(
    await page.locator('[name=google-site-verification]').getAttribute('content'),
    '4BDDXS2yt8nxlysyoEk3UzFg4qKsxu1z49c7sbjl4Po',
  )
  await shot('phone-menu')
  const bounds = await page.locator('h1 img').boundingBox()
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 360)
  await tap('map')
  await page.locator('.directory input').fill('cafe des fleurs')
  await button('site-2').waitFor()
  await tap('site-2')
  await shot('phone-search')
  await tap('travel')
  await tap('guest')
  await page.waitForSelector('.hud')
  await shot('phone-portrait')
  await page.setViewportSize({ width: 667, height: 320 })
  await shot('phone-drive')
  await tap('pause')
  const pos = (await saved()).run
  assert.ok(Math.abs(pos.s - 6363) < 1 && Math.abs(pos.d - lane(6363)) < 0.15)
  await tap('map')
  await page.locator('.directory input').fill('port azur')
  await page.locator('.stops button').first().tap()
  await shot('phone-coast')
  await tap('navigate')
  await shot('phone-nav')
  await tap('pause')
  await tap('home')
  await tap('modes')
  await tap('mode-7')
  await page.waitForSelector('.hud')
  await shot('phone-challenge')
  await tap('pause')
  await tap('home')
  await tap('profile')
  const data = {
    version: 2,
    setup: true,
    run: { mode: 7, valid: true, s: 6389.5, d: bay(6390), angle: 0, gate: 0, time: 26 },
  }
  await page
    .locator('#file')
    .setInputFiles({
      name: 'parking.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await tap('continue')
  await page.waitForSelector('[aria-label="Route complete"]')
  await shot('phone-result')
  const save = await saved()
  assert.ok(
    save.completed.includes(7) &&
      save.parked.includes(6390) &&
      save.parkBest >= 65 &&
      save.achieved.includes(6),
  )
  console.log('parking score', save.parkBest, 'xp', save.xp)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
