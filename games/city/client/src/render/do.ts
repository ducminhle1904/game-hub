// Cây, đồ vỉa hè, đá, thuyền của bản đồ cảng: một `BatchedMesh`, một lệnh vẽ cộng một lệnh bóng. Mỗi món tự chọn bậc theo quãng nhìn của chính nó, không theo cả khu.
// Tổng tam giác có trần: vượt thì mọi quãng co lại dần, nên nhìn dọc phố nhiều cây vẫn trong ngân sách.
import * as THREE from 'three';
import type { Thing } from '../build/do-cang.ts';
import type { Chunk } from '../build/chunk.ts';
import type { Packed } from '../build/kit.ts';
import type { Shape } from '../nen/hinh.ts';
import { THING, townDepth, townPaint } from './paint.ts';

interface Kind { /** thuyền: bậc cuối còn tới tận quãng này dù máy yếu, vì bến không thuyền là thấy ngay */ stay: number; /** cây ngoài phố: máy yếu chỉ vẽ một phần */ wild?: boolean; geo: number[]; /** mùa đông */ bare: number[]; tris: number[]; edge: number[]; cast: number; leafy: boolean; /** giữa tán cao bao nhiêu, tán rộng bao nhiêu */ crown: [number, number] }
type Before = THREE.BatchedMesh['onBeforeRender']; type Shadow = THREE.BatchedMesh['onBeforeShadow'];
/** không quá phần dành cho đồ phố trong bảng nhà (`THING`) */ const MAX = 8192, HIDE = 255;
class Store extends THREE.BatchedMesh {
  n = 0; geo = new Int16Array(MAX); main = new Uint8Array(MAX).fill(HIDE); kinds: Kind[] = []; winter = false; kind = new Uint8Array(MAX); shade = new Uint8Array(MAX); private cur = new Int16Array(MAX).fill(-1);
  private pick(cast: boolean): void { for (let i = 0; i < this.n; i++) { const l = cast ? this.shade[i] : this.main[i], k = this.kinds[this.kind[i]], g = l === HIDE ? -1 : (this.winter ? k.bare : k.geo)[l]; if (g === this.cur[i]) continue; if (g < 0) this.setVisibleAt(i, false); else { if (this.cur[i] < 0) this.setVisibleAt(i, true); this.setGeometryIdAt(i, g); } this.cur[i] = g; } }
  override onBeforeRender: Before = (...a) => { this.pick(false); THREE.BatchedMesh.prototype.onBeforeRender.apply(this, a); };
  override onBeforeShadow: Shadow = (...a) => { this.pick(true); THREE.BatchedMesh.prototype.onBeforeShadow.apply(this, a); };
}
const geometry = (p: Packed) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(p.col, 4, true)); g.setAttribute('_tag', new THREE.BufferAttribute(p.tag, 4)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.ball[0], p.ball[1], p.ball[2]), p.ball[3]); return g; };
const crownOf = (p: Float32Array): [number, number] => { let top = 0, r = 0; for (let i = 0; i < p.length; i += 3) { top = Math.max(top, p[i + 1]); r = Math.max(r, Math.hypot(p[i], p[i + 2])); } return [Math.max(top * 0.6, top - r), r]; };
export function buildThings(reach: number) {
  let mesh: Store | null = null; const root = new THREE.Group(), byName = new Map<string, number>(), free: number[] = [], own = new Map<number, number[]>(), pos = new Float32Array(MAX * 4), stats = { drawn: 0, tris: 0, shadow: 0, count: 0, tight: 1, missing: new Set<string>() }, M = new THREE.Matrix4(), S = new THREE.Vector3(), front = new THREE.Vector3(); let tight = 1, bare = false, waiting: [number, Thing[]][] = [];
  const add = (s: Shape[]) => { const g = mesh!; for (const q of s) { if (byName.has(q.name)) continue; byName.set(q.name, g.kinds.length); const geo = q.lods.map((p) => g.addGeometry(geometry(p))), k: Kind = { stay: q.name.startsWith('thuyen') ? 2600 : 0, geo, bare: q.bare ? q.bare.map((p) => g.addGeometry(geometry(p))) : geo, tris: q.lods.map((p) => p.idx.length / 3), edge: q.edge, cast: q.cast, leafy: q.leafy, crown: q.leafy ? crownOf(q.lods[0].pos) : [0, 0] }; g.kinds.push(k); if (q.also) { byName.set(q.also.name, g.kinds.length); g.kinds.push({ ...k, edge: q.also.edge, cast: q.also.cast, wild: true }); } } };
  const api = {
    mesh: root, stats, get on() { return !!mesh; }, get count() { return mesh?.n ?? 0; },
    kit(s: Shape[], room = 60000): void { const all = (q: Shape) => (q.bare ? [...q.lods, ...q.bare] : q.lods), v = s.reduce((a, q) => a + all(q).reduce((b, p) => b + p.pos.length / 3, 0), 0) + room, i = s.reduce((a, q) => a + all(q).reduce((b, p) => b + p.idx.length, 0), 0) + room * 2; mesh = new Store(MAX, v, i, townPaint('do', THREE.DoubleSide, false, true)); mesh.name = 'cây, đồ phố'; mesh.winter = bare; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = townDepth(true); mesh.sortObjects = mesh.frustumCulled = false; root.add(mesh); add(s); },
    /** đông: cây trơ cành */ set winter(v: boolean) { bare = v; if (mesh) mesh.winter = v; }, get winter() { return bare; },
    /** thêm hình tải từ tệp (thuyền) */ more(s: Shape[]): void { add(s); const w = waiting; waiting = []; for (const [id, l] of w) api.set(id, l, true); },
    /** đồ của một khu; trả danh sách cây che được máy quay */
    set(id: number, list: Thing[], extra = false): Chunk['trees'] {
      const g = mesh!, was = extra ? [] : own.get(id) ?? [], now: number[] = [], trees: Chunk['trees'] = [], late: Thing[] = []; for (const i of was) { g.main[i] = g.shade[i] = HIDE; free.push(i); }
      for (const t of list) { const k = byName.get(t[0]); if (k === undefined) { stats.missing.add(t[0]); late.push(t); continue; } let i = free.pop(); if (i === undefined) { if (g.n >= MAX) throw new Error('kho đồ phố đầy'); i = g.addInstance(g.kinds[k].geo[0]); g.setVisibleAt(i, false); g.n = i + 1; } g.kind[i] = k; g.main[i] = g.shade[i] = HIDE; g.setMatrixAt(i, M.makeRotationY(t[4]).scale(S.setScalar(t[5])).setPosition(t[1], t[2], t[3])); pos.set([t[1], t[2], t[3], t[5]], i * 4); now.push(i); if (g.kinds[k].leafy && t[0].startsWith('cay')) trees.push([THING + i, t[1], t[3], t[5], t[2] + g.kinds[k].crown[0] * t[5], g.kinds[k].crown[1] * t[5]]); }
      if (late.length) waiting.push([id, late]); own.set(id, extra ? [...(own.get(id) ?? []), ...now] : now); stats.count = g.n - free.length; return trees;
    },
    /** `k`: hệ số quãng (cỡ màn hình, mức đồ hoạ). `cap`: nghìn tam giác tối đa. `shadeR`: nửa vùng có bóng quanh chỗ đang nhìn */
    update(camera: THREE.PerspectiveCamera, focus: THREE.Vector3, k: number, cap: number, shadeR: number, wild = 1): void {
      const g = mesh; if (!g) return; const eye = camera.position, K = 1 / (k * reach * tight); let tris = 0, drawn = 0, shadow = 0; camera.getWorldDirection(front); const half = Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect);
      for (let i = 0; i < g.n; i++) { const j = i * 4, s = pos[j + 3]; if (!s) continue; const dx = pos[j] - eye.x, dy = pos[j + 1] + 3 * s - eye.y, dz = pos[j + 2] - eye.z, d = Math.hypot(dx, dy, dz), q = g.kinds[g.kind[i]], n = q.edge.length, D = (d / Math.max(0.6, s)) * K, was = g.main[i]; let l = q.wild && (i * 0.61803) % 1 > wild ? n : 0; while (l < n && D > q.edge[l] * (was !== HIDE && was > l ? 0.94 : 1)) l++; if (l === n && d < q.stay) l = n - 1;
        g.main[i] = l === n ? HIDE : l; const c = q.cast < 0 || l === n || Math.hypot(pos[j] - focus.x, pos[j + 2] - focus.z) > shadeR ? HIDE : Math.max(q.cast, l); g.shade[i] = c; if (c !== HIDE) shadow += q.tris[c]; if (l < n) { const z = dx * front.x + dy * front.y + dz * front.z, off = Math.sqrt(Math.max(0, d * d - z * z)); if (z > -6 && off < Math.max(z, 0) * half + 7) { tris += q.tris[l]; drawn++; } } }
      const over = (tris + shadow) / (cap * 1000); if (over > 1.12) tight = Math.max(0.3, tight / Math.sqrt(over)); else if (over > 1) tight = Math.max(0.3, tight * 0.97); else if (over < 0.86 && tight < 1) tight = Math.min(1, tight * 1.02); stats.tris = tris; stats.shadow = shadow; stats.drawn = drawn; stats.tight = tight;
    },
  }; return api;
}
export type Things = ReturnType<typeof buildThings>;
