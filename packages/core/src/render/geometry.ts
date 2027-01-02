// Tiện ích dựng hình low-poly: tô màu đỉnh, biến đổi, gộp.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

await MeshoptSimplifier.ready;
/** giảm tam giác model nặng: hàn đỉnh trùng (bỏ pháp tuyến để cạnh cứng không chặn) rồi rút gọn */
export function lod(src: THREE.BufferGeometry, keep: number, flat = true, error = 0.08): THREE.BufferGeometry {
  const bare = src.clone(); bare.deleteAttribute('normal');
  const g = mergeVertices(bare), idx = Uint32Array.from(g.index!.array), pos = g.attributes.position.array as Float32Array;
  const [out] = MeshoptSimplifier.simplify(idx, pos, 3, Math.floor((idx.length * keep) / 3) * 3, error, ['Prune']);
  g.setIndex(new THREE.BufferAttribute(out, 1));
  const res = flat ? g.toNonIndexed() : g;
  res.computeVertexNormals();
  return res;
}

/** danh sách tam giác rút gọn trên đúng các đỉnh cũ, xương và màu còn nguyên. `error`: lệch tối đa so với bề ngang model */
export function thin(g: THREE.BufferGeometry, keep: number, error: number): Uint32Array {
  const p = g.attributes.position, pos = new Float32Array(p.count * 3), idx = Uint32Array.from(g.index!.array);
  for (let i = 0; i < p.count; i++) { pos[i * 3] = p.getX(i); pos[i * 3 + 1] = p.getY(i); pos[i * 3 + 2] = p.getZ(i); }
  return MeshoptSimplifier.simplify(idx, pos, 3, Math.floor((idx.length * keep) / 3) * 3, error, ['Prune'])[0];
}

