// Kho hình mịn cho quái và đồ đeo dựng bằng code ở client, cùng cách nặn với packages/assets/tools/dungeon/sculpt.mjs.
// Dùng: mold([piece(limb(...), 0xaabbcc, MATTER.bone), piece(ball(0.2), (p) => tint(RED, p.y), MATTER.cloth, { at: [0, 1, 0] })]) rồi gắn vào lưới có `userData.skin = true`.
// Màu đỉnh bốn kênh, alpha là loại bề mặt (MATTER) hoặc độ tự sáng từ 0,1 tới 1: xem actor-material.ts.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { merge } from '@hub/core/render/geometry.ts';

export type V = [number, number, number];
export type Tone = number | THREE.Color | ((p: THREE.Vector3) => number | THREE.Color);

export const ss = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const bump = (x: number, s: number): number => Math.exp(-(x / s) * (x / s));
/** màu sáng lên hay tối đi k lần */
export const tint = (hex: number, k: number): THREE.Color => new THREE.Color(hex).multiplyScalar(k);
/** pha hai màu */
export const blend = (a: number, b: number, t: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), t);
/** góc gãy của khối (độ): hai mặt lệch nhau dưới mức này thì bóng liền. 180 = mượt hết, 40 = giữ cạnh sắc */
export const crease = <G extends THREE.BufferGeometry>(g: G, deg: number): G => { g.userData.crease = deg; return g; };

