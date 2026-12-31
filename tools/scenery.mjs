import { enterGame } from './enter.mjs'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const sequence = process.argv.includes('--sequence')
  const p = await browser.newPage({
    viewport: sequence ? { width: 864, height: 486 } : { width: 1280, height: 720 },
  })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 1400))
    }
  })
  const click = (act) =>
    p
      .locator('[data-act="' + act + '"]')
      .first()
      .click()
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:4896/', { waitUntil: 'networkidle' })
  await enterGame(p)
  await p.locator('#boot').waitFor({ state: 'detached' })
  const args = sequence ? ['420-5-17.25-0-2'] : process.argv.slice(2)
  for (const arg of args.length
    ? args
    : ['2257', '2190', '2340', '2540', '2780', '3310', '420', '0', '4370', '420-5']) {
    const [s, camera = 0, hour = 16.5, weather = 0, quality = 7] = arg.split('-').map(Number)
    const data = {
      version: 2,
      setup: true,
      achieved: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      discovered: Array.from({ length: 13 }, (_, i) => i),
      quality,
      adaptive: false,
      camera,
      cycle: false,
      hour,
      weather,
      traffic: false,
      car: { paint: '#c71018' },
      run: { mode: s === 2257 ? 3 : 0, valid: true, s, d: 1.85, angle: 0, gate: 1, time: 27 },
    }
    await click('profile')
    await p.locator('#file').setInputFiles({
      name: 'scenery.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
    await p.locator('.home').waitFor()
    await click('continue')
    await p.locator('.hud').waitFor()
    await p.waitForTimeout(1900)
    await p.screenshot({ path: '.qa/road' + arg + '.jpg', quality: 96 })
    console.log('captured', arg)
    if (sequence) {
      for (const name of ['Front tracking', 'Aerial', 'Telephoto']) {
        await p.locator('[aria-label="' + name + ' cinematic view"]').waitFor({ timeout: 90000 })
        await p.waitForTimeout(700)
        await p.screenshot({ path: '.qa/' + name + '.jpg', quality: 96 })
        console.log(name)
      }
    }
    await click('pause')
    await click('home')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
