import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

mkdirSync('.qa', { recursive: true })
mkdirSync('public/thumbs', { recursive: true })
mkdirSync('public/gallery', { recursive: true })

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

  // 1. Standalone Info / Brand Landing Page (index.html)
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const p = await c.newPage()
    p.on('console', (m) => { if (m.type() === 'error') errors.push('INDEX: ' + m.text()) })
    p.on('pageerror', (e) => errors.push('INDEX PAGE: ' + e.message))
    await p.goto(URL, { waitUntil: 'networkidle' })
    await p.waitForTimeout(800)
    await p.screenshot({ path: '.qa/00-landing-site.png', timeout: 30000 })
    await p.locator('#founder').scrollIntoViewIfNeeded()
    await p.waitForTimeout(700)
    await p.screenshot({ path: '.qa/00-landing-founder.png', timeout: 30000 })
    await p.locator('#support').scrollIntoViewIfNeeded()
    await p.waitForTimeout(700)
    await p.screenshot({ path: '.qa/00-landing-support.png', timeout: 30000 })
    await p.screenshot({ path: '.qa/00-landing-full.png', timeout: 30000, fullPage: true })
    console.log('Saved 00-landing-site.png, founder, support & full')
    await c.close()
  }

  // 1b. Fresh first-time play.html onboarding setup (no skip button, Medium default!)
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    const p = await c.newPage()
    p.on('console', (m) => { if (m.type() === 'error') errors.push('SETUP: ' + m.text()) })
    await p.goto(URL + 'play.html', { waitUntil: 'domcontentloaded' })
    await p.waitForSelector('.setup-pro', { timeout: 60000 })
    await p.waitForTimeout(700)
    await p.screenshot({ path: '.qa/19-play-setup.png', timeout: 30000 })
    console.log('Saved 19-play-setup.png')
    await c.close()
  }

  // 2. Game Main Menu + Garage (capture crisp real thumbnails of all 3 cars!) + Settings + Modes + World Map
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
        density: 0.45,
        hour: 16.5,
        car: { model, paint: model === 1 ? '#e8e8e4' : '#8e897f', finish: 0, wheels: 0, rims: '#333333', leather: '#783c29', tint: 0.42, brakes: '#c71018', plate: 'AURÉVOLT', led: '#e2f7ff' },
        run: { valid: true, mode: 0, s, d, angle, time: 0, gate: 0, penalty: 0 },
      }
      localStorage.setItem('aurevolt-drive', JSON.stringify(obj))
      localStorage.setItem('aurevolt-drive-backup', JSON.stringify(obj))
    }, { s, d, angle, isMobile, model })
    return c
  }

  {
    const c = await makeCtx(22690, 1.85, 0)
    const p = await c.newPage()
    p.on('console', (m) => { if (m.type() === 'error') errors.push('PLAY: ' + m.text()) })
    p.on('pageerror', (e) => errors.push('PLAY PAGE: ' + e.message))
    await p.goto(URL + 'play.html', { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.classList.contains('live'), undefined, { timeout: 60000 })
    await p.waitForTimeout(3400)
    await p.screenshot({ path: '.qa/01-game-menu.png', timeout: 30000 })
    console.log('Saved 01-game-menu.png')

    // Settings (tabbed)
    await p.click('[data-act="settings"]')
    await p.waitForTimeout(500)
    await p.screenshot({ path: '.qa/12-settings.png', timeout: 30000 })
    await p.click('[data-act="back"]')

    // Garage thumbnails + screenshots
    await p.click('[data-act="garage"]')
    await p.waitForTimeout(2200)
    const clip = { x: 255, y: 120, width: 700, height: 420 }
    await p.screenshot({ path: '.qa/02-garage-montclair.png', timeout: 30000 })
    await p.screenshot({ path: 'public/thumbs/montclair.png', clip, timeout: 30000 })

    await p.click('[data-act="pickCar-1"]')
    await p.waitForTimeout(1800)
    await p.screenshot({ path: '.qa/11-garage-altis.png', timeout: 30000 })
    await p.screenshot({ path: 'public/thumbs/altis.png', clip, timeout: 30000 })

    await p.click('[data-act="pickCar-0"]')
    await p.waitForTimeout(1800)
    await p.screenshot({ path: '.qa/13-garage-veloce.png', timeout: 30000 })
    await p.screenshot({ path: 'public/thumbs/veloce.png', clip, timeout: 30000 })

    await p.click('[data-act="back"]')
    await p.waitForTimeout(400)
    await p.click('[data-act="map"]')
    await p.waitForTimeout(1000)
    await p.screenshot({ path: '.qa/03-world-map.png', timeout: 30000 })
    console.log('Saved Garage thumbs + 03-world-map.png')
    await c.close()
  }

  const shotAt = async (s, d, angle, out, isMobile = false, model = 2, camera = 0) => {
    const c = await browser.newContext({
      viewport: isMobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      hasTouch: isMobile,
      isMobile,
    })
    await c.addInitScript(({ s, d, angle, isMobile, model, camera }) => {
      const obj = {
        version: 2,
        setup: true,
        name: 'Sooban',
        quality: isMobile ? 2 : 6,
        camera,
        control: isMobile ? 1 : 0,
        shadows: !isMobile,
        traffic: true,
        density: 0.45,
        hour: 16.5,
        car: { model, paint: model === 1 ? '#e8e8e4' : '#8e897f', finish: 0, wheels: 0, rims: '#333333', leather: '#783c29', tint: 0.42, brakes: '#c71018', plate: 'AURÉVOLT', led: '#e2f7ff' },
        run: { valid: true, mode: 0, s, d, angle, time: 0, gate: 0, penalty: 0 },
      }
      localStorage.setItem('aurevolt-drive', JSON.stringify(obj))
      localStorage.setItem('aurevolt-drive-backup', JSON.stringify(obj))
    }, { s, d, angle, isMobile, model, camera })
    const p = await c.newPage()
    p.on('console', (m) => { if (m.type() === 'error') errors.push(out + ': ' + m.text()) })
    await p.goto(URL + 'play.html', { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.classList.contains('live'), undefined, { timeout: 60000 })
    await p.click('[data-act="continue"]')
    await p.waitForTimeout(2800)
    await p.screenshot({ path: out, timeout: 30000 })
    console.log('Saved', out)
    await c.close()
  }

  await shotAt(13220, 1.85, 0, '.qa/16-cockpit-montclair.png', false, 2, 2)
  await shotAt(13220, 1.85, 0, '.qa/17-cockpit-altis.png', false, 1, 2)
  await shotAt(13220, 1.85, 0, '.qa/18-cockpit-veloce.png', false, 0, 2)
  await shotAt(22690, 1.85, 0, '.qa/23-start-montclair.png', false, 2, 0)
  await shotAt(22690, 1.85, 0, '.qa/24-start-altis.png', false, 1, 0)
  await shotAt(22690, 1.85, 0, '.qa/25-start-veloce.png', false, 0, 0)
  await shotAt(23158, 2.35, 0, '.qa/20-toll-coast.png')
  await shotAt(23200, 2.35, 0, '.qa/26-toll-inside.png')
  await shotAt(22755, -3.5, -0.25, '.qa/21-fuel-coast.png')
  await shotAt(8480, 2.0, 0, '.qa/22-belvedere.png')
  await shotAt(1335, 68, 0.25, '.qa/15-camp-fixed.png')
  await shotAt(9535, 74, 0, '.qa/06-mountain-village.png')
  await shotAt(13080, -49.5, 0, '.qa/07-mobile-hud.png', true)

  await browser.close()
} finally {
  server.kill()
}
console.log('CONSOLE ERRORS:', errors.length, errors)
