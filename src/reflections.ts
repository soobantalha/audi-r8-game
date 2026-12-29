import * as T from 'three'
import type { Car } from './car'

// Local, low-resolution radiance for the clearcoat and glass. The global HDR
// environment still provides the broad roughness response. Capture a single
// face per update to avoid rendering the entire world six times per frame.
export class RoadReflections {
  private target = new T.WebGLCubeRenderTarget(128, {
    minFilter: T.LinearFilter,
    generateMipmaps: false,
  })
  private camera = new T.CubeCamera(0.15, 1650, this.target)
  private face = 0
  private last = -100
  private amount = { value: 0 }
  private lastPosition = new T.Vector3(Infinity, 0, 0)
  constructor(private car: Car) {
    this.camera.coordinateSystem = T.WebGLCoordinateSystem
    this.camera.updateCoordinateSystem()
    for (const mat of [car.paint, car.glass]) {
      const glass = mat === car.glass
      mat.customProgramCacheKey = () => (glass ? 'glass-local' : 'paint-local')
      mat.onBeforeCompile = (s) => {
        s.uniforms.localRadiance = { value: this.target.texture }
        s.uniforms.reflectionAmount = this.amount
        s.fragmentShader =
          'uniform samplerCube localRadiance;uniform float reflectionAmount;\n' +
          s.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
          vec3 view=normalize(vViewPosition);
          vec3 ray=inverseTransformDirection(reflect(-view,normal),viewMatrix);
          vec3 localLight=textureCube(localRadiance,ray).rgb;
          float falloff=pow(1.-clamp(dot(normal,view),0.,1.),4.);
          float strength=reflectionAmount*(${glass ? '.23+.54*falloff' : '.078+.39*falloff'})*(1.-roughnessFactor);
          outgoingLight=mix(outgoingLight,localLight,strength);
          #include <opaque_fragment>
        `,
          )
      }
    }
  }
  update(renderer: T.WebGLRenderer, scene: T.Scene, time: number, enabled: boolean) {
    if (!enabled) {
      this.amount.value = 0
      this.face = 0
      this.lastPosition.x = Infinity
      return
    }
    const position = this.car.root.position
    if (this.lastPosition.distanceToSquared(position) > 60 * 60) {
      this.face = 0
      this.amount.value = 0
      this.last = -10
    }
    if (time - this.last < 0.044) return
    if (this.face === 0) {
      if (this.lastPosition.distanceToSquared(position) < 0.25 && time - this.last < 1.9) return
      this.lastPosition.copy(position)
      this.camera.position.copy(position).y += 1.05
      this.camera.updateMatrixWorld()
    }
    this.last = time
    const shadow = renderer.shadowMap.autoUpdate
    const old = renderer.getRenderTarget()
    this.car.root.visible = false
    renderer.shadowMap.autoUpdate = false
    try {
      renderer.setRenderTarget(this.target, this.face)
      renderer.render(scene, this.camera.children[this.face] as T.Camera)
    } finally {
      this.car.root.visible = true
      renderer.shadowMap.autoUpdate = shadow
      renderer.setRenderTarget(old)
    }
    this.face = (this.face + 1) % 6
    if (!this.face) this.amount.value = 1
  }
}
