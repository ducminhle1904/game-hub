// Công trình biểu tượng dựng bằng Blender (tools/heroes/*.py): đọc GLB, đưa về đúng định dạng với nhà để chung một vật liệu, chung một lệnh vẽ.
// Tên nút trong GLB: `<tên>` thân, `<tên>Pane` kính, `<tên>Glow` chỗ sáng đêm, `<tên>Metal` thép bóng; mỗi nút có tới ba primitive là ba bậc xa gần.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { K, Mesh, chia, pack, type Packed } from './mesh.ts';

/** cầu treo trong GLB dài chừng này mét; đoạn cầu dài khác thì kéo theo trục z */ export const BRIDGE_LEN = 66;
/** đèn hắt ban đêm theo độ cao của từng món, 0..1 */
const FLOOD: Record<string, (y: number) => number> = { bridge: (y) => (y > 2 ? 0.62 - y * 0.014 : 0.12), capitol: (y) => (y < 17 ? 0.34 - y * 0.014 : 0.62 - (y - 17) * 0.01), needle: (y) => (y > 78 ? 0.9 : 0.75 - y * 0.007), wheel: () => 0.4, wheelRing: () => 0.55, wheelCabin: () => 0.5, light: (y) => (y > 1 ? 0.5 - y * 0.012 : 0.1), lady: (y) => (y > 8 ? 0.75 : 0.45), arches: (y) => 0.62 * Math.exp(-y / 26) + 0.05, station: (y) => 0.34 - y * 0.008, steeple: (y) => (y > 8 ? 0.5 : 0.15), garden: () => 0.3, ladder: (y) => 0.7 - y * 0.002 };
/** công trình có phòng xem được */ const ROOMS = new Set(['steeple', 'station', 'capitol']);
export type Marks = Map<string, Packed[]>;
/** mỗi tên một dãy bậc, gần trước */
export async function loadMarks(url: string): Promise<Marks> {
  const raw = new Map<string, Mesh>(), g = await loadGltf(url), v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(); g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return; const group = o.parent && o.parent !== g.scene && o.parent.children.length > 1 ? o.parent : null, name = (group ?? o).name, lv = group ? group.children.indexOf(o) + 1 : 1, glow = name.endsWith('Glow'), pane = name.endsWith('Pane'), metal = name.endsWith('Metal'), base = name.replace(/(Glow|Pane|Metal)$/, ''), key = `${base}~${lv}`, m = raw.get(key) ?? new Mesh(), P = o.geometry.attributes.position, N = o.geometry.attributes.normal, C = o.geometry.attributes.color, light = FLOOD[base] ?? (() => 0); raw.set(key, m);
    const X = o.geometry.index!, seen = new Map<number, number>(), kind = glow ? K.glow : pane ? K.glass : metal ? K.metal : K.plain; // các bậc chung một dãy đỉnh: chỉ chép đỉnh có dùng
    for (let k = 0; k < X.count; k++) { const i = X.getX(k); let j = seen.get(i); if (j === undefined) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(N, i).normalize(); c.fromBufferAttribute(C, i); j = m.vert([v.x, v.y, v.z], [n.x, n.y, n.z], [c.r, c.g, c.b], v.x + v.z, v.y, kind, glow || pane ? 0 : light(v.y)); seen.set(i, j); } m.i.push(j); }
  });
  const out: Marks = new Map(); for (const key of [...raw.keys()].sort()) { const [b] = key.split('~'); out.set(b, [...(out.get(b) ?? []), split(pack([raw.get(key)!]), ROOMS.has(b))]); } return out;
}
/** chia mảnh cho lúc mở mái; bề ngang, bề sâu lấy ở ngang tầm người vì nền rộng hơn thân */
function split(p: Packed, rong: boolean): Packed { let w = 0, d = 0; for (let i = 0; i < p.pos.length; i += 3) if (p.pos[i + 1] > 1 && p.pos[i + 1] < 2.6) { w = Math.max(w, Math.abs(p.pos[i])); d = Math.max(d, Math.abs(p.pos[i + 2])); } return chia(p, w * 2, d * 2, 1.6, rong); }
