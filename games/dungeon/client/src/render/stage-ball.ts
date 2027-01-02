// Hội Cầu Đêm phía hình: quả cầu lăn, hố, vệt lăn, đường gợi ý của Đưa Cầu, kiệu hoa và cảnh cuối tầng. Đồ trang trí tĩnh đi chung lô với vỏ rừng (`lendFair`).
// Chỗ của quả cầu do ball-track.ts tính theo giờ server; file này chỉ vẽ. Cảnh cuối tầng là hàm của giờ (`scenePose`), không cộng dồn theo khung.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { blob, cyl, merge, place } from '@hub/core/render/geometry.ts';
import { goalsOf, pitchOf, shotsOf, speedOf } from '../../../shared/ball.ts';
import { BALL } from '../../../shared/config.ts';
import { SCENE, scenePose, type ScenePose } from '../../../shared/fair-scene.ts';
import { ENEMY_KINDS } from '../../../shared/types.ts';
import type { FairProp, Fate, FloorData, GameEvent, ObjDef, SnapEnemy, V2 } from '../../../shared/types.ts';
import { BallTrack } from '../ball-track.ts';
import type { ActorsApi } from '../contracts.ts';
import { U } from './cutaway.ts';
import { lendCrown, lendTall } from './forest-shapes.ts';
import { Litter } from './litter.ts';
import { glow, MAT } from './materials.ts';
import { fadeOver, inkStd } from './tele.ts';

type Geos = Map<string, THREE.BufferGeometry>;
/** món của hội có node riêng trong GLB; `post` dựng bằng code */
const DECOR: FairProp[] = ['stall_toy', 'stall_food', 'stall_lamp', 'lanterns', 'flagpole', 'pennant', 'fair_gate', 'mask_rack', 'hide_rack', 'drum_big', 'tea_stall', 'torii', 'torii_small', 'toro', 'fox_statue'];
const tinted = (src: THREE.BufferGeometry, r: number, g: number, b: number): THREE.BufferGeometry => {
  const o = src.index ? src.toNonIndexed() : src.clone(), c = o.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * r, c.getY(i) * g, c.getZ(i) * b);
  return o;
};
/** cọc đèn giữa sân: đế đá vuông đúng hộp chắn 1 m, thân gỗ thấp, đèn lồng giấy ở đầu. Thấp hơn 1,7 m để không che quả cầu nằm sau */
function lampPost(): THREE.BufferGeometry {
  const box = (w: number, h: number, hex: number) => cyl(w * 0.707, w * 0.707, h, 4, hex, 0.06).rotateY(Math.PI / 4);
  return merge([place(box(1, 0.42, 0x7c8494), 0, 0.21, 0), place(box(0.72, 0.16, 0x98a0ae), 0, 0.5, 0), place(cyl(0.1, 0.13, 0.6, 7, 0x6a4630), 0, 0.86, 0),
    place(box(0.5, 0.07, 0x5a3420), 0, 1.16, 0), tinted(place(cyl(0.2, 0.2, 0.36, 8, 0xffb860), 0, 1.37, 0), 2.2, 2, 1.5), place(cyl(0.06, 0.34, 0.16, 8, 0x8a2f26), 0, 1.63, 0)]);
}
/** phần tự sáng của món, tô quá 1 cho bloom bắt */
export const litPart = (from: Geos, n: string): THREE.BufferGeometry[] | undefined => { const g = from.get(`${n}_glow`); return g && [tinted(g, 2.3, 1.55, 0.8)]; };
/** Cho lô vỏ rừng mượn hình của hội; phần tự sáng tô quá 1 rồi gộp luôn vào món nên hạ cùng nhau và không tốn thêm lệnh vẽ. */
export function lendFair(fair: Geos, pass: Geos): void {
  const lit = (n: string) => litPart(fair, n) ?? litPart(pass, n) ?? [];
  for (const m of DECOR) { const g = fair.get(m) ?? pass.get(m); if (g) lendTall(`fair_${m}`, merge([g, ...lit(m), ...(m === 'flagpole' && fair.has('flag') ? [fair.get('flag')!.clone().translate(0, 5, 0)] : [])]), m === 'lanterns'); }
  lendTall('fair_post', lampPost());
  // gốc tán đặt ở giữa tán để cả khối co mất khi cây hạ
  lendTall('sakura', fair.get('sakura')!, false, true); lendCrown('sakura_crown', fair.get('sakura_top')!, 0, 4.13, 0);
}

