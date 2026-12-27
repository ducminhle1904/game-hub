// Uốn cong thế giới lúc vẽ: càng xa camera càng thấp, trông như đứng trên hành tinh nhỏ. Luật chơi vẫn phẳng.
// Mọi vật liệu trong cảnh (trừ trời) phải qua bend(); điểm chiếu ra màn hình qua bendPoint(); ngắm bằng tia thì đi theo flatAt().
import type * as THREE from 'three';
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
