// Cỏ mọc trên mặt lưới có sẵn, cho bản đồ nhỏ: rải một lần lúc dựng cảnh, vẽ một lượt, lay theo gió. Bản đồ rộng thì dùng lưới bám camera như Đường Về.
import * as THREE from 'three';
import { rng } from '../math.ts';
import { vivid } from './env.ts';

export interface GrassOptions {
  /** mặt đất: có màu đỉnh, toạ độ thế giới */ on: THREE.BufferGeometry;
  /** khóm mỗi mét vuông */ density: number; /** chiều cao lá, mét */ height: number; /** bề ngang gốc lá, mét */ width: number;
  seed: number; /** bù độ tươi, bằng của mặt đất */ vivid: number;
  /** đoạn GLSL đổi `diffuseColor.rgb` theo `vWp` (toạ độ thế giới), dùng chung với mặt đất để cỏ liền màu với đất dưới gốc */ look?: { pars: string; color: string };
  /** 0..1: chỗ này mọc tốt chừng nào, 0 = trụi. Đổi được `color` (màu đất tại đó) */ grow(at: THREE.Vector3, color: THREE.Color): number;
}
export interface Grass {
  mesh: THREE.Mesh; /** số khóm */ count: number;
  /** giờ để lay, giây */ time: { value: number };
  /** vẽ bớt đi: 1 = đủ, 0 = không có cỏ */ amount(k: number): void;
  dispose(): void;
}
/** Khóm còn thấy được: hình cầu quanh gốc chạm vào cả sáu mặt của khung nhìn. */
export const inView = (planes: readonly THREE.Vector4[], x: number, y: number, z: number, r: number): boolean => planes.every((p) => p.x * x + p.y * y + p.z * z + p.w > -r);
const BLADES = 3;

/** Rải khóm và dựng hình một khóm, chưa có vật liệu. `place` = (x, y, z, hướng), `look` = (màu, cỡ). Bản WebGPU (`webgpu-grass.ts`) dùng chung. */
export function scatter(o: GrassOptions): { place: Float32Array; look: Float32Array; count: number; tuft: { position: number[]; tip: number[] } } {
  const src = o.on, pos = src.attributes.position, col = src.attributes.color, idx = src.index, rand = rng(o.seed);
  const V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], C = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), at = new THREE.Vector3(), c = new THREE.Color(), out: number[][] = [];
  // dãy R2: rải đều hơn ngẫu nhiên thuần, không vón cục cũng không thành hàng
  let owed = rand(), n = 0;
  for (let t = 0, m = idx?.count ?? pos.count; t < m; t += 3) {
    for (let k = 0; k < 3; k++) { const i = idx ? idx.getX(t + k) : t + k; V[k].fromBufferAttribute(pos, i); C[k].fromBufferAttribute(col, i); }
    e1.subVectors(V[1], V[0]).cross(e2.subVectors(V[2], V[0]));
    const area = e1.length() / 2;
    if (area < 1e-6 || e1.y / area / 2 < 0.6) continue; // mặt dựng đứng thì không có cỏ
    for (owed += area * o.density; owed >= 1; owed--) {
      n++;
      let u = (n * 0.7548776662) % 1, v = (n * 0.569840291) % 1;
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const w = 1 - u - v;
      at.set(0, 0, 0).addScaledVector(V[0], w).addScaledVector(V[1], u).addScaledVector(V[2], v);
      c.setRGB(C[0].r * w + C[1].r * u + C[2].r * v, C[0].g * w + C[1].g * u + C[2].g * v, C[0].b * w + C[1].b * u + C[2].b * v);
      const k = o.grow(at, c);
      if (k > rand() * 0.6) out.push([at.x, at.y, at.z, rand() * Math.PI * 2, c.r, c.g, c.b, (0.6 + 0.4 * Math.min(1, k)) * (0.7 + 0.3 * rand())]);
    }
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } // để `amount` bớt đều khắp nơi
  const place = new Float32Array(out.length * 4), look = new Float32Array(out.length * 4);
  out.forEach((v, i) => { place.set(v.slice(0, 4), i * 4); look.set(v.slice(4), i * 4); });

  const p: number[] = [], tip: number[] = [];
  for (let b = 0; b < BLADES; b++) {
    const a = (b * Math.PI * 2) / BLADES, x = Math.cos(a), z = Math.sin(a), r = o.width * 0.7, h = o.height * (1 - b * 0.16), half = o.width / 2;
    p.push(x * r - z * half, 0, z * r + x * half, x * r + z * half, 0, z * r - x * half, x * (r + h * 0.38), h, z * (r + h * 0.38)); tip.push(0, 0, 1);
  }
  return { place, look, count: out.length, tuft: { position: p, tip } };
}

export function buildGrass(o: GrassOptions): Grass {
  const { place, look, count, tuft: { position: p, tip } } = scatter(o), geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(tip.flatMap(() => [0, 1, 0]), 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  geo.setAttribute('aPlace', new THREE.InstancedBufferAttribute(place, 4)); geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
  geo.instanceCount = count;

  const time = { value: 0 };
  // không ghi độ sâu: lá mảnh mà vào bản đồ độ sâu thì che khuất lốm đốm và nháy khi camera nhích. Bù lại cỏ ăn luôn bóng khuất của mặt đất dưới nó
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = time;
    s.vertexShader = `attribute vec4 aPlace, aLook; attribute float aTip; uniform float uT; varying vec3 vG;\n${o.look?.pars ?? ''}\n${s.vertexShader.replace('#include <begin_vertex>', `
float cs = cos(aPlace.w), sn = sin(aPlace.w);
vec3 transformed = vec3(cs * position.x - sn * position.z, position.y, sn * position.x + cs * position.z) * aLook.w;
// gió: từng khóm rung nhẹ, lâu lâu một luồng quét ngang làm cả vạt rạp và sáng lên
float gust = smoothstep(.2, 1., sin(dot(aPlace.xz, vec2(.31, .19)) - uT * 1.1) * .6 + sin(dot(aPlace.xz, vec2(-.17, .27)) + uT * .5) * .5);
transformed.xz += aTip * position.y * (vec2(sin(uT * 1.9 + aPlace.x * 1.3 + aPlace.z), cos(uT * 1.6 + aPlace.z * 1.1)) * .14 + vec2(.8, .5) * gust * .5);
transformed += aPlace.xyz;
// gốc sẫm, ngọn sáng và hơi ngả vàng; mỗi khóm một sắc
vec4 diffuseColor = vec4(aLook.rgb, 1.); { vec3 vWp = aPlace.xyz; ${o.look?.color ?? ''} }
vG = diffuseColor.rgb * mix(vec3(.8), vec3(1.62, 1.5, 1.2) * (1. + .22 * gust), aTip) * (.88 + .24 * fract(aPlace.w * 5.3));`)}`;
    s.fragmentShader = `varying vec3 vG;\n${s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vG;').replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); nonPerturbedNormal = normal;`)}`;
  };
  mat.customProgramCacheKey = () => `grass${o.look?.color ?? ''}`;
  vivid(mat, o.vivid);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = -1; // trước mọi lớp mờ khác: vòng báo, vệt trên đất nằm trên cỏ
  return {
    mesh, count, time,
    amount(k) { geo.instanceCount = Math.round(count * k); mesh.visible = geo.instanceCount > 0; },
    dispose() { geo.dispose(); mat.dispose(); mesh.removeFromParent(); },
  };
}