// ── Vật liệu ──
export const ink = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => {
  const c = m.clone(), base = m.onBeforeCompile; inkStd(c); const over = c.onBeforeCompile;
  c.onBeforeCompile = (s, r) => { base.call(c, s, r); over.call(c, s, r); }; c.customProgramCacheKey = () => `${m.customProgramCacheKey()}-ink`;
  return c;
};
const BALL_MAT = ink(MAT.solid);
/** đai của quả cầu: lăn nhanh thì ấm, Đô Vật vừa đánh thì đỏ rực */ const WARM = glow(0xffd890, 1.1), HOT = glow(0xff2a1a, 2.1);
export const STRIP = (frag: string) => fadeOver(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: U.time, k: { value: 1 }, c: { value: new THREE.Color(0xffe0a0) } },
  vertexShader: 'attribute vec2 uvw; varying vec2 q; void main(){ q = uvw; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float t, k; uniform vec3 c; varying vec2 q; void main(){ ${frag} }`,
}), '(modelMatrix * vec4(position, 1.)).xyz');

/** Dải phẳng trên sàn đi qua các điểm; q.x = -1..1 ngang dải, q.y = mét tính từ đầu. */
export function strip(points: readonly V2[], w: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [];
  let m = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = ((b.z - a.z) / l) * w, nz = (-(b.x - a.x) / l) * w;
    const p = [[a.x - nx, a.z - nz, -1, m], [a.x + nx, a.z + nz, 1, m], [b.x - nx, b.z - nz, -1, m + l], [b.x + nx, b.z + nz, 1, m + l]];
    for (const k of [0, 1, 2, 1, 3, 2]) { pos.push(p[k][0], 0.11, p[k][1]); uv.push(p[k][2], p[k][3]); }
    m += l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uvw', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
/** vết lăn: mấy chục điểm gần nhất, mờ dần về đuôi */
class Wake {
  readonly mesh: THREE.Mesh; readonly mat = STRIP('float e = 1. - abs(q.x); gl_FragColor = vec4(c, k * q.y * q.y * smoothstep(0., .55, e) * .42);');
  private at: number[] = []; private pos: THREE.BufferAttribute; private uv: THREE.BufferAttribute; private geo = new THREE.BufferGeometry();
  private static N = 26;
  constructor() {
    const n = Wake.N, idx: number[] = [];
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.uv = new THREE.BufferAttribute(new Float32Array(n * 4), 2);
    for (let i = 0; i < n; i++) { this.uv.setXY(i * 2, -1, i / (n - 1)); this.uv.setXY(i * 2 + 1, 1, i / (n - 1)); }
    this.pos.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.pos).setAttribute('uvw', this.uv).setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  clear(): void { this.at.length = 0; this.mesh.visible = false; }
  update(x: number, z: number, speed: number, hot: boolean, dt: number): void {
    const a = this.at, n = Wake.N, l = a.length;
    if (!l || Math.hypot(a[l - 2] - x, a[l - 1] - z) > 0.22) { a.push(x, z); if (a.length > n * 2) a.splice(0, a.length - n * 2); } else if (speed < 0.5 && l > 2) a.splice(0, 2);
    const u = this.mat.uniforms, to = Math.min(1, speed / 8);
    u.k.value += (to - u.k.value) * Math.min(1, dt * 8); u.c.value.setHex(hot ? 0xff3a20 : 0xffdca0);
    const m = a.length / 2; this.mesh.visible = m > 1 && u.k.value > 0.02;
    if (!this.mesh.visible) return;
    for (let i = 0; i < n; i++) {
      // thiếu điểm thì dồn phần đuôi vào điểm đầu tiên
      const j = Math.max(0, i - (n - m)), p = Math.max(0, j - 1) * 2, q = Math.min(m - 1, j + 1) * 2, tx = a[q] - a[p], tz = a[q + 1] - a[p + 1], d = Math.hypot(tx, tz) || 1, w = 0.5;
      this.pos.setXYZ(i * 2, a[j * 2] + (tz / d) * w, 0.1, a[j * 2 + 1] - (tx / d) * w); this.pos.setXYZ(i * 2 + 1, a[j * 2] - (tz / d) * w, 0.1, a[j * 2 + 1] + (tx / d) * w);
    }
    this.pos.needsUpdate = true;
  }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

/** mâm lễ vật trước kiệu (nhánh chưa từng gặp cọp): mâm bồng, quả, bánh, hai nén nhang */
export function gifts(): THREE.BufferGeometry {
  const r = rng(7), tray = (x: number, z: number, hex: number) => [place(cyl(0.16, 0.26, 0.34, 8, 0xa83a2c), x, 0.17, z), place(cyl(0.46, 0.34, 0.08, 10, 0xd8a840), x, 0.38, z),
    ...[0, 1, 2, 3, 4].map((i) => place(blob(0.15, 1, hex, r, 0.08), x + Math.sin(i * 1.5) * (i ? 0.22 : 0), 0.53 + (i ? 0 : 0.18), z + Math.cos(i * 1.5) * (i ? 0.22 : 0)))];
  return merge([...tray(-0.75, 0, 0xe8823a), ...tray(0.05, 0.35, 0xc83a4a), ...tray(0.8, 0, 0x8fb048)]);
}
/** bà hàng nước: dáng ngồi, áo nâu, yếm, khăn mỏ quạ, nón lá để bên */
function granny(): THREE.BufferGeometry {
  const r = rng(11);
  return merge([place(blob(0.46, 1, 0x3a2f2c, r, 0.08), 0, 0.34, 0.16, 0, [1.05, 0.6, 1.15]), place(blob(0.38, 1, 0x7a4e36, r, 0.06), 0, 0.86, 0, 0, [1, 1.25, 0.82]), place(cyl(0.07, 0.07, 0.14, 7, 0xd8a684), 0, 1.3, 0.03),
    place(blob(0.23, 1, 0xe0b090, r, 0.03), 0, 1.5, 0.05), place(blob(0.27, 1, 0x1c1a22, r, 0.04), 0, 1.56, -0.04, 0, [1, 0.95, 0.95]), place(blob(0.1, 1, 0xd8d8dc, r, 0.03), 0, 1.66, 0.17, 0, [1.5, 0.5, 0.6]),
    ...[-1, 1].flatMap((s) => [place(cyl(0.09, 0.12, 0.55, 7, 0x7a4e36), s * 0.36, 0.86, 0.16, 0, 1, -0.75, s * 0.25), place(blob(0.085, 1, 0xe0b090, r, 0.03), s * 0.24, 0.68, 0.4)]),
    place(cyl(0.02, 0.5, 0.3, 12, 0xd8c890), 0.85, 0.16, 0.1)]);
}

interface Ball { /** Hồ Tinh đang ném nó ra sân */ lob: { x: number; z: number; t: number; dur: number } | null; def: ObjDef; body: THREE.Group; spin: THREE.Mesh; band: THREE.Mesh; track: BallTrack; wake: Wake; hot: boolean; /** giây từ lúc rơi hố, từ lúc hiện lại */ sunk: number; born: number; gone: boolean; puff: number }
/** id giả của hai diễn viên, xa mọi id quái thật */
const SINGER = 900001, ACTOR = 900002;
/** giữa tấm da trên giá (`hide` ở packages/assets/tools/dungeon/fair/deco.py), chỗ nó xoay quanh lúc bay */
const HIDE_MID = { y: 1.52, z: 0.14 };
const UP = new THREE.Vector3(0, 1, 0), LAID = new THREE.Euler(), TO = new THREE.Vector3();
/** file chỉ có mặt lông của tấm da căng trên giá; lúc bay nó lật lại nên ghép thêm mặt trong màu da thuộc */
export function lined(hide: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = hide.index ? hide.toNonIndexed() : hide.clone(), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, leather = new THREE.Color(0xc9a284), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(n, i).negate(); n.setXYZ(i, v.x, v.y, v.z); c.setXYZ(i, leather.r, leather.g, leather.b); }
  for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i); p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, v.x, v.y, v.z); v.fromBufferAttribute(n, i); n.setXYZ(i, n.getX(i + 1), n.getY(i + 1), n.getZ(i + 1)); n.setXYZ(i + 1, v.x, v.y, v.z); }
  return merge([hide, g]);
}
/** tấm da ở giây nào thì bay tới đâu (`fly`), đã phủ xuống người bao nhiêu (`on`) */
function drape(p: ScenePose): { fly: number; on: number } {
  const S = SCENE.singer, t = p.act === 'take' ? p.k * S.take : p.act === 'wear' ? S.take + p.k * S.wear : p.act === 'gone' ? 9 : -1, u = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  return { fly: u(0.3, 1.2), on: u(1.2, 2.1) };
}

