import { buildTerrain } from './terrain'
import { buildSection } from './land'
self.onmessage = ({ data }) => {
  if (data.tile) {
    const tile = buildTerrain(data.i, data.j)
    self.postMessage(
      { tile, version: data.version },
      {
        transfer: [
          tile.positions.buffer,
          tile.normals.buffer,
          tile.colors.buffer,
          tile.indices.buffer,
          tile.grove.buffer,
        ],
      },
    )
    return
  }
  const result = buildSection(data.id, data.detail, data.density)
  const transfer = Object.values(result.parts).flatMap((p) => [
    p.positions.buffer,
    p.uvs.buffer,
    p.indices.buffer,
    p.colors.buffer,
  ])
  self.postMessage({ ...result, version: data.version }, { transfer })
}
