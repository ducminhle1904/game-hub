// Hình trạng thái của Heracles, Orpheus, Medusa: đọc cờ trong snapshot rồi vẽ, chạy từ `Actors.player` và `Actors.foe`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CLASSES, ENEMIES, MEDUSA, ORPHEUS } from '../../../shared/config.ts';
import { EF, ENEMY_KINDS, PF, type SnapEnemy } from '../../../shared/types.ts';
import type { ViewPlayer } from '../contracts.ts';
import { SH, type Sprites } from '@hub/core/render/particles.ts';
import { Decals, DE } from './fx-decals.ts';
import { paint } from './paint.ts';
import { GazeBeams } from './epic/medusa-gaze.ts';
import type { Actor } from './actors.ts';

const want = new THREE.Vector3(), parentQ = new THREE.Quaternion(), boneQ = new THREE.Quaternion();
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const box = (w: number, h: number, x: number, y: number, c: number, rz = 0) => paint(new THREE.BoxGeometry(w, h, 0.05).rotateZ(rz).translate(x, y, 0), c);

/** Nốt nhạc và chữ z: hai lô instanced, luôn quay về camera (camera trận không xoay theo trục đứng nhiều). */
export class Glyphs {
  readonly root = new THREE.Group();
  private note: THREE.InstancedMesh; private zed: THREE.InstancedMesh; private ask: THREE.InstancedMesh; private n = 0; private z = 0; private a = 0;
  constructor(cap = 96) {
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const note = mergeGeometries([
      paint(new THREE.SphereGeometry(0.17, 8, 6).scale(1.25, 0.9, 0.5), 0xff8ac4),
      box(0.07, 0.56, 0.17, 0.28, 0xff8ac4), box(0.26, 0.09, 0.28, 0.5, 0xffc0e0, -0.6),
    ]);
    const zed = mergeGeometries([box(0.34, 0.08, 0, 0.16, 0xffa8d8), box(0.08, 0.42, 0, 0, 0xffa8d8, -0.75), box(0.34, 0.08, 0, -0.16, 0xffa8d8)]);
    const ask = mergeGeometries([paint(new THREE.TorusGeometry(0.14, 0.05, 6, 12, Math.PI * 1.4).rotateZ(-Math.PI * 0.4).translate(0, 0.16, 0), 0xfff070), box(0.09, 0.14, 0, -0.04, 0xfff070), box(0.1, 0.1, 0, -0.24, 0xfff070)]);
    this.ask = new THREE.InstancedMesh(ask, mat, 32);
    this.note = new THREE.InstancedMesh(note, mat, cap); this.zed = new THREE.InstancedMesh(zed, mat, cap);
    for (const x of [this.note, this.zed, this.ask]) { x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.count = 0; x.frustumCulled = false; this.root.add(x); }
  }
  begin(): void { this.n = this.z = this.a = 0; }
  add(kind: 'note' | 'z' | 'q', x: number, y: number, z: number, size: number, yaw = 0): void {
    const mesh = kind === 'note' ? this.note : kind === 'z' ? this.zed : this.ask, i = kind === 'note' ? this.n : kind === 'z' ? this.z : this.a;
    if (i >= mesh.instanceMatrix.count || size <= 0) return;
    mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, yaw), s3.setScalar(size)));
    if (kind === 'note') this.n++; else if (kind === 'z') this.z++; else this.a++;
  }
  end(): void { this.note.count = this.n; this.zed.count = this.z; this.ask.count = this.a; this.note.instanceMatrix.needsUpdate = this.zed.instanceMatrix.needsUpdate = this.ask.instanceMatrix.needsUpdate = true; }
}

interface Spot { x: number; z: number; yaw: number; y: number; a: Actor }

