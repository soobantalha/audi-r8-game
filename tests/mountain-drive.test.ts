import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MOUNTAIN_BRANCHES, sampleBranchSD, GAS_STATIONS } from '../src/mountainNet'
import { branchGrade } from '../src/grading'
import { buildSection, size } from '../src/land'
import { fixedBarrier, heightAt, Obstacles } from '../src/ground'
import { ramp, trail, sandRoute } from '../src/network'
import { terrainHeight } from '../src/terrain'
import { road, clamp } from '../src/route'
import { Vehicle } from '../src/vehicle'
const opts = {
  run: { mode: 0 },
  car: { model: 2 },
  steering: 1,
  smoothing: 9,
  abs: true,
  tc: true,
  esc: true,
  manual: false,
}
test('Each climbing lane has terrain under its centre, consistent contacts and no invisible barriers', () => {
  for (const b of MOUNTAIN_BRANCHES)
    for (let i = 0; i <= 700; i++) {
      const { s, d, dy } = sampleBranchSD(b, i / 700)
      const point = road(s, d),
        surface = branchGrade(s, d, dy)
      const gap = surface - terrainHeight(point.x, point.z)
      assert.ok(gap >= -0.04 && gap < 0.45, b.id + ' floor ' + s + ' ' + gap)
      assert.ok(Math.abs(heightAt(s, d) - surface) < 0.14, b.id + ' wheel height ' + s)
      assert.ok(!fixedBarrier(s, d, d - 0.03) && !fixedBarrier(s, d, d + 0.03), b.id + ' blocked ' + s)
    }
})
test('Bypass, trail and beach road edges sit on the terrain', () => {
  for (const path of [ramp, trail, sandRoute])
    for (let s = 0; s < 32000; s++) {
      const d = path(s)
      if (!d) continue
      for (const offset of [-2, 0, 2]) {
        const p = road(s, d + offset)
        const gap = p.y - terrainHeight(p.x, p.z)
        assert.ok(gap > 0 && gap < 0.5, path.name + ' at ' + s + ' gap ' + gap)
      }
    }
})
test('Leave the asphalt, cross grass and return without hitting a hidden guardrail', () => {
  for (const s of [6060, 28125, 30100]) {
    const v = new Vehicle(),
      block = new Obstacles()
    const id = Math.floor(s / size)
    block.add(id, buildSection(id, true, 0.72).props)
    for (const dir of [-1, 1]) {
      v.reset(s, dir === 1 ? 1.85 : 30, (dir * Math.PI) / 2)
      let contact = false
      for (let i = 0; i < 1300 && (dir === 1 ? v.d < 28 : v.d > 2.8); i++) {
        const hit = v.step(
          1 / 120,
          { gas: v.speed < 5 ? 1 : 0, brake: 0, reverse: false, hand: false, steer: 0, boost: false },
          opts,
          0,
          0,
          block,
        )
        contact ||= hit
      }
      assert.ok(!contact && (dir === 1 ? v.d >= 28 : v.d <= 2.8), 'meadow ' + s + ' stopped at ' + v.d)
    }
  }
})
test('Both main lanes clear solid props over one 32 km circuit', () => {
  const blocks = new Obstacles()
  const missed = new Set<number>()
  for (let id = 0; id < 32000 / size; id++) {
    blocks.add(id, buildSection(id, true, 0.72).props)
    for (let s = id * size; s < (id + 1) * size; s++)
      for (const d of [-1.84, 1.84]) {
        const p = road(s, d)
        if (blocks.penetration(p.x, p.y, p.z, p.a, true) > 0) missed.add(id)
      }
    blocks.remove(id)
  }
  assert.deepEqual([...missed], [])
})
for (const b of MOUNTAIN_BRANCHES)
  test('Drive the full ' + b.name + ' in the Montclair', () => {
    const path = Array.from({ length: 801 }, (_, i) => {
      const { s, d } = sampleBranchSD(b, i / 800)
      return { ...road(s, d), s, d }
    })
    const obs = new Obstacles(),
      car = new Vehicle()
    const ids = new Set(path.map((p) => Math.floor(p.s / size)))
    for (const id of ids) obs.add(id, buildSection(id, true, 0.72).props)
    const p = path[0],
      q = path[5]
    car.reset(p.s, p.d, Math.atan2(q.x - p.x, p.z - q.z) - p.a)
    let j = 0,
      hits = 0
    for (let tick = 0; tick < 40000 && j < 800; tick++) {
      const dist = (i: number) => Math.hypot(path[i].x - car.x, path[i].z - car.z)
      while (j < 800 && dist(j + 1) <= dist(j)) j++
      let k = j
      while (k < 800 && dist(k) < 4.8) k++
      if (dist(j) > 3.25) break
      const goal = path[k],
        delta = Math.atan2(goal.x - car.x, car.z - goal.z) - car.heading
      const steer = clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) * 2.25, -1, 1)
      const v = Math.abs(steer) > 0.48 ? 3.9 : 6.6
      if (
        car.step(
          1 / 120,
          {
            gas: clamp((v - car.speed) * 0.8),
            brake: clamp((car.speed - v) * 0.6),
            reverse: false,
            hand: false,
            steer,
            boost: false,
          },
          opts,
          0,
          0,
          obs,
        )
      )
        hits++
    }
    assert.ok(
      j >= 798 && hits === 0,
      b.id + ' progress ' + j + '/800 at ' + car.s + ', ' + car.d + ' hits ' + hits,
    )
  })
test('Refuel at the roadside pumps while stopped', () => {
  const car = new Vehicle()
  car.reset(GAS_STATIONS[0].s, -19.8)
  car.fuel = 0.5
  for (let i = 0; i < 120; i++)
    car.step(1 / 120, { gas: 0, brake: 1, hand: false, steer: 0, boost: false, reverse: false }, opts, 0, 0)
  assert.ok(car.refueling && car.fuel > 0.7)
})
