import * as T from 'three'

// Shared lighting uniforms. Foliage translucency and mist beams read the same
// sun direction and colour that the weather update writes each frame.
export const fx = {
  sunDir: { value: new T.Vector3(0.3, 0.8, 0.4) },
  sunColor: { value: new T.Color('#ffe6c0') },
  sunPower: { value: 1 },
  mist: { value: 0 },
}

// Small procedural value noise for shader edits. It breaks texture repetition
// on terrain, asphalt, rock and building surfaces without extra textures.
export const GLSL_NOISE = `
float fxHash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float fxNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(fxHash(i),fxHash(i+vec2(1.,0.)),f.x),mix(fxHash(i+vec2(0.,1.)),fxHash(i+vec2(1.,1.)),f.x),f.y);
}
float fxFbm(vec2 p){return .5*fxNoise(p)+.25*fxNoise(p*2.03+7.1)+.125*fxNoise(p*4.1+3.7);}
`

type Shader = Parameters<NonNullable<T.Material['onBeforeCompile']>>[0]

// Subsurface scattering approximation for thin leaves: sunlight that reaches
// the far side of a leaf glows through it when the camera looks toward the sun.
export function leafGlow(shader: Shader) {
  Object.assign(shader.uniforms, {
    fxSunDir: fx.sunDir,
    fxSunColor: fx.sunColor,
    fxSunPower: fx.sunPower,
  })
  shader.fragmentShader =
    'uniform vec3 fxSunDir,fxSunColor;uniform float fxSunPower;\n' +
    shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        vec3 fxSunV=normalize((viewMatrix*vec4(fxSunDir,0.)).xyz);
        float fxBack=pow(clamp(dot(normalize(vViewPosition),-fxSunV),0.,1.),2.2);
        reflectedLight.directDiffuse+=diffuseColor.rgb*fxSunColor*fxSunPower*(.10+.62*fxBack);
      }`,
    )
}

// World-space surface noise for instanced architecture. It varies brightness
// and roughness so identical walls, roofs and planks do not look repeated.
export function weatherSkin(shader: Shader, key: string) {
  const kick = 'materialSeed'
  shader.uniforms.materialSeed = {value:(key.length%7)*.173}
  shader.vertexShader =
    `uniform float materialSeed;varying vec3 fxWorld;varying float fxSeed;\n` +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         fxWorld=(instanceMatrix*vec4(position,1.)).xyz;
         fxSeed=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.291+${kick});
       #else
         fxWorld=(modelMatrix*vec4(position,1.)).xyz;
         fxSeed=${kick};
       #endif`,
    )
  shader.fragmentShader =
    `varying vec3 fxWorld;varying float fxSeed;${GLSL_NOISE}\n` +
    shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float fxA=fxFbm(fxWorld.xz*.44+fxWorld.y*.31+fxSeed*17.);
         float fxB=fxNoise(fxWorld.xy*.19+fxWorld.z*.23+fxSeed*7.);
         float fxDirt=smoothstep(.42,.86,fxA*.7+fxB*.42);
         diffuseColor.rgb*=mix(.82,1.12,fxA)*mix(vec3(1.),vec3(.86,.81,.74),fxDirt*.36);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor=clamp(roughnessFactor+ (fxA-.5)*.34 - fxDirt*.10, .06, 1.);`,
      )
}