export class BallView {
  readonly root = new THREE.Group();
  /** việc vừa diễn trong cảnh cuối tầng, để hiện lời và tiếng đúng lúc; vào lại giữa chừng chỉ nghe việc còn đang diễn */ onBeat: (act: 'bow' | 'in' | 'wear' | 'tale') => void = () => {};
  /** chỗ người áo trắng đang hát */ get singing(): V2 | null { return this.song && this.song.end === Infinity ? this.song : null; }
  /** bụi lăn và dội: main.ts nối sang fx */ onDust: (x: number, z: number, k: number) => void = () => {};
  private balls: Ball[] = []; private holes = new Map<number, { lit: THREE.Mesh; pop: number; st: number }>();
  private hints: { goal: number; first: THREE.Mesh; rest: THREE.Mesh }[] = []; private hintLevel = 0; private tee = -1;
  private hide: THREE.Mesh; private rack: { at: THREE.Vector3; a: number } | null = null; private gift: THREE.Mesh; private granny: THREE.Mesh; private litter: Litter;
  private song: { x: number; z: number; t: number; end: number } | null = null;
  /** cảnh cuối tầng đã bắt đầu lúc nào (giờ server), chỗ kiệu */ scene: { t: number; dur: number; x: number; z: number } | null = null; private told = '';
  private act = ''; private own: { dispose(): void }[] = []; private q = new THREE.Quaternion(); private axis = new THREE.Vector3();
  private f: FloorData; private fate: Fate | undefined;
  constructor(f: FloorData, fair: Geos, pass: Geos, fate: Fate | undefined) {
    this.f = f; this.fate = fate;
    const B = f.ball!, add = (g: THREE.BufferGeometry | undefined, mat: THREE.Material, to: THREE.Object3D = this.root, cast = true) => { const m = new THREE.Mesh(g ?? new THREE.BufferGeometry(), mat); m.castShadow = cast; m.receiveShadow = cast; to.add(m); return m; };
    for (const room of B.rooms) {
      const def = f.objs.find((o) => o.kind === 'ball' && o.room === room)!, body = new THREE.Group(), spin = add(fair.get('ball'), BALL_MAT, body), band = add(fair.get('ball_glow'), WARM, spin, false), wake = new Wake(), goals = goalsOf(f, room);
      band.visible = false; body.position.set(def.x, BALL.r, def.z); this.root.add(body, wake.mesh); this.own.push(wake);
      this.balls.push({ lob: null, def, body, spin, band, wake, track: new BallTrack(pitchOf(f, room), goals, def.x, def.z), hot: false, sunk: -1, born: 9, gone: false, puff: 0 });
      for (const g of goals) {
        const name = g.v ? 'goal_fox' : 'goal_fair', m = add(fair.get(name), MAT.solid), lit = add(fair.get(`${name}_glow`), g.v ? glow(0xc070ff, 1.5) : glow(0xffc040, 1.4), m, false);
        m.position.set(g.x, 0, g.z); m.rotation.y = (g.r * Math.PI) / 180; this.holes.set(g.id, { lit, pop: 9, st: g.st });
      }
    }
    for (const r of f.rooms) if (r.puzzle?.kind === 'putt') {
      this.tee = r.puzzle.ball;
      for (const s of shotsOf(f, r.id, r.puzzle)) {
        const mk = (pts: V2[]) => { const g = strip(pts, 0.34), mat = STRIP('float d = bars(.45, q.y * .8 - t * .9); gl_FragColor = vec4(c, k * smoothstep(1., .6, abs(q.x)) * (.25 + .5 * d));'), m = new THREE.Mesh(g, mat); m.renderOrder = 3; m.visible = false; this.root.add(m); this.own.push(g, mat); return m; };
        this.hints.push({ goal: s.goal, first: mk(s.points.slice(0, 2)), rest: mk(s.points.slice(1)) });
      }
    }
    const k = B.scene.kieu, kieu = (this.litter = new Litter(pass)).root; kieu.position.set(k.x, 0.35, k.z); kieu.rotation.y = (k.r * Math.PI) / 180; this.root.add(kieu);
    const rack = B.decor.find((d) => d.m === 'hide_rack'), stall = B.decor.find((d) => d.m === 'tea_stall');
    const fur = fate === 'slain' ? fair.get('hide') : undefined, pelt = fur && lined(fur); if (pelt) this.own.push(pelt);
    this.hide = add(pelt, MAT.solid); this.hide.visible = fate === 'slain' && !!rack; if (rack) { this.rack = { at: new THREE.Vector3(rack.x, 0, rack.z), a: (rack.r * Math.PI) / 180 }; this.hide.position.copy(this.rack.at); this.hide.rotation.y = this.rack.a; }
    const gg = gifts(), gr = granny(); this.own.push(gg, gr);
    const face = (k.r * Math.PI) / 180; this.gift = add(gg, MAT.solid); this.gift.position.set(k.x + Math.sin(face) * 2.1, 0, k.z + Math.cos(face) * 2.1); this.gift.rotation.y = face; this.gift.visible = !fate;
    this.granny = add(gr, MAT.solid); this.granny.visible = !fate && !!stall;
    // Điện Chín Đuôi chỉ mượn quả cầu, không có cảnh cuối tầng
    if (!B.scene.path.length) kieu.visible = this.gift.visible = false;
    if (stall) { const a = (stall.r * Math.PI) / 180; this.granny.position.set(stall.x + Math.sin(a) * 1.5 + Math.cos(a) * 0.9, 0, stall.z + Math.cos(a) * 1.5 - Math.sin(a) * 0.9); this.granny.rotation.y = a; }
  }

