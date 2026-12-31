import { enterGame } from './enter.mjs'
// Exercise the same Open World controls at portrait and compact landscape sizes.
import { chromium } from 'playwright-core'
import { lane, homeAt, approach } from '../src/places.ts'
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
  await page.goto(process.env.TEST_URL || 'http://127.0.0.1:4896/', { waitUntil: 'networkidle' })
  await enterGame(page)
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
  await shot('open-modes')
  assert.equal(await button('mode-7').count(),0)
  assert.equal(await page.getByText(/Village Parking|Sunset Coast|River Run/).count(),0)
  await tap('mode-0')
  await page.waitForSelector('.hud')
  await shot('open-start')
  await tap('pause')
  assert.equal((await saved()).run.mode,0)
  await tap('map')
  await page.getByRole('button',{name:'Summit',exact:true}).tap()
  await shot('open-map')
  await tap('travel')
  await page.waitForSelector('.hud')
  await shot('open-summit')
  await tap('pause')
  const climb=(await saved()).run
  assert.equal(climb.mode,0)
  assert.ok(Math.abs(climb.s-approach(homeAt(8460)))<1&&Math.abs(climb.d-lane(climb.s))<.15)
  await tap('map')
  await page.getByRole('button',{name:'Seaside',exact:true}).tap()
  await tap('travel')
  await page.waitForSelector('.hud')
  await shot('open-sea')
  await tap('pause')
  const sea=(await saved()).run
  assert.ok(sea.mode===0&&Math.abs(sea.s-19680)<1&&Math.abs(sea.d)<4)
  await tap('home')
  for(const mode of [7,8,9]){
    await tap('profile')
    const old={version:2,setup:true,run:{mode,valid:true,s:6389.5,d:lane(6390)-7.6,angle:0,gate:0,time:26}}
    await page.locator('#file').setInputFiles({name:'previous.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))})
    await tap('continue')
    await page.waitForSelector('.hud')
    await page.waitForTimeout(1350)
    await tap('pause')
    const save=await saved()
    assert.equal(save.run.mode,0)
    assert.ok(save.run.valid&&save.wins===0&&Math.abs(save.run.s-6389.5)<.1)
    await tap('home')
  }
  console.log('Open World start, mountain, seaside and previous saves passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
