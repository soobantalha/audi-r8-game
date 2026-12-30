import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

mkdirSync('.qa', { recursive: true })
const PORT = 4899
const URL = `http://127.0.0.1:${PORT}/`

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true,
})

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(URL)
      if (r.ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 200))
  }
  throw Error('Preview server did not start')
}

const errors = []
const failedReq = []
try {
  await waitReady()
  console.log('Preview ready at', URL)
  const browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  })
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log('CONSOLE ERROR:', m.text())
    }
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log('PAGE ERROR:', e.message)
  })
  page.on('requestfailed', (req) => {
    failedReq.push(`${req.url()} :: ${req.failure()?.errorText}`)
    console.log('REQ FAIL:', req.url())
  })

  // Low quality preset for fast SwiftShader software rasterization in headless QA
  await page.goto(URL, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    const obj = { version: 2, setup: true, quality: 6, shadows: true, traffic: true, density: 0.45, hour: 16.5, car: { model: 2, paint: '#8f897e', finish: 0, wheels: 0, rims: '#333333', leather: '#783c29', tint: 0.42, brakes: '#c71018', plate: 'AURÉVOLT', led: '#e2f7ff' }, run: { valid: true, mode: 0, s: 13220, d: 1.85, angle: 0, time: 0, gate: 0, penalty: 0 } }
    localStorage.setItem('aurevolt-drive', JSON.stringify(obj))
  })
  await page.goto(URL, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => document.body.classList.contains('live'), { timeout: 45000 })
  console.log('LIVE 3D SCENE READY!')
  await page.waitForTimeout(2500)
  await page.screenshot({ path: '.qa/01-landing-defender.png', timeout: 30000 })
  console.log('Saved 01-landing-defender.png')

  // Open Luxury Garage Showroom
  await page.click('[data-act="garage"]')
  await page.waitForTimeout(2200)
  await page.screenshot({ path: '.qa/02-garage-defender.png', timeout: 30000 })
  console.log('Saved 02-garage-defender.png')

  // Open World Map
  await page.click('[data-act="back"]')
  await page.waitForTimeout(400)
  await page.click('[data-act="map"]')
  await page.waitForTimeout(1000)
  await page.screenshot({ path: '.qa/03-world-map.png', timeout: 30000 })
  console.log('Saved 03-world-map.png')

  // Drive shots: Gas Station, Toll Plaza, Mountain Village
  const setPos = async (s, d, angle, out) => {
    await page.evaluate(({ s, d, angle }) => {
      const obj = JSON.parse(localStorage.getItem('aurevolt-drive'))
      obj.run = { valid: true, mode: 0, s, d, angle, time: 0, gate: 0, penalty: 0 }
      localStorage.setItem('aurevolt-drive', JSON.stringify(obj))
    }, { s, d, angle })
    await page.goto(URL, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => document.body.classList.contains('live'), { timeout: 45000 })
    await page.click('[data-act="continue"]')
    await page.waitForTimeout(3500)
    await page.screenshot({ path: out, timeout: 30000 })
    console.log('Saved', out)
  }

  await setPos(13250, -3.5, -0.32, '.qa/04-gas-station.png')
  await setPos(13595, 2.35, 0, '.qa/05-toll-plaza.png')
  await setPos(6310, -146, 0.1, '.qa/06-mountain-village.png')

  // Mobile Landscape HUD
  const mctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
  const mpage = await mctx.newPage()
  mpage.on('console', (m) => { if (m.type() === 'error') errors.push('MOBILE: ' + m.text()) })
  await mpage.goto(URL, { waitUntil: 'domcontentloaded' })
  await mpage.evaluate(() => {
    const obj = { version: 2, setup: true, quality: 1, control: 1, car: { model: 2, paint: '#8f897e', finish: 0, wheels: 0, rims: '#333333', leather: '#783c29', tint: 0.42, brakes: '#c71018', plate: 'AURÉVOLT', led: '#e2f7ff' }, hour: 16.5, run: { valid: true, mode: 0, s: 13080, d: -46, angle: 0, time: 0, gate: 0, penalty: 0 } }
    localStorage.setItem('aurevolt-drive', JSON.stringify(obj))
  })
  await mpage.goto(URL, { waitUntil: 'domcontentloaded' })
  await mpage.waitForFunction(() => document.body.classList.contains('live'), { timeout: 45000 })
  await mpage.click('[data-act="continue"]')
  await mpage.waitForTimeout(2600)
  await mpage.screenshot({ path: '.qa/07-mobile-hud.png', timeout: 30000 })
  console.log('Saved 07-mobile-hud.png')

  await browser.close()
} finally {
  server.kill()
}
console.log('CONSOLE ERRORS:', errors.length, errors)
console.log('FAILED REQUESTS:', failedReq.length, failedReq)