export class Heroes2 {
  readonly root = new THREE.Group();
  private floor = new Decals(48, true, 5);
  readonly glyphs = new Glyphs();
  /** Hé Mắt: hai dải sáng từ mắt */ private beams = new GazeBeams();
  /** gom trong khung này để quái và người khác đọc; `holders` của khung trước (quái cập nhật sau người) */
  private beaters: Spot[] = []; private gazers: Spot[] = []; private shades: Spot[] = []; private orphei: Spot[] = [];
  /** lần bấm Đừng ngoảnh lại gần nhất của từng Orpheus, và bóng nào theo ai (snapshot không nói) */
  private casts = new Map<number, { x: number; z: number; t: number }>(); private owner = new Map<number, number>();
  private raised = new WeakMap<Actor, [THREE.Object3D, THREE.Quaternion][]>();
  private camYaw = 0; private hercs: Spot[] = [];
  private held = new Set<number>(); private heldNow = new Set<number>();
  /** giờ bắt đầu đội trời, giờ hết bay vì bị hất: dáng gồng và cú nhún */ private skyFrom = new WeakMap<Actor, number>(); private landed = new WeakMap<Actor, number>();
  private t = 0; private dt = 0;
  /** quái vừa hoá đá, để fx kêu tiếng */
  private notes = new Float32Array(64 * 4); private flying = 0;
  glyph(x: number, y: number, z: number, size: number): void { if (this.flying < 64) this.notes.set([x, y, z, size], this.flying++ * 4); }
  onStone: ((x: number, z: number) => void) | null = null;

  constructor() { this.root.add(this.floor.mesh, this.glyphs.root, this.beams.mesh); }

  private plucks = new Map<number, number>();
  pluck(id: number): void { this.plucks.set(id, this.t); }
  /** tay phải gảy xuống rồi trả về, đúng lúc có nhịp */
  private strum(a: Actor): void {
    const since = this.t - (this.plucks.get(a.id) ?? -9), low = a.root.getObjectByName('lowerarm.r') ?? a.root.getObjectByName('lowerarmr');
    if (since > 0.35 || !low) return;
    this.raised.set(a, [[low, low.quaternion.clone()]]);
    low.rotateX(-0.9 * Math.sin((since / 0.35) * Math.PI));
  }
  called(id: number, x: number, z: number): void { this.casts.set(id, { x, z, t: this.t }); }
  begin(t: number, dt: number, cam?: THREE.Camera): void {
    this.t = t; this.dt = dt;
    // trục ngang của màn hình trên sàn, để quái bị nâng nằm ngang mắt người xem
    const e = cam?.matrixWorld.elements;
    this.camYaw = e ? Math.atan2(-e[2], e[0]) : 0;
    this.floor.time.value = t; this.floor.begin(); this.glyphs.begin(); this.beams.begin(t);
    for (let i = 0; i < this.flying; i++) this.glyphs.add('note', this.notes[i * 4], this.notes[i * 4 + 1], this.notes[i * 4 + 2], this.notes[i * 4 + 3]);
    this.flying = 0;
    this.beaters.length = this.gazers.length = this.shades.length = this.hercs.length = 0; this.orphei.length = 0;
    const h = this.held; this.held = this.heldNow; this.heldNow = h; h.clear();
  }
  end(): void { this.floor.end(); this.glyphs.end(); this.beams.end(); }
  /** người này đang nâng quái trên đầu */
  holding(id: number): boolean { return this.held.has(id); }

  /** Gọi sau khi đã chọn clip, trước `animate`. */
  pose(a: Actor, s: ViewPlayer): void {
    // trả xương tay về đúng clip trước khi mixer chạy (clip đứng yên thì mixer không ghi lại)
    const kept = this.raised.get(a);
    if (kept) { for (const [o, base] of kept) { o.quaternion.copy(base); o.scale.setScalar(1); } this.raised.delete(a); }
    if ((this.held.has(a.id) || (a.cls === 'heracles' && s.st & PF.DOME)) && !(s.st & PF.DOWN)) { a.up!.play('Cheer', 0.12, 1); a.up!.seek(0.42); }
  }