  /** mốc từ snapshot; `s` rỗng là không có quả nào đang lăn, chỗ nằm đã báo qua `setObj` */
  push(now: number, s: readonly [number, number, number, number, number] | null): void { if (s) this.balls.find((b) => b.def.id === s[4])?.track.push(now, s[0], s[1], s[2], s[3]); }
  /** giờ server của tin đang đọc */ heard = 0; /** chỗ của trùm đang ném cầu */ king: (id: number) => V2 | null = () => null;
  setObj(id: number, st: number, v: number, x: number, z: number, snap: boolean): void {
    const now = this.heard, b = this.balls.find((q) => q.def.id === id), h = this.holes.get(id);
    if (h) { if (st === 1 && h.st !== 1 && !snap) h.pop = 0; h.st = st; }
    if (!b) return;
    if (id === this.tee) this.hintLevel = v;
    if (st === 1) { if (!b.gone) { b.gone = true; b.sunk = snap ? 9 : 0; b.hot = false; } b.track.push(now, x, z, 0, 0); return; }
    if (b.gone || snap) { b.gone = false; b.sunk = -1; b.born = snap || b.lob ? 9 : 0; if (b.lob && !snap) this.onDust(x, z, 0.8); b.lob = null; b.hot = false; b.track.set(now, x, z); b.wake.clear(); } else b.track.push(now, x, z, 0, 0);
  }
  event(e: GameEvent, now: number): void {
    if (e.k === 'ball') { const b = this.balls.find((q) => q.def.id === e.obj); if (b) { b.hot = !!e.hot; if (e.id || b.hot) this.onDust(e.x, e.z, 1); } }
    if (e.k === 'goal') { const h = this.holes.get(e.hole); if (h) h.pop = 0; }
    if (e.k !== 'fox') return;
    if (e.what === 'toss') { const b = this.balls[this.balls.length - 1], from = this.king(e.id); if (b && now < e.t + e.dur) b.lob = { x: from?.x ?? e.x, z: from?.z ?? e.z, t: e.t, dur: e.dur }; }
    if (e.what === 'sing') this.song = { x: e.x, z: e.z, t: e.t, end: Infinity };
    if (e.what === 'hush' && this.song) this.song.end = now + 0.8;
    if (e.what === 'scene') { this.scene = { t: e.t, dur: e.dur, x: e.x, z: e.z }; if (now > e.t + e.dur) this.told = 'end'; }
  }
  /** cả nhóm gục: quả và hố về đầu do `setObj` lo, ở đây chỉ bỏ vệt */
  clear(): void { for (const b of this.balls) { b.hot = false; b.lob = null; b.wake.clear(); } }

