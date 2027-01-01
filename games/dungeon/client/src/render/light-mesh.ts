// Lưới nhẹ của nhân vật cho những lượt không ai nhìn thẳng vào: bóng đổ, lớp khoét lửa và viền. Cùng đỉnh, cùng xương với lưới đầy đủ,
// các danh sách tam giác nhẹ nối vào sau danh sách đầy đủ nên không thêm bộ đệm đỉnh. Lượt vẽ hình không đổi.
import * as THREE from 'three';
import { thin } from '@hub/core/render/geometry.ts';

/** mảnh rời nhỏ hơn ngần này (so với nửa bề ngang model, cỡ 20 cm) nằm lọt trong viền của mảnh lớn cạnh nó */
const PIECE = 0.2;
/** Chỉ giữ các mảnh lớn, nguyên từng tam giác. Viền không rút gọn được như bóng: lưới hụt 2 cm là viền đứt ở gấu váy. */
function pieces(g: THREE.BufferGeometry): number[] {
  const p = g.attributes.position, ix = g.index!.array, first = new Map<string, number>(), up: number[] = [];
  const find = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; up.push(first.get(k) ?? i); if (up[i] === i) first.set(k, i); }
  for (let i = 0; i < ix.length; i += 3) { up[find(ix[i + 1])] = find(ix[i]); up[find(ix[i + 2])] = find(ix[i]); }
  const box = new Map<number, THREE.Box3>(), v = new THREE.Vector3(), out: number[] = [];
  for (const i of ix) { const r = find(i); let b = box.get(r); if (!b) box.set(r, (b = new THREE.Box3())); b.expandByPoint(v.fromBufferAttribute(p, i)); }
  const big = new Set([...box].filter(([, b]) => b.min.distanceTo(b.max) >= PIECE).map(([r]) => r));
  for (let i = 0; i < ix.length; i += 3) if (big.has(find(ix[i]))) out.push(ix[i], ix[i + 1], ix[i + 2]);
  return out;
}

interface Cut { full: number; low: number; /** hình chỉ gồm lưới rút gọn */ light: THREE.BufferGeometry; /** hình chỉ gồm các mảnh lớn */ line: THREE.BufferGeometry }
const cuts = new WeakMap<THREE.BufferGeometry, Cut>();
function cut(g: THREE.BufferGeometry): Cut {
  let c = cuts.get(g);
  if (!c) {
    const src = g.index!, low = thin(g, 0.15, 0.013), rim = pieces(g), full = src.count, idx = new (src.array.constructor as Uint32ArrayConstructor)(full + low.length + rim.length);
    idx.set(src.array); idx.set(low, full); idx.set(rim, full + low.length);
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, full);
    const part = (from: number, n: number) => { const s = new THREE.BufferGeometry(); s.attributes = g.attributes; s.setIndex(g.index); s.setDrawRange(from, n); return s; };
    cuts.set(g, (c = { full, low: low.length, light: part(full, low.length), line: part(full + low.length, rim.length) }));
  }
  return c;
}
export const lightOf = (g: THREE.BufferGeometry): THREE.BufferGeometry => cut(g).light;
export const lineOf = (g: THREE.BufferGeometry): THREE.BufferGeometry => cut(g).line;
/** bóng của `m` vẽ bằng lưới nhẹ */
export function lightShadow(m: THREE.Mesh): void {
  const g = m.geometry, { full, low } = cut(g);
  m.onBeforeShadow = () => g.setDrawRange(full, low);
  m.onAfterShadow = () => g.setDrawRange(0, full);
}
