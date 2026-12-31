import { enterGame } from './enter.mjs'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { road } from '../src/route.ts'
import { heightAt } from '../src/ground.ts'
import assert from 'node:assert/strict'
mkdirSync('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--enable-webgl'],
})
const errors = []
try {
  for (const spec of process.argv.slice(2)) {
    const [name, at, offset, model, view, mob, turn, drive] = spec.split(':')
    const mobile = +mob === 1,
      s = +at,
      d = +offset
    const p = await browser.newPage({
      viewport: mobile ? { width: 844, height: 390 } : { width: 1250, height: 700 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.addInitScript(
      (state) => {
        localStorage.setItem('av-share-v2','no')
        localStorage.setItem('aurevolt-drive', JSON.stringify(state))
        window.framesQA = []
        let calls = 0,
          tri = 0,
          last = 0
        for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
          const orig = WebGL2RenderingContext.prototype[fn]
          WebGL2RenderingContext.prototype[fn] = function (...args) {
            calls++
            tri +=
              (args[0] === 4 ? args[fn.includes('Arrays') ? 2 : 1] / 3 : 0) *
              (fn.includes('Instanced') ? args.at(-1) : 1)
            return orig.apply(this, args)
          }
        }
        function measure(t) {
          if (calls) {
            window.framesQA.push([calls, Math.floor(tri), Math.round(t - last)])
            last = t
            calls = tri = 0
          }
          requestAnimationFrame(measure)
        }
        requestAnimationFrame(measure)
      },
      {
        version: 2, name: 'QA Alpine',
        geography: 3,
        setup: true,
        quality: mobile ? 2 : 6,
        shadows: true,
        traffic: true,
        density: 0.4,
        control: mobile ? 1 : 0,
        camera: +view || 0,
        hour: 16,
        car: { model: +model, paint: '#9ea7a6' },
        run: { valid: true, mode: 0, s, d, angle: +turn || 0, gate: 0, time: 1, penalty: 0 },
      },
    )
    const started=Date.now()
    await p.goto(process.env.TEST_URL || 'http://127.0.0.1:4896/')
    await enterGame(p)
    await p.waitForFunction(() => document.body.classList.contains('live'), null, { timeout: 65000 })
    await p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 45000 })
    console.log(name,'entry to ready (ms)',Date.now()-started)
    await p.waitForTimeout(1300)
    if (view === 'menu' || view === 'garage')
      await p.screenshot({ path: '.qa/' + name + '-home.jpg', quality: 91 })
    if (view !== 'menu') {
      await p
        .locator('[data-act="' + (view === 'garage' ? 'garage' : 'continue') + '"]')
        .first()
        .click({ timeout: 45000 })
      await p.waitForTimeout(mobile ? 2600 : 3300)
      if(view!=='garage'){
        await p.locator('.hud').waitFor({state:'visible',timeout:9000})
      }
      if (+drive) {
        await p.evaluate(()=>{window.framesQA.length=0})
        await p.keyboard.down('w')
        await p.waitForTimeout(+drive)
        await p.keyboard.up('w')
        const frames=await p.evaluate(()=>window.framesQA)
        console.log(name,'JS heap MiB and game canvas',await p.evaluate(()=>[
          Math.round((performance.memory?.usedJSHeapSize||0)/1048576),
          document.querySelector('#scene').width,document.querySelector('#scene').height
        ]))
        const times=frames.map(f=>f[2]).sort((a,b)=>a-b)
        const mean=(i)=>Math.round(frames.reduce((v,a)=>v+a[i],0)/frames.length)
        console.log(name,'moving frames / median ms / p95 ms / max ms / mean draws / mean triangles',frames.length,times[Math.floor(times.length*.5)],times[Math.floor(times.length*.95)],times.at(-1),mean(0),mean(1))
        assert.ok(Number(await p.locator('#speed').textContent())>0,'Vehicle did not move')
        console.log(name,'speed',await p.locator('#speed').textContent(),await p.locator('#region').textContent())
      }
    }
    await p.screenshot({ path: '.qa/' + name + '.jpg', quality: 93, timeout: 45000 })
    console.log(
      name,
      JSON.stringify(await p.evaluate(() => window.framesQA.slice(-4))),
      road(s, d).y.toFixed(2),
      heightAt(s, d).toFixed(2),
    )
    if (errors.length) console.log(errors.slice(-2).join(' ').slice(0, 400))
    await p.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
