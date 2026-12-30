// Nền của map có cỏ: lối mòn và sân đá cuội tô thẳng lên mặt cỏ, mép uốn tự nhiên thay cho tấm hộp cạnh thẳng băng. Chỉ là hình, va chạm không đổi.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Block, MapData } from '../../../shared/types.ts';
import { rng } from '@hub/core/math.ts';

/** điểm ảnh mỗi mét của bản đồ nền: đủ mịn vì mép còn được shader uốn lại */ const PPM = 8;
/** kiểu đất, ghi ở alpha: 0 là cỏ. Giữa cỏ và đá cuội nội suy qua mức của đất nên quanh sân tự có viền đất */
const KIND: Partial<Record<NonNullable<Block['mat']>, number>> = { dirt: 128, cobble: 255 };

/** tấm mỏng sát đất trên map cỏ: tô vào nền, khỏi dựng khối */
export const painted = (map: MapData, b: Block): boolean => map.env.base.mat === 'grass' && b.shape === 'box' && !b.solid && b.mat !== undefined && b.mat in KIND && b.y + b.h <= 0.06;

export interface Ground { map: THREE.DataTexture; /** góc và 1 / cỡ, để đổi toạ độ thế giới ra chỗ đọc */ at: THREE.Vector4 }
export function paintGround(map: MapData, x: number, z: number, w: number, d: number): Ground {
  const W = Math.ceil(w * PPM), H = Math.ceil(d * PPM), px = new Uint8Array(W * H * 4), x0 = x - w / 2, z0 = z - d / 2;
  const put = (i: number, color: number, kind: number) => { px[i] = color >> 16; px[i + 1] = (color >> 8) & 255; px[i + 2] = color & 255; px[i + 3] = kind; };
  for (let i = 0; i < px.length; i += 4) put(i, map.env.base.top, 0);
  for (const b of map.blocks) {
    if (!painted(map, b)) continue;
    const r = (b.r * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r), far = Math.hypot(b.w, b.d) / 2, at = (v: number, o: number) => Math.round((v - o) * PPM);
    for (let j = Math.max(0, at(b.z - far, z0)); j < Math.min(H, at(b.z + far, z0)); j++) for (let i = Math.max(0, at(b.x - far, x0)); i < Math.min(W, at(b.x + far, x0)); i++) {
      const dx = x0 + (i + 0.5) / PPM - b.x, dz = z0 + (j + 0.5) / PPM - b.z;
      if (Math.abs(dx * c - dz * s) < b.w / 2 && Math.abs(dx * s + dz * c) < b.d / 2) put((j * W + i) * 4, b.color, KIND[b.mat!]!);
    }
  }
  const t = new THREE.DataTexture(px, W, H);
  t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { map: t, at: new THREE.Vector4(x0, z0, 1 / w, 1 / d) };
}

/** Hoa dại mọc thành đám trên cỏ. `turf`: cao độ mặt cỏ ở đây, null = không có cỏ. */
export function buildFlowers(map: MapData, colors: readonly number[], turf: (x: number, z: number) => number | null): THREE.InstancedMesh {
  const rand = rng(map.seed + 11), b = map.bounds, at: [number, number, number, number][] = [];
  for (let k = 0; k < 90; k++) {
    const cx = b.x0 + rand() * (b.x1 - b.x0), cz = b.z0 + rand() * (b.z1 - b.z0), kind = Math.floor(rand() * colors.length);
    for (let i = 3 + Math.floor(rand() * 5); i--; ) { const a = rand() * 6.283, r = 0.15 + rand() * 0.75, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = turf(x, z); if (y !== null) at.push([x, y, z, kind]); }
  }
  const tone = (g: THREE.BufferGeometry, hex: number) => { const c = new THREE.Color(hex), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); g.deleteAttribute('uv'); return g; };
  // năm cánh hở nhau quanh một nhuỵ, hơi cụp như cái bát
  const petals = Array.from({ length: 5 }, (_, i) => tone(new THREE.CircleGeometry(0.062, 5).scale(1, 0.72, 1).translate(0.068, 0, 0).rotateX(-Math.PI / 2).rotateZ(0.3).rotateY((i * Math.PI * 2) / 5), 0xffffff).toNonIndexed());
  const g = mergeGeometries([...petals, tone(new THREE.IcosahedronGeometry(0.036, 0), 0xffc93c)])!.translate(0, 0.2, 0);
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), at.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  at.forEach(([x, y, z, kind], i) => {
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.7, rand() * 6.283, (rand() - 0.5) * 0.7)), new THREE.Vector3().setScalar(0.8 + rand() * 0.5));
    mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(colors[kind]).multiplyScalar(0.92 + rand() * 0.12));
  });
  for (const o of petals) o.dispose();
  mesh.receiveShadow = true;
  return mesh;
}
