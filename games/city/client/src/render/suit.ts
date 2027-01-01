// Đồng phục: mỗi người giữ cái đầu của mình suốt đời, vào ca thì đầu đó đặt lên thân của người mẫu mặc đồng phục.
// Tách lưới một lần lúc mở trang: `bodyOf` bỏ mặt và tóc của người mẫu, giữ mũ; `headOf` lấy đầu, dời cho cằm khớp cằm nên đầu nữ lắp được lên thân nam.
import * as THREE from 'three';

const HEAD = 4, NECK = 3, /** tóc bồng, tóc dài phải thu vào chừng này mới lọt trong mũ: nửa bề ngang, phía trước, mét */ CAP = 0.078, BROW = 0.102, SIDE = 0.09;
/** điểm này theo xương nào là chính */ const boneOf = (g: THREE.BufferGeometry, i: number): number => { const b = g.attributes._bone; return b.getZ(i) > 127 ? b.getX(i) : b.getY(i); }, zoneOf = (g: THREE.BufferGeometry, i: number): number => g.attributes._bone.getW(i);
/** cằm cao bao nhiêu, mặt nhô ra trước tới đâu */
export function chin(g: THREE.BufferGeometry): [y: number, z: number] { const p = g.attributes.position; let y = 9, z = -9; for (let i = 0; i < p.count; i++) if (boneOf(g, i) === HEAD && zoneOf(g, i) === 1) { y = Math.min(y, p.getY(i)); z = Math.max(z, p.getZ(i)); } return [y, z]; }
/** lấy những tam giác đạt `keep`, gọn lại số đỉnh */
function part(g: THREE.BufferGeometry, keep: (i: number) => boolean, all: boolean, move?: (v: THREE.Vector3) => void): THREE.BufferGeometry {
  const ix = g.index!, to = new Map<number, number>(), from: number[] = [], tri: number[] = [], v = new THREE.Vector3();
  for (let t = 0; t < ix.count; t += 3) { const q = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)], n = q.filter(keep).length; if (all ? n < 3 : n === 0) continue; for (const i of q) { let k = to.get(i); if (k === undefined) { to.set(i, (k = from.length)); from.push(i); } tri.push(k); } }
  const o = new THREE.BufferGeometry(); for (const name in g.attributes) { const s = g.attributes[name], n = s.itemSize, a = new Float32Array(from.length * n); from.forEach((i, k) => { for (let c = 0; c < n; c++) a[k * n + c] = s.getComponent(i, c); if (move && name === 'position') { v.fromArray(a, k * n); move(v); v.toArray(a, k * n); } }); o.setAttribute(name, new THREE.BufferAttribute(a, n)); }
  o.setIndex(tri); return o;
}
/** thân mặc đồng phục, còn cổ và mũ. Mắt, miệng nằm ở vùng 0 như mũ nên phân biệt bằng chỗ */
export function bodyOf(g: THREE.BufferGeometry): THREE.BufferGeometry { const [y, z] = chin(g), p = g.attributes.position; return part(g, (i) => { if (boneOf(g, i) !== HEAD) return true; const k = zoneOf(g, i); if (k === 1 || k === 2) return false; if (k !== 0) return true; const h = p.getY(i) - y, d = z - p.getZ(i), x = Math.abs(p.getX(i)); return !((h > 0.03 && h < 0.17 && d > 0.008 && d < 0.06 && x < 0.056) || (h > 0.006 && h < 0.1 && d > 0.008 && d < 0.1 && x < 0.04)); }, false); }
/** đầu của một người, dời tới thân `on`. `hat`: thân đó có mũ, nên bỏ tóc rời và ép phần tóc bồng cho nằm trong mũ */
export function headOf(g: THREE.BufferGeometry, on: THREE.BufferGeometry, hat: boolean): THREE.BufferGeometry {
  const a = chin(g), b = chin(on), zc = b[1] - 0.125; return part(g, (i) => { const k = zoneOf(g, i), h = boneOf(g, i); return (h === HEAD || h === NECK) && (k < 2 || (k === 2 && !hat)); }, true, (v) => {
    v.y += b[0] - a[0]; v.z += b[1] - a[1]; if (!hat) return; v.x = Math.max(-SIDE, Math.min(SIDE, v.x)); if (v.y < b[0] + 0.12) return; const r = Math.hypot(v.x, v.z - zc), m = v.z > zc ? CAP + ((BROW - CAP) * (v.z - zc)) / (r || 1) : CAP; if (r > m) { v.x *= m / r; v.z = zc + ((v.z - zc) * m) / r; } v.y = Math.min(v.y, b[0] + 0.215);
  });
}