  /** quả cầu của phòng này, chỗ đang vẽ; null = phòng không có hay đã rơi hố */
  at(room: number): { x: number; z: number; speed: number; hot: boolean } | null { const b = this.balls.find((q) => q.def.room === room); return b && !b.gone ? { x: b.track.x, z: b.track.z, speed: speedOf(b.track), hot: b.hot } : null; }

  /** Diễn viên của tầng dưới dạng quái giả để `actors` dựng như mọi con khác. `crowd` = giữa nhóm. */
  cast(now: number, crowd: V2, out: SnapEnemy[], actors: ActorsApi): void {
    const put = (id: number, kind: 'singer' | 'tiger', x: number, z: number, yaw: number) => out.push([id, ENEMY_KINDS.indexOf(kind), x, z, yaw, 1000, 0, 0, 0]);
    const leave = (id: number, x: number, z: number, dur: number) => actors.event({ k: 'tiger', what: 'leave', id, x, z, dur });
    const s = this.song;
    if (s) {
      if (s.end < Infinity && this.act !== 'hush') { this.act = 'hush'; leave(SINGER, s.x, s.z, 0.8); }
      if (now < s.end) put(SINGER, 'singer', s.x, s.z, Math.atan2(crowd.x - s.x, crowd.z - s.z)); else { this.song = null; this.act = ''; }
    }
    const B = this.f.ball!.scene, p = this.scene && scenePose(B, this.fate, now - this.scene.t, crowd);
    if (!p || p.act === 'in') return;
    const kind = this.fate === 'saved' ? 'tiger' : 'singer';
    if (p.act !== this.act) {
      this.act = p.act;
      const left = (d: number) => d * (1 - p.k);
      if (p.act === 'bow') actors.event({ k: 'tiger', what: 'bow', id: ACTOR, x: p.x, z: p.z, dur: left(1.9) });
      if (p.act === 'gone') leave(ACTOR, p.x, p.z, left(0.8));
    }
    // thân cọp dài hơn lòng kiệu: nửa sau tan vào bóng tối sau rèm
    if (p.act === 'board' && p.k > 0.45 && !this.boarded) { this.boarded = true; leave(ACTOR, p.x, p.z, 0.55); }
    put(ACTOR, kind, p.x, p.z, p.yaw);
    if (kind === 'singer') actors.cloak(ACTOR, drape(p).on);
  }
  private boarded = false;

