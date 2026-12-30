import test from 'node:test'
import assert from 'node:assert/strict'
import { lane, entries, overlooks, bay, bearing, parkingScore, districts, smooth } from '../src/places'
import { road, clamp, corridor, project } from '../src/route'
import { Vehicle } from '../src/vehicle'
import { terrainHeight } from '../src/terrain'
import { buildSection, size } from '../src/land'
const controls = { abs: true, tc: true, esc: true, steering: 1, smoothing: 9, manual: false }
function follow(car: Vehicle, s: number, d: number, speed: number) {
  const q = road(s, d)
  const delta = Math.atan2(q.x - car.x, car.z - q.z) - car.heading
  const steer = clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) * 2.65, -1, 1)
  const gas = car.speed < speed ? 0.36 : 0,
    brake = car.speed > speed + 0.31 ? 0.55 : 0
  return car.step(
    1 / 60,
    { steer, gas, brake, reverse: false, boost: false, hand: speed === 0 },
    controls,
    0,
    0,
  )
}
test('each village branches from and rejoins the main route under steering and throttle', () => {
  for (const [mid, name] of districts) {
    const car = new Vehicle()
    car.reset(mid - 565, 0)
    let hits = 0
    for (let i = 0; i < 60 * 202 && car.s < mid + 566; i++) {
      const s = car.s + 5.2
      if (follow(car, s, lane(s), 7.6)) hits++
      assert.ok(Math.abs(car.d - lane(car.s)) < 2.8, name + ' at ' + car.s)
    }
    assert.ok(car.s >= mid + 566, name)
    assert.equal(hits, 0, name + ' barrier contacts')
  }
})
test('every mapped property has a physical marked bay, a reachable approach and an open stop', () => {
  for (const [i, [s, name]] of entries.entries()) {
    const piece = buildSection(Math.floor(s / size), true, 0.45)
    assert.ok(piece.props['sign' + i], name)
    assert.ok(piece.parts.parkingLot, name)
    for (const mesh of Object.values(piece.parts)) {
      assert.ok(mesh.positions.every(Number.isFinite))
      assert.ok(mesh.indices.every((n) => 3 * n < mesh.positions.length))
    }
    const car = new Vehicle()
    car.reset(s - 31, lane(s - 31), bearing(s - 31))
    let hits = 0
    for (let j = 0; j < 60 * 21; j++) {
      const rem = s - car.s,
        aim = car.s + 3.6
      const d = lane(aim) - 7.6 * smooth((aim - s + 22) / 18)
      const speed = rem < 0.39 ? 0 : Math.min(4.6, Math.sqrt(Math.max(0, 5 * rem)))
      if (follow(car, aim, d, speed)) hits++
      if (speed === 0 && Math.abs(car.speed) < 0.1) break
    }
    const score = parkingScore(car.s, car.d, car.heading - road(car.s).a)
    assert.ok(
      score >= 65 && Math.abs(car.speed) < 0.32,
      name + ' scored ' + score + ' at ' + car.s + ' offset ' + (car.d - bay(s)),
    )
    assert.equal(hits, 0, name)
  }
})
test('the village driving surface and all parking bays stay above the terrain', () => {
  for (const [center, name] of districts)
    for (let s = center - 560; s <= center + 560; s += 2) {
      const [left, right] = corridor(s, lane(s))
      for (const d of [left, lane(s), right]) {
        const p = road(s, d),
          r = project(p.x, p.z, s)
        assert.ok(Math.abs(r.s - s) < 0.1 && Math.abs(r.d - d) < 0.02, name + ' frame at ' + s)
        assert.ok(terrainHeight(p.x, p.z) < p.y + 0.04, name + ' surface at ' + s)
      }
    }
})

test('waterfront parking can be entered and exited through a break in the rail', () => {
  for (const [s, name] of overlooks) {
    const car = new Vehicle()
    car.reset(s - 38, 2)
    let hits = 0,
      inside = false
    for (let j = 0; j < 60 * 22 && car.s < s + 39; j++) {
      const aim = car.s + 4.4
      const d = 2 + 6.6 * smooth((29 - Math.abs(s - aim)) / 21)
      if (follow(car, aim, d, 5.1)) hits++
      if (Math.abs(s - car.s) < 2 && car.d > 8) inside = true
    }
    assert.ok(inside && car.s >= s + 39, name)
    assert.equal(hits, 0, name)
    const scene = buildSection(Math.floor(s / size), true, 0.4)
    assert.ok(scene.parts.parkingLot && scene.props.parking, name)
  }
})
