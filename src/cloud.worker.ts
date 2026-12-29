/// <reference types="@webgpu/types" />
// A tileable cellular volume. Submit one finite compute job and return the bytes to WebGL.
const shader = `
@group(0) @binding(0) var<storage,read_write> field:array<f32>;
fn feature(p:vec3f,period:f32)->vec3f{
 let v=p-period*floor(p/period);
 return fract(sin(vec3f(dot(v,vec3f(17.,59.,41.)),dot(v,vec3f(53.,13.,29.)),dot(v,vec3f(11.,83.,37.))))*13758.543);
}
fn worley(p:vec3f,period:f32)->f32{
 let q=p*period;
 let cell=floor(q);
 var best=2.;
 for(var x=-1;x<=1;x++){for(var y=-1;y<=1;y++){for(var z=-1;z<=1;z++){
 let b=cell+vec3f(f32(x),f32(y),f32(z));
 let d=b+feature(b,period)-q;
 best=min(best,dot(d,d));
 }}}
 return 1.-sqrt(best);
}
@compute @workgroup_size(4,4,4) fn main(@builtin(global_invocation_id) id:vec3u){
 let p=vec3f(id)/48.;
 field[id.z*2304u+id.y*48u+id.x]=clamp(.64*worley(p,4.)+.25*worley(p,8.)+.11*worley(p,16.),0.,1.);
}`
async function generate() {
  if (!navigator.gpu) return null
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' })
  if (!adapter || adapter.info?.isFallbackAdapter) return null
  const device = await adapter.requestDevice()
  try {
    const size = 48 ** 3 * 4
    const target = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
    const read = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module: device.createShaderModule({ code: shader }), entryPoint: 'main' },
    })
    const bind = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: target } }],
    })
    const enc = device.createCommandEncoder(),
      pass = enc.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, bind)
    pass.dispatchWorkgroups(12, 12, 12)
    pass.end()
    enc.copyBufferToBuffer(target, 0, read, 0, size)
    device.queue.submit([enc.finish()])
    await read.mapAsync(GPUMapMode.READ)
    const data = Uint8Array.from(new Float32Array(read.getMappedRange()), (n) => 255 * n)
    read.unmap()
    return data
  } finally {
    device.destroy()
  }
}
function cpu() {
  const n = 32,
    out = new Uint8Array(n ** 3),
    random = (v: number) => {
      const x = Math.sin(36.694 * v) * 4933
      return x - Math.floor(x)
    }
  for (let i = 0; i < n ** 3; i++) {
    const px = (i % 32) / 8,
      py = (Math.floor(i / 32) % 32) / 8,
      pz = Math.floor(i / 1024) / 8
    let best = 2
    for (let x = Math.floor(px) - 1; x <= Math.floor(px) + 1; x++)
      for (let y = Math.floor(py) - 1; y <= Math.floor(py) + 1; y++)
        for (let z = Math.floor(pz) - 1; z <= Math.floor(pz) + 1; z++) {
          const idx = (x & 3) + 4 * (y & 3) + 16 * (z & 3)
          best = Math.min(
            best,
            (x + random(idx) - px) ** 2 +
              (y + random(72 + idx) - py) ** 2 +
              (z + random(155 + idx) - pz) ** 2,
          )
        }
    out[i] = 255 * Math.max(0, 1 - Math.sqrt(best))
  }
  return out
}
generate()
  .catch(() => null)
  .then((result) => {
    const cells = result ?? cpu()
    self.postMessage({ cells, size: result ? 48 : 32, gpu: !!result }, { transfer: [cells.buffer] })
  })
