import test from 'node:test'
import assert from 'node:assert/strict'
import { MOUNTAIN_BRANCHES, MOUNTAIN_POIS, VILLAGE_HOUSES, GAS_STATIONS, hasMountainExit, queryMountainSD, sampleBranchSD, tollBulge, gasForecourt } from '../src/mountainNet'
import { Vehicle, SPECS } from '../src/vehicle'
import { surfaceAt } from '../src/ground'
import { existsSync } from 'node:fs'

test('overpass GLB removed and new downloaded GLBs exist in public/', () => {
  assert.equal(existsSync('public/highway-city.glb'), false)
  assert.equal(existsSync('public/highway-mobile.glb'), false)
  assert.equal(existsSync('public/car/defender.glb'), true)
  assert.equal(existsSync('public/car/defender-mobile.glb'), true)
  assert.equal(existsSync('public/models/toll_plaza.glb'), true)
  assert.equal(existsSync('public/models/gas_station.glb'), true)
})

test('mountain road network provides left/right branches, village plateau, and guardrail openings', () => {
  assert.ok(MOUNTAIN_BRANCHES.length >= 8)
  assert.ok(MOUNTAIN_POIS.some((p) => p.kind === 'Village'))
  assert.ok(VILLAGE_HOUSES.length >= 6)
  assert.ok(GAS_STATIONS.length >= 3)
  assert.ok(hasMountainExit(5780, -1), 'Hameau des Cimes left exit open')
  assert.ok(hasMountainExit(1090, 1), 'Lake & Camp right exit open')
  assert.ok(tollBulge(13640) > 0.99, 'Toll plaza widened')
  assert.ok(gasForecourt(13290) > 0.99, 'Flagship gas station pad carved')
  const villageHit = queryMountainSD(6320, -146, 12)
  assert.ok(villageHit && villageHit.dy > 40, 'Mountain-top village elevated ~42m above highway')
  const mud = MOUNTAIN_BRANCHES.find((b) => b.id === 'river-mud-track')!
  const mid = sampleBranchSD(mud, 0.5)
  assert.equal(surfaceAt(mid.s, mid.d), 'mud')
})

test('Land Rover Defender 130 accelerates smoothly and outperforms R8 on mud/off-road', () => {
  assert.equal(SPECS.length, 3)
  const opts = (m: number) => ({ car: { model: m }, run: { mode: 0 }, abs: true, tc: true, esc: true, steering: 1, smoothing: 9, manual: false })
  const gas = { gas: 1, brake: 0, reverse: false, hand: false, steer: 0, boost: false }
  const def = new Vehicle()
  def.reset(6320, -146)
  for (let i = 0; i < 360; i++) def.step(1 / 120, gas, opts(2), 0, 0)
  assert.ok(def.speed > 10, 'Defender accelerates smoothly: ' + def.speed)
  assert.ok(Math.abs(def.spin * SPECS[2].wheel + def.travel) < 0.35, 'Defender wheel spin matches travel')
  assert.ok(SPECS[2].offroadBonus > SPECS[1].offroadBonus && SPECS[1].offroadBonus > SPECS[0].offroadBonus)
})
