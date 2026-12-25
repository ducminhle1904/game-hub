// Làm tròn dáng viền hình low poly: chia cạnh và đẩy điểm giữa theo mặt cong PN triangles.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface RoundOptions {
  /** số tam giác được thêm tối đa */ budget: number;
  /** cạnh giữa hai mặt gập quá số độ này coi là cạnh sắc: giữ thẳng và tô sắc */ crease?: number;
  /** cỡ vật để tính độ phồng; mặc định cạnh dài nhất của hộp bao */ size?: number;
}

/** phần cỡ vật một điểm được dời tối đa ở lần chia 1 và 2 (cộng lại 3%) */
const CAP = [0.018, 0.007];

type Attrs = Record<string, { n: number; data: number[] }>;

/**
 * Trả hình mới không chỉ số, giữ mọi thuộc tính (nội suy, kể cả xương); hình đưa vào không bị sửa.
 * Tam giác chỉ dồn vào cạnh cong nhất nên nằm trong `budget` với hình nặng hay nhẹ. Cạnh sắc, cạnh hở giữ thẳng.
 */
export function round(src: THREE.BufferGeometry, o: RoundOptions): THREE.BufferGeometry {
  const flat = src.index ? src.toNonIndexed() : src;
  const names = Object.keys(flat.attributes).filter((k) => k !== 'normal');
  let attrs: Attrs = {};
  for (const name of names) {
    const a = flat.getAttribute(name), data: number[] = [];
    for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) data.push(a.getComponent(i, j));
    attrs[name] = { n: a.itemSize, data };
  }
  flat.computeBoundingBox();
  const dim = flat.boundingBox!.getSize(new THREE.Vector3());
  const size = o.size ?? Math.max(dim.x, dim.y, dim.z), cos = Math.cos(((o.crease ?? 70) * Math.PI) / 180);
  let budget = o.budget;
  for (const cap of CAP) {
    const next = split(attrs, size, cos, cap * size, budget);
    budget -= (next.position.data.length - attrs.position.data.length) / 9;
    attrs = next;
  }

  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const { n, data } = attrs[name], Type = name === 'skinIndex' ? Uint16Array : Float32Array;
    out.setAttribute(name, new THREE.BufferAttribute(new Type(data), n));
  }
  // toCreasedNormals hàn đỉnh theo ô 0,01 đơn vị: phóng cho vật dài 1000 đơn vị rồi thu lại, kẻo vật nhỏ bị hàn nhầm
  const k = 1000 / size;
  out.scale(k, k, k);
  toCreasedNormals(out, Math.acos(cos));
  const p = out.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) / k, p.getY(i) / k, p.getZ(i) / k);
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}

