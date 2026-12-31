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
try {
  await waitReady()
  console.log('Preview ready at', URL)
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--enable-webgl'],
  })

  // 0. Fresh user onboarding + standalone licenses page
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const p = await c.newPage()
    p.on('console', (m) => { if (m.type() === 'error') errors.push('ONB: ' + m.text()) })
    p.on('pageerror', (e) => errors.push('ONB PAGE: ' + e.message))
    await p.goto(URL, { waitUntil: 'domcontentloaded' })
    await p.waitForSelector('#welcome #onb-submit', { timeout: 20000 })
    await p.waitForTimeout(500)
    await p.screenshot({ path: '.qa/08-onboarding.png', timeout: 30000 })
    console.log('Saved 08-onboarding.png')

    await p.goto(URL + 'licenses.html', { waitUntil: 'networkidle' })
    await p.waitForTimeout(500)
    await p.screenshot({ path: '.qa/09-licenses.png', timeout: 30000, fullPage: true })
    console.log('Saved 09-licenses.png')
    await c.close()
  }

  const makeCtx = async (s, d, angle, isMobile = false, model = 2) => {
    const c = await browser.newContext({
      viewport: isMobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      hasTouch: isMobile,
      isMobile,
    })
    await c.addInitScript(({ s, d, angle, isMobile, model }) => {
      const obj = {
        version: 2,
        setup: true,
        name: 'Sooban',
        quality: isMobile ? 1 : 6,
        control: isMobile ? 1 : 0,
        shadows: !isMobile,
        traffic: true,
        density: 0.65,
        hour: 16.5,
        car: { model, paint: '#8f897e', finish: 0, wheels: 0, rims: '#333333', leather: '#783c29', tint: 0.42, brakes: '#c71018', plate: 'AURÉVOLT', led: '#e2f7ff' },
        run: { valid: true, mode: 0, s, d, angle, time: 0, gate: 0, penalty: 0 },
      }
      localStorage.setItem('aurevolt-drive', JSON.stringify(obj))
      localStorage.setItem('aurevolt-drive-backup', JSON.stringify(obj))
    }, { s, d, angle, isMobile, model })
    return c
  }

  // 1. Landing, About, Garage (Montclair & Altis), World Map
  {
    const c = await makeCtx(13220, 1.85, 0)
    const p = await c.newPage()
    p.on('console', (m) => { if (m.type() === 'error') errors.push('MAIN: ' + m.text()) })
    p.on('pageerror', (e) => errors.push('MAIN PAGE: ' + e.message))
    await p.goto(URL, { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.classList.contains('live'), undefined, { timeout: 60000 })
    await p.waitForTimeout(2200)
    await p.screenshot({ path: '.qa/01-landing-defender.png', timeout: 30000 })
    console.log('Saved 01-landing-defender.png')

    await p.click('[data-act="about"]')
    await p.waitForTimeout(500)
    await p.screenshot({ path: '.qa/10-about.png', timeout: 30000 })
    console.log('Saved 10-about.png')
    await p.click('[data-act="back"]')

    await p.click('[data-act="garage"]')
    await p.waitForTimeout(2200)
    await p.screenshot({ path: '.qa/02-garage-defender.png', timeout: 30000 })
    console.log('Saved 02-garage-defender.png')

    await p.click('[data-act="pickCar-1"]')
    await p.waitForTimeout(2000)
    await p.screenshot({ path: '.qa/11-garage-fortuner.png', timeout: 30000 })
    console.log('Saved 11-garage-fortuner.png')

    await p.click('[data-act="back"]')
    await p.waitForTimeout(400)
    await p.click('[data-act="map"]')
    await p.waitForTimeout(1000)
    await p.screenshot({ path: '.qa/03-world-map.png', timeout: 30000 })
    console.log('Saved 03-world-map.png')
    await c.close()
  }

  // 2. Drive shots in isolated contexts
  const shotAt = async (s, d, angle, out, isMobile = false) => {
    const c = await makeCtx(s, d, angle, isMobile)
    const p = await c.newPage()
    p.on('console', (m) => { if (m.type() === 'error') errors.push(out + ': ' + m.text()) })
    await p.goto(URL, { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.classList.contains('live'), undefined, { timeout: 60000 })
    await p.click('[data-act="continue"]')
    await p.waitForTimeout(3200)
    await p.screenshot({ path: out, timeout: 30000 })
    console.log('Saved', out)
    await c.close()
  }

  await shotAt(13245, -3.5, -0.25, '.qa/04-gas-station.png')
  await shotAt(13598, 2.35, 0, '.qa/05-toll-plaza.png')
  await shotAt(9535, 74, 0, '.qa/06-mountain-village.png')
  await shotAt(13080, -49.5, 0, '.qa/07-mobile-hud.png', true)

  await browser.close()
} finally {
  server.kill()
}
console.log('CONSOLE ERRORS:', errors.length, errors)
