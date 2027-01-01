// Khối three.js và bộ gom mảnh cho model Hầm Ngục: tướng ở greek-*.mjs, quái hầm mộ ở bones*.mjs, đồ rời ở chieu.mjs. Mỗi mảnh gắn vào một khớp KayKit.
// Đồ trên thân dùng toạ độ dáng nghỉ. Vũ khí dùng toạ độ khe cầm: +Y dọc cán (giáo, trượng), khiên nằm trong mặt XY quay mặt +Z, cung dọc trục Z với bụng hướng -Y.
import * as THREE from 'three';
import { color } from './extras.mjs';
import { matterOf } from './polish.mjs';
import { achilles } from './greek-achilles.mjs';
import medea from './greek-medea.mjs';
import asclepius from './greek-asclepius.mjs';
import atalanta from './greek-atalanta.mjs';
import heracles from './greek-heracles.mjs';
import orpheus from './greek-orpheus.mjs';
import medusa from './greek-medusa.mjs';
import perseus from './greek-perseus.mjs';
import odysseus from './greek-odysseus.mjs';
import circe from './greek-circe.mjs';
import { bare, minion } from './bones.mjs';
import shooter from './bones-shooter.mjs';
import guard from './bones-guard.mjs';
import caster from './bones-caster.mjs';
import brute from './bones-brute.mjs';
import king from './bones-king.mjs';

const V = (p) => new THREE.Vector3(...p);

// ── Khối ──
/** góc gãy của khối (độ): mặt lệch nhau dưới mức này thì bóng mượt, trên thì giữ cạnh sắc. Không khai là 48 */
const soft = (g, deg = 180) => { g.userData.crease = deg; return g; };
export const lathe = (pts, n = 12, a = Math.PI * 2, s = 0) => soft(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n, s, a), 62);
export const ball = (r, d = 1) => soft(new THREE.IcosahedronGeometry(r, d));
export const gem = (r) => new THREE.OctahedronGeometry(r, 0);
export const cyl = (a, b, h, n = 8) => soft(new THREE.CylinderGeometry(a, b, h, n), 74);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const ring = (r, t, n = 20, k = 6) => soft(new THREE.TorusGeometry(r, t, k, n));
export const slab = (pts, d, bev = 0.012) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: d, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelSegments: 1 });
  return g.translate(0, 0, -d / 2);
};
/** ống theo đường cong, bán kính r(t) */
export function tube(pts, r, n = 16, k = 6) {
  const c = new THREE.CatmullRomCurve3(pts.map(V)), g = new THREE.TubeGeometry(c, n, 1, k), P = g.attributes.position;
  const R = typeof r === 'function' ? r : () => r;
  for (let i = 0; i <= n; i++) {
    const o = c.getPointAt(i / n), q = R(i / n);
    for (let j = 0; j <= k; j++) { const a = i * (k + 1) + j; P.setXYZ(a, o.x + (P.getX(a) - o.x) * q, o.y + (P.getY(a) - o.y) * q, o.z + (P.getZ(a) - o.z) * q); }
  }
  return soft(g);
}
/** lá nhọn hai đầu, dài theo Y, có gân nổi */
const leaf = (len, w) => gem(1).scale(w, len / 2, w * 0.35);

function trs(p = [0, 0, 0], rot = [0, 0, 0], s = 1) {
  return new THREE.Matrix4().compose(V(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], rot[3] ?? 'XYZ')), V(Array.isArray(s) ? s : [s, s, s]));
}

const shadeOf = (c) => (typeof c === 'number' ? color(c) : c);
/** màu có thể là hàm(điểm) -> mã hex hoặc bộ ba tuyến tính, để chuyển sắc trong một mảnh. Gom mảnh: add(khớp, khối, màu, vị trí, xoay, tỉ lệ, tuỳ chọn). `two` = màu mặt trong của tấm mỏng; `bind(p)` = [khớp2, trọng số]; `m` = ma trận đặt sau cùng. */
export function kit() {
  const out = [];
  function add(joint, geo, col, p, rot, s, { two, bind, m, smooth, matter } = {}) {
    const crease = smooth ? null : geo.userData.crease ?? 48, g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, M = trs(p, rot, s);
    if (m) M.premultiply(m);
    const tris = [], flip = M.determinant() < 0;
    for (let i = 0; i < P.count; i += 3) {
      const t = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, i + k).applyMatrix4(M));
      if (flip) t.reverse();
      const n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0]));
      if (n.length() > 1e-7) tris.push([t, n.normalize()]);
    }
    const emit = (c, back) => {
      const pos = [], nrm = [], idx = [], cols = typeof c === 'function' ? [] : null, joint2 = bind ? bind.joint : null, mix = [];
      for (const [t, n] of tris) {
        for (const v of back ? [t[0], t[2], t[1]] : t) {
          const w = back ? v.clone().addScaledVector(n, -0.01) : v;
          idx.push(pos.length); if (cols) cols.push(shadeOf(c(w.toArray()))); pos.push(w.toArray()); nrm.push((back ? n.clone().negate() : n).toArray());
          if (bind) mix.push(bind.mix(w));
        }
      }
      // bóng mượt: pháp tuyến toả từ tâm khối
      if (smooth && !back) { const o = new THREE.Vector3().setFromMatrixPosition(M); pos.forEach((v, i) => { nrm[i] = new THREE.Vector3(...v).sub(o).normalize().toArray(); }); }
      const one = cols ? cols[0] : shadeOf(c);
      out.push({ joint, joint2, mix, pos, nrm, idx, col: one, cols, matter: matter ?? matterOf(one, joint), crease });
    };
    emit(col, false);
    if (two !== undefined) emit(two, true);
  }
  return { add, out };
}

const HEROES = { achilles, medea, asclepius, atalanta, heracles, orpheus, medusa, perseus, odysseus, circe, minion, bare, shooter, guard, caster, brute, king };

/** `world(tên khớp)` = ma trận dáng nghỉ của khớp (cột trước). */
export const greek = Object.fromEntries(Object.entries(HEROES).map(([name, fn]) => [name, (world) => {
  const { add, out } = kit();
  fn(add, (s) => ({ j: `handslot.${s}`, m: new THREE.Matrix4().fromArray(world(`handslot.${s}`)) }));
  return out;
}]));
