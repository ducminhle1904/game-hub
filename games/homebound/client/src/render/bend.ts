// Uốn cong thế giới lúc vẽ: càng xa camera càng thấp, trông như đứng trên hành tinh nhỏ. Luật chơi vẫn phẳng.
// Mọi vật liệu trong cảnh (trừ trời) phải qua bend(); điểm chiếu ra màn hình qua bendPoint(); ngắm bằng tia thì đi theo flatAt().
import * as THREE from 'three';
import { SIFT } from '@hub/core/render/temporal.ts';
import { BEND } from '../../../shared/config.ts';

/** Vá vào vật liệu. Gọi sau các bản vá khác, trước vivid(). `clone()` không chép hook. */
export function bend<M extends THREE.Material>(m: M): M {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{ vec3 bUp = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; float bH = dot(mvPosition.xyz, bUp);
  mvPosition.xyz -= bUp * (dot(mvPosition.xyz, mvPosition.xyz) - bH * bH) * ${BEND.toFixed(5)}; gl_Position = projectionMatrix * mvPosition; }`);
  };
  m.customProgramCacheKey = () => `${key}|bend`;
  return m;
}
/** xyz: ngực nhân vật trong không gian nhìn (đã uốn); w: 1 = đang bật. Rig bật mỗi khung, Gfx vẽ xong thì tắt nên menu và phim không bị đụng. */
export const SEE = { value: new THREE.Vector4() };

/**
 * Cho nhìn xuyên bằng chấm (discard theo ma trận 4x4, không trong suốt thật). Gọi sau bend(). Bóng đổ không đổi.
 * Mặc định (cây): tan khi chắn giữa camera và ngực nhân vật. body (người, robot, ba lô): thêm tan khi sát camera,
 * nên đồng đội đứng chắn cũng tan; mình thì không vì chỉ tính phần gần camera hơn ngực quá 0,8 m.
 */
export function seeThrough<M extends THREE.Material>(m: M, body = false): M {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    s.uniforms.uSee = SEE; s.uniforms.uSift = SIFT;
    // fog_vertex đứng sau project_vertex: mvPosition lúc này đã trừ độ cong
    s.vertexShader = `varying vec3 vSee;\n${s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvSee = mvPosition.xyz;')}`;
    // cách tia camera tới ngực dưới chừng 1 m, và gần camera hơn ngực quá 0,8 m
    const between = `(1. - smoothstep(.75, 1.25, length(vSee - uSee.xyz * (dot(vSee, uSee.xyz) / dot(uSee.xyz, uSee.xyz))))) * (1. - smoothstep(-1.1, -.6, dot(vSee, normalize(uSee.xyz)) - length(uSee.xyz)))`;
    // thân người thêm: dưới 0,6 m thì mất hẳn, từ 1,1 m là đủ
    const gone = body ? `max(1. - smoothstep(.6, 1.1, length(vSee)), ${between})` : between;
    s.fragmentShader = `uniform vec4 uSee; uniform vec2 uSift; varying vec3 vSee;\n${s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uSee.w > .5) { ivec2 q = ivec2(gl_FragCoord.xy + uSift) & 3; int a = q.x ^ q.y;
  float bayer = (float(8 * (a & 1) + 4 * (q.y & 1) + 2 * ((a >> 1) & 1) + ((q.y >> 1) & 1)) + .5) / 16.;
  if (${gone} > bayer) discard; }`)}`;
  };
  m.customProgramCacheKey = () => `${key}|see${body ? 'b' : ''}`;
  return m;
}
/** Chỗ một điểm của thế giới phẳng hiện ra trên hình. Ghi thẳng vào `p`. */
export function bendPoint<T extends { x: number; y: number; z: number }>(p: T, cam: { x: number; z: number }): T {
  p.y -= ((p.x - cam.x) ** 2 + (p.z - cam.z) ** 2) * BEND;
  return p;
}
/** Điểm trong thế giới phẳng ứng với quãng t trên tia nhìn (o, d) của camera: tia thẳng trên hình là đường cong lên trong thế giới phẳng. */
export function flatAt<T extends { x: number; y: number; z: number }>(out: T, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, t: number): T {
  out.x = o.x + d.x * t; out.z = o.z + d.z * t;
  out.y = o.y + d.y * t + (d.x * d.x + d.z * d.z) * t * t * BEND;
  return out;
}
