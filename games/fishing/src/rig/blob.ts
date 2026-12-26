// Đúc khối da liền từ các đốt tròn: hợp mềm khoảng cách rồi dựng lưới (surface nets), pháp tuyến lấy từ trường nên không thấy mối nối.
import * as THREE from 'three';

export interface Seg { a: THREE.Vector3; b: THREE.Vector3; ra: number; rb: number }
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function seg(s: Seg, x: number, y: number, z: number): number {
  const bx = s.b.x - s.a.x, by = s.b.y - s.a.y, bz = s.b.z - s.a.z, px = x - s.a.x, py = y - s.a.y, pz = z - s.a.z;
  const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - s.ra - (s.rb - s.ra) * h;
}
/** palm: các đốt lòng bàn tay, hoà rộng; fingers: từng ngón, giữa các ngón chỉ hoà rất hẹp để còn khe */
export function blob(palm: Seg[], fingers: Seg[][], hex: number, cell = 0.0078): THREE.BufferGeometry {
  const f = (x: number, y: number, z: number) => {
    let p = 1, g = 1;
    for (const s of palm) p = smin(p, seg(s, x, y, z), 0.022);
    for (const c of fingers) { let d = 1; for (const s of c) d = smin(d, seg(s, x, y, z), 0.005); g = smin(g, d, 0.0035); }
    return smin(p, g, 0.014);
  };
  const box = new THREE.Box3();
  for (const s of [...palm, ...fingers.flat()]) for (const v of [s.a, s.b]) box.expandByPoint(v);
  box.expandByScalar(Math.max(...palm.map((s) => Math.max(s.ra, s.rb))) + cell * 2);
  const o = box.min, n = box.getSize(new THREE.Vector3()).divideScalar(cell).ceil(), nx = n.x + 1, ny = n.y + 1, nz = n.z + 1;
  const v = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(o.x + i * cell, o.y + j * cell, o.z + k * cell);
  const id = new Int32Array(v.length).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [], e = 0.0008, m = new THREE.Vector3();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const edge = (ax: number, ay: number, az: number, d: number) => { // cạnh ô bắt đầu ở (ax, ay, az), dọc trục d
      const p = v[at(i + ax, j + ay, k + az)], q = v[at(i + ax + +(d === 0), j + ay + +(d === 1), k + az + +(d === 2))];
      if (p < 0 === q < 0) return;
      const t = p / (p - q); sx += ax + (d === 0 ? t : 0); sy += ay + (d === 1 ? t : 0); sz += az + (d === 2 ? t : 0); c++;
    };
    for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) { edge(0, u, w, 0); edge(u, 0, w, 1); edge(u, w, 0, 2); }
    if (!c) continue;
    id[at(i, j, k)] = pos.length / 3;
    let x = o.x + (i + sx / c) * cell, y = o.y + (j + sy / c) * cell, z = o.z + (k + sz / c) * cell;
    for (let r = 0; r < 2; r++) { // kéo đỉnh về đúng mặt
      const d = f(x, y, z); m.set(f(x + e, y, z) - d, f(x, y + e, z) - d, f(x, y, z + e) - d).normalize();
      if (r === 0) { x -= m.x * d; y -= m.y * d; z -= m.z * d; }
    }
    pos.push(x, y, z); nor.push(m.x, m.y, m.z);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const col = new Float32Array(pos.length), c = new THREE.Color(hex);
  for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3)).setIndex(idx);
  const out = g.toNonIndexed(); g.dispose(); return out;
}
