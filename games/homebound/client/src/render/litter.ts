// Đồ rải mặt đất: sỏi và phiến đá dẹt ven bốn lối, đất vụn quanh rãnh trượt, tấm sàn kim loại ở trại.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '@hub/core/math.ts';
import type { MapData } from '../../../shared/map.ts';
import { Culler, solid } from './materials.ts';
import { meshHeight, skidOf } from './terrain.ts';

const TONES = [0x9a9aae, 0x7f8298, 0xbcae94, 0x7f9a92];

export function buildStones(map: MapData): THREE.BatchedMesh {
  const rand = rng(map.seed + 21), N = 2600, geo = new THREE.DodecahedronGeometry(1, 0);
  geo.deleteAttribute('uv');
  const mesh = new THREE.BatchedMesh(N, geo.attributes.position.count, 1, solid({ vertexColors: false, roughness: 0.9, flatShading: true }, 1.1)), culler = new Culler();
  const gid = mesh.addGeometry(geo);
  geo.dispose();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  let n = 0;
  const put = (x: number, z: number, w: number, h: number, color: number) => {
    if (n >= N) return;
    q.setFromEuler(e.set((rand() - 0.5) * 0.2, rand() * 6.3, (rand() - 0.5) * 0.2));
    const y = meshHeight(map, x, z) + h * 0.25, id = mesh.addInstance(gid);
    mesh.setMatrixAt(id, m.compose(p.set(x, y, z), q, s.set(w, h, w * (0.6 + rand() * 0.5))));
    mesh.setColorAt(id, c.set(color).multiplyScalar(0.85 + rand() * 0.3));
    culler.add({ x, y, z, rad: w, hide: w > 0.15 ? 55 : 30, lod: 1e9, parts: [{ mesh, id, near: gid, far: gid }] });
    n++;
  };
  // ven lối: phần lớn sỏi nhỏ, thỉnh thoảng một phiến dẹt
  for (const line of map.paths) for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = 0; d < len; d += 0.24) {
      const side = (rand() < 0.5 ? -1 : 1) * (0.9 + rand()), x = a.x + ((b.x - a.x) * d) / len - ((b.z - a.z) / len) * side, z = a.z + ((b.z - a.z) * d) / len + ((b.x - a.x) / len) * side;
      if (map.pathDist(x, z) < 0.85 || Math.hypot(x, z) < 3.4 || (map.water && Math.hypot(x - map.water.x, z - map.water.z) < map.water.r && meshHeight(map, x, z) < map.water.y)) continue;
      if (rand() < 0.12) put(x, z, 0.22 + rand() * 0.2, 0.05, TONES[Math.floor(rand() * 2)]);
      else put(x, z, 0.04 + rand() * rand() * 0.1, 0.035 + rand() * 0.035, TONES[Math.floor(rand() * 4)]);
    }
  }
  const k = skidOf(map);
  for (let i = 0; i < 200; i++) {
    const along = rand() * 14, side = (rand() < 0.5 ? -1 : 1) * (1.9 + rand() * 1.1) * (1 - along / 24);
    put(k.x + k.z * along - k.w * side, k.y + k.w * along + k.z * side, 0.08 + rand() * rand() * 0.34, 0.07 + rand() * 0.14, 0x6d5a78);
  }
  culler.attach(mesh);
  mesh.receiveShadow = true;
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
  // lối lát tới cửa khoang ngủ và kho
  for (const to of [map.bed, map.store]) {
    const d = Math.hypot(to.x, to.z), yaw = Math.atan2(to.x, to.z);
    for (let r = 3; r < d - 0.6; r += 1.1) plate((to.x / d) * r, (to.z / d) * r, 1.3, 0.95, yaw);
  }
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  const mesh = new THREE.Mesh(geo, solid({ roughness: 0.55, metalness: 0.25 }, 1.1));
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