  /** Xoè tay sang hai bên ngang màn hình cho thấy được ngoài bờm sư tử. */
  private arms(a: Actor, lift = 0.55, side_ = 1): void {
    const bone = (n: string) => a.root.getObjectByName(n) ?? a.root.getObjectByName(n.replace('.', ''));
    const kept: [THREE.Object3D, THREE.Quaternion][] = [];
    a.root.updateWorldMatrix(true, true);
    for (const side of ['l', 'r']) {
      const up = bone(`upperarm.${side}`), low = bone(`lowerarm.${side}`), hand = bone(`hand.${side}`);
      if (!up || !low || !hand) continue;
      // bên nào tính theo hai vai với nhau, không theo `a.x` (lúc đang đi, thân vẽ trễ hơn)
      const other = bone(`upperarm.${side === 'l' ? 'r' : 'l'}`)!;
      up.getWorldPosition(p).sub(other.getWorldPosition(s3));
      const cx = Math.cos(this.camYaw), cz = -Math.sin(this.camYaw), k = p.x * cx + p.z * cz < 0 ? -1 : 1;
      want.set((cx * k - cz * 0.25) * side_, lift, (cz * k + cx * 0.25) * side_).normalize();
      up.scale.setScalar(1.8); // tay ngắn, bờm to: phóng tay cho ló ra
      for (const [o, end] of [[up, low], [low, hand]] as const) {
        kept.push([o, o.quaternion.clone()]);
        const dir = end.getWorldPosition(s3).sub(o.getWorldPosition(p)).normalize();
        o.parent!.getWorldQuaternion(parentQ);
        o.getWorldQuaternion(boneQ);
        o.quaternion.copy(parentQ.invert().multiply(q.setFromUnitVectors(dir, want).multiply(boneQ)));
        o.updateWorldMatrix(false, true);
      }
    }
    this.raised.set(a, kept);
  }

  /** Đội trời: chân khuỵu, người hạ xuống. Gọi sau `arms`, trả xương cùng chỗ. */
  private crouch(a: Actor, bend: number): number {
    const bone = (n: string) => a.root.getObjectByName(n) ?? a.root.getObjectByName(n.replace('.', ''));
    const kept = this.raised.get(a)!, sn = Math.sin(a.yaw), cs = Math.cos(a.yaw);
    let drop = 0;
    for (const side of ['l', 'r']) {
      const up = bone(`upperleg.${side}`), low = bone(`lowerleg.${side}`), foot = bone(`foot.${side}`);
      if (!up || !low || !foot) continue;
      const before = foot.getWorldPosition(s3).y, out = side === 'l' ? 0.25 : -0.25;
      for (const [o, end, fwd] of [[up, low, bend], [low, foot, -bend]] as const) {
        kept.push([o, o.quaternion.clone()]);
        const dir = end.getWorldPosition(s3).sub(o.getWorldPosition(p)).normalize();
        want.set(sn * Math.sin(fwd) + cs * out * (fwd > 0 ? 1 : 0), -Math.cos(fwd), cs * Math.sin(fwd) - sn * out * (fwd > 0 ? 1 : 0)).normalize();
        o.parent!.getWorldQuaternion(parentQ); o.getWorldQuaternion(boneQ);
        o.quaternion.copy(parentQ.invert().multiply(q.setFromUnitVectors(dir, want).multiply(boneQ)));
        o.updateWorldMatrix(false, true);
      }
      drop = Math.max(drop, foot.getWorldPosition(s3).y - before);
    }
    return drop;
  }

