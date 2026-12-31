import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

mkdirSync('.qa/playtest', { recursive: true })
const PORT = 4911
const URL = `http://127.0.0.1:${PORT}/`

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true,
})

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(URL); if (r.ok) return } catch {}
    await new Promise((r) => setTimeout(r, 200))
  }
  throw Error('Preview server did not start')
}

const issues = []
const consoleErrors = []

try {
  await waitReady()
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--enable-webgl'],
  })

  // 1. Desktop full player journey: Landing -> Enter Experience -> Onboarding -> Menu -> Garage Customize -> Settings -> Map SET ROUTE -> ACTUALLY DRIVE!
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  await ctx.addInitScript(()=>localStorage.setItem('av-share-v2','no'))
  const p = await ctx.newPage()
  p.on('pageerror', (e) => consoleErrors.push('PAGEERROR: ' + e.message))
  p.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('ERR_NAME_NOT_RESOLVED')) {
      consoleErrors.push('CONSOLE: ' + m.text())
    }
  })

  // A. Landing page -> click ENTER EXPERIENCE
  await p.goto(URL, { waitUntil: 'networkidle' })
  const hasHScroll = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  if (hasHScroll) issues.push('LANDING: horizontal overflow detected on desktop')
  await p.click('a.tx-btn-primary, a[href="./play.html"]')
  await p.waitForSelector('.setup-pro', { timeout: 60000 })
  await p.waitForTimeout(500)

  // B. Onboarding: fill name, verify Defender default & Medium default, enter!
  const defaultQuality = await p.inputValue('select[data-field="quality"]')
  console.log('Onboarding default quality:', defaultQuality)
  if (defaultQuality !== '6') issues.push('SETUP: expected quality=6 (Medium), got ' + defaultQuality)
  await p.fill('input[data-field="name"]', 'SoobanPlaytest')
  await p.click('[data-act="go"]')
  await p.waitForTimeout(3200)
  await p.screenshot({ path: '.qa/playtest/01-after-onboarding-menu.png', timeout: 30000 })

  // C. Settings tabs check (verify Racing Red active tab + switch tabs)
  await p.click('[data-act="settings"]')
  await p.waitForTimeout(500)
  await p.screenshot({ path: '.qa/playtest/02-settings-gfx-red.png', timeout: 30000 })
  await p.click('[data-act="stab-audio"]')
  await p.waitForTimeout(350)
  await p.screenshot({ path: '.qa/playtest/03-settings-audio.png', timeout: 30000 })
  await p.click('[data-act="back"]')
  await p.waitForTimeout(350)

  // D. Garage + Customize + Racing Red tabs + Emerald/Lime active card!
  await p.click('[data-act="garage"]')
  await p.waitForTimeout(1800)
  await p.screenshot({ path: '.qa/playtest/04-garage-red-lime.png', timeout: 30000 })
  await p.click('[data-act="gcustom"]')
  await p.waitForTimeout(600)
  await p.screenshot({ path: '.qa/playtest/05-garage-customize.png', timeout: 30000 })
  await p.click('[data-act="paint-#065444"]') // Racing green!
  await p.waitForTimeout(500)
  await p.screenshot({ path: '.qa/playtest/06-defender-racing-green.png', timeout: 30000 })
  await p.click('[data-act="gcustom"]') // Close custom drawer
  await p.waitForTimeout(300)
  await p.click('[data-act="drive"]')
  await p.waitForTimeout(1800)

  // E. Open World Map -> click Set Route in preview card -> back to driving!
  await p.keyboard.press('KeyM')
  await p.waitForTimeout(800)
  await p.screenshot({ path: '.qa/playtest/07-map-before-route.png', timeout: 30000 })
  const setRouteBtn = p.locator('.map-preview-card button')
  if (await setRouteBtn.isVisible()) {
    await setRouteBtn.click()
    await p.waitForTimeout(600)
    await p.screenshot({ path: '.qa/playtest/08-map-with-route.png', timeout: 30000 })
  } else {
    issues.push('MAP: Preview card Set Route button missing')
  }
  await p.keyboard.press('Escape')
  await p.waitForTimeout(400)
  // If map didn't close via Escape, click Back
  if (await p.locator('.map-panel').isVisible()) await p.click('[data-act="back"]')
  await p.waitForTimeout(500)

  // F. ACTUALLY DRIVE with KeyW held + gentle KeyA/KeyD + check real speed & FPS!
  const speed0 = await p.locator('#speed').textContent()
  await p.keyboard.down('KeyW')
  await p.waitForTimeout(2600)
  const speed1 = await p.locator('#speed').textContent()
  const region1 = await p.locator('#region').textContent()
  await p.screenshot({ path: '.qa/playtest/09-driving-live.png', timeout: 30000 })
  await p.waitForTimeout(1800)
  const speed2 = await p.locator('#speed').textContent()
  await p.keyboard.press('KeyC') // Switch camera
  await p.waitForTimeout(500)
  await p.keyboard.up('KeyW')
  await p.screenshot({ path: '.qa/playtest/10-driving-cam2.png', timeout: 30000 })
  console.log('Drive telemetry:', { speed0, speed1, speed2, region1 })
  if (Number(speed2) < 10) issues.push(`DRIVE: Defender did not accelerate properly (speed=${speed2})`)

  // Pause check
  await p.keyboard.press('KeyP')
  await p.waitForTimeout(400)
  await p.screenshot({ path: '.qa/playtest/11-pause-menu.png', timeout: 30000 })
  await ctx.close()

  // 2. Mobile Portrait Landing Page overflow & layout check (390x844)
  {
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const mp = await mctx.newPage()
    await mp.goto(URL, { waitUntil: 'networkidle' })
    await mp.waitForTimeout(500)
    const mOverflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    if (mOverflow) issues.push('MOBILE LANDING (390x844): horizontal overflow detected!')
    await mp.screenshot({ path: '.qa/playtest/12-mobile-landing.png', timeout: 30000 })
    await mctx.close()
  }

  // 3. Mobile Landscape Gameplay HUD check (844x390)
  {
    const lctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
    await lctx.addInitScript(() => {
      const obj = { version: 2, setup: true, name: 'MobileUser', quality: 2, control: 1, shadows: false, traffic: true, density: 0.4, hour: 16.5, car: { model: 2, paint: '#065444', finish: 0, wheels: 0, rims: '#333333', leather: '#783c29', tint: 0.42, brakes: '#c71018', plate: 'AURÉVOLT', led: '#e2f7ff' }, run: { valid: true, mode: 0, s: 22690, d: 1.85, angle: 0, time: 0, gate: 0, penalty: 0 } }
      localStorage.setItem('aurevolt-drive', JSON.stringify(obj))
    })
    await lctx.addInitScript(()=>localStorage.setItem('av-share-v2','no'))
    const lp = await lctx.newPage()
    await lp.goto(URL + 'play.html', { waitUntil: 'domcontentloaded' })
    await lp.waitForFunction(() => document.body.classList.contains('live'), undefined, { timeout: 60000 })
    await lp.click('[data-act="continue"]')
    await lp.waitForTimeout(2400)
    await lp.screenshot({ path: '.qa/playtest/13-mobile-landscape-drive.png', timeout: 30000 })
    await lctx.close()
  }

  await browser.close()
} finally {
  server.kill()
}

console.log('ISSUES FOUND:', issues.length, issues)
console.log('REAL CONSOLE/PAGE ERRORS:', consoleErrors.length, consoleErrors)