  /** `now`: giờ diễn cảnh; `t`: giờ server lúc này. Quả cầu theo `t`, không đi sớm nửa nhịp mạng như vùng báo, để mọi máy thấy nó cùng một chỗ */
  update(dt: number, now: number, t: number): void {
    for (const b of this.balls) {
      const k = b.track, px = k.x, pz = k.z, pvx = k.vx, pvz = k.vz;
      b.born += dt;
      // ném xong mà luật đã cất quả cầu đi (sang đoạn khác) thì thôi vẽ
      if (b.lob && t > b.lob.t + b.lob.dur + 0.2) b.lob = null;
      if (b.gone && b.lob && t >= b.lob.t) {
        const o = b.lob, u = Math.min(1, (t - o.t) / o.dur), x = o.x + (b.def.x - o.x) * u, z = o.z + (b.def.z - o.z) * u;
        b.spin.quaternion.premultiply(this.q.setFromAxisAngle(this.axis.set(1, 0, 0.3).normalize(), dt * 9));
        b.body.visible = b.band.visible = true; b.band.material = WARM; b.body.position.set(x, BALL.r + 2.6 * (1 - u) + 5.2 * u * (1 - u), z); b.wake.mesh.visible = false; k.update(t, dt); continue;
      }
      if (b.gone) {
        b.sunk += dt; const u = Math.min(1, b.sunk / 0.34);
        b.body.position.x += (k.x - b.body.position.x) * Math.min(1, dt * 14); b.body.position.z += (k.z - b.body.position.z) * Math.min(1, dt * 14);
        b.body.position.y = BALL.r - u * u * 2.1; b.body.visible = u < 1; b.band.visible = false; b.wake.mesh.visible = false;
        k.update(t, dt); continue;
      }
      k.update(t, dt);
      const dx = k.x - px, dz = k.z - pz, l = Math.hypot(dx, dz), v = speedOf(k);
      if (l > 1e-5 && l < 2) b.spin.quaternion.premultiply(this.q.setFromAxisAngle(this.axis.set(dz / l, 0, -dx / l), l / BALL.r));
      if (v < 0.05) b.hot = false;
      // quả mới trồi lên từ giữa sân rồi nảy nhẹ một nhịp
      const u = Math.min(1, b.born / 0.45), up = u < 1 ? -1.7 * (1 - u) ** 2 + 0.35 * Math.sin(u * Math.PI) : 0;
      b.body.visible = true; b.body.position.set(k.x, BALL.r + up, k.z);
      b.band.visible = b.hot || v > BALL.hit.from; b.band.material = b.hot ? HOT : WARM;
      b.wake.update(k.x, k.z, v, b.hot, dt);
      // dội: chiều lăn đổi gắt giữa hai khung
      if (v > 2 && pvx * k.vx + pvz * k.vz < 0.55 * v * Math.hypot(pvx, pvz)) this.onDust(k.x, k.z, 0.8);
      b.puff -= dt * v; if (b.puff < 0 && v > 4) { b.puff = 1.5; this.onDust(k.x, k.z, 0.25); }
    }
    for (const h of this.holes.values()) { h.pop += dt; h.lit.scale.setScalar(1 + 0.28 * Math.exp(-h.pop * 3) * Math.sin(h.pop * 16) + (h.st === 1 ? 0.06 : 0)); h.lit.position.y = h.st === 1 ? 0.05 : 0.012 * Math.sin(t * 2.4); }
    for (const h of this.hints) { const on = this.holes.get(h.goal)?.st !== 1; h.first.visible = on && this.hintLevel > 0; h.rest.visible = on && this.hintLevel > 1; }
    this.stage(now, t);
  }
  /** kiệu, rèm, tấm da theo giờ cảnh */
  private stage(now: number, t: number): void {
    const age = this.scene ? now - this.scene.t : -1, dur = this.scene?.dur ?? 1, saved = this.fate === 'saved', p = this.scene && scenePose(this.f.ball!.scene, this.fate, age, ORIGIN);
    // cứu cọp: rèm vén sẵn, nó vào rồi mới buông
    const beat = !this.scene || this.told === 'end' ? '' : p?.act === 'bow' || p?.act === 'wear' || p?.act === 'in' ? p.act : !this.fate && age > 0.6 ? 'tale' : '';
    if (beat && beat !== this.told) { this.told = beat === 'in' || beat === 'tale' ? 'end' : beat; this.onBeat(beat); }
    this.litter.pose(t, saved ? 1 - Math.min(1, Math.max(0, (age - dur + 0.1) / 0.5)) : 0, saved && age > dur - 0.1);
    this.litter.root.rotation.z = saved && age > dur - 0.5 ? Math.sin((age - dur + 0.5) * 9) * 0.045 * Math.exp(-(age - dur + 0.5) * 1.6) : 0;
    this.granny.rotation.x = this.granny.visible ? Math.sin(t * 2.1) * 0.02 * (age >= 0 && age < dur ? 3 : 1) : 0;
    if (this.fate !== 'slain' || !this.scene) return;
    if (!p) { this.hide.visible = false; return; }
    // tấm da rời giá, vừa bay vừa ngả nằm ngang sau gáy, đầu cọp hướng tới trước; từ đó `cloak` lo phần phủ xuống người
    const { fly, on } = drape(p), rack = this.rack, h = this.hide; h.visible = on <= 0;
    if (!fly || !rack || on > 0) return;
    const e = fly * fly * (3 - 2 * fly), face = p.act === 'take' ? p.yaw + Math.PI : p.yaw, k = 1 - 0.3 * e;
    h.quaternion.setFromAxisAngle(UP, rack.a).slerp(this.q.setFromEuler(LAID.set(-Math.PI / 2 - 0.1, face + Math.PI, 0, 'YXZ')), e); h.scale.set(k * (1 + 0.05 * Math.sin(fly * 22) * Math.sin(fly * Math.PI)), k, k);
    this.axis.set(0, HIDE_MID.y, HIDE_MID.z);
    h.position.copy(this.axis).applyAxisAngle(UP, rack.a).add(rack.at).lerp(TO.set(p.x - Math.sin(face) * 1.05, 2.15, p.z - Math.cos(face) * 1.05), e).setY(h.position.y + 0.7 * Math.sin(fly * Math.PI)).sub(this.axis.multiplyScalar(k).applyQuaternion(h.quaternion));
  }
  dispose(): void { for (const o of this.own) o.dispose(); this.root.removeFromParent(); }
}
const ORIGIN: V2 = { x: 0, z: 0 };
