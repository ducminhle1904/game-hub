// Làng Trong Luỹ Tre phía hình: hai dãy tre ngà và lam, gốc gõ, tre kẹp quanh quái, hồn lạc và vệt bay, miếu, mâm cúng, trống hội.
// Một lưới gộp cho đồ thường, một cho phần tự sáng. Tre mọc hay rút chỉ theo trạng thái món server gửi; tin `bamboo` chỉ dùng cho phần báo trước.
import * as THREE from 'three';
import { damp, wrap } from '@hub/core/math.ts';
import { merge, paint, place } from '@hub/core/render/geometry.ts';
import { bandOf } from '../../../shared/bamboo.ts';
import { BAMBOO, ENEMIES } from '../../../shared/config.ts';
import { nodeAt, route, soulYaw } from '../../../shared/guide.ts';
import type { Soul } from '../../../shared/guide.ts';
import { EF, ENEMY_KINDS } from '../../../shared/types.ts';
import type { BambooRow, FloorData, GameEvent, GuideGrid, SnapEnemy, V2 } from '../../../shared/types.ts';
import { HOT } from './gfx.ts';
import { surface } from './materials.ts';
import { Ribbons } from './trails.ts';

const NAME = ['nga', 'lam'] as const, DEEP = 2.1, CAGES = 24;
/** giây: cả dãy mọc lệch nhau, một khúc vọt lên, dãy kia rút */
const WAVE = 0.1, RISE = 0.08, DROP = 0.2;
const GLOW = new THREE.MeshBasicMaterial();
/** Vách thưa thành mắt lưới đúng chỗ có vùng báo đòn nằm phía sau; vùng của chính luống đó (chân vách nằm trong) thì không tính. */
const REED = surface({ vertexColors: true });
{
  const base = REED.onBeforeCompile, key = REED.customProgramCacheKey();
  REED.onBeforeCompile = (s, r) => {
    base.call(REED, s, r);
    Object.assign(s.uniforms, { hotA: { value: HOT.a }, hotB: { value: HOT.b }, hotRad: { value: HOT.rad } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 hotA, hotB, hotRad;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (vWp.y > .3 && bayer4(gl_FragCoord.xy) < .6) {
  vec3 ray = vWp - cameraPosition; vec2 at = vWp.xz - ray.xz * (vWp.y / ray.y);
  for (int i = 0; i < 8; i++) {
    vec4 e = i < 4 ? hotA[i] : hotB[i - 4]; float r0 = hotRad[i / 4][i % 4], r1 = hotRad[2 + i / 4][i % 4]; vec2 ab = e.zw - e.xy; float l = max(dot(ab, ab), 1e-4);
    float t = clamp(dot(at - e.xy, ab) / l, 0., 1.), u = clamp(dot(vWp.xz - e.xy, ab) / l, 0., 1.);
    if (r1 > 0. && distance(at, e.xy + ab * t) < mix(r0, r1, t) && distance(vWp.xz, e.xy + ab * u) > mix(r0, r1, u)) discard;
  }
}`);
  };
  REED.customProgramCacheKey = () => `${key}|tre`;
}
/** màu phần tự sáng của gốc gõ: nói dãy nào sẽ mọc */
const LIT = [new THREE.Color(0xfff0c0), new THREE.Color(0x7cd4ff)], SOUL = 0xbfe8ff, WARM = 0xffc060;
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();

/** Khúc tre nhô bao nhiêu (0 = trong đất, 1 = đủ cao, quá 1 = đang vươn nảy). t = giây từ lúc đổi, u = chỗ của khúc trong dãy 0..1, from = đã nhú sẵn bao nhiêu. Hàm của thời gian nên máy 30 hay 144 khung/giây như nhau. */
export function heightAt(up: boolean, t: number, u: number, from: number): number {
  const k = t - u * WAVE;
  if (!up) return k <= 0 ? 1 : Math.max(0, 1 - (k / DROP) ** 2);
  if (k <= 0) return from;
  if (k < RISE) return from + (1.16 - from) * Math.sin((k / RISE) * (Math.PI / 2));
  const q = k - RISE;
  return q > 0.8 ? 1 : 1 + 0.16 * Math.exp(-q * 7) * Math.cos(q * 24);
}
/** lúc báo trước: ngọn nhú dần, nhanh về cuối */
export const peek = (k: number): number => 0.06 + 0.22 * k * k;

interface Seg { id: number; x: number; z: number; yaw: number; sx: number; u: number }
interface Wall { row: BambooRow; room: number; up: boolean; /** giây từ lúc đổi */ t: number; from: number; segs: Seg[]; still: boolean }
interface Post { room: number; st: number; v: BambooRow; x: number; z: number; yaw: number; body: number; lit: number; /** giây từ lúc đổi dãy */ t: number }
interface Ghost { st: number; d: number; x: number; z: number; at: THREE.Vector3; yaw: number; body: number; lit: number; t: number; trail: Float32Array<ArrayBuffer>; acc: number; z2: GuideGrid; shrine: V2 }
interface Cage { foe: number; ids: [number, number]; row: BambooRow; x: number; z: number; r: number; t: number; out: number }

/** sáu thân tre chụm quanh con bị kẹp */
function cage(row: BambooRow): THREE.BufferGeometry {
  const [tone, joint, tip] = row ? [0x2062dc, 0x7cc4ff, 0xa8dcff] : [0xffeaaa, 0xc7a75e, 0xfffbe8], list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3, h = 1.15 + (i % 3) * 0.16, lean = 0.34, x = Math.sin(a), z = Math.cos(a), one: THREE.BufferGeometry[] = [];
    one.push(paint(new THREE.CylinderGeometry(0.075, 0.095, h, 6, 1, true).translate(0, h / 2, 0), tone), paint(new THREE.CircleGeometry(0.075, 6).rotateX(-Math.PI / 2).translate(0, h, 0), tip));
    for (const y of row ? [0.25, 0.5, 0.75, 1] : [0.38, 0.84]) one.push(paint(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 6, 1, true).translate(0, y, 0), joint));
    const g = merge(one); g.applyQuaternion(Q.setFromAxisAngle(P.set(-z, 0, x), lean));
    list.push(place(g, x, -0.05, z));
  }
  return merge(list);
}

export class BambooView {
  readonly root = new THREE.Group();
  private solid: THREE.BatchedMesh; private glow: THREE.BatchedMesh;
  private geo = new Map<string, number>();
  private walls = new Map<number, Wall>(); private posts = new Map<number, Post>(); private ghosts = new Map<number, Ghost>();
  private cages: Cage[] = [];
  /** cú gõ đang chờ của từng phòng: dãy sắp mọc, giờ mọc, giờ gõ lại được, tổng giây hồi (giờ server) */ readonly knocks = new Map<number, { row: BambooRow; at: number; dur: number; ready: number; cd: number }>();
  private shrines: { id: number; lit: number; st: number; x: number; z: number; r: number; k: number; food: number }[] = [];
  private rib = new Ribbons();
  private f: FloorData;
  /** gọi lúc một dãy mọc: tâm và hướng từng khúc, để vẽ đất bắn */ onRise: ((at: V2[], row: BambooRow) => void) | null = null;

  constructor(f: FloorData, geos: Map<string, THREE.BufferGeometry>) {
    this.f = f;
    const b = f.bamboo!, guide = f.rooms.map((r) => r.puzzle).find((p) => p?.kind === 'guide');
    geos = new Map([...geos, ['cage_nga', cage(0)], ['cage_lam', cage(1)]].map(([n, g]) => [n as string, (g as THREE.BufferGeometry).index ? (g as THREE.BufferGeometry).toNonIndexed() : (g as THREE.BufferGeometry)]));
    const make = (names: string[], n: number, mat: THREE.Material) => {
      const list = names.map((k) => geos.get(k)!), m = new THREE.BatchedMesh(n, list.reduce((a, g) => a + g.attributes.position.count, 0), 1, mat);
      names.forEach((k, i) => { const g = list[i].clone(); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'color') g.deleteAttribute(a); this.geo.set(k, m.addGeometry(g)); });
      m.sortObjects = false; this.root.add(m);
      return m;
    };
    this.solid = make(['bamboo_nga', 'bamboo_nga_cut', 'bamboo_lam', 'bamboo_lam_cut', 'stalk_nga', 'stalk_lam', 'shrine', 'offering', 'drum', 'drum_stick', 'soul', 'cage_nga', 'cage_lam'], 320, REED);
    this.solid.castShadow = this.solid.receiveShadow = true; this.solid.name = 'tre';
    this.glow = make(['stalk_nga_glow', 'stalk_lam_glow', 'shrine_glow', 'offering_glow', 'soul_glow'], 40, GLOW); this.glow.name = 'tre sáng';
    for (const w of b.walls) {
      // khúc dài 2 m, vách lẻ thì co giãn cho vừa
      const n = Math.max(1, Math.round(w.len / 2)), sx = w.len / (n * 2), dx = w.r ? 0 : 1, dz = w.r ? 1 : 0, segs: Seg[] = [];
      for (let i = 0; i < n; i++) {
        const at = (i + 0.5) * (w.len / n) - w.len / 2, x = w.x + dx * at, z = w.z + dz * at, yaw = (w.r ? -Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0);
        this.put(this.solid, this.add(this.solid, `bamboo_${NAME[w.row]}_cut`), x, 0, z, yaw, sx, 1, 1);
        segs.push({ id: this.add(this.solid, `bamboo_${NAME[w.row]}`), x, z, yaw, sx, u: n > 1 ? i / (n - 1) : 0 });
      }
      this.walls.set(w.obj, { row: w.row, room: w.room, up: f.objs[w.obj].st === 1, t: 9, from: 0, segs, still: false });
    }
    for (const o of f.objs) {
      if (o.kind === 'stalk') { const r = f.rooms[o.room]; this.posts.set(o.id, { room: o.room, st: o.st, v: o.v as BambooRow, x: o.x, z: o.z, yaw: Math.atan2((r.x0 + r.x1) / 2 - o.x, (r.z0 + r.z1) / 2 - o.z + 0.01), body: this.add(this.solid, `stalk_${NAME[o.v]}`), lit: this.add(this.glow, `stalk_${NAME[o.v]}_glow`), t: 9 }); }
      if (o.kind === 'shrine') {
        const yaw = (o.r * Math.PI) / 180; let food = -1;
        this.put(this.solid, this.add(this.solid, 'shrine'), o.x, 0, o.z, yaw);
        if (o.v) { const x = o.x + Math.sin(yaw) * 1.55, z = o.z + Math.cos(yaw) * 1.55; this.put(this.solid, this.add(this.solid, 'offering'), x, 0, z, yaw); food = this.add(this.glow, 'offering_glow'); this.put(this.glow, food, x, 0, z, yaw); }
        this.shrines.push({ id: o.id, lit: this.add(this.glow, 'shrine_glow'), st: o.st, x: o.x, z: o.z, r: yaw, k: 0, food });
      }
      if (o.kind === 'drum') {
        this.put(this.solid, this.add(this.solid, 'drum'), o.x, 0, o.z, 0);
        for (const [x, z, r] of [[-0.25, 0.42, 0.3], [0.3, 0.4, 2.4]]) this.put(this.solid, this.add(this.solid, 'drum_stick'), o.x + x, 1.21, o.z + z, r);
      }
      if (o.kind === 'soul' && guide?.kind === 'guide') { const s = f.objs[guide.shrine]; this.ghosts.set(o.id, { st: o.st, d: o.v, x: o.x, z: o.z, at: new THREE.Vector3(o.x, 0, o.z), yaw: 0, body: this.add(this.solid, 'soul'), lit: this.add(this.glow, 'soul_glow'), t: 9, trail: new Float32Array(this.rib.points * 3), acc: 0, z2: guide, shrine: { x: s.x, z: s.z } }); }
    }
    for (let i = 0; i < CAGES; i++) { const ids: [number, number] = [this.add(this.solid, 'cage_nga'), this.add(this.solid, 'cage_lam')]; for (const id of ids) this.solid.setVisibleAt(id, false); this.cages.push({ foe: 0, ids, row: 0, x: 0, z: 0, r: 1, t: 0, out: 0 }); }
    this.root.add(this.rib.mesh);
    for (const g of this.ghosts.values()) this.still(g);
    this.update(0, 0, 0, []);
  }
  private add(m: THREE.BatchedMesh, name: string): number { return m.addInstance(this.geo.get(name)!); }
  private put(m: THREE.BatchedMesh, id: number, x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0): void {
    m.setMatrixAt(id, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, yaw, rz, 'YXZ')), S.set(sx, sy, sz)));
  }
  /** (x,z) có phải điểm đầu vùng khép của một vách */
  starts(x: number, z: number): boolean { return this.f.bamboo!.walls.some((w) => { const b = bandOf(w); return Math.abs(b.x - x) < 0.02 && Math.abs(b.z - z) < 0.02; }); }
  private still(g: Ghost): void { for (let i = 0; i < g.trail.length; i += 3) { g.trail[i] = g.at.x; g.trail[i + 1] = 0.95; g.trail[i + 2] = g.at.z; } }

  /** Trạng thái món server gửi. snap: vào thẳng dáng cuối, không diễn. */
  setObj(id: number, st: number, v: number, x: number, z: number, snap: boolean): void {
    const w = this.walls.get(id), p = this.posts.get(id), g = this.ghosts.get(id), s = this.shrines.find((o) => o.id === id);
    if (w && w.up !== (st === 1)) {
      w.up = st === 1; w.still = false; w.from = w.up && this.knocks.has(w.room) ? peek(1) : 0; w.t = snap ? 9 : 0;
      if (w.up && !snap) this.onRise?.(w.segs, w.row);
    }
    if (p) { if (p.v !== v) { p.v = v as BambooRow; p.t = snap ? 9 : 0; this.solid.setGeometryIdAt(p.body, this.geo.get(`stalk_${NAME[p.v]}`)!); this.glow.setGeometryIdAt(p.lit, this.geo.get(`stalk_${NAME[p.v]}_glow`)!); } p.st = st; }
    if (g) {
      const far = Math.hypot(g.x - x, g.z - z) > 3;
      if (g.st !== st) { g.t = snap ? 9 : 0; g.st = st; }
      g.d = v; g.x = x; g.z = z;
      if (snap || far) { g.at.set(x, 0, z); g.yaw = soulYaw(g.z2, v); this.still(g); }
    }
    if (s) s.st = st;
  }
  /** Có cú gõ: `now` là giờ server lúc gói tin tới. */
  warn(e: Extract<GameEvent, { k: 'bamboo' }>, now: number): void { this.knocks.set(e.room, { row: e.row, at: now + e.dur, dur: BAMBOO.warn, ready: now + e.cd, cd: this.f.bamboo!.rooms.find((r) => r.room === e.room)?.cd ?? e.cd }); }
  clear(): void { this.knocks.clear(); for (const c of this.cages) c.foe = 0; }

  /** t: giờ diễn, now: giờ server, foes: quái đang vẽ */
  update(dt: number, t: number, now: number, foes: readonly SnapEnemy[]): void {
    for (const [room, k] of this.knocks) if (now > k.ready) this.knocks.delete(room);
    for (const w of this.walls.values()) this.wall(w, dt, t, now);
    for (const p of this.posts.values()) this.post(p, dt, t, now);
    for (const s of this.shrines) {
      // mỗi hồn về là miếu ấm thêm một bậc
      const home = this.f.objs[s.id].v ? 1 : [...this.ghosts.values()].filter((g) => g.st === 3).length * 0.5;
      s.k += (home - s.k) * damp(4, dt);
      const on = 0.75 + 0.9 * s.k + 0.08 * Math.sin(t * 5.1 + s.x) * (0.4 + s.k);
      this.put(this.glow, s.lit, s.x, 0, s.z, s.r); this.glow.setColorAt(s.lit, C.setHex(0xffd08a).multiplyScalar(on));
      if (s.food >= 0) this.glow.setColorAt(s.food, C.setHex(WARM).multiplyScalar(1.7 + 0.15 * Math.sin(t * 6.3)));
    }
    this.cage(dt, t, foes);
  }
  private wall(w: Wall, dt: number, t: number, now: number): void {
    const k = this.knocks.get(w.room), left = k ? k.at - now : -1, coming = left > -0.25 && k!.row === w.row && !w.up, leaving = left > 0 && k!.row !== w.row && w.up;
    w.t += dt;
    if (w.still && !coming && !leaving) return;
    const k1 = coming ? Math.min(1, Math.max(0, 1 - left / k!.dur)) : 0;
    for (const s of w.segs) {
      const h = coming ? peek(k1) : heightAt(w.up, w.t, s.u, w.from), shake = coming ? 0.035 * k1 : leaving ? 0.02 : 0, j = Math.sin(t * 62 + s.u * 37) * shake;
      this.solid.setVisibleAt(s.id, h > 0.01);
      if (h > 0.01) this.put(this.solid, s.id, s.x + Math.cos(s.yaw) * j, -DEEP * (1 - Math.min(1, h)), s.z - Math.sin(s.yaw) * j, s.yaw, s.sx, Math.max(1, h), 1);
    }
    w.still = !coming && !leaving && w.t > 1.2;
  }
  private post(p: Post, dt: number, t: number, now: number): void {
    p.t += dt;
    const k = this.knocks.get(p.room), since = k ? now - (k.ready - k.cd) : 9;
    // trúng dùi: lún rồi bật lại
    const hit = since < 0.4 ? Math.exp(-since * 11) * Math.cos(since * 38) : 0, swap = p.t < 0.3 ? 1 - Math.sin((p.t / 0.3) * Math.PI) * 0.35 : 1, call = p.st === 4 ? 0.5 + 0.5 * Math.sin(t * 15) : 0;
    const y = swap * (1 - 0.22 * hit) * (1 + 0.09 * call), xz = (1 + 0.14 * hit) * (1 + 0.05 * call);
    this.put(this.solid, p.body, p.x, 0, p.z, p.yaw, xz, y, xz, 0, 0.1 * hit); this.put(this.glow, p.lit, p.x, 0, p.z, p.yaw, xz, y, xz, 0, 0.1 * hit);
    // chờ hồi: khe mõ tối rồi sáng dần tới lúc gõ lại được
    const load = k ? Math.min(1, Math.max(0, 1 - (k.ready - now) / k.cd)) : 1;
    this.glow.setColorAt(p.lit, C.copy(LIT[p.v]).multiplyScalar(p.st === 4 ? 1.6 + 1.5 * call : p.st === 1 ? 1.75 + 0.2 * Math.sin(t * 3) : p.st === 3 ? 0.1 + 0.5 * load * load : 0.1));
  }

  /** tre chụm quanh từng con dính, cùng màu dãy đang mọc */
  private cage(dt: number, t: number, foes: readonly SnapEnemy[]): void {
    for (const e of foes) if (e[6] & EF.PINNED && !this.cages.some((c) => c.foe === e[0])) {
      const c = this.cages.find((q) => !q.foe); if (!c) break;
      let row: BambooRow = 0, best = Infinity;
      for (const w of this.walls.values()) if (w.up) for (const s of w.segs) { const d = Math.hypot(s.x - e[2], s.z - e[3]); if (d < best) { best = d; row = w.row; } }
      Object.assign(c, { foe: e[0], row, t: 0, out: 0, r: ENEMIES[ENEMY_KINDS[e[1]]].r });
      this.solid.setVisibleAt(c.ids[row], true);
    }
    for (const c of this.cages) {
      if (!c.foe) continue;
      const e = foes.find((q) => q[0] === c.foe && q[6] & EF.PINNED);
      if (e) { c.x = e[2]; c.z = e[3]; } else c.out += dt;
      c.t += dt;
      const k = Math.max(0, heightAt(true, c.t, 0, 0) - c.out / 0.15), s = c.r + 0.22;
      if (k <= 0) { this.solid.setVisibleAt(c.ids[c.row], false); c.foe = 0; continue; }
      // con vật giằng hai nhịp mỗi giây
      const pull = e ? Math.sin(t * 13 + c.foe) * Math.max(0, Math.sin(t * 4.2 + c.foe)) * 0.07 : 0;
      this.put(this.solid, c.ids[c.row], c.x, -1.3 * (1 - Math.min(1, k)), c.z, c.foe, s, (0.8 + c.r * 0.5) * Math.max(1, k), s, pull, pull * 0.7);
    }
  }

  /** Hồn bay, vệt phía sau và đường gợi ý; cần camera nên gọi riêng. */
  souls(dt: number, t: number, cam: THREE.Camera): void {
    this.rib.begin(cam);
    for (const [id, g] of this.ghosts) {
      g.t += dt;
      const room = this.f.objs[id].room, home = g.st === 3, gone = g.st === 2 || (home && g.t > 0.7);
      this.solid.setVisibleAt(g.body, !gone); this.glow.setVisibleAt(g.lit, !gone);
      if (gone) continue;
      const k = home ? Math.min(1, g.t / 0.7) : 0, aim = home ? g.shrine : g;
      const was = g.at.x, wasZ = g.at.z, f = damp(home ? 6 : 14, dt);
      g.at.x += (aim.x - g.at.x) * f; g.at.z += (aim.z - g.at.z) * f;
      g.yaw += wrap(soulYaw(g.z2, g.d) - g.yaw) * damp(10, dt);
      const y = 0.35 + 0.1 * Math.sin(t * 2.6 + id) + k * 0.6, s = 1 - k * k, tilt = Math.min(0.28, Math.hypot(g.at.x - was, g.at.z - wasZ) / Math.max(dt, 1e-3) * 0.09);
      this.put(this.solid, g.body, g.at.x, y, g.at.z, g.yaw, s, s, s, tilt); this.put(this.glow, g.lit, g.at.x, y, g.at.z, g.yaw, s, s * (1 + 0.05 * Math.sin(t * 5 + id)), s, tilt);
      this.glow.setColorAt(g.lit, C.setHex(SOUL).multiplyScalar(1.15 + 0.1 * Math.sin(t * 3.1 + id) + k));
      // vệt: 20 điểm cách nhau 0,05 giây, điểm cuối bám sát hồn
      const q = g.trail, n = q.length;
      for (g.acc += dt; g.acc > 0.05; g.acc -= 0.05) q.copyWithin(0, 3);
      q[n - 3] = g.at.x; q[n - 2] = y + 0.55; q[n - 1] = g.at.z;
      this.rib.path.set(q); this.rib.add(0.34 * s, 0x8fd0ff, 0.6, 2, true);
      const hint = this.shrines.find((o) => this.f.objs[o.id].room === room)?.st ?? 0;
      if (hint && !home) this.path(g, room);
    }
    this.rib.end();
  }
  /** gợi ý: vệt mờ dọc đường hồn sẽ bay nếu không ai gõ nữa */
  private path(g: Ghost, room: number): void {
    const up = [...this.walls.values()].find((w) => w.room === room && w.up)?.row ?? 0, pts = route(g.z2, soulFrom(g.z2, g.x, g.z, g.d), up, 5), p = this.rib.path, n = this.rib.points;
    for (let i = 0; i < n; i++) {
      // điểm đầu danh sách là chỗ xa nhất, để vệt mờ dần về phía đó
      const w = (1 - i / (n - 1)) * (pts.length - 1), u = Math.abs(w - Math.round(w)) < 0.14 ? Math.round(w) : w, a = Math.min(pts.length - 2, Math.floor(u)), f = u - a, A = pts[Math.max(0, a)], B = pts[Math.max(0, a) + 1] ?? A;
      p[i * 3] = A.x + (B.x - A.x) * f; p[i * 3 + 1] = 0.12; p[i * 3 + 2] = A.z + (B.z - A.z) * f;
    }
    this.rib.add(0.26, 0xffe0a0, 0.9, 2, true);
  }
  dispose(): void { this.solid.dispose(); this.glow.dispose(); this.rib.mesh.geometry.dispose(); (this.rib.mesh.material as THREE.Material).dispose(); this.root.removeFromParent(); }
}
/** Hồn đang ở đâu trên lưới, suy từ chỗ đứng và hướng. */
function soulFrom(g: GuideGrid, x: number, z: number, d: number): Soul {
  const u = ((x - g.x0) * g.sx) / g.size, v = ((z - g.z0) * g.sz) / g.size, near = (a: number, step: number) => (step > 0 ? Math.floor(a + 1e-3) : step < 0 ? Math.ceil(a - 1e-3) : Math.round(a));
  const i = Math.min(g.nx - 1, Math.max(0, near(u, [1, 0, -1, 0][d]))), j = Math.min(g.nz - 1, Math.max(0, near(v, [0, 1, 0, -1][d]))), at = nodeAt(g, j * g.nx + i);
  return { n: j * g.nx + i, d, p: Math.min(1, Math.hypot(x - at.x, z - at.z) / g.size), home: false };
}