const col = new THREE.Color(), mat = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
/** đặt hình vào vị trí (sửa trực tiếp) */
export function place(g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0): THREE.BufferGeometry {
  if (typeof s === 'number') scl.setScalar(s); else scl.set(...s);
  return g.applyMatrix4(mat.compose(pos.set(x, y, z), quat.setFromEuler(eul.set(rx, ry, rz, 'YXZ')), scl));
}
/** hình không chỉ số, mặt phẳng, một màu; jit: chênh sáng ngẫu nhiên theo mặt */
export function paint(src: THREE.BufferGeometry, hex: number, jit = 0, rand: () => number = Math.random): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  g.deleteAttribute('uv'); g.computeVertexNormals();
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  col.set(hex);
  for (let i = 0; i < n; i += 3) {
    const k = 1 + (rand() - 0.5) * jit;
    for (let v = i; v < i + 3; v++) { c[v * 3] = col.r * k; c[v * 3 + 1] = col.g * k; c[v * 3 + 2] = col.b * k; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(list.map((l) => (l.index ? l.toNonIndexed() : l)));
  if (!g) throw new Error('Không gộp được hình học');
  g.computeBoundingSphere();
  return g;
}
export const box = (w: number, h: number, d: number, hex: number, jit = 0.08) => paint(new THREE.BoxGeometry(w, h, d), hex, jit);
export const cyl = (r0: number, r1: number, h: number, seg: number, hex: number, jit = 0.1, open = false) => paint(new THREE.CylinderGeometry(r0, r1, h, seg, 1, open), hex, jit);
/** thanh nối hai điểm */
export function beam(a: THREE.Vector3, b: THREE.Vector3, r: number, hex: number, seg = 3): THREE.BufferGeometry {
  const d = b.clone().sub(a), g = cyl(r, r, d.length(), seg, hex, 0.05, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}
/** đá / tán cây: khối đa diện bị làm méo, đỉnh trùng nhau méo giống nhau */
export function blob(r: number, detail: number, hex: number, rand: () => number, rough = 0.25, jit = 0.12): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, seed = rand() * 100;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = Math.sin((x * 12.9 + y * 78.2 + z * 37.7) / r + seed) * 43758.5;
    const k = 1 + (h - Math.floor(h) - 0.5) * 2 * rough;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return paint(g, hex, jit, rand);
}
/**
 * Pháp tuyến mượt theo góc cho hình dựng bằng code: đỉnh trùng vị trí được hàn pháp tuyến nếu hai mặt gập nhau dưới `deg` độ.
 * Màu vẫn theo từng mặt. Trả hình không chỉ số; hình đưa vào nếu không chỉ số sẽ bị sửa trực tiếp.
 */
export const smoothByAngle = (g: THREE.BufferGeometry, deg = 60): THREE.BufferGeometry => toCreasedNormals(g, THREE.MathUtils.degToRad(deg));
/**
 * Pháp tuyến nghiêng về mặt lớn: mặt lớn giữ phẳng, mép vát chuyển mượt từ mặt này sang mặt kia, nên đồ góc cạnh trông như bo tròn mà không thêm tam giác nào.
 * Hai mặt gập nhau quá `deg` độ vẫn là cạnh sắc. Trả hình có chỉ số; hình đưa vào không bị sửa.
 */
export function soften(src: THREE.BufferGeometry, deg = 62): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone(), p = g.attributes.position, n = p.count, faces = n / 3, cos = Math.cos(THREE.MathUtils.degToRad(deg));
  const nor = new Float32Array(faces * 3), area = new Float32Array(faces), turn = new Float32Array(n), id = new Int32Array(n), at = new Map<number, number>(), here: number[][] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let f = 0; f < faces; f++) {
    for (let k = 0; k < 3; k++) {
      const i = f * 3 + k, q = v[k].fromBufferAttribute(p, i), key = (Math.round(q.x * 2000) * 1e5 + Math.round(q.y * 2000)) * 1e5 + Math.round(q.z * 2000); // ô 0,5 mm
      let w = at.get(key); if (w === undefined) { at.set(key, (w = here.length)); here.push([]); }
      id[i] = w; here[w].push(i);
    }
    c.crossVectors(a.subVectors(v[1], v[0]), b.subVectors(v[2], v[0])); area[f] = c.length() / 2; c.normalize().toArray(nor, f * 3);
    for (let k = 0; k < 3; k++) turn[f * 3 + k] = a.subVectors(v[(k + 1) % 3], v[k]).angleTo(b.subVectors(v[(k + 2) % 3], v[k])) || 0;
  }
  const dot = (i: number, j: number) => nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2];
  // một mặt phẳng bị cắt thành nhiều tam giác vẫn tính là một mặt: gộp diện tích các tam giác đồng phẳng kề nhau
  const own = Int32Array.from({ length: faces }, (_, i) => i), find = (i: number): number => { while (own[i] !== i) i = own[i] = own[own[i]]; return i; }, edge = new Map<number, number>();
  for (let f = 0; f < faces; f++) for (let k = 0; k < 3; k++) {
    const x = id[f * 3 + k], y = id[f * 3 + ((k + 1) % 3)], key = x < y ? x * here.length + y : y * here.length + x, o = edge.get(key);
    if (o === undefined) edge.set(key, f); else if (dot(o, f) > 0.9994) own[find(f)] = find(o);
  }
  const whole = new Float32Array(faces); for (let f = 0; f < faces; f++) whole[find(f)] += area[f];
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const f = (i / 3) | 0; c.set(0, 0, 0);
    for (const j of here[id[i]]) { const h = (j / 3) | 0; if (dot(f, h) >= cos) { const w = Math.pow(whole[find(h)], 1.5) * turn[j]; c.x += nor[h * 3] * w; c.y += nor[h * 3 + 1] * w; c.z += nor[h * 3 + 2] * w; } }
    if (c.lengthSq() < 1e-24) c.fromArray(nor, f * 3);
    c.normalize().toArray(out, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return mergeVertices(g, 1e-4);
}
