import { buildSection } from './land'
self.onmessage = ({ data }) => {
  const result = buildSection(data.id, data.detail, data.density)
  const transfer = Object.values(result.parts).flatMap((p) => [
    p.positions.buffer,
    p.uvs.buffer,
    p.indices.buffer,
    p.colors.buffer,
  ])
  self.postMessage({ ...result, version: data.version }, { transfer })
}