function split(attrs: Attrs, size: number, cos: number, cap: number, budget: number): Attrs {
  const pos = attrs.position.data, verts = pos.length / 3;
  // gom đỉnh trùng vị trí: mọi quyết định theo vị trí nên hai mặt kề luôn khớp, không hở mép
  const ids = new Map<number, number>(), id = new Int32Array(verts), at: THREE.Vector3[] = [], step = size * 1e-5;
  for (let i = 0; i < verts; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    // băm số cho nhanh (hàm chạy giữa trận); toạ độ quy về ô lưới, ba số đủ lẻ để khó trùng
    const h = Math.round(x / step) * 73856.093 + Math.round(y / step) * 19349.669 + Math.round(z / step) * 83.492791;
    let v = ids.get(h);
    if (v === undefined) { ids.set(h, (v = at.length)); at.push(new THREE.Vector3(x, y, z)); }
    id[i] = v;
  }
  const key = (a: number, b: number) => (a < b ? a * at.length + b : b * at.length + a);
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), faces: THREE.Vector3[] = [];
  /** cạnh → góc đầu (theo chỉ số đỉnh) của từng mặt dùng nó */
  const edges = new Map<number, number[]>();
  for (let f = 0; f < verts; f += 3) {
    faces.push(new THREE.Vector3().crossVectors(ab.subVectors(at[id[f + 1]], at[id[f]]), ac.subVectors(at[id[f + 2]], at[id[f]])).normalize());
    for (let c = f; c < f + 3; c++) {
      const k = key(id[c], id[f + ((c - f + 1) % 3)]), e = edges.get(k);
      if (e) e.push(c); else edges.set(k, [c]);
    }
  }
  const next = (c: number) => c - (c % 3) + ((c + 1) % 3);
  const smooth = (e: number[]) => e.length === 2 && faces[(e[0] / 3) | 0].dot(faces[(e[1] / 3) | 0]) >= cos;
  // nối các góc cùng điểm qua cạnh trơn thành nhóm: cạnh gập không kéo lệch pháp tuyến của mặt bên kia
  const group = new Int32Array(verts).map((_, i) => i);
  const find = (i: number) => { while (group[i] !== i) i = group[i] = group[group[i]]; return i; };
  const join = (a: number, b: number) => { group[find(a)] = find(b); };
  for (const e of edges.values()) {
    if (!smooth(e)) continue;
    for (const c of [e[0], next(e[0])]) join(c, id[e[1]] === id[c] ? e[1] : next(e[1]));
  }
  const normal = Array.from({ length: verts }, () => new THREE.Vector3());
  for (let c = 0; c < verts; c++) {
    const f = c - (c % 3), p = at[id[c]];
    normal[find(c)].addScaledVector(faces[f / 3], ab.subVectors(at[id[next(c)]], p).angleTo(ac.subVectors(at[id[next(next(c))]], p)));
  }
  // hai mặt áp lưng (vây mỏng) triệt tiêu nhau: để 0 thì điểm đó không kéo cạnh cong
  for (const n of normal) if (n.length() < 1e-3) n.set(0, 0, 0); else n.normalize();

  const bend: { key: number; mid: THREE.Vector3; sag: number }[] = [];
  for (const [k, e] of edges) {
    if (!smooth(e)) continue;
    const c = e[0], d = next(c), a = at[id[c]], b = at[id[d]], na = normal[find(c)], nb = normal[find(d)];
    ab.subVectors(b, a);
    // điểm giữa cạnh của mặt PN: (P1+P2)/2 - (w12·N1 + w21·N2)/8
    const off = new THREE.Vector3().addScaledVector(na, -ab.dot(na) / 8).addScaledVector(nb, ab.dot(nb) / 8).clampLength(0, cap);
    const sag = off.length();
    if (sag > size * 0.002) bend.push({ key: k, mid: off.add(a).addScaledVector(ab, 0.5), sag });
  }
  bend.sort((a, b) => b.sag - a.sag);
  const mids = new Map<number, THREE.Vector3>();
  for (const e of bend) { // chia một cạnh giữa hai mặt thêm đúng 2 tam giác
    if (budget < 2) break;
    mids.set(e.key, e.mid); budget -= 2;
  }

  const out: Attrs = {};
  for (const name in attrs) out[name] = { n: attrs[name].n, data: [] };
  /** đỉnh của tam giác con: một đỉnh cũ, hoặc [i, j] là điểm giữa cạnh */
  type V = number | [number, number];
  const emit = (v: V) => {
    if (typeof v === 'number') {
      for (const name in attrs) { const { n, data } = attrs[name]; for (let j = 0; j < n; j++) out[name].data.push(data[v * n + j]); }
      return;
    }
    const [i, j] = v, mid = mids.get(key(id[i], id[j]))!;
    for (const name in attrs) {
      const { n, data } = attrs[name];
      if (name === 'position') out[name].data.push(mid.x, mid.y, mid.z);
      else if (name !== 'skinIndex' && name !== 'skinWeight') for (let c = 0; c < n; c++) out[name].data.push((data[i * n + c] + data[j * n + c]) / 2);
    }
    if (!attrs.skinIndex) return;
    // chỉ số xương không nội suy được: gộp trọng số hai đầu, giữ 4 xương nặng nhất
    const bones = new Map<number, number>();
    for (const q of [i, j]) for (let c = 0; c < 4; c++) {
      const b = attrs.skinIndex.data[q * 4 + c];
      bones.set(b, (bones.get(b) ?? 0) + attrs.skinWeight.data[q * 4 + c] / 2);
    }
    const top = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1;
    for (let c = 0; c < 4; c++) { out.skinIndex.data.push(top[c]?.[0] ?? 0); out.skinWeight.data.push((top[c]?.[1] ?? 0) / sum); }
  };
  const tri = (a: V, b: V, c: V) => { emit(a); emit(b); emit(c); };
  for (let f = 0; f < verts; f += 3) {
    const v = [f, f + 1, f + 2], cut = v.map((i, c) => mids.has(key(id[i], id[v[(c + 1) % 3]])));
    const count = cut.filter(Boolean).length;
    if (count === 0) { tri(f, f + 1, f + 2); continue; }
    // xoay tam giác cho cạnh được chia (hoặc cạnh không chia, khi có hai) về vị trí đầu, giữ chiều quay
    const r = count === 1 ? cut.indexOf(true) : count === 2 ? cut.indexOf(false) : 0;
    const [a, b, c] = [v[r], v[(r + 1) % 3], v[(r + 2) % 3]];
    const ab_: V = [a, b], bc: V = [b, c], ca: V = [c, a];
    if (count === 1) { tri(a, ab_, c); tri(ab_, b, c); }
    else if (count === 2) { tri(a, b, bc); tri(a, bc, ca); tri(ca, bc, c); } // cạnh ca và bc chia, ab thẳng
    else { tri(a, ab_, ca); tri(ab_, b, bc); tri(ca, bc, c); tri(ab_, bc, ca); }
  }
  return out;
}
