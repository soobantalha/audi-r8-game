import { chromium } from 'playwright-core'
import { enterGame } from './enter.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('.qa', { recursive: true })
const host = process.env.TEST_URL || 'http://127.0.0.1:4897/'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 810 }, hasTouch: true, isMobile: true })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 500))
  })
  await p.goto(host, { waitUntil: 'networkidle' })
  const shot = async (name) => {
    await p.waitForTimeout(650)
    await p.screenshot({ path: '.qa/' + name + '.jpg', quality: 95 })
    console.log(name)
  }
  await shot('entry-wide')
  await p.locator('.lic-link').click()
  await p.waitForSelector('#models article:nth-child(4)')
  assert.equal(await p.locator('#models article').count(), 4)
  await shot('licenses')
  await p.getByText('Back to game', { exact: false }).click()
  await p.setViewportSize({ width: 844, height: 390 })
  await enterGame(p, true)
  await p.waitForSelector('body.live', { timeout: 60000 })
  await p.waitForSelector('#boot', { state: 'detached' })
  const click = (id) =>
    p
      .locator('[data-act="' + id + '"]')
      .first()
      .click()
  await click('credits')
  await p.frameLocator('iframe').locator('#models article:nth-child(4)').waitFor()
  await shot('credits-inline')
  await click('back')
  await click('pickCar-2')
  await click('start')
  await p.waitForTimeout(2300)
  await shot('start-montclair')
  await click('pause')
  await click('home')
  for (const [width, height] of [
    [844, 390],
    [667, 320],
    [390, 844],
    [360, 640],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height })
    await shot('menu-' + width)
    const layout = await p.evaluate(() => {
      const controls = [...document.querySelectorAll('.home button')].filter(
        (b) => b.getBoundingClientRect().width,
      )
      return controls
        .filter((el) => {
          const b = el.getBoundingClientRect()
          return (
            b.top < -0.5 ||
            b.left < -0.5 ||
            b.right > innerWidth + 0.5 ||
            b.bottom > innerHeight + 0.5 ||
            !el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          )
        })
        .map((b) => b.dataset.act)
    })
    if (layout.length) errors.push([width, layout])
  }
  console.log('UI issues', errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
