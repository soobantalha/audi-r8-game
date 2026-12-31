import { enterGame } from './enter.mjs'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('.qa', { recursive: true })
const mobile = process.argv.includes('mobile')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--enable-webgl'],
})
const context = await browser.newContext({
  viewport: mobile ? { width: 844, height: 390 } : { width: 1366, height: 768 },
  isMobile: mobile,
  hasTouch: mobile,
})
const p = await context.newPage(),
  errors = []
p.on('pageerror', (e) => {
  console.log(e)
  errors.push(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') {
    console.log(m.type(), m.text().slice(0, 1200))
    if (m.type() === 'error') errors.push(m.text())
  }
})
p.on('requestfailed', (r) => console.log('failed', r.url()))
p.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
p.setDefaultTimeout(60000)
const wait = (ms) => p.waitForTimeout(ms)
const shot = async (name, delay = 350) => {
  await wait(delay)
  await p.screenshot({
    path: '.qa/' + (mobile ? 'm-' : '') + name + '.jpg',
    quality: 91,
    timeout: 25000,
  })
  console.log(name)
}
const click = async (id) =>
  p
    .locator('[data-act="' + id + '"]')
    .first()
    .click()
try {
  await p.goto(process.env.TEST_URL || 'http://127.0.0.1:4896/', {
    waitUntil: 'networkidle',
    timeout: 60000,
  })
  await shot('arrival',700)
  if(mobile){
    await p.setViewportSize({width:390,height:844})
    await shot('arrival-portrait')
    await p.setViewportSize({width:844,height:390})
  }
  await enterGame(p,true)
  await p.waitForSelector('#boot', { state: 'detached' })
  await p.waitForSelector('.home')
  await p.waitForSelector('body.live')
  await shot('home', 1300)
  if (mobile) {
    await p.setViewportSize({ width: 390, height: 844 })
    await shot('portrait')
    await p.setViewportSize({ width: 844, height: 390 })
  }
  await click('start')

  await p.waitForSelector('.hud')
  await shot('drive', 2000)
  await click('horn')
  if (mobile) {
    const session = await context.newCDPSession(p)
    const finger = async (q, id) => {
      const a = await p.locator(q).boundingBox()
      return { x: a.x + a.width * 0.56, y: a.y + a.height * 0.5, id }
    }
    const fingers = [await finger('#wheel', 1), await finger('[data-pedal=gas]', 2)]
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers })
    await wait(1650)
    await shot('multitouch')
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await p.keyboard.down('w')
    await wait(1650)
    await shot('gas')
    await p.keyboard.up('w')
  }
  const speed = await p.locator('#speed').textContent()
  console.log('Speed', speed)
  assert.ok(+speed > 0)
  await click('pause')
  await shot('pause')
  await click('garage')
  await shot('garage', 1200)
  assert.equal(await p.locator('.g-card').count(),3)
  await click('pickCar-2')
  await shot('montclair',650)
  await click('gangle-6')
  await shot('left-seat')
  await click('pickCar-1')
  await shot('altis-inspect',600)
  await click('gangle-1')
  await shot('suv', 1000)
  await click('gangle-6')
  await shot('suv-cabin')
  await click('pickCar-0')
  await click('gcustom')
  await click('paint-#c71018')
  await shot('paint')
  await click('back')
  await click('map')
  await p.locator('.explore [data-act^="loc-"]').first().click()
  await shot('map')
  await click('back')
  await click('photo')
  await shot('photo', 700)
  const download = p.waitForEvent('download')
  await click('capture')
  console.log('Download', (await download).suggestedFilename())
  await click('back')
  await click('home')
  await click('modes')
  await shot('modes')
  await click('mode-3')
  await shot('hill', 900)
  await click('pause')
  await click('conditions')
  await p.selectOption('[data-field=weather]', '3')
  await click('back')
  await click('resume')
  await shot('rain', 700)
  await click('pause')
  await click('home')
  await p.goto(process.env.TEST_URL||'http://127.0.0.1:4896/',{ waitUntil:'networkidle' })
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('aurevolt-drive')).name),'Alpine')
  await enterGame(p)
  await p.waitForSelector('[data-act=continue]')
  const save = await p.evaluate(() => JSON.parse(localStorage.getItem('aurevolt-drive')))
  assert.equal(save.car.paint, '#c71018')
  assert.equal(save.run.mode, 3)
  assert.equal(save.weather, 3)
  console.log('Persistence verified', save.distance)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
