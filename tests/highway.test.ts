import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CAMERAS, SIGNALS, TOLL, limitAt, signalPhase, speedSigns } from '../src/highway'
import { region, tunnel, bridge, local, width } from '../src/route'
import { district } from '../src/places'
import { buildSection, size } from '../src/land'

test('posted limits follow the route zones and every sign sits on a transition', () => {
  assert.equal(limitAt(TOLL), 30)
  assert.equal(limitAt(TOLL - 129), 60)
  assert.equal(limitAt(TOLL + 129), 60)
  assert.equal(limitAt(6400), 50)
  assert.equal(limitAt(18500), 90)
  assert.equal(limitAt(3310), 60)
  assert.equal(limitAt(300), 80)
  assert.ok(speedSigns.length >= 10)
  for (const sign of speedSigns) {
    assert.ok(sign.s >= 0 && sign.s < 32000)
    assert.equal(limitAt(sign.s), sign.limit, 'sign at ' + sign.s)
    assert.notEqual(limitAt(sign.s - 20), sign.limit, 'transition at ' + sign.s)
  }
  assert.ok(speedSigns.some((s) => s.limit === 50))
  assert.ok(speedSigns.some((s) => s.limit === 90))
})

test('toll plaza, cameras and signals sit on open road', () => {
  assert.ok(!tunnel(TOLL) && !bridge(TOLL))
  assert.ok(!district(TOLL))
  assert.equal(region(TOLL)[1], 'Péage de la Rivière')
  for (const cam of CAMERAS) assert.ok(!tunnel(cam) && cam >= 0 && cam < 32000)
  assert.equal(new Set(SIGNALS).size, SIGNALS.length)
  for (const s of SIGNALS) {
    assert.ok(s >= 0 && s < 32000)
    assert.ok(width(s) > 3)
  }
})

test('signal phases cycle through red, amber and green', () => {
  const states = new Set<number>()
  for (let t = 0; t < 40; t += 0.25) {
    const state = signalPhase(0, t)
    assert.ok([0, 1, 2].includes(state))
    states.add(state)
  }
  assert.deepEqual([...states].sort(), [0, 1, 2])
})

test('toll section builds lane markings and speed signs with finite geometry', () => {
  const section = buildSection(Math.floor(TOLL / size), true, 0.22)
  assert.ok(section.props.stripe?.length)
  assert.ok(section.props.rubber?.length)
  for (const rows of Object.values(section.props))
    for (const row of rows) for (const n of row.slice(0, 3)) assert.ok(Number.isFinite(n))
  assert.ok(local(TOLL) > 0)
})

test('speed limit signs and camera masts appear in their road sections', () => {
  const limits = ['limit50', 'limit60', 'limit70', 'limit80', 'limit90']
  let foundSign = false
  for (const sign of speedSigns.slice(0, 4)) {
    const section = buildSection(Math.floor(sign.s / size), true, 0.22)
    assert.ok(limits.some((k) => section.props[k]?.length), 'sign at ' + sign.s)
    foundSign = true
  }
  assert.ok(foundSign)
  const cam = buildSection(Math.floor(CAMERAS[0] / size), true, 0.22)
  assert.ok((cam.props.iron?.length ?? 0) >= 2)
})