  player(a: Actor, s: ViewPlayer, glow: Sprites): void {
    if (a.cls === 'heracles' && s.st & PF.DOME && !(s.st & PF.DOWN)) {
      let from = this.skyFrom.get(a);
      if (from === undefined) this.skyFrom.set(a, (from = this.t));
      // nặng dần, từ giây 1,5 gồng hết cỡ: khuỵu sâu, run dày hơn
      const age = this.t - from, full = age > 1.5, k = Math.min(1, age / 0.2);
      this.arms(a, 1.5, 0.75);
      const drop = this.crouch(a, (full ? 0.95 : 0.65) * k);
      a.body.position.y = -drop / a.def.scale;
      a.body.position.x = Math.sin(this.t * (full ? 55 : 34)) * (full ? 0.035 : 0.018) * k;
    } else {
      if (this.skyFrom.delete(a)) a.body.position.x = 0;
      if (this.held.has(a.id) && !(s.st & PF.DOWN)) this.arms(a);
    }
    const spot = { x: a.x, z: a.z, yaw: a.yaw, y: a.root.position.y, a };
    if (a.cls === 'heracles') this.hercs.push(spot);
    if (a.cls === 'orpheus' && !(s.st & (PF.SHADE | PF.DOWN | PF.GHOST))) this.orphei.push(spot);
    const y = this.floorY(a);
    if (s.st & PF.LION) {
      const k = 0.85 + Math.sin(this.t * 5) * 0.15;
      this.floor.push(a.x, y + 0.05, a.z, 1.15, DE.RAYS, 0xffb020, 0.6 * k, 0, this.t * 0.6);
      this.floor.push(a.x, y + 0.055, a.z, 1.4, DE.RING, 0xffc830, 0.75 * k);
      glow.push(a.x, y + 1.2, a.z, SH.GLOW, 2.6, 3, 1, 0.62, 0.1, 0.38 * k);
      for (let i = 0; i < 5; i++) {
        const u = (this.t * 0.9 + i / 5) % 1, an = i * 2.5 + this.t;
        glow.push(a.x + Math.cos(an) * 0.65, y + 0.3 + u * 1.9, a.z + Math.sin(an) * 0.65, SH.STAR, 0.26, 0.26, 1, 0.78, 0.2, Math.sin(u * Math.PI));
      }
    }
    if (s.st & PF.BEAT) {
      this.strum(a);
      this.beaters.push(spot);
      const r = CLASSES.orpheus.skills.b.range!;
      // giữ lâu (và có thể hai người cùng đàn) nên chỉ một nét mảnh, nhạt; cung 4 rad > π là tròn kín, không cạnh nón
      for (let i = 0; i < 2; i++) { const u = (this.t * 0.6 + i / 2) % 1; this.floor.push(a.x, y + 0.04, a.z, (r * (0.2 + 0.8 * u)) / 0.93, DE.CONE, 0xff78b8, 0.07 * (1 - u), -1, 0, 4); }
      this.floor.push(a.x, y + 0.035, a.z, r / 0.93, DE.CONE, 0xff78b8, 0.13, -1, 0, 4);
      for (let i = 0; i < 3; i++) { const u = (this.t * 0.8 + i / 3) % 1; this.glyphs.add('note', a.x + Math.cos(i * 2.1) * (0.6 + u * 0.4), y + 1.5 + u * 1.2, a.z + Math.sin(i * 2.1) * 0.5, 0.75 * Math.sin(u * Math.PI)); }
    }
    if (s.st & PF.GAZE) {
      this.gazers.push(spot);
      const c = CLASSES.medusa.skills.b.shape as { r: number; a: number };
      this.floor.push(a.x, y + 0.06, a.z, c.r, DE.CONE, 0xd8f040, 0.45, 0, -a.yaw, c.a / 2);
      for (const side of [-0.13, 0.13]) {
        const ex = a.x + Math.sin(a.yaw) * 0.6 + Math.cos(a.yaw) * side, ey = y + a.def.head * 0.68, ez = a.z + Math.cos(a.yaw) * 0.6 - Math.sin(a.yaw) * side, to = a.yaw + Math.sign(side) * c.a * 0.34;
        glow.push(ex, ey, ez, SH.GLOW, 0.42, 0.42, 0.85, 1, 0.2, 1);
        this.beams.add(ex, ey, ez, a.x + Math.sin(to) * c.r * 0.98, y + 0.25, a.z + Math.cos(to) * c.r * 0.98);
      }
    }
    if (s.st & PF.SHADE) this.shades.push(spot);
    else { a.shadeT = 0; this.owner.delete(a.id); }
  }
  private floorY(a: Actor): number { return a.root.position.y > 0.4 ? 0 : a.root.position.y; }

