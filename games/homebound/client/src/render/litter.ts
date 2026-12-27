// Đồ rải mặt đất: sỏi và phiến đá dẹt ven lối, đất vụn quanh rãnh trượt, tấm sàn kim loại trong trại.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '@hub/core/math.ts';
import type { MapData } from '../../../shared/map.ts';
import { solid } from './materials.ts';
import { DOOR, meshHeight, skidOf } from './terrain.ts';

const TONES = [0x9a9aae, 0x7f8298, 0xbcae94, 0x7f9a92];

export function buildStones(map: MapData): THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const rand = rng(map.seed + 21), N = 900, geo = new THREE.DodecahedronGeometry(1, 0);
  geo.deleteAttribute('uv');
  const mesh = new THREE.InstancedMesh(geo, solid({ vertexColors: false, roughness: 0.9, flatShading: true }, 1.1), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  let n = 0;
  const put = (x: number, z: number, w: number, h: number, color: number) => {
    if (n >= N) return;
    q.setFromEuler(e.set((rand() - 0.5) * 0.2, rand() * 6.3, (rand() - 0.5) * 0.2));
    mesh.setMatrixAt(n, m.compose(p.set(x, meshHeight(map, x, z) + h * 0.25, z), q, s.set(w, h, w * (0.6 + rand() * 0.5))));
    mesh.setColorAt(n++, c.set(color).multiplyScalar(0.85 + rand() * 0.3));
  };
  // ven lối: phần lớn sỏi nhỏ, thỉnh thoảng một phiến dẹt
  for (let tries = 0; n < 700 && tries < 60000; tries++) {
    const x = rand() * 80 - 14, z = rand() * 70 - 58, d = map.pathDist(x, z);
    if (d < 0.9 || d > 1.9 || Math.hypot(x, z) < 3.4) continue;
    if (rand() < 0.12) put(x, z, 0.22 + rand() * 0.2, 0.05, TONES[Math.floor(rand() * 2)]);
    else put(x, z, 0.04 + rand() * rand() * 0.1, 0.035 + rand() * 0.035, TONES[Math.floor(rand() * 4)]);
  }
  const k = skidOf(map);
  while (n < N) {
    const along = rand() * 14, side = (rand() < 0.5 ? -1 : 1) * (1.9 + rand() * 1.1) * (1 - along / 24);
    put(k.x + k.z * along - k.w * side, k.y + k.w * along + k.z * side, 0.08 + rand() * rand() * 0.34, 0.07 + rand() * 0.14, 0x6d5a78);
  }
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

export function buildPlates(map: MapData): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, color: number) => {
    const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
    return g;
  };
  /** tấm w x d tại (x, z), xoay yaw: nền tối viền ngoài, mặt sáng bên trong */
  const plate = (x: number, z: number, w: number, d: number, yaw: number) => {
    const y = meshHeight(map, x, z);
    for (const [sw, sd, h, color] of [[w, d, 0.04, 0x6c7092], [w - 0.16, d - 0.16, 0.055, 0xa9abc4]]) parts.push(paint(new THREE.BoxGeometry(sw, h, sd).translate(0, h / 2, 0).rotateY(yaw).translate(x, y, z), color));
  };
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; plate(map.dock.x + Math.sin(a) * 1.75, map.dock.z + Math.cos(a) * 1.75, 1.2, 0.9, a); }
  for (const p of map.camp) {
    if (!DOOR[p.m] || p.m === 'rover') continue;
    const d = Math.hypot(p.x, p.z), yaw = Math.atan2(-p.x, -p.z);
    for (let i = 0; i < 2; i++) { const r = d - DOOR[p.m] - i * 1.05; plate((p.x / d) * r, (p.z / d) * r, 1.5 - i * 0.3, 0.95, yaw); }
  }
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  const mesh = new THREE.Mesh(geo, solid({ roughness: 0.55, metalness: 0.25 }, 1.1));
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
