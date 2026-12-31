import { enterGame } from './enter.mjs'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
await mkdir('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  const click = async (id) =>
    p
      .locator('[data-act="' + id + '"]')
      .first()
      .click()
  const shot = async (n, t = 600) => {
    await p.waitForTimeout(t)
    await p.screenshot({ path: '.qa/v' + n + '.jpg', quality: 91 })
    console.log(n)
  }
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 800))
  })
  p.on('pageerror', console.log)
  await p.addInitScript(() =>
    localStorage.setItem(
      'aurevolt-drive',
      JSON.stringify({ version: 2, setup: true, quality: 7, adaptive: false }),
    ),
  )
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:4896/', { waitUntil: 'networkidle' })
  await enterGame(p)
  await click('start')
  await p.waitForSelector('.hud')
  await shot('start', 2400)
  await click('camera')
  await shot('chase')
  await click('camera')
  await shot('cockpit')
  for (const n of ['hood', 'front', 'cinematic', 'drone', 'normal']) {
    await click('camera')
    await shot(n)
  }
  for (const n of [1, 2, 4, 6, 7, 8, 9, 10, 11]) {
    await click('map')
    await click('loc-' + n)
    await click('travel')
    await shot(n, 950)
  }
  await click('pause')
  await click('garage')
  for (const j of [0, 2, 5, 6, 7]) {
    await p.selectOption('[data-field=view]', String(j))
    await shot('g' + j)
  }
  await click('back')
  await click('conditions')
  await p.locator('[data-field=hour]').press('Home')
  await click('back')
  await click('resume')
  await click('lights')
  await shot('night', 900)
} finally {
  await browser.close()
}
