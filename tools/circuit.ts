// Run the actual vehicle controller for a full repeat of the highway.
import { Vehicle } from '../src/vehicle'
import { clamp, road, length, tunnel, width, bridge } from '../src/route'
import { Obstacles } from '../src/ground'
import { size, buildSection } from '../src/land'
import assert from 'node:assert/strict'

const car = new Vehicle(),
  obstacles = new Obstacles()
car.reset(0, 1.84)
const options = {
  car: { model: Number(process.argv[2] ?? 2) },
  run: { mode: 0 },
  steering: 1,
  smoothing: 9,
  abs: true,
  tc: true,
  esc: true,
  manual: false,
}
let section = -2,
  peak = 0,
  contacts = 0
for (let tick = 0; tick < 800000 && car.s < length; tick++) {
  const id = Math.floor(car.s / size)
  if (id !== section) {
    if (section === -2) obstacles.add(0, buildSection(0, true, 0.55).props)
    obstacles.add(id + 1, buildSection(id + 1, true, 0.55).props)
    obstacles.remove(id - 2)
    section = id
    if (id % 25 === 0) console.log('Station', Math.round(car.s), 'm', Math.round(100 * car.fuel) + '%')
  }
  const ahead = road(car.s + 7.5, 1.84)
  const a = Math.atan2(ahead.x - car.x, car.z - ahead.z) - car.heading
  const steer = clamp(Math.atan2(Math.sin(a), Math.cos(a)) * 2.75, -1, 1)
  const bend = Math.abs(road(car.s + 27).a - car.heading)
  const target = clamp(15 - 23 * bend, 6, 15)
  const input = {
    gas: clamp((target - car.speed) * 0.54),
    brake: clamp((car.speed - target) * 0.46),
    steer,
    reverse: false,
    hand: false,
    boost: false,
  }
  if (car.step(1 / 120, input, options, 0, 0, obstacles)) contacts++
  peak = Math.max(peak, Math.abs(car.d))
  if (Math.abs(car.d) > width(car.s) + (bridge(car.s) || tunnel(car.s) ? 0 : 1)) {
    throw new Error('Lane departed ' + car.s + ' offset ' + car.d)
  }
  if (tick > 900 && car.speed < 0.03) throw new Error('Blocked ' + car.s + ' offset ' + car.d)
}
console.log('Final distance', car.s, 'contacts', contacts, 'peak lateral', peak)
assert.ok(car.s >= length)
assert.equal(contacts, 0)