  /** Sau khi mọi người đã cập nhật: dấu giữ nhịp cho đồng đội và bóng sau lưng Orpheus. */
  team(all: Iterable<Actor>, glow: Sprites): void {
    const range = CLASSES.orpheus.skills.b.range!;
    if (this.beaters.length) for (const a of all) {
      if (a.down || !this.beaters.some((b) => b.a !== a && Math.hypot(b.x - a.x, b.z - a.z) <= range)) continue;
      this.glyphs.add('note', a.x + 0.55, a.def.head + 0.35 + Math.sin(this.t * 6 + a.id) * 0.1, a.z, 0.55);
    }
    const { dur = 0, shape } = CLASSES.orpheus.skills.r, reach = (shape as { r: number }).r;
    for (const b of this.shades) if (!this.owner.has(b.a.id)) {
      const o = this.callerOf(b, reach);
      if (o !== undefined) this.owner.set(b.a.id, o);
    }
    // nón nguy hiểm: Orpheus có bóng đi theo đang nhìn đâu thì bóng của họ ở đó sẽ bị trả về; xa đúng bằng tầm server tính
    for (const o of this.orphei) if (this.shades.some((b) => this.owner.get(b.a.id) === o.a.id)) this.floor.push(o.x, 0.07, o.z, reach / 0.93, DE.CONE, 0xfff0ff, 0.28, -1, -o.yaw, ORPHEUS.half);
    for (const b of this.shades) {
      const a = b.a, o = this.orphei.find((k) => k.a.id === this.owner.get(a.id));
      a.shadeT += this.dt;
      const left = Math.max(0, 1 - a.shadeT / dur);
      let seen = false;
      if (o && a.shadeT > ORPHEUS.grace) { const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 1; seen = d <= reach && (dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw)) / d > Math.cos(ORPHEUS.half); }
      // sắp bị nhìn trúng: vòng đỏ nháy 2 lần một giây
      const on = seen && (this.t * 2) % 1 < 0.6;
      this.floor.push(a.x, 0.08, a.z, 0.5 + 0.9 * left, DE.RING, seen ? 0xff2848 : 0x60c8ff, seen ? (on ? 1 : 0.35) : 0.85);
      for (let i = 0; i < Math.ceil(left * dur); i++) glow.push(a.x + (i - (Math.ceil(left * dur) - 1) / 2) * 0.28, a.def.head + 0.75, a.z, SH.GLOW, 0.26, 0.26, 0.4, 0.8, 1, 1);
      if (on) glow.push(a.x, a.def.head + 0.4, a.z, SH.STAR, 0.8, 0.8, 1, 0.15, 0.2, 1);
    }
  }

  /** Orpheus vừa gọi với tới chỗ bóng; vào giữa chừng thì lấy người đứng gần nhất */
  private callerOf(b: Spot, reach: number): number | undefined {
    let best: number | undefined, late = -1;
    for (const o of this.orphei) { const c = this.casts.get(o.a.id); if (c && c.t > late && this.t - c.t < 1.5 && Math.hypot(b.x - c.x, b.z - c.z) <= reach) { late = c.t; best = o.a.id; } }
    return best ?? [...this.orphei].sort((p1, p2) => Math.hypot(p1.x - b.x, p1.z - b.z) - Math.hypot(p2.x - b.x, p2.z - b.z))[0]?.a.id;
  }

  foe(a: Actor, s: SnapEnemy, glow: Sprites, now: number): void {
    const st = s[6], sc = a.def.scale, h = a.def.head / sc, u = a.u;
    let posed = false;
    // hoá đá thì đá đặc; đang bị nhìn thì xám dần từ chân lên
    const stone = !!(st & EF.STONE);
    if (stone && !a.stoned) this.onStone?.(a.x, a.z);
    a.stoned = stone;
    // chỉ xám nếu hoá đá được (như server); trùm chỉ ửng ở chân
    const most = st & (EF.IMMUNE | EF.SLEEP | EF.SPAWN | EF.HELD) ? 0 : ENEMIES[ENEMY_KINDS[s[1]]].mass >= 30 ? 0.25 : 1;
    if (!stone && most && this.gazers.length && this.seen(a.x, a.z)) a.gaze = Math.min(most, a.gaze + this.dt / MEDUSA.need);
    else a.gaze = Math.max(0, a.gaze - this.dt * 1.5);
    u.uStone.value = stone ? 99 : a.gaze > 0.02 ? a.gaze * h : 0;
    if (st & EF.VENOM) for (let i = 0; i < 2; i++) {
      const ph = (this.t * 0.9 + i / 2 + a.id * 0.13) % 1, an = i * 3.1 + a.id;
      glow.push(a.x + Math.cos(an) * a.def.blob * 0.8, a.lift + 0.3 + ph * a.def.head * 0.7, a.z + Math.sin(an) * a.def.blob * 0.8, SH.SMOKE, 0.42, 0.42, 0.25, 0.85, 0.1, 0.6 * Math.sin(ph * Math.PI), i + a.id);
    }
    // gục hẳn khi ngủ, tỉnh thì bật dậy trong 0,15 giây
    const lull = !!(st & EF.LULL);
    a.doze = lull ? Math.min(1, a.doze + this.dt / 0.35) : Math.max(0, a.doze - this.dt / 0.15);
    if (a.doze > 0) {
      const k = a.doze * a.doze * (3 - 2 * a.doze), breath = Math.sin(this.t * 1.6 + a.id);
      posed = true;
      a.body.rotation.set((1.05 + breath * 0.06) * k, 0, 0.12 * k);
      a.body.position.set(0, -(0.14 + breath * 0.025) * h * k, 0);
    }
    if (lull) {
      for (let i = 0; i < 3; i++) { const v = (this.t * 0.55 + i / 3 + a.id * 0.17) % 1; this.glyphs.add('z', a.x + 0.25 + v * 0.55, a.def.head + 0.05 + v * 0.9, a.z, (0.4 + v * 0.6) * Math.min(1, (1 - v) * 3)); }
    }
    if (st & EF.HELD) {
      let best: Spot | null = null, bd = 1.5;
      for (const b of this.hercs) { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < bd) { bd = d; best = b; } }
      if (best) {
        posed = true; this.heldNow.add(best.a.id);
        a.root.rotation.y = this.camYaw;
        a.root.position.y = best.y;
        a.body.position.set(h / 2, (best.a.def.head + 1.35) / sc, 0);
        const wig = st & (EF.FROZEN | EF.STONE) ? 0 : 1;
        a.body.rotation.set(Math.sin(this.t * 13 + a.id) * 0.22 * wig, 0, Math.PI / 2 + Math.sin(this.t * 9) * 0.08 * wig);
        a.lift = best.a.def.head;
      }
    } else if (a.leap && a.tid === 0 && !('toss' in a.leap)) {
      // bị ném: lộn quanh giữa thân
      const an = Math.max(0, now - a.leap.t0) * 13;
      posed = true;
      a.body.position.set(0, (h / 2) * (1 - Math.cos(an)), -(h / 2) * Math.sin(an));
      a.body.rotation.set(an, 0, 0);
    } else if (a.leap && 'toss' in a.leap && now < a.leap.t1) {
      // bị hất tung: lộn nhẹ quanh giữa thân, chạm đất thì thẳng lại
      const u = Math.min(1, Math.max(0, (now - a.leap.t0) / (a.leap.t1 - a.leap.t0))), w = Math.sin(u * Math.PI), dir = a.id % 2 ? 1 : -1;
      const an = w * 0.85, roll = Math.sin(u * Math.PI * 2) * 0.35 * dir;
      posed = true; this.landed.set(a, a.leap.t1);
      a.body.position.set((h / 2) * Math.sin(roll), (h / 2) * (1 - Math.cos(an)), -(h / 2) * Math.sin(an));
      a.body.rotation.set(an, 0, roll);
    }
    // nhún lúc rơi xuống
    const hit = this.landed.get(a);
    if (hit !== undefined && now >= hit) {
      const u = (now - hit) / 0.28, sq = u < 1 ? Math.sin(u * Math.PI * 2) * (1 - u) * 0.34 : 0;
      a.body.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
      if (u >= 1) this.landed.delete(a);
    }
    if (!posed && a.posed) { a.body.rotation.set(0, 0, 0); a.body.position.set(0, 0, 0); }
    // viền vàng lúc đang bị nâng
    if (st & EF.HELD) u.uRim.value.setRGB(5, 3, 0.4); else if (a.gold) u.uRim.value.set(a.def.rim);
    a.gold = !!(st & EF.HELD);
    a.posed = posed;
  }
  private seen(x: number, z: number): boolean {
    const c = CLASSES.medusa.skills.b.shape as { r: number; a: number };
    return this.gazers.some((g) => { const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz); return d <= c.r && d > 0.01 && (dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw)) / d >= Math.cos(c.a / 2); });
  }
}
