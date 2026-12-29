import { test } from 'node:test'
import assert from 'node:assert/strict'
import { road, width, spur, length } from '../src/route'
import { spacing, tileSize, terrainHeight, buildTerrain } from '../src/terrain'

test('terrain triangle heights remain under the entire road and viaduct spur', () => {
  const samples = new Map<string, number>()
  const ground = (a: number, b: number) => {
    const key = a + ',' + b
    if (!samples.has(key)) samples.set(key, terrainHeight(a * spacing, b * spacing))
    return samples.get(key)!
  }
  for (let s = -50; s < length + 50; s++) {
    const w = width(s),
      b = spur(s)
    for (const d of [-w, -w * 0.5, 0, w * 0.5, w, ...(b ? [b - 3.75, b, b + 3.75] : [])]) {
      const { x, y, z } = road(s, d)
      const i = Math.floor(x / spacing),
        j = Math.floor(z / spacing),
        u = x / spacing - i,
        v = z / spacing - j
      const h =
        u + v < 1
          ? ground(i, j) * (1 - u - v) + ground(i + 1, j) * u + ground(i, j + 1) * v
          : ground(i + 1, j + 1) * (u + v - 1) + ground(i + 1, j) * (1 - v) + ground(i, j + 1) * (1 - u)
      assert.ok(h < y - 0.015, 'terrain at ' + s + 'm, ' + d + ' lateral exceeds road by ' + (h - y))
    }
  }
})
test('streamed tiles share positions and normals precisely at Eagle Bend', () => {
  const p = road(2257)
  const x = Math.floor(p.x / tileSize),
    z = Math.floor(p.z / tileSize)
  const a = buildTerrain(x, z),
    b = buildTerrain(x + 1, z),
    c = buildTerrain(x, z + 1)
  const n = tileSize / spacing,
    row = n + 1
  for (const name of ['positions', 'normals', 'colors'] as const) {
    const point = (tile: typeof a, i: number, j: number) =>
      tile[name].slice((j * row + i) * 3, (j * row + i) * 3 + 3)
    for (let k = 0; k <= n; k++) {
      assert.deepEqual(point(a, n, k), point(b, 0, k))
      assert.deepEqual(point(a, k, n), point(c, k, 0))
    }
  }
  assert.equal(a.indices.length, n * n * 6)
  assert.ok(a.normals.every(Number.isFinite))
})