/** Mặt cong f(u, v) -> [x, y, z]: u chạy về +X khi nhìn từ trước, v chạy xuống thì mặt quay ra ngoài. wrap: khép vòng theo u. */
export function surf(nu: number, nv: number, f: (u: number, v: number) => V, { wrap = false, deg = 180 } = {}): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], w = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(wrap && i === nu ? 0 : i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + w; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return crease(g, deg);
}
interface LimbOpts { /** số đốt dọc */ n?: number; /** số cạnh vòng */ k?: number; deg?: number; /** bẹp theo hai trục của tiết diện */ flat?: [number, number] }
/** Ống cong qua các điểm, bán kính r(t, góc): sừng, đuôi, xương, dây, nếp vải cuộn. */
export function limb(pts: V[], r: number | ((t: number, a: number) => number), { n = 12, k = 10, deg = 180, flat = [1, 1] }: LimbOpts = {}): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), fr = c.computeFrenetFrames(n, false), at = Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n));
  return surf(k, n, (u, v) => {
    const i = Math.round(v * n), a = -u * Math.PI * 2, q = typeof r === 'function' ? r(i / n, a) : r, N = fr.normals[i], B = fr.binormals[i], x = Math.cos(a) * q * flat[0], y = Math.sin(a) * q * flat[1];
    return [at[i].x + N.x * x + B.x * y, at[i].y + N.y * x + B.y * y, at[i].z + N.z * x + B.z * y];
  }, { wrap: true, deg });
}
/** ống hai đầu tròn */
export function capsule(pts: V[], r: number | ((t: number) => number), { cap = 0.16, ...o }: LimbOpts & { cap?: number } = {}): THREE.BufferGeometry {
  const end = (t: number) => 1 - Math.max(0, 1 - t / cap) ** 2;
  return limb(pts, (t) => (typeof r === 'function' ? r(t) : r) * Math.sqrt(Math.max(0, Math.min(1, end(t)) * end(1 - t))) + 0.0004, o);
}
/** xương dài hai đầu phình */
export const bone = (a: V, b: V, r: number): THREE.BufferGeometry => limb([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], (t) => r * (0.62 + 0.55 * (bump(t - 0.07, 0.11) + bump(t - 0.93, 0.11))) * (t <= 0 || t >= 1 ? 0.35 : 1), { n: 8, k: 8 });
export const ball = (r: number, detail = 2): THREE.BufferGeometry => crease(new THREE.IcosahedronGeometry(r, detail), 180);
/** khối tiện quanh trục Y: [[bán kính, cao], ...] từ dưới lên */
export const lathe = (pts: [number, number][], n = 20, deg = 50): THREE.BufferGeometry => crease(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), deg);
/** vòng tròn; trục 'y' nằm ngang ôm cổ, ôm cán, 'x' ôm cánh tay, 'z' nhìn từ trước */
export const hoop = (r: number, t: number, axis: 'x' | 'y' | 'z' = 'y', n = 24, k = 7): THREE.BufferGeometry => { const g = new THREE.TorusGeometry(r, t, k, n); if (axis === 'x') g.rotateY(Math.PI / 2); if (axis === 'y') g.rotateX(Math.PI / 2); return crease(g, 180); };
/** Tấm vải rủ, mép dưới rách: x(u), từ y0 xuống y1, rộng w, `tear` = sâu vết rách */
export const rag = (w: number, y0: number, y1: number, z: (x: number, v: number) => number, tear = 0.08, nu = 14, nv = 7): THREE.BufferGeometry => surf(nu, nv, (u, v) => {
  const x = u * 2 - 1, cut = [0, 1, 0.3, 0.85, 0.15, 0.6][Math.round(u * nu) % 6] * tear; return [x * w, lerp(y0, y1 + cut, v), z(x, v)];
});

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
interface PieceOpts { at?: V; rot?: V; size?: number | V; /** màu mặt sau: dùng cho tấm mỏng nhìn được hai phía */ two?: Tone }
/** Một mảnh: khối, màu (số, Color, hoặc hàm theo điểm), loại bề mặt hay độ tự sáng. */
export function piece(geo: THREE.BufferGeometry, color: Tone, matter = 0, { at = [0, 0, 0], rot = [0, 0, 0], size = 1, two }: PieceOpts = {}): THREE.BufferGeometry {
  const deg = (geo.userData.crease as number | undefined) ?? 48, bare = new THREE.BufferGeometry();
  bare.setAttribute('position', geo.attributes.position.clone()); if (geo.index) bare.setIndex(geo.index);
  const s: V = typeof size === 'number' ? [size, size, size] : size;
  bare.applyMatrix4(M.compose(P.set(...at), Q.setFromEuler(E.set(...rot)), S.set(...s)));
  const g = bare.index ? bare.toNonIndexed() : bare, pos = g.attributes.position;
  // co theo một trục âm là lật mặt: đảo lại chiều tam giác
  const flip = (src: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => { for (let i = 0; i < src.count; i += 3) for (let k = 0; k < src.itemSize; k++) { const t = src.getComponent(i + 1, k); src.setComponent(i + 1, k, src.getComponent(i + 2, k)); src.setComponent(i + 2, k, t); } };
  if (s[0] * s[1] * s[2] < 0) flip(pos);
  const dye = (h: THREE.BufferGeometry, c: Tone) => {
    const p = h.attributes.position, out = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const v = typeof c === 'function' ? c(P.fromBufferAttribute(p, i)) : c; if (v instanceof THREE.Color) C.copy(v); else C.setHex(v); out.set([C.r, C.g, C.b, matter], i * 4); }
    h.setAttribute('color', new THREE.BufferAttribute(out, 4));
    return toCreasedNormals(h, THREE.MathUtils.degToRad(Math.min(deg, 179)));
  };
  if (two === undefined) return dye(g, color);
  const back = g.clone(); flip(back.attributes.position);
  return merge([dye(g, color), dye(back, two)]);
}
/** Gộp các mảnh thành một lưới; tối dần phía bụng và phía chân cho có khối. y0..y1: khoảng cao để chuyển sáng, bỏ trống = theo khối. */
export function mold(list: THREE.BufferGeometry[], { belly = 0.34, foot = 0.72, y0, y1 }: { /** mặt úp xuống tối đi bao nhiêu */ belly?: number; /** độ sáng ở chỗ thấp nhất */ foot?: number; y0?: number; y1?: number } = {}): THREE.BufferGeometry {
  const g = merge(list), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  g.computeBoundingBox(); const b = g.boundingBox!, lo = y0 ?? b.min.y, hi = y1 ?? b.max.y;
  for (let i = 0; i < p.count; i++) {
    if (c.getW(i) >= 0.1) continue;
    const k = lerp(foot, 1.06, ss(lo, hi, p.getY(i))) * (1 - belly * ss(0.25, -0.9, n.getY(i)));
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return g;
}
