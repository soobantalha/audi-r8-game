import { enterGame } from './enter.mjs'
import { branchOffset } from '../src/mountainNet.ts'
import { ramp, trail, sandRoute } from '../src/network.ts'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { driveAt, driveway, driveAngle, lane, bearing } from '../src/places.ts'
await mkdir('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1180, height: 664 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 1300))
    }
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  p.setDefaultTimeout(60000)
  const click = (act) =>
    p
      .locator('[data-act="' + act + '"]')
      .first()
      .click()
  const shot = async (name) => {
    await p.screenshot({ path: '.qa/' + name + '.jpg', quality: 96 })
    console.log(name)
  }
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:4896/', { waitUntil: 'networkidle' })
  await enterGame(p)
  await p.locator('#boot').waitFor({ state: 'detached' })
  await p.waitForSelector('body.live')
  await p.waitForTimeout(1400)
  await shot('ad-home')
  const args = process.argv.slice(2)
  for (const arg of args.length
    ? args
    : [
        '6362',
        '11085',
        '19600',
        '22190',
        '8460',
        '11640',
        '22220-5',
        '23800',
        '18480',
        '6285',
        '30230',
      ]) {
    const [s, camera = 0, hour = 16.5, quality = 7, main = 0, model = 0, traffic = 0, hold = 900] = arg
      .split('-')
      .map(Number)
    const reverse=main===11
    const fork=main===7?'summit-village-west':main===9?'hameau-upper-lane':undefined
    const data = {
      version: 2,
      setup: true,
      achieved: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      discovered: Array.from({ length: 45 }, (_, i) => i),
      quality,
      adaptive: false,
      camera,
      cycle: false,
      hour,
      traffic: !!traffic,
      car: { model, paint: '#9baab7' },
      run: {
        mode: 0,
        valid: true,
        s,
        d: reverse ? -2.35 : fork ? branchOffset(fork,s) : main===8?-19.8:main===10?23:
          main === 5
            ? sandRoute(s)
            : main === 3
              ? ramp(s)
              : main === 4
                ? trail(s)
                : main === 2
                  ? driveway(s)
                  : (!main && lane(s)) || (main === 6 ? 2.63 : 1.85),
        angle: reverse ? Math.PI : fork ? Math.atan(branchOffset(fork,s+1)-branchOffset(fork,s)):
          main === 5
            ? Math.atan(sandRoute(s + 1) - sandRoute(s))
            : main === 3
              ? Math.atan(ramp(s + 1) - ramp(s))
              : main === 4
                ? Math.atan(trail(s + 1) - trail(s))
                : main === 2
                  ? driveAngle(s, driveAt(s))
                  : (!main && bearing(s)) || 0,
        gate: 0,
        time: 1,
      },
    }
    await click('profile')
    await p.locator('#file').setInputFiles({
      name: 'tour.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
    await p.locator('.home').waitFor()
    await click('continue')
    await p.locator('.hud').waitFor()
    await p.waitForTimeout(1700)
    await p.keyboard.down('w')
    await p.waitForTimeout(hold)
    await p.keyboard.up('w')
    await shot('tour' + arg)
    await click('pause')
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('aurevolt-drive')))
    console.log('travelled', save.run.s - s, 'lateral position', save.run.d)
    if (main === 6) assert.ok(s < 13640 && save.run.s > 13640, 'Drive through the toll')
    if(reverse)assert.ok(save.run.s < 13640 && save.run.s<s,'Return through the toll')
    else assert.ok(save.run.s > s, 'accelerates at ' + arg)
    await click('home')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
