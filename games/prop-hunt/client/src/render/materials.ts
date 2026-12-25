// Vật liệu low poly dùng chung + khoét mờ (dither) vật che người chơi.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';

export type SurfaceMaterial = THREE.MeshStandardMaterial;
/** Uniform toàn cục, view.ts cập nhật mỗi khung. */
export const U = {
  time: { value: 0 },
  /** vị trí người chơi trong view-space, w = bán kính lỗ khoét (0 = tắt) */ cut: { value: new THREE.Vector4(0, 0, -10, 0) },
  /** cao độ thế giới bắt đầu khoét */ cutY: { value: 1 },
  rim: { value: new THREE.Color(0xfff1d6) },
};
const CUT_PARS = /* glsl */ `
uniform vec4 uCut; uniform float uCutY; varying float vWorldY;
float cutBayer(vec2 p){ ivec2 i = ivec2(mod(p, 4.0)); int k = i.x + i.y * 4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[k] + .5) / 16.; }`;
const CUT_MAIN = /* glsl */ `
if (uCut.w > 0.0) {
  vec3 fv = -vViewPosition;
  if (fv.z > uCut.z + 0.8 && vWorldY > uCutY) {
    float dd = length(fv.xy * (uCut.z / fv.z) - uCut.xy);
    float keep = smoothstep(uCut.w * 0.62, uCut.w, dd);
    if (keep < cutBayer(gl_FragCoord.xy)) discard;
  }
}`;
/** Bù độ tươi: model đậm hơn khối nền, không thì sàn gỗ ngả cam. */
export const VIVID = { model: 1.2, block: 1.1 };
/** Thêm viền sáng nhẹ kiểu đồ chơi; cut = có khoét mờ. */
export function patchSurface(m: THREE.MeshStandardMaterial, cut: boolean, extra?: { pars?: string; color?: string; vert?: string }): void {
  m.onBeforeCompile = (s) => {
    s.uniforms.uCut = U.cut; s.uniforms.uCutY = U.cutY; s.uniforms.uRim = U.rim; s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY; varying vec3 vWp; uniform float uTime;')
      .replace('#include <project_vertex>', `${extra?.vert ?? ''}
#include <project_vertex>
vec4 wpC = vec4(transformed, 1.0);
#ifdef USE_BATCHING
wpC = batchingMatrix * wpC;
#endif
#ifdef USE_INSTANCING
wpC = instanceMatrix * wpC;
#endif
wpC = modelMatrix * wpC; vWorldY = wpC.y; vWp = wpC.xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uRim; uniform float uTime; varying vec3 vWp; ${cut ? CUT_PARS : 'varying float vWorldY;'}\n${extra?.pars ?? ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${cut ? CUT_MAIN : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${extra?.color ?? ''}`)
      .replace('#include <opaque_fragment>', `float rimK = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
outgoingLight += uRim * rimK * 0.10 * (0.35 + diffuseColor.rgb);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `surf${cut ? 1 : 0}${extra?.color ?? ''}${extra?.vert ?? ''}`;
}
export function solidMaterial(map: THREE.Texture | null, color: THREE.Color, cut: boolean): SurfaceMaterial {
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.55, metalness: 0 });
  patchSurface(m, cut);
  return vivid(m, VIVID.model);
}

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
/** Biến thể bề mặt cho Block: chỉ đổi màu theo toạ độ thế giới, giữ chất phẳng low poly. */
const LOOK: Record<string, string> = {
  matte: '',
  grass: 'float n = vn(vWp.xz*.35)*.6 + vn(vWp.xz*1.7)*.4; diffuseColor.rgb *= mix(vec3(.86,.93,.80), vec3(1.10,1.07,.98), smoothstep(.3,.7,n)); diffuseColor.rgb *= 1. - .10*step(.80, vn(vWp.xz*5.3));',
  snow: 'float n = vn(vWp.xz*.5); diffuseColor.rgb *= mix(vec3(.90,.95,1.02), vec3(1.03), smoothstep(.3,.7,n));',
  sand: 'float n = vn(vec2(vWp.x*.8+vn(vWp.xz)*2., vWp.z*3.)); diffuseColor.rgb *= mix(.93, 1.05, n);',
  dirt: 'float n = vn(vWp.xz*.9)*.6+vn(vWp.xz*3.7)*.4; diffuseColor.rgb *= mix(.84, 1.08, smoothstep(.25,.75,n));',
  stone: 'vec2 g = vWp.xz/1.6; g.x += step(1., mod(g.y,2.))*.5; vec2 f = fract(g); float e = smoothstep(0.,.05,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); diffuseColor.rgb *= mix(.80,1.,e)*mix(.93,1.06,h21(floor(g)));',
  tile: 'vec2 g = vWp.xz/1.0; vec2 f = fract(g); float e = smoothstep(0.,.03,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); float ck = mod(floor(g.x)+floor(g.y),2.); diffuseColor.rgb *= mix(.82,1.,e)*mix(.90,1.05,ck);',
  wood: 'vec2 g = vec2(vWp.x/.8, vWp.z/4.); g.y += h21(vec2(floor(g.x),3.))*1.; vec2 f = fract(g); float e = smoothstep(0.,.04,min(f.x,1.-f.x))*smoothstep(0.,.008,min(f.y,1.-f.y)); diffuseColor.rgb *= mix(.78,1.,e)*mix(.90,1.08,h21(floor(g)));',
  metal: 'vec2 g = vWp.xz/2.; vec2 f = fract(g); float e = smoothstep(0.,.02,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); diffuseColor.rgb *= mix(.72,1.,e)*mix(.96,1.04,h21(floor(g)));',
  glow: 'diffuseColor.rgb *= 1. + .25*sin(uTime*3.);',
};
const blockMats = new Map<string, THREE.Material>();
export function blockMaterial(mat: string, cut: boolean): THREE.Material {
  const k = mat + cut;
  let m = blockMats.get(k);
  if (m) return m;
  if (mat === 'water' || mat === 'lava' || mat === 'slime') m = liquid(mat);
  else if (mat === 'glass') m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false });
  else {
    const s = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mat === 'metal' || mat === 'tile' ? 0.45 : 0.75, metalness: 0 });
    if (mat === 'glow') { s.emissive.set(0xffffff); s.emissiveIntensity = 0.7; }
    patchSurface(s, cut, { pars: NOISE, color: LOOK[mat] ?? '' });
    if (mat === 'glow') {
      const base = s.onBeforeCompile;
      s.onBeforeCompile = (sh, r) => { base.call(s, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb * (1. + .35*sin(uTime*3.));'); };
    }
    m = mat === 'glow' ? s : vivid(s, VIVID.block);
  }
  blockMats.set(k, m);
  return m;
}
/** Mặt nước low poly: sóng nhẹ, bọt ven bờ giả bằng noise bậc thang. */
function liquid(kind: 'water' | 'lava' | 'slime'): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'water' ? 0.18 : 0.6, metalness: 0, flatShading: false });
  if (kind === 'lava') { m.emissive.set(0xff5a1a); m.emissiveIntensity = 1.6; }
  if (kind === 'slime') { m.emissive.set(0x3ddc54); m.emissiveIntensity = 0.35; }
  patchSurface(m, false, {
    pars: NOISE,
    color: `vec2 wq = vWp.xz*.55; float w1 = vn(wq + vec2(uTime*.25, uTime*.18)); float w2 = vn(wq*1.9 - vec2(uTime*.22, -uTime*.13));
float bands = smoothstep(.02,.0,abs(w1 - w2) - .035);
diffuseColor.rgb = mix(diffuseColor.rgb * mix(.82, 1.08, w1), ${kind === 'lava' ? 'vec3(1.,.82,.25)' : 'vec3(1.)'}, bands * ${kind === 'water' ? '.42' : '.55'});`,
  });
  if (kind !== 'water') {
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { base.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;'); };
    m.customProgramCacheKey = () => 'liq' + kind;
  }
  return kind === 'water' ? vivid(m, VIVID.block) : m;
}
