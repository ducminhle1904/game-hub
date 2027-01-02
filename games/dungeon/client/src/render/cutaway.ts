// Tường che nhân vật: tường và đồ treo nằm về phía camera thì hạ thấp (chỉ ở lượt vẽ màu, bóng vẫn đổ đủ), phần còn lọt vào giữa camera và người thì khoét chấm.
import * as THREE from 'three';
import { SIFT } from '@hub/core/render/temporal.ts';
import { BASE } from './looks.ts';

/** Uniform dùng chung cho mọi vật liệu của cảnh, Stage cập nhật mỗi khung. */
export const U = {
  time: { value: 0 },
  /** 0..1 đang ở cõi âm: bụi bay ngược lên */ rev: { value: 0 },
  me: { value: new THREE.Vector3() },
  /** tối đa 4 người không bị tường che: chỗ đứng và toạ độ view-space; một người thì cả bốn trùng nhau */
  heroes: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
  heroView: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -30)) },
  /** tâm các món đang được ôm hay đang bay, xa hẳn khi không có: không khoét chúng */ hold: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, -99, 0)) },
  /** hang cọp (x, z, bán kính), 0 = tầng không có: hạ rồi chỉ còn 1 m, khoét nữa là lộ ruột đá */ solid: { value: new THREE.Vector3() },
  /** hướng ngang từ tiêu điểm về camera */ camDir: { value: new THREE.Vector2(0.707, 0.707) },
  /** r = độ sáng phòng, g = tối chân tường */ field: { value: null as THREE.Texture | null },
  fieldBox: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** màu theo diện mạo của tầng (`Look`), gfx.ts ghi */
  rim: { value: new THREE.Vector3(...BASE.rim) }, cap: { value: new THREE.Vector3(...BASE.cap) }, unseen: { value: new THREE.Vector3(...BASE.unseen) },
  ray: { value: new THREE.Vector3(...BASE.shaft.ray) }, pool: { value: new THREE.Vector3(...BASE.shaft.pool) }, spark: { value: new THREE.Vector3(...BASE.shaft.spark) }, dust: { value: new THREE.Vector3(...BASE.shaft.dust) },
  /** lượng mưa 0..1 */ rain: { value: 0 },
  /** hoa văn chấm đang dời bao nhiêu ô, core ghi */ sift: SIFT,
};
/** phần cỏ được vẽ theo mức đồ hoạ, gfx.ts ghi */
export const DETAIL = { grass: 1 };
export const LOW_WALL = 1.05;
export function setHeroes(list: readonly { x: number; z: number }[], cam: THREE.Camera): void {
  for (let i = 0; i < 4; i++) {
    const p = list[i] ?? list[0];
    if (!p) return;
    U.heroes.value[i].set(p.x, 1, p.z);
    U.heroView.value[i].copy(U.heroes.value[i]).applyMatrix4(cam.matrixWorldInverse);
  }
}

/** Tường hạ thành lan can: thân đá dồn lại, mũ tường giữ nguyên dáng nên vẫn là tường có mũ chứ không phải mặt cắt phẳng. */
const DWARF = /* glsl */ `
float dwarf(float y){ return y < .5 ? y * .7 : y < 3.2 ? .35 + (y - .5) * .09 : min(.593 + (y - 3.2) * .57, ${LOW_WALL}); }`;
export const LOWER_PARS = /* glsl */ `
uniform vec3 uHeroes[4]; uniform vec2 uCamDir;
float lowerK(vec3 o){ float k = 0.;
  for (int i = 0; i < 4; i++) { vec2 d = o.xz - uHeroes[i].xz; float fwd = dot(d, uCamDir), lat = abs(d.x * uCamDir.y - d.y * uCamDir.x);
    k = max(k, smoothstep(-.9, 1.1, fwd) * (1. - smoothstep(19., 25., lat))); }
  return k; }${DWARF}`;
/** Thay project_vertex: hạ theo gốc của từng món nên cả đoạn tường đổi cùng nhau. rim: cây rìa quay trục z ra ngoài phòng; cạnh nào quay về camera thì cây của nó luôn hạ, dù người đứng đâu.
 * brick: tường, cột xây bằng đá cao 4 m thì lùn lại thành lan can; món khác cắt phẳng ở `LOW_WALL`, món thấp hơn mức đó giữ nguyên. */
export const lowerVert = (kind: true | 'rim' | 'brick' = true): string => /* glsl */ `
mat4 cutM = modelMatrix;
#ifdef USE_BATCHING
cutM = modelMatrix * batchingMatrix;
#endif
vec3 cutO = cutM[3].xyz;
vec4 cutW = cutM * vec4(transformed, 1.0);
float cutK = lowerK(cutO);
${kind === 'rim' ? `cutK = max(cutK, smoothstep(-.12, .2, dot(normalize(cutM[2].xz), uCamDir)));
if (cutO.y > .5) cutW.xz += vec2(sin(uTime * .9 + cutO.x), cos(uTime * .7 + cutO.z)) * .05 * (cutW.y - cutO.y + 1.);` : ''}
if (cutO.y < .5) { ${kind === 'brick' ? 'cutW.y = mix(cutW.y, dwarf(cutW.y), cutK);' : `vCap = cutK * step(${LOW_WALL}, cutW.y); cutW.y = mix(cutW.y, min(cutW.y, ${LOW_WALL}), cutK);`} }
else { cutW.xyz = mix(cutW.xyz, cutO, cutK); }
vWp = cutW.xyz;
vec4 mvPosition = viewMatrix * cutW;
gl_Position = projectionMatrix * mvPosition;`;

export const DITHER_PARS = /* glsl */ `
uniform vec3 uHold[4], uHeroView[4], uSolid; uniform vec2 uSift;
bool held(vec3 p){ for (int i = 0; i < 4; i++) if (distance(p, uHold[i]) < 1.) return true; return false; }
float bayer4(vec2 p){ ivec2 i = ivec2(mod(p + uSift, 4.0)); int k = i.x + i.y * 4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[k] + .5) / 16.; }`;
export const DITHER_MAIN = /* glsl */ `
{ vec3 fv = -vViewPosition;
  if (vWp.y > .35 && !held(vWp) && (vWp.y > 1.06 || distance(vWp.xz, uSolid.xy) > uSolid.z)) {
    float keep = 1.;
    for (int i = 0; i < 4; i++) { vec3 h = uHeroView[i];
      if (fv.z > h.z + 1.0) keep = min(keep, smoothstep(1.1, 2.2, length((fv.xy * (h.z / fv.z) - h.xy) * vec2(1.25, .85))) * .86 + .14); }
    if (keep < bayer4(gl_FragCoord.xy)) discard;
  } }`;
