import { BufferGeometry,BufferAttribute } from 'three'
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
  // Compute normals before upload rather than blocking a driving frame.
  const transfer = Object.values(result.parts).flatMap((p) => {
    const geo=new BufferGeometry()
    geo.setAttribute('position',new BufferAttribute(p.positions,3))
    geo.setIndex(new BufferAttribute(p.indices,1))
    geo.computeVertexNormals()
    const normals=geo.getAttribute('normal').array as Float32Array
    Object.assign(p,{normals})
    return [p.positions.buffer,p.uvs.buffer,p.indices.buffer,p.colors.buffer,normals.buffer]
  })
  self.postMessage({ ...result, version: data.version }, { transfer })
}
