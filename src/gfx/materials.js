// Shared materials and shader injections.
import * as THREE from 'three';

export const U = { time: { value: 0 }, emitBoost: { value: 2.4 }, wind: { value: 1 } };

const EMIT_VS_HEAD = 'attribute float aEmit;\nvarying float vEmit;\n';
const EMIT_FS_HEAD = 'varying float vEmit;\nuniform float uEmitBoost;\n';

function injectEmit(shader) {
  shader.uniforms.uEmitBoost = U.emitBoost;
  shader.vertexShader = EMIT_VS_HEAD + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEmit = aEmit;');
  shader.fragmentShader = EMIT_FS_HEAD + shader.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vEmit * uEmitBoost;');
}

// Vertex-colored PBR material with optional per-vertex glow.
export function vcMat({ rough = 0.85, metal = 0, flat = true, side = THREE.FrontSide, transparent = false, opacity = 1, env = 0.7 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, flatShading: flat, side, transparent, opacity, envMapIntensity: env });
  m.onBeforeCompile = injectEmit;
  m.customProgramCacheKey = () => 'vc-emit';
  return m;
}

// ---------------------------------------------------------------- creatures
const CREATURE_VS = `
attribute float aEmit;
attribute float aPart;
attribute vec3 aPivot;
attribute vec4 iAnim;
uniform float uLeg, uArm, uWing, uJig, uTail;
varying float vEmit;
varying vec4 vAnim;
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
mat3 partRot(float part, float ph){
  if (part < 0.5) return mat3(1.);
  if (part < 1.5) return rX(sin(ph)*uLeg);
  if (part < 2.5) return rX(-sin(ph)*uLeg);
  if (part < 3.5) return rX(-sin(ph)*uArm);
  if (part < 4.5) return rX(sin(ph)*uArm);
  if (part < 5.5) return rZ(sin(ph*2.)*uWing);
  if (part < 6.5) return rZ(-sin(ph*2.)*uWing);
  if (part < 7.5) return rY(sin(ph*0.8)*uTail);
  if (part < 8.5) return rX(sin(ph*2.)*0.1);
  return mat3(1.);
}
vec3 animPos(vec3 p){
  if (aPart > 8.5) {
    float s = sin(iAnim.x*2.)*uJig;
    return aPivot + (p - aPivot) * vec3(1. - 0.09*s, 1. + 0.18*s, 1. - 0.09*s);
  }
  return aPivot + partRot(aPart, iAnim.x) * (p - aPivot);
}
`;

export function creatureMat(params) {
  const uni = {
    uLeg: { value: params.leg ?? 0.6 }, uArm: { value: params.arm ?? 0.5 }, uWing: { value: params.wing ?? 0.6 },
    uJig: { value: params.jig ?? 0 }, uTail: { value: params.tail ?? 0.4 },
  };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: params.rough ?? 0.7, metalness: params.metal ?? 0, flatShading: false, envMapIntensity: 0.8 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.uniforms.uEmitBoost = U.emitBoost;
    sh.vertexShader = CREATURE_VS + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = partRot(aPart, iAnim.x) * vec3(normal);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3( tangent.xyz );\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = animPos(position);\n vEmit = aEmit; vAnim = iAnim;');
    sh.fragmentShader = 'varying float vEmit;\nvarying vec4 vAnim;\nuniform float uEmitBoost;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.88,1.0), clamp(vAnim.z,0.,1.)*0.65);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
 totalEmissiveRadiance += diffuseColor.rgb * vEmit * uEmitBoost;
 totalEmissiveRadiance += vec3(1.0) * vAnim.y * 0.85;
 totalEmissiveRadiance += vec3(1.0,0.38,0.08) * vAnim.w * (0.55 + 0.25*sin(vAnim.x*9.0));
 totalEmissiveRadiance += vec3(0.35,0.75,1.0) * step(1.5, vAnim.z) * 0.35;`);
  };
  m.customProgramCacheKey = () => 'creature';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = CREATURE_VS + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = animPos(position);\n vEmit = aEmit; vAnim = iAnim;');
  };
  depth.customProgramCacheKey = () => 'creature-depth';
  return { mat: m, depth, uni };
}

// ---------------------------------------------------------------- vegetation sway (instanced)
export function swayMat({ amount = 0.03, rough = 0.9, flat = true, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0, flatShading: flat, side, envMapIntensity: 0.6 });
  const amt = { value: amount };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uSway = amt; sh.uniforms.uWind = U.wind; sh.uniforms.uEmitBoost = U.emitBoost;
    sh.vertexShader = 'uniform float uTime, uSway, uWind;\n' + EMIT_VS_HEAD + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 vEmit = aEmit;
 #ifdef USE_INSTANCING
 vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
 #else
 vec3 ip = vec3(0.);
 #endif
 float hh = max(position.y, 0.0);
 float w = sin(uTime*1.6 + ip.x*0.45 + ip.z*0.35) * 0.6 + sin(uTime*2.7 + ip.x*0.9 - ip.z*0.6) * 0.3;
 transformed.x += w * hh * hh * uSway * uWind;
 transformed.z += w * 0.5 * hh * hh * uSway * uWind;`);
    sh.fragmentShader = EMIT_FS_HEAD + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vEmit * uEmitBoost;');
  };
  m.customProgramCacheKey = () => 'sway';
  return m;
}

// ---------------------------------------------------------------- hologram (pad previews)
export function holoMat(color = 0x66ddff) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uColor: { value: new THREE.Color(color) }, uAlpha: { value: 1 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        vec4 wp = modelMatrix * vec4(position,1.);
        vY = wp.y;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; uniform float uAlpha;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), vV)), 2.0);
        float scan = 0.55 + 0.45 * sin(vY * 22.0 - uTime * 5.0);
        float a = (0.08 + f * 0.6) * (0.55 + 0.45 * scan) * uAlpha;
        gl_FragColor = vec4(uColor * (0.7 + f * 1.1), a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
