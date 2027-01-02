// Vật liệu low poly dùng chung + khoét mờ (dither) vật che người chơi.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { gloss, type Gloss } from '@hub/core/render/mirror.ts';
import { SIFT } from '@hub/core/render/temporal.ts';
import type { Env } from '../../../shared/types.ts';

export type SurfaceMaterial = THREE.MeshStandardMaterial;
/** Uniform toàn cục, view.ts cập nhật mỗi khung. */
export const U = {
  time: { value: 0 },
  /** vị trí người chơi trong view-space, w = bán kính lỗ khoét (0 = tắt) */ cut: { value: new THREE.Vector4(0, 0, -10, 0) },
  /** cao độ thế giới bắt đầu khoét */ cutY: { value: 1 },
  rim: { value: new THREE.Color(0xfff1d6) },
  /** nền của map đang vẽ, xem ground.ts */ ground: { value: null as THREE.Texture | null }, groundAt: { value: new THREE.Vector4() }, /** hướng nắng trên mặt đất */ sunAt: { value: new THREE.Vector2(0.7, 0.7) },
};
/** độ dày cỏ theo mức chất lượng, gfx.ts đặt */
export const DETAIL = { grass: 1 };
const CUT_PARS = /* glsl */ `
uniform vec4 uCut; uniform float uCutY; uniform vec2 uSift; varying float vWorldY;
float cutBayer(vec2 p){ ivec2 i = ivec2(mod(p + uSift, 4.0)); int k = i.x + i.y * 4;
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
    s.uniforms.uCut = U.cut; s.uniforms.uSift = SIFT; s.uniforms.uCutY = U.cutY; s.uniforms.uRim = U.rim; s.uniforms.uTime = U.time; s.uniforms.uGround = U.ground; s.uniforms.uGroundAt = U.groundAt; s.uniforms.uSunAt = U.sunAt;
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

type Floor = NonNullable<Env['floor']>;
const FLOOR: Record<Floor, Gloss> = { polish: { amount: 0.42, rim: 0.8, blur: 0.45, far: 6 }, wet: { amount: 0.3, rim: 0.7, blur: 0.5, far: 8, sky: 0.45 } };
const floors = new Map<string, SurfaceMaterial>();
/** Bản soi bóng của một vật liệu, cho sàn dựng bằng model. Dùng chung giữa các trận. */
export function floorMaterial(m: SurfaceMaterial, floor: Floor): SurfaceMaterial {
  const k = m.uuid + floor;
  let f = floors.get(k);
  if (!f) {
    const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; // clone() không chép hai hàm này
    floors.set(k, (f = gloss(c, FLOOR[floor])));
  }
  return f;
}

const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
/** chỉ cho shader điểm ảnh: cần `vWp` */
const FACE = `uniform vec2 uSunAt;
/** toạ độ trên mặt đang vẽ: mặt ngửa thì xz, mặt đứng thì ngang và cao */
vec2 onFace(vec3 n) { vec3 w = abs((vec4(n, 0.) * viewMatrix).xyz); return w.y > .5 ? vWp.xz : w.x > w.z ? vWp.zy : vWp.xy; }
/** một viên gạch, tấm ván cỡ s mét, f là chỗ đứng trong viên 0..1. Trả x: 1 trên mặt, 0 ở khe; y: cạnh vát sáng (+) hay tối (-) theo hướng nắng */
vec2 slab(vec2 f, vec2 s, float gap, float edge) {
  vec2 a = f*s, z = s - a, lo = 1. - smoothstep(vec2(gap), vec2(gap+edge), a), hi = 1. - smoothstep(vec2(gap), vec2(gap+edge), z);
  return vec2(smoothstep(gap*.5, gap*1.5, min(min(a.x,z.x), min(a.y,z.y))), dot(hi - lo, uSunAt));
}`;
/** Màu cỏ theo chỗ: mảng sáng tối, chỗ khô ngả vàng, vân lá. Mặt đất và khóm cỏ dùng chung nên cỏ liền với đất. */
export const LAWN = { pars: NOISE, color: `float n = vn(vWp.xz*.35)*.6 + vn(vWp.xz*1.7)*.4; diffuseColor.rgb *= mix(vec3(.80,.91,.78), vec3(1.11,1.07,.95), smoothstep(.28,.72,n)); diffuseColor.rgb *= mix(vec3(1.), vec3(1.14,1.01,.74), smoothstep(.5,.85,vn(vWp.xz*.13+7.))*.7); diffuseColor.rgb *= .95 + .1*vn(vec2(vWp.x*7.+vWp.z*2., vWp.z*3.));` };
const GROUND_PARS = `uniform sampler2D uGround; uniform vec4 uGroundAt;
/** ô đá cuội: x = cách mép viên bao xa, y = số riêng của viên, zw = hướng từ tâm viên ra */
vec4 cobble(vec2 p) {
  vec2 b = floor(p), f = p - b, id = b, r = vec2(0.); float d1 = 9., d2 = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = vec2(h21(b + g), h21(b + g + 37.)) * .56 + .22 + g - f; float d = dot(o, o); if (d < d1) { d2 = d1; d1 = d; id = b + g; r = -o; } else if (d < d2) d2 = d; }
  return vec4(sqrt(d2) - sqrt(d1), h21(id + 11.), r / max(sqrt(d1), 1e-3));
}`;
/** Cỏ, lối mòn, sân đá cuội trên một mặt. Chỗ đọc bản đồ bị nhiễu đẩy lệch nên mép uốn lượn; hai lớp nhiễu: uốn lớn và răng nhỏ. */
const GROUND = `vec2 wob = vec2(vn(vWp.xz*1.1), vn(vWp.xz*1.1+17.)) - .5 + (vec2(vn(vWp.xz*4.3+5.), vn(vWp.xz*4.3+31.)) - .5) * .4;
vec4 gd = texture2D(uGround, (vWp.xz + wob*.6 - uGroundAt.xy) * uGroundAt.zw); float dirtK = smoothstep(.14, .3, gd.a), stoneK = smoothstep(.62, .8, gd.a);
diffuseColor.rgb = gd.rgb;
if (dirtK < 1.) { vec3 bare = diffuseColor.rgb; ${LAWN.color} diffuseColor.rgb = mix(diffuseColor.rgb, bare, dirtK); }
if (dirtK > 0.) {
  // lối mòn trũng hơn cỏ: sẫm sát mép, giữa lối bạc màu vì nhiều người đi, lác đác sỏi
  float w = vn(vWp.xz*.9)*.6 + vn(vWp.xz*3.7)*.4, grit = smoothstep(.78, .86, vn(vWp.xz*7.3)); vec3 d = gd.rgb * mix(.88, 1.08, smoothstep(.25, .75, w)) * mix(.74, 1., smoothstep(.2, .5, gd.a)) * (1. + .13*grit);
  if (stoneK > 0.) {
    vec4 c = cobble(vWp.xz*1.45); float top = smoothstep(.05, .13, c.x);
    vec3 s = gd.rgb * mix(.86, 1.14, c.y) * mix(vec3(1.03,1.,.95), vec3(.95,1.,1.05), fract(c.y*7.)) * (1. + .2*dot(c.zw, uSunAt)*(1. - smoothstep(.05, .34, c.x)));
    d = mix(d, mix(gd.rgb*vec3(.60,.58,.50), s, top), stoneK);
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, d, dirtK);
}`;
/** Biến thể bề mặt cho Block: chỉ đổi màu theo toạ độ thế giới, giữ chất phẳng low poly. */
const LOOK: Record<string, string> = {
  matte: '',
  ground: GROUND,
  grass: LAWN.color,
  snow: 'float n = vn(vWp.xz*.5); diffuseColor.rgb *= mix(vec3(.90,.95,1.02), vec3(1.03), smoothstep(.3,.7,n));',
  sand: 'float n = vn(vec2(vWp.x*.8+vn(vWp.xz)*2., vWp.z*3.)); diffuseColor.rgb *= mix(.93, 1.05, n);',
  dirt: 'float n = vn(vWp.xz*.9)*.6+vn(vWp.xz*3.7)*.4; diffuseColor.rgb *= mix(.84, 1.08, smoothstep(.25,.75,n));',
  stone: 'vec2 P = onFace(vNormal), g = P/1.6; g.x += step(1., mod(g.y,2.))*.5; vec2 e = slab(fract(g), vec2(1.6), .014, .07); float r = h21(floor(g)); diffuseColor.rgb *= mix(.89,1.08,r)*mix(vec3(1.02,1.,.97), vec3(.97,1.,1.03), fract(r*9.))*mix(.95,1.04,vn(P*2.6))*(1. + .15*e.y)*mix(.66,1.,e.x);',
  tile: 'vec2 P = onFace(vNormal), e = slab(fract(P), vec2(1.), .012, .05); float ck = mod(floor(P.x)+floor(P.y),2.); diffuseColor.rgb *= mix(.90,1.05,ck)*mix(.97,1.03,h21(floor(P)))*(1. + .13*e.y)*mix(.70,1.,e.x);',
  wood: 'vec2 P = onFace(vNormal), g = vec2(P.x/.8, P.y/4.); g.y += h21(vec2(floor(g.x),3.)); vec2 e = slab(fract(g), vec2(.8,4.), .008, .035); float r = h21(floor(g)), v = vn(vec2(P.x*19. + r*50., P.y*1.1))*.6 + vn(vec2(P.x*43., P.y*2.7 + r*20.))*.4; diffuseColor.rgb *= mix(.87,1.09,r)*mix(vec3(1.04,1.,.93), vec3(.97,1.,1.03), fract(r*7.))*mix(.90,1.06,v)*(1. + .16*e.y)*mix(.62,1.,e.x);',
  metal: 'vec2 P = onFace(vNormal), f = fract(P/2.), e = slab(f, vec2(2.), .014, .05), q = min(f,1.-f)*2. - .17; float rv = length(q); diffuseColor.rgb *= mix(.95,1.04,h21(floor(P/2.)))*(1. + .15*e.y)*mix(.62,1.,e.x)*(1. + (1. - smoothstep(.032,.045,rv))*(.12 + .3*dot(q/max(rv,1e-3), uSunAt)));',
  glow: 'diffuseColor.rgb *= 1. + .25*sin(uTime*3.);',
};
const blockMats = new Map<string, THREE.Material>();
/** loại khối làm sàn thì soi bóng theo `Env.floor` */ const SHINY = new Set(['tile', 'wood', 'metal', 'stone']);
export function blockMaterial(mat: string, cut: boolean, floor?: Floor): THREE.Material {
  if (!SHINY.has(mat)) floor = undefined;
  const k = mat + cut + (floor ?? '');
  let m = blockMats.get(k);
  if (m) return m;
  if (mat === 'water' || mat === 'lava' || mat === 'slime') m = liquid(mat);
  else if (mat === 'glass') m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false });
  else {
    const s = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: mat === 'metal' || mat === 'tile' ? 0.45 : 0.75, metalness: 0 });
    if (mat === 'glow') { s.emissive.set(0xffffff); s.emissiveIntensity = 0.7; }
    patchSurface(s, cut, { pars: NOISE + FACE + (mat === 'ground' ? GROUND_PARS : ''), color: LOOK[mat] ?? '' });
    if (mat === 'glow') {
      const base = s.onBeforeCompile;
      s.onBeforeCompile = (sh, r) => { base.call(s, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb * (1. + .35*sin(uTime*3.));'); };
    }
    m = mat === 'glow' ? s : vivid(s, VIVID.block);
    if (floor) gloss(m as SurfaceMaterial, FLOOR[floor]);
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
  return kind === 'water' ? gloss(vivid(m, VIVID.block), { amount: 0.32, rim: 0.9, blur: 0.25, far: 9, sky: 0.4 }) : m;
}
