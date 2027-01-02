// Đổi mỗi GameEvent thành hiệu ứng: đòn đánh, phép ba nguyên tố, phản ứng đôi, vùng trên sàn, đạn, dây sáng.
// Mọi thứ lấy từ bể cố định; không tạo mesh hay đèn khi đang đánh.
import { pounceBeast, type Pounce } from './beasts3.ts';
import { WEAPONS, WeaponHits, type HitLook } from '../weapons.ts';
import * as THREE from 'three';
import { CLASSES, ENEMIES, FOX, HERCULES, MEDUSA, ODYSSEUS, ORPHEUS, RAFT, ZEUS, cleave } from '../../../shared/config.ts';
import { DEBT } from '../../../shared/fox.ts';
import type { Elem, GameEvent, ReactKind, V2, ZoneKind, Shape } from '../../../shared/types.ts';
import type { FxApi, FxCtx, SoundKey, TimberFx } from '../contracts.ts';
import { MOMENTS, type MomentName } from '../feel.ts';
import { Particles, SH, Sprites } from '@hub/core/render/particles.ts';
import { Blast } from './blast.ts';
import { AIM_INK, Decals, DE } from './fx-decals.ts';
import { Chariots } from './helios.ts';
import { Snakes } from './snake.ts';
import { Ribbons, Slashes, hash } from './trails.ts';
import { fadeOver, fromView, Teles } from './tele.ts';
import { makeSolids } from './fx-solids.ts';
import { CUES } from '../../../shared/tricks.ts';
import { CUE, HOT } from './gfx.ts';
import { Grips, Keeper } from './keeper.ts';
import { KNOCKS, OBJ_AT } from './stage-objs.ts';

type Skill = Extract<GameEvent, { k: 'skill' }>;
type Look = Extract<GameEvent, { k: 'proj' }>['look'];
interface Mark { on: boolean; t: number; life: number; x: number; z: number; r0: number; r1: number; type: number; color: number; a: number; add: boolean; seed: number; spin: number; fade: number }
interface Proj { on: boolean; pid: number; x: number; z: number; dx: number; dz: number; yaw: number; speed: number; left: number; look: Look; foe: boolean; seed: number; /** đạn gương bật lại, tên nặng của Odysseus */ silver: boolean; big: boolean }
interface Bolt { on: boolean; t: number; life: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number; w: number; color: number; jag: number; seed: number; /** số nhánh; -1 = dải gấp khúc thường */ forks: number }
interface Zone { kind: ZoneKind; x: number; z: number; r: number; born: number; until: number; dying: number; acc: number; zid: number; /** chỗ ném tới (táo) */ fx: number; fz: number; /** hướng nón của ngựa gỗ */ yaw?: number }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const ELEM: Record<Elem, [number, number]> = { fire: [0xffb23a, 0xff3a08], ice: [0xd8f6ff, 0x3aa8ff], shock: [0xf0e8ff, 0x8a5cff] };
const BURST: Record<Elem, SoundKey> = { fire: 'burstFire', ice: 'burstIce', shock: 'burstShock' };
const LOOK: Record<Look, number> = { arrow: 0xfff2d0, light: 0xffdf80, note: 0xf08bb4, charm: 0xff8ad0, fire: 0xff7a18, ice: 0x6fd4ff, shock: 0xa87cff, bolt: 0x8dff5a, bone: 0xe8ddc4 };

// tuỳ chọn hạt dùng mỗi khung: tạo sẵn để update() không cấp phát
const O0 = { up: 1.8 };
const O1 = { up: 3, drag: 0.5 };
const O2 = { up: 1.4, add: false, a: 0.45 };
const O3 = { add: false, a: 0.3, up: 0.3 };
const O4 = { delay: 0.35 };
const O5 = { up: 0.8 };
const O6 = { up: -0.4 };
const KSMOKE = { add: false, a: 0.3 };
const EMBER = { up: 2.2 };
const MISTY = { add: false, a: 0.5, up: 0.5, out: 1.2 };
const LEAF = { add: false, up: -1.5, out: 0.7, drag: 0.1 };
const MOTE = { up: 1.5, drag: 0.2 };
const DUST = { add: false, a: 0.35, out: 1.5 };
export class Fx implements FxApi {
  readonly root = new THREE.Group();
  private parts = new Particles(3000, (m) => (m instanceof THREE.ShaderMaterial ? fadeOver(m, fromView('mvPosition')) : m));
  /** đầu đạn: lô riêng vì không được mờ đi trên vùng báo */ private heads = new Sprites(900, true, 12);
  private under = new Decals(96, false, 4);
  private over = new Decals(128, true, 6);
  private tele = new Teles();
  private rib = new Ribbons();
  private slash = new Slashes();
  private solid = makeSolids();
  private blast = new Blast();
  private marks: Mark[] = Array.from({ length: 96 }, () => ({ on: false, t: 0, life: 1, x: 0, z: 0, r0: 1, r1: 1, type: 0, color: 0, a: 1, add: true, seed: 0, spin: 0, fade: 0.3 }));
  private projs: Proj[] = Array.from({ length: 64 }, () => ({ on: false, pid: 0, x: 0, z: 0, dx: 0, dz: 0, yaw: 0, speed: 0, left: 0, look: 'arrow' as Look, foe: false, seed: 0, silver: false, big: false }));
  private bolts: Bolt[] = Array.from({ length: 96 }, () => ({ on: false, t: 0, life: 1, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, w: 0.1, color: 0, jag: 0.5, seed: 0, forks: -1 }));
  private chariots = new Chariots();
  private snakes = new Snakes(); private rode = -9;
  /** rắn của Medusa: mổ từ đầu và lúc nhúc trong ổ */ private asps = new Snakes(28);
  private bites: { id: number; t: number; yaw: number }[] = [];
  private waves: { t: number; x: number; z: number; yaw: number; r: number; a: number; /** giây sống, giây để lan hết tầm */ dur: number; reach: number; color: number; /** có nốt nhạc cưỡi đầu sóng */ song: boolean }[] = [];
  /** vạch thẳng nằm sàn đứng yên một lúc: mép hào, mép nón, đường xe */ private lines: { ax: number; az: number; bx: number; bz: number; w: number; color: number; t: number; life: number }[] = [];
  /** viền mỏng đúng bán kính `r` */ private rims: { x: number; z: number; r: number; color: number; a: number; t: number; life: number }[] = [];
  /** sư tử đang vồ: bóng trên sàn */ private dives: Pounce[] = [];
  /** vòng bám dưới chân một người: da sư tử */ private auras: { id: number; t: number; life: number; r: number; color: number }[] = [];
  private sa = new THREE.Vector3(); private sb = new THREE.Vector3();
  private zones = new Map<number, Zone>();
  private later: { t: number; fn: () => void }[] = [];
  private tethers = new Map<number, { a: THREE.Vector3; b: THREE.Vector3; live: number }>();
  private beamPts: V2[] | null = null; private beamLit = false;
  private aimAt: Parameters<FxApi['aim']>[0] = null;
  private ctx: FxCtx | null = null;
  private t = 0;
  private v = new THREE.Vector3();
  private keeper = new Keeper();
  private grips = new Grips();
  /** vòng sóng âm đang lan: giây đã qua */ private cueT = 9;
  private smokeAcc = 0;

  constructor() {
    const s = this.solid;
    // vòng ngắm của chính mình (hạt giống 0) không mờ; vũng dầu, suối và rượu phải biết nằm ở đâu nên chỉ mờ một nửa
    for (const d of [this.under, this.over]) fadeOver(d.mesh.material as THREE.ShaderMaterial, 'vec3(iA.x + p.x, iA.y, iA.z + p.y)', `iB.x == ${DE.AIM}. && iB.z == 0. ? 0. : iB.x == ${DE.OIL}. || iB.x == ${DE.WATER}. ? .5 : 1.`);
    this.root.add(this.under.mesh, this.tele.mesh, this.over.mesh, s.spikes.mesh, s.shards.mesh, s.rocks.mesh, s.arrows.mesh, this.slash.root, this.blast.mesh, this.rib.mesh, this.parts.root, this.heads.mesh, this.keeper.root, this.grips.mesh, this.chariots.root, this.snakes.root, this.asps.root);
  }

  // ── Kẻ Dắt Hồn và các trò tách người ──
  private head(id: number): THREE.Vector3 | null { return this.ctx?.actors.head(id, false, this.v) ?? null; }
  /** khói xoáy cuốn quanh một người; down = sụp xuống, không thì phụt lên */
  private shroud(x: number, z: number, down: boolean): void {
    for (let i = 0; i < 26; i++) this.after(i * 0.018, () => {
      const a = i * 0.9, r = 1.1 - i * 0.025, y = down ? 2.6 - i * 0.09 : 0.2 + i * 0.09;
      this.puff(SH.SMOKE, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 2, 0.15, 0x2a4a44, 0x0a0812, 0.9, 0.9, { add: false, a: 0.7 });
      if (i % 3 === 0) this.puff(SH.GLOW, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 1, 0, 0xd0ffe8, 0x30c890, 0.5, 0.6);
    });
  }
  private swapStrand(a: number, b: number, side: number, color: number): void {
    for (let i = 0; i <= 14; i++) this.after(i * 0.035, () => {
      const p = this.head(a);
      if (!p) return;
      const ax = p.x, az = p.z, q = this.head(b);
      if (!q) return;
      const u = i / 14, w = Math.sin(u * Math.PI) * side, dx = q.x - ax, dz = q.z - az, l = Math.hypot(dx, dz) || 1;
      this.puff(SH.GLOW, ax + dx * u - (dz / l) * w, 1.5 + Math.abs(w) * 0.5, az + dz * u + (dx / l) * w, 3, 0.06, 0xffffff, color, 0.6, 0.45);
    });
  }

  // ── Ông Ba Mươi ──
  /** id con cọp đang đánh */ private cat = -1;
  private tiger(e: Extract<GameEvent, { k: 'tiger' }>, c: FxCtx): void {
    const p = c.actors.head(e.id, true, this.v), x = p?.x ?? e.x, z = p?.z ?? e.z;
    switch (e.what) {
      case 'growl': this.puff(SH.SMOKE, x, 0.2, z, 8, 1.3, 0x9a8a68, 0x2c281c, 0.7, 0.6, DUST); break;
      case 'call': this.mark(DE.SHOCK, x, z, 0.6, 7, 0.7, 0x58e09a, 0.7); break;
      case 'mute': this.puff(SH.STAR, x, 1.9, z, 7, 0.4, 0xfff8c0, 0x60ffa0, 0.4, 0.5, { out: 3, up: 1 }); break;
      case 'lure': this.mark(DE.AIM, e.x, e.z, 2, 0.8, 0.5, 0x70ffb0, 1); break;
      // đâm sầm vào cây: dăm gỗ, lá rụng, sao quay trên đầu suốt lúc choáng
      case 'crash':
        this.chips(e.x, 1, e.z, 16, 7, 0xd8b070, 0.14); this.leaves(e.x, 3, e.z, 22, 1.8, 0x6f9a58, 3); this.puff(SH.SMOKE, e.x, 0.6, e.z, 9, 0.8, 0xb0a494, 0x564c42, 0.9, 0.6, { out: 2.4, add: false, a: 0.5 });
        this.mark(DE.SHOCK, e.x, e.z, 0.5, 3.4, 0.4, 0xffd890, 0.9); this.fire('slam', e.x, e.z, undefined, 0.8);
        for (let i = 0; i < 6; i++) this.after(0.25 + i * 0.38, () => { const h = c.actors.head(e.id, true, this.v); if (h) this.puff(SH.STAR, h.x, h.y + 0.5, h.z, 3, 0.6, 0xfff8c0, 0xffb020, 0.42, 0.6, { up: 0.6 }); });
        break;
      case 'fell': this.after(0.55, () => { this.puff(SH.SMOKE, x, 0.2, z, 16, 1.6, 0x9a8a68, 0x2c281c, 1, 1, DUST); this.mark(DE.SHOCK, x, z, 1, 4, 0.5, 0xc8b070, 0.5); this.fire('castM', x, z, 0xc8b070, 0.5); }); break;
      // rút xương: đốm xanh bay từ họng cọp về phía người rút
      case 'free': for (let i = 0; i < 12; i++) this.after(0.5 + i * 0.05, () => this.puff(SH.PLUS, x, 0.9, z, 1, 0.9, 0xe8fff0, 0x50d890, 0.3, 1, O0)); break;
      case 'dig': for (const t of [0.3, 0.6, 0.9]) this.after(t, () => { this.chips(e.x, 0.7, e.z, 9, 5, 0x7a7466, 0.16); this.puff(SH.SMOKE, e.x, 0.5, e.z, 5, 0.8, 0x8a8270, 0x2a281e, 0.8, 0.8, DUST); }); break;
      case 'leave': for (let i = 0; i < 14; i++) this.after(i * 0.09, () => this.puff(SH.SMOKE, x, 0.6, z, 3, 1.7, 0xb8ccc4, 0x3c4c48, 1.3, 1.6, MISTY)); break;
      // một nhát, một chớp nhỏ; không máu
      case 'slay': this.after(0.55, () => { this.bolt(x - 1.9, 2.6, z - 0.7, x + 1.9, 0.5, z + 0.7, 0.28, 0.16, 0xfff2d0, 0); this.sparks(x, 1.2, z, 12, 5, 0xffffff, 0xffd890); this.fire('castM', x, z, 0xffe8b0, 0.6); }); break;
      case 'die':
        // rừng im: lá rụng thưa quanh sân, đốm sáng rời thân cọp bay lên
        for (let i = 0; i < 34; i++) this.after(0.2 + i * 0.09, () => this.puff(SH.SHARD, x, 6, z, 2, 9, i % 2 ? 0xc89a48 : 0x8a9a4a, 0x4a3a1c, 0.34, 3.6, LEAF));
        for (let i = 0; i < 30; i++) this.after(0.9 + i * 0.1, () => this.puff(SH.GLOW, x, 0.6, z, 1, 1.5, 0xfff4c8, 0xffb840, 0.34, 2.6, MOTE));
    }
  }

  // ── viên gạch ──
  private mark(type: number, x: number, z: number, r0: number, r1: number, life: number, color: number, a = 1, add = true, fade = 0.35, spin = 0): void {
    const m = this.marks.find((k) => !k.on) ?? this.marks[0];
    m.on = true; m.t = 0; m.life = life; m.x = x; m.z = z; m.r0 = r0; m.r1 = r1; m.type = type; m.color = color; m.a = a; m.add = add; m.seed = Math.random(); m.spin = spin; m.fade = fade;
  }
  private bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, life: number, w: number, color = 0x9a6cff, jag = 0.6, forks = -1): void {
    const b = this.bolts.find((k) => !k.on) ?? this.bolts[0];
    b.on = true; b.t = 0; b.life = life; b.ax = ax; b.ay = ay; b.az = az; b.bx = bx; b.by = by; b.bz = bz; b.w = w; b.color = color; b.jag = jag; b.forks = forks; b.seed = Math.floor(Math.random() * 1e4);
  }
  private sparks(x: number, y: number, z: number, n: number, speed: number, c0: number, c1: number, size = 0.09): void {
    const P = this.parts;
    for (let i = 0; i < n; i++) {
      const p = P.spec(SH.SPARK, c0, c1), a = rnd(0, 6.283), v = rnd(0.4, 1) * speed;
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = rnd(0.1, 0.9) * speed; p.grav = 14; p.drag = 3; p.life = rnd(0.2, 0.5); p.s0 = size; p.s1 = size * 0.4; p.tall = 4.5; p.stretch = true; p.bounce = true;
      P.emit();
    }
  }
  private puff(shape: number, x: number, y: number, z: number, n: number, spread: number, c0: number, c1: number, size: number, life: number, o: { up?: number; out?: number; add?: boolean; a?: number; delay?: number; drag?: number } = {}): void {
    const P = this.parts;
    for (let i = 0; i < n; i++) {
      const p = P.spec(shape, c0, c1), a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * spread, out = (o.out ?? 0) * rnd(0.6, 1);
      p.x = x + Math.cos(a) * r; p.y = y + rnd(-0.1, 0.25); p.z = z + Math.sin(a) * r;
      p.vx = Math.cos(a) * out; p.vz = Math.sin(a) * out; p.vy = (o.up ?? 0) * rnd(0.5, 1.2); p.drag = o.drag ?? 2.5;
      p.life = life * rnd(0.7, 1.15); p.s0 = size * rnd(0.75, 1.15); p.s1 = shape === SH.SMOKE ? size * 1.9 : size * 0.3; p.add = o.add ?? true; p.a = o.a ?? 1; p.delay = o.delay ? Math.random() * o.delay : 0;
      p.tall = shape === SH.FLAME ? 1.4 : 1;
      P.emit();
    }
  }
  thud(x: number, z: number, hard: boolean): void { this.puff(SH.SMOKE, x, 0.15, z, hard ? 14 : 7, 0.45, 0xa89a88, 0x4a4038, hard ? 0.6 : 0.42, hard ? 0.7 : 0.5, { out: hard ? 3 : 1.6, add: false, a: hard ? 0.5 : 0.35 }); }
  /** Người hay quái vừa thành gà (on) hay trở lại: một cái "bụp" ngắn, lông bay. Khói của lư hương do stage-den.ts vẽ. */
  hen(x: number, z: number, on: boolean): void {
    this.puff(SH.SMOKE, x, 0.6, z, on ? 9 : 6, 0.4, 0xf0e0ff, 0x6a4090, 0.75, 0.42, { out: 2, add: false, a: 0.6 });
    this.puff(SH.STAR, x, 0.9, z, 1, 0, 0xffffff, 0xc070ff, on ? 1.5 : 1, 0.16);
    this.chips(x, 0.8, z, this.soft ? 4 : on ? 10 : 5, 3.6, 0xfff4e4, 0.1);
  }
  /** lư hương phun: cột khói ngắn từ nắp, phần là là trên sàn ở stage-den.ts */
  censer(x: number, z: number): void {
    this.puff(SH.SMOKE, x, 1.7, z, 12, 0.25, 0xe8c8ff, 0x5a2a90, 0.8, 0.7, { up: 2.4, out: 1.2, add: false, a: 0.5 });
    this.sparks(x, 1.6, z, 8, 4, 0xffc890, 0xb050ff, 0.07);
  }
  dust(x: number, z: number, k: number): void { this.puff(SH.SMOKE, x, 0.12, z, Math.round(2 + 7 * k), 0.35 + 0.3 * k, 0xb0a494, 0x4c463e, 0.38 + 0.25 * k, 0.45 + 0.2 * k, { out: 0.8 + 2.2 * k, add: false, a: 0.3 + 0.15 * k }); if (k > 0.7) this.chips(x, 0.5, z, 4, 3.5, 0xa8744a, 0.07); }
  /** Hội Cầu Đêm: cầu vào hố hội thì pháo giấy tung và một vòng ấm loang khắp sân; vào hố cáo thì khói tím; người áo trắng tan vào khói tím */
  private fair(e: Extract<GameEvent, { k: 'goal' | 'fox' }>): void {
    if (e.k === 'fox') { if (e.what === 'hush') this.violet(e.x, e.z, this.soft ? 8 : 14); return; }
    const o = OBJ_AT.get(e.hole); if (!o) return;
    if (e.v) { this.violet(o.x, o.z, this.soft ? 10 : 18); this.mark(DE.SHOCK, o.x, o.z, 1, 7, 0.7, 0xb070ff, 0.6); this.fire('castS', o.x, o.z, 0xb070ff); return; }
    for (let i = 0; i < 2; i++) this.after(i * 0.2, () => this.mark(DE.SHOCK, o.x, o.z, 1, i ? 9 : 14, 0.75, 0xffc860, i ? 0.5 : 0.8));
    for (const c of [0xff5a4a, 0xffd060, 0x58d0a0]) this.chips(o.x, 1, o.z, this.soft ? 5 : 9, 7, c, 0.1);
    this.puff(SH.STAR, o.x, 0.8, o.z, 12, 1, 0xfff8d8, 0xffb840, 0.42, 0.9, { up: 4, out: 2 }); this.fire('castM', o.x, o.z, 0xffc860, 0.8);
  }
  /** Ba đuôi tan: ba dải lửa tím bật khỏi lưng, bay vòng ra sân rồi tắt; lúc thua thì chỉ một cái bụp khói, không máu */
  private tails(what: 'intro' | 'phase' | 'split' | 'join' | 'dead', id: number, x: number, z: number, c: FxCtx): void {
    if (what === 'dead') { this.violet(x, z, this.soft ? 12 : 22); this.puff(SH.STAR, x, 1.4, z, 14, 1.2, 0xffffff, 0xc8a0ff, 0.5, 1, { up: 2.6, out: 2 }); this.mark(DE.SHOCK, x, z, 0.5, 7, 0.7, 0xd8c0ff, 0.8); this.fire('castL', x, z, 0xd8c0ff); return; }
    this.mark(DE.SHOCK, x, z, 1, what === 'intro' ? 9 : 13, 0.9, 0xb880ff, 0.9); this.violet(x, z, this.soft ? 8 : 14);
    this.fire(what === 'intro' ? 'bossIn' : 'bossPhase', x, z, 0xc8a0ff, 0.8);
    if (what !== 'phase') return;
    const turn = rnd(0, 6.283);
    for (let n = 0; n < 3; n++) for (let i = 0; i < 16; i++) this.after(0.12 * n + i * 0.045, () => {
      const u = i / 15, a = turn + n * 2.094 + u * 2.6, r = 1 + u * 6.5, h = c.actors.head(id, true, this.v), cx = h ? h.x : x, cz = h ? h.z : z, y = 2.2 + Math.sin(u * Math.PI) * 2.6;
      this.puff(SH.FLAME, cx + Math.sin(a) * r, y, cz + Math.cos(a) * r, 2, 0.14, 0xfff4ff, 0xa050ff, 0.85 * (1 - u * 0.6), 0.5, { up: 0.6 });
      this.puff(SH.GLOW, cx + Math.sin(a) * r, y, cz + Math.cos(a) * r, 1, 0, 0xe0c0ff, 0x7030ff, 1.1 * (1 - u * 0.5), 0.35);
    });
  }
  /** Điện Chín Đuôi: hở, rèm bung và cú chặn giữa không trung, khoác da, Nanh Cọp sáng, da cháy rụng */
  private den(e: Extract<GameEvent, { k: 'fox' }>, c: FxCtx): void {
    const { x, z } = e, head = () => c.actors.head(e.id, true, this.v);
    if (e.what === 'open') {
      // bị quật ngã: bụi tung ở chỗ thân nó đập xuống sàn
      if (e.n === 4 || e.n === 5) this.after(e.n === 4 ? 0.45 : 0.3, () => { const h = head(); if (h) { this.puff(SH.SMOKE, h.x, 0.25, h.z, this.soft ? 8 : 16, 1.1, 0xd8c8e0, 0x5a4870, 1.1, 0.8, { out: 6, add: false, a: 0.6 }); this.chips(h.x, 0.3, h.z, 12, 5, 0x6a7a78, 0.12); this.fire('slam', h.x, h.z, 0xc8b0ff); } });
      // cọp húc thì cú va đã có sáng riêng, thêm lớp này nữa là nháy chồng
      if (e.n !== 4) { this.mark(DE.SHOCK, x, z, 0.6, 5, 0.5, 0xffe08a, 0.9); this.fire('castL', x, z, 0xffe08a); }
      this.puff(SH.STAR, x, 2.2, z, 9, 1, 0xfffbe0, 0xffc040, 0.5, 0.7, { up: 2, out: 3 });
      for (let i = 1; i < e.dur / 0.45; i++) this.after(i * 0.45, () => { const h = head(); if (h) this.puff(SH.STAR, h.x, h.y + 0.3, h.z, 2, 0.5, 0xfffbe0, 0xffc040, 0.36, 0.6, { up: 0.7 }); });
    } else if (e.what === 'hush') this.violet(x, z, this.soft ? 6 : 10);
    else if (e.what === 'shut') this.mark(DE.SHOCK, x, z, 3.2, 0.6, 0.4, 0xb880ff, 0.6);
    else if (e.what === 'toss') { const h = head(); if (h) this.puff(SH.STAR, h.x, h.y, h.z, 6, 0.4, 0xffffff, 0xff8050, 0.4, 0.4, { up: 2 }); }
    else if (e.what === 'ring') for (let i = 0; i < 2; i++) this.after(e.dur - 0.06 + i * 0.1, () => { this.mark(DE.SHOCK, x, z, FOX.debt.ring.r0, FOX.debt.ring.r1 + 1, 0.45, 0xffa040, i ? 0.5 : 1); if (!i) this.fire('slam', x, z, 0xffa040); });
    else if (e.what === 'hide') for (let i = 0; i < 22; i++) this.after(i * 0.05, () => this.puff(SH.FLAME, x + 1.5 * Math.min(1, i / 12) + rnd(-0.9, 0.9), 0.3 + 2 * Math.max(0, 1 - i / 9), z + rnd(-0.9, 0.9), 2, 0.2, 0xfff0b0, 0xff5a18, 0.75, 0.55, { up: 2.2 }));
    else if (e.what === 'flee') { this.violet(x, z, 8); this.after(FOX.flee.open, () => { for (let i = 0; i < 4; i++) this.after(i * 0.12, () => this.splash(e.x + rnd(-1.5, 1.5), e.z, 1.6)); this.chips(e.x, 1.4, e.z, 26, 9, 0x8a5a38, 0.2); this.puff(SH.SMOKE, e.x, 1, e.z, 12, 1.4, 0xd8ecea, 0x607c80, 1.3, 1, { out: 4, add: false, a: 0.6 }); this.fire('slam', e.x, e.z, 0xa8e8e4); }); }
    else if (e.what === 'debt') this.debt(e, c);
  }
  /** Lửa ma trơi: lửa xanh tím phụt từ miệng nó ra hết hình quạt, hay bùng lên trong vòng nhỏ. Chỉ nằm trong vùng đã báo */
  private wisps(t: { shape: Shape; x: number; z: number; yaw: number }): void {
    const s = t.shape, n = this.soft ? 14 : 30;
    if (s.k === 'cone') for (let i = 0; i < n; i++) { const d = Math.sqrt((i + 0.5) / n) * (s.r - 0.5), a = t.yaw + rnd(-0.46, 0.46) * s.a; this.after(d * 0.016, () => this.puff(SH.FLAME, t.x + Math.sin(a) * d, 0.35, t.z + Math.cos(a) * d, 1, 0.15, 0xf0f4ff, i % 3 ? 0x4a78ff : 0xb050ff, 0.6 + d * 0.07, 0.42, { up: 1.8 })); }
    if (s.k === 'circle' && s.r < 2) this.puff(SH.FLAME, t.x, 0.3, t.z, n >> 1, s.r * 0.8, 0xf0f4ff, 0x8a50ff, 0.9, 0.45, { up: 2.2 });
  }
  private debt(e: Extract<GameEvent, { k: 'fox' }>, c: FxCtx): void {
    const { x, z } = e, D = FOX.debt;
    if (e.n === DEBT.sing) for (let i = 0; i < 12; i++) this.after(i * D.sing / 12, () => { const h = c.actors.head(e.id, true, this.v); if (h) { const a = i * 1.9; this.puff(SH.STAR, h.x + Math.sin(a) * 1.3, h.y - 0.3, h.z + Math.cos(a) * 1.3, 1, 0.1, 0xffe8ff, 0xc060ff, 0.5, 0.9, { up: 1.4 }); } if (i % 4 === 0) this.mark(DE.SHOCK, x, z, 1, 11, 1.1, 0xb060ff, 0.5); });
    else if (e.n === DEBT.cloak) { for (let i = 0; i < 14; i++) this.after(i * 0.05, () => this.puff(SH.GLOW, x + rnd(-1, 1), 3.4 - i * 0.16, z + rnd(-1, 1), 1, 0.2, 0xffd890, 0xff7a20, 0.7, 0.5)); this.mark(DE.SHOCK, x, z, 4, 0.8, e.dur * 0.6, 0xffa040, 0.6);
      // trùm kín đầu: bụi lông hổ bung ra, một vòng sóng cam
      this.after(e.dur * 0.6, () => { this.mark(DE.SHOCK, x, z, 0.8, 6, 0.5, 0xff8a30, 0.8); this.puff(SH.SMOKE, x, 1.6, z, this.soft ? 8 : 16, 1.2, 0xffc080, 0x5a3018, 1, 0.7, { out: 5, add: false, a: 0.55 }); this.sparks(x, 2, z, this.soft ? 8 : 18, 6, 0xffe0a0, 0xff7a20, 0.12); this.fire('castM', x, z, 0xff9a40); }); }
    else if (e.n === DEBT.fang) {
      // mọi chiếc nanh cùng sáng, tia chạy về phía con cáo đang khoác da
      for (const q of c.people()) { this.puff(SH.GLOW, q.x, 1.1, q.z, 5, 0.25, 0xffffff, 0xffc050, 1.1, e.dur, { up: 0.5 }); this.mark(DE.SHOCK, q.x, q.z, 0.3, 2, e.dur, 0xffd070, 0.9); this.after(e.dur * 0.7, () => { const h = c.actors.head(e.id, true, this.v); if (h) this.bolt(q.x, 1.1, q.z, h.x, 2, h.z, 0.35, 0.2, 0xffd070, 0.25, 0); }); }
      this.after(e.dur * 0.75, () => this.fire('castL', x, z, 0xffd070));
    } else if (e.n === DEBT.burst) {
      const k = c.stage.hall, d = k ? k.litter : e;
      this.chips(d.x, 2.2, d.z, this.soft ? 16 : 34, 9, 0xc23028, 0.2); this.chips(d.x, 2.4, d.z, this.soft ? 6 : 12, 7, 0xf0c860, 0.14); this.puff(SH.SMOKE, d.x, 1.6, d.z, 10, 0.9, 0xffe8c8, 0x7a4a38, 1.1, 0.6, { out: 4, add: false, a: 0.5 }); this.mark(DE.SHOCK, d.x, d.z, 1, 7, 0.45, 0xffb050, 0.5); this.fire('slam', d.x, d.z, 0xffd070);
      // chạm nhau trên không: một vòng sáng ngang tầm va, tia lửa toé, bụi dồn xuống sàn
      this.after(e.dur, () => { const top = 2.6; this.sparks(x, top, z, this.soft ? 14 : 30, 9, 0xffffff, 0xffb040, 0.13); this.puff(SH.STAR, x, top, z, 1, 0, 0xffffff, 0xffe0a0, 3.4, 0.14); this.mark(DE.SHOCK, x, z, 1, 7, 0.4, 0xffd890, 0.3); this.puff(SH.SMOKE, x, 0.3, z, this.soft ? 6 : 12, 1, 0xd8c8e0, 0x5a4870, 0.9, 0.7, { out: 6, add: false, a: 0.5 }); this.fire('slam', x, z, 0xffd890); });
    }
  }
  private violet(x: number, z: number, n: number): void { for (let i = 0; i < n; i++) this.after(i * 0.03, () => this.puff(SH.SMOKE, x, 0.3 + (i % 5) * 0.4, z, 1, 0.5, 0xb89ad8, 0x3c2a58, 0.8, 1.1, { add: false, a: 0.5, up: 0.7, out: 1 })); }
  /** nước bắn: món rơi xuống sông, hàng được vớt, quái văng khỏi bè */
  splash(x: number, z: number, k = 1): void {
    this.puff(SH.SMOKE, x, 0.1, z, Math.round(9 * k), 0.5 * k, 0xf0fbff, 0x7fb8c0, 0.6 * k, 0.6, { up: 3.2 * k, out: 1.6 * k, add: false, a: 0.7 });
    this.chips(x, 0.1, z, Math.round(8 * k), 3 * k, 0xd8f2f6, 0.08);
  }
  /** Vớt được giỏ thuốc: vòng vàng mở dưới chân rồi quầng ấm dâng quanh người, báo là vừa có giáp. */
  ward(x: number, z: number): void {
    this.mark(DE.SHOCK, x, z, 0.3, 1.7, 0.5, 0xffe09a, 0.9);
    this.puff(SH.GLOW, x, 0.3, z, 9, 0.7, 0xfff2c0, 0xffb030, 0.62, 0.9, { up: 3.2, drag: 1.2 });
  }
  /** Đá ngầm quét dọc bè: cột nước xuyên khe ván chạy từ mũi về đuôi, ván vụn bắn sang hai bên. */
  private reef(x: number, z: number): void {
    const N = 9, dir = this.ctx?.stage.flow ?? 1, half = RAFT.rock.w / 2;
    for (let i = 0; i < N; i++) this.after(i * 0.02, () => {
      const pz = z - (dir * (i + 0.5) * RAFT.d) / N;
      for (const s of [-1, 0, 1]) this.puff(SH.SMOKE, x + s * half * 0.62, 0.15, pz, this.soft ? 2 : 3, 0.6, 0xf4fdff, 0x86bcc4, s ? 0.75 : 1.05, 0.55, { up: s ? 3.4 : 6, out: 1.2, add: false, a: 0.75 });
      this.chips(x + rnd(-half, half), 0.2, pz, 4, 5, i % 2 ? 0x8a8078 : 0xdff6fa, 0.13);
      if (i % 2) this.mark(DE.SHOCK, x, pz, 0.6, half * 1.1, 0.35, 0xbfefff, 0.55);
    });
  }
  timber(what: 'land' | 'grow', o: TimberFx): void {
    const dx = Math.sin(o.yaw), dz = Math.cos(o.yaw), n = Math.max(3, Math.round(o.len));
    if (what === 'grow') { this.leaves(o.x, 1.2, o.z, 10, 0.5, o.leaf, 2.4); this.puff(SH.SMOKE, o.x, 0.15, o.z, 5, 0.4, 0xa89a88, 0x4a4038, 0.5, 0.5, { out: 1.4, add: false, a: 0.3 }); return; }
    // bụi hất sang hai bên thân, lá tung ở nửa ngọn
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const d = ((i + 0.6) / n) * o.len, p = this.parts.spec(SH.SMOKE, 0xb0a494, 0x564c42), v = rnd(2.2, 4.2) * (0.6 + (0.6 * i) / n);
      p.x = o.x + dx * d + dz * s * 0.45; p.y = 0.25; p.z = o.z + dz * d - dx * s * 0.45; p.vx = dz * s * v + dx * rnd(-0.4, 0.8); p.vz = -dx * s * v + dz * rnd(-0.4, 0.8); p.vy = rnd(0.3, 1);
      p.drag = 3.6; p.life = rnd(0.45, 0.75); p.s0 = 0.55; p.s1 = 1.25; p.add = false; p.a = 0.42;
      this.parts.emit();
    }
    // tán vỡ: đám xanh che đúng chỗ tán vừa biến mất rồi tan thành lá
    for (let i = 0; i < 4; i++) { const d = o.len * (0.55 + i * 0.13); this.puff(SH.SMOKE, o.x + dx * d, 0.8, o.z + dz * d, 3, 0.6, o.leaf, o.leaf, 1, 0.4, { out: 2.2, up: 0.8, add: false, a: 0.75 }); this.leaves(o.x + dx * d, 0.9, o.z + dz * d, this.soft ? 10 : 18, 0.8, o.leaf, 4.6); }
    this.chips(o.x, 0.6, o.z, 8, 5, 0xd8b070, 0.11);
    this.fire('slam', o.x + dx * o.len * 0.55, o.z + dz * o.len * 0.55, undefined, 0.85);
    this.ctx?.play('timberFall', { x: o.x + dx * o.len * 0.5, z: o.z + dz * o.len * 0.5 });
  }
  /** lá rời: bung ra rồi chao xuống */
  private leaves(x: number, y: number, z: number, n: number, spread: number, color: number, out: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.parts.spec(SH.SHARD, color, color), a = rnd(0, 6.283), v = rnd(0.3, 1) * out;
      p.x = x + Math.cos(a) * spread * Math.random(); p.y = y + rnd(-0.3, 0.5); p.z = z + Math.sin(a) * spread * Math.random();
      p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = rnd(0.8, 3.4); p.grav = 5; p.drag = 2.4; p.life = rnd(0.7, 1.3); p.s0 = rnd(0.2, 0.34); p.s1 = 0.12; p.add = false; p.a = 0.95;
      this.parts.emit();
    }
  }
  /** dãy tre vừa vọt lên: đất và lá bắn ra hai bên chân từng khúc */
  soil(at: readonly V2[], row: 0 | 1): void {
    const mid = at[at.length >> 1];
    if (at.length > 2) this.ctx?.juice.fire('slam', { at: mid });
    for (const [i, p] of at.entries()) this.after(i * 0.01, () => {
      this.puff(SH.SMOKE, p.x, 0.12, p.z, 2, 0.8, 0x8a8078, 0x3a3634, 0.5, 0.5, { out: 1.8, add: false, a: 0.35 });
      this.chips(p.x, 0.15, p.z, 3, 2.6, i % 2 ? 0x5a5048 : row ? 0x7cc4ff : 0x7f9a4e, 0.09);
    });
  }
  /** rễ vừa trồi giữa vòng báo */
  sprout(x: number, z: number, small: boolean): void {
    this.chips(x, 0.15, z, small ? 7 : 11, small ? 4.5 : 6, 0x5a5048, 0.13); this.thud(x, z, !small); this.mark(DE.CRACK, x, z, small ? 1.2 : 1.7, small ? 1.3 : 1.9, 1.2, 0x120c0a, 0.8, false, 0.7);
    if (!small) this.ctx?.juice.fire('slam', { at: { x, z }, k: 0.6 });
  }
  private chips(x: number, y: number, z: number, n: number, speed: number, color: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const b = this.solid.shards.spawn(x, y, z, rnd(0.6, 1.2), color), a = rnd(0, 6.283), v = rnd(0.35, 1) * speed;
      b.vx = Math.cos(a) * v; b.vz = Math.sin(a) * v; b.vy = rnd(2, 6); b.grav = 18; b.spin = rnd(-14, 14); b.sx = b.sz = size * rnd(0.6, 1.3); b.sy = size * rnd(0.8, 2.2);
    }
  }
  /** cụm tinh thể toả từ tâm, cao thấp xen kẽ, đứng `life` giây rồi nứt vỡ */
  private spikes(x: number, z: number, r: number, h: number, life: number): void {
    const turn = rnd(0, 6.283), outer = this.soft ? 7 : 12, at: number[] = [];
    const one = (a: number, d: number, hh: number, lean: number, wait: number) => {
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, b = this.solid.spikes.spawn(px, -0.05, pz, life * rnd(0.92, 1.08));
      b.t = -wait; b.ice = true; b.sx = b.sz = hh * rnd(0.36, 0.48); b.sy = hh; b.ry = Math.PI / 2 - a; b.rx = lean;
      at.push(px + Math.cos(a) * Math.sin(lean) * hh * 0.5, Math.min(0.35, Math.cos(lean) * hh * 0.5), pz + Math.sin(a) * Math.sin(lean) * hh * 0.5);
    };
    one(turn, 0, h * 0.95, 0.12, 0);
    for (let i = 0; i < 6; i++) one(turn + (i / 6) * 6.283 + rnd(-0.2, 0.2), r * 0.24, h * (i % 2 ? 0.6 : 0.95) * rnd(0.9, 1.1), rnd(0.4, 0.6), 0.015);
    for (let i = 0; i < outer; i++) one(turn + ((i + 0.5) / outer) * 6.283 + rnd(-0.15, 0.15), r * (i % 2 ? 0.82 : 0.6), h * (i % 2 ? 0.34 : 0.56) * rnd(0.85, 1.15), rnd(0.65, 0.95), 0.035);
    this.after(life, () => {
      for (let i = 0; i < at.length; i += 3) {
        this.chips(at[i], at[i + 1], at[i + 2], 3, 3.4, i % 2 ? 0x4aa8ee : 0xcdf0ff, 0.11);
        this.puff(SH.SHARD, at[i], at[i + 1], at[i + 2], 1, 0.15, 0xffffff, 0x50b0ff, 0.34, 0.4, { out: 2.6, up: 1.4 });
      }
    });
  }
  /** sương lạnh bò sát đất: nằm phẳng trên sàn, vài cụm khói treo đủ cao để sàn không cắt mép */
  private mist(x: number, z: number, r: number): void {
    this.mark(DE.MIST, x, z, r * 0.5, r * 1.3, 1.4, 0xbfe2ff, 0.75, false, 0.9);
    this.puff(SH.SMOKE, x, 0.75, z, this.soft ? 4 : 8, r * 0.6, 0xd2eeff, 0x5a92c8, r * 0.17, 1.1, { out: r * 0.7, add: false, a: 0.22 });
  }
  /** tia sét lớn: lõi trắng, quầng, nhánh nhỏ dần, đổi dáng ba lần rồi tắt */
  private strike(ax: number, ay: number, az: number, bx: number, by: number, bz: number, life: number, w: number, color: number, forks: number): void {
    this.bolt(ax, ay, az, bx, by, bz, life, w, color, Math.hypot(bx - ax, by - ay, bz - az) * 0.2, this.soft ? forks >> 1 : forks);
  }
  /** chân tia: vòng plasma, tia bò trên đất, vết cháy còn lách tách */
  private plasma(x: number, z: number, r: number, color: number): void {
    const n = 9, turn = rnd(0, 6.283);
    this.mark(DE.SHOCK, x, z, r * 0.15, r, 0.3, color, 0.55);
    this.mark(DE.SCORCH, x, z, r * 0.62, r * 0.62, 2.4, 0x0b0714, 0.8, false, 1.4);
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * 6.283, b = turn + ((i + 1) / n) * 6.283, q = r * 0.55;
      this.bolt(x + Math.cos(a) * q, 0.14, z + Math.sin(a) * q, x + Math.cos(b) * q, 0.14, z + Math.sin(b) * q, 0.28, 0.07, color, 0.35);
      if (i % 2) this.bolt(x, 0.16, z, x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, 0.32, 0.07, color, r * 0.45, 1);
    }
    const count = this.soft ? 5 : 11;
    for (let i = 0; i < count; i++) this.after(0.22 + i * 0.1, () => {
      const a = rnd(0, 6.283), d = rnd(0, r * 0.6), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, c = a + rnd(1, 2.4);
      this.bolt(px, 0.1, pz, px + Math.cos(c) * rnd(0.5, 1), 0.12, pz + Math.sin(c) * rnd(0.5, 1), 0.12, 0.1, color, 0.45);
      this.sparks(px, 0.1, pz, 2, 2.5, 0xffffff, color, 0.05);
    });
  }
  /** một khoảnh khắc tại (x, z); chớp cỡ nổ thì dơi bay, mạng nhện rung */
  private fire(name: MomentName, x: number, z: number, color?: number, k = 1): void {
    this.ctx?.juice.fire(name, { at: { x, z }, color, k });
    const m = MOMENTS[name];
    if ('flash' in m && m.flash.power * k >= 48) this.ctx?.stage.boom(x, z);
  }
  /** Mộc Tinh tỉnh, sang đoạn, gục: đất bắn, lá rụng từ tán. Một cú loé, không sét tím như Vua Xương. */
  private wood(what: Extract<GameEvent, { k: 'boss' }>['what'], x: number, z: number): void {
    const dead = what === 'dead';
    this.shed(x, z, dead ? 90 : 36);
    this.mark(DE.CRACK, x, z, 4, 5.5, 3, 0x1c1410, 0.9, false, 2);
    for (let i = 0; i < 2; i++) this.after(i * 0.25, () => this.mark(DE.SHOCK, x, z, 1, 11, 0.8, 0xe8dcb0, i ? 0.35 : 0.8));
    this.puff(SH.SMOKE, x, 0.3, z, 22, 3, 0x8a8078, 0x3a3634, 1.5, 1.3, { out: 5, up: 0.6, add: false, a: 0.45 });
    if (!dead) { this.fire(what === 'intro' ? 'bossIn' : 'bossPhase', x, z, 0xffe8b0, 0.7); return; }
    this.after(1.1, () => { this.mark(DE.RAYS, x, z, 2, 9, 2.5, 0xffd890, 0.8, true, 1.2, 0.4); this.puff(SH.STAR, x, 1, z, 40, 4, 0xfffbe0, 0xffd070, 0.5, 2, { up: 3, delay: 0.6 }); this.fire('bossDead', x, z, 0xffe0a0, 0.8); });
  }
  /** lá rụng lả tả quanh tán cây */
  private shed(x: number, z: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const b = this.solid.shards.spawn(x + rnd(-3, 3), rnd(4, 6.4), z + rnd(-2.5, 2.5), rnd(1.3, 2.4), i % 3 ? 0x6b7c52 : 0x93a070), a = rnd(0, 6.283), v = rnd(0.3, 2.2);
      b.vx = Math.cos(a) * v; b.vz = Math.sin(a) * v; b.vy = rnd(-0.5, 1.2); b.grav = 2.6; b.spin = rnd(-5, 5); b.sx = 0.16; b.sz = 0.1; b.sy = 0.03;
    }
  }
  private treant(e: Extract<GameEvent, { k: 'treant' }>): void {
    if (e.what === 'open') {
      // tim lộ: dằm gỗ văng khỏi miệng hốc, một vòng sáng kem ở gốc
      if (e.n === 1) for (const s of [-1, 1]) this.chips(e.x + s * 2, 1, e.z, 16, 7, 0x8a6a44, 0.16);
      // cọp xé: ba vệt vuốt chéo qua ngực cây, vỏ văng thành mảng
      if (e.n === 4) { for (const i of [-1, 0, 1]) this.bolt(e.x - 1.3 + i * 0.55, 3.2, e.z, e.x + 0.9 + i * 0.55, 0.4, e.z, 0.3, 0.13, 0xfff2d0, 0); this.chips(e.x, 1.8, e.z, 22, 9, 0x5a4632, 0.3); }
      this.chips(e.x, 1.6, e.z, 26, 7, 0xd9c39c, 0.13); this.shed(e.x, e.z, 20);
      this.mark(DE.SHOCK, e.x, e.z, 1.5, 7, 0.6, 0xfff0cf, 0.9); this.puff(SH.STAR, e.x, 1.6, e.z, 16, 1.4, 0xfffbe8, 0xffe0a0, 0.45, 0.8, { out: 4, up: 1.5 });
      this.fire('castM', e.x, e.z, 0xfff0cf, 0.8);
    } else if (e.what === 'rake') this.after(e.dur, () => { for (let i = -4; i <= 4; i++) { this.chips(e.x + i * 3, 0.4, e.z, 7, 6, 0x6a5038, 0.14); this.puff(SH.SMOKE, e.x + i * 3, 0.3, e.z, 2, 0.6, 0x8a8078, 0x3a3634, 0.9, 0.5, { out: 1.6, add: false, a: 0.4 }); } this.fire('slam', e.x, e.z, undefined, 0.7); });
    else if (e.what === 'sweep') this.after(e.dur, () => this.thud(e.x, e.z, true));
    else if (e.what === 'burst') { this.chips(e.x, 1, e.z, 30, 7, 0x9a7a4a, 0.16); this.chips(e.x, 1, e.z, 12, 5, 0xffe6a8, 0.1); this.thud(e.x, e.z, true); this.fire('slam', e.x, e.z, undefined, 0.7); }
    else if (e.what === 'gaze') for (let i = 0; i < 4; i++) this.after(i * 0.7, () => this.mark(DE.SHOCK, e.x, e.z, 0.9, 4.5, 0.6, 0xffc860, 0.9));
  }
  /** vòng báo của những cú nhảy chưa chạm đất */
  private leaps = new Set<number>();
  /** gốc của những cây đang đổ */ private logs: V2[] = [];
  private after(sec: number, fn: () => void): void { this.later.push({ t: this.t + sec, fn }); }

  // ── nguyên tố ──
  private explode(el: Elem, x: number, z: number, r: number, moment: MomentName = 'castM'): void {
    const [c0, c1] = ELEM[el];
    this.mark(DE.SHOCK, x, z, r * 0.2, r * 1.15, 0.4, c1, 1);
    if (el === 'fire') {
      this.blast.burst(x, z, r, this.soft);
      this.puff(SH.GLOW, x, 0.8, z, 2, r * 0.2, c0, c1, r * 1.7, 0.22);
      this.sparks(x, 0.6, z, 34, r * 3.4, 0xffe0a0, 0xff4a0a, 0.11);
      // tàn than bay lên chậm sau khi lửa đã tan
      this.puff(SH.GLOW, x, 0.5, z, 16, r * 0.8, 0xffb050, 0xff3a08, 0.15, 1.3, { up: 2.4, out: 0.7, drag: 0.8, delay: 0.25 });
      this.mark(DE.SCORCH, x, z, r, r, 6, 0x0a0506, 0.85, false, 2);
      // nền đất nứt, kẽ nứt còn hồng rồi nguội
      this.mark(DE.CRACK, x, z, r * 0.7, r * 0.75, 0.8, 0xff6a18, 0.7, true, 0.7);
    } else if (el === 'ice') {
      this.spikes(x, z, r * 0.95, r * 0.72, 0.65);
      this.mist(x, z, r);
      this.puff(SH.SHARD, x, 0.9, z, 26, r * 0.8, 0xffffff, 0x66c4ff, 0.3, 0.8, { up: 2.6, out: 3 });
      this.mark(DE.FROST, x, z, r * 0.6, r * 1.05, 5, 0x8cc4f0, 0.55, false, 1.6);
    } else {
      for (let i = 0; i < 4; i++) this.after(i * 0.08, () => {
        const a = rnd(0, 6.283), d = i ? rnd(r * 0.4, r) : 0, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        this.strike(px + rnd(-1, 1), 9, pz - 1, px, 0.05, pz, i ? 0.18 : 0.34, i ? 0.08 : 0.17, c1, i ? 2 : 5);
        this.sparks(px, 0.2, pz, 9, 7, 0xffffff, c1);
        this.puff(SH.GLOW, px, 0.3, pz, 1, 0, c0, c1, 1.6, 0.16);
      });
      this.plasma(x, z, r, c1);
      this.mark(DE.CRACK, x, z, r * 0.8, r * 0.8, 2.5, 0x4a2a90, 0.45, true, 1.5);
    }
    this.fire(moment, x, z, LOOK[el]);
  }
  /** cỗ xe rời chân Medea: mũi xe chạy đúng nhịp đòn của server */
  private ride(x: number, z: number, yaw: number, len: number): void {
    this.chariots.start(x, z, yaw, len);
    this.mark(DE.SHOCK, x, z, 0.4, 3, 0.35, 0xffc040, 0.9);
    this.sparks(x, 0.8, z, 18, 7, 0xfff0c0, 0xff9a20);
    // nhiều xe cùng lúc chỉ một cú chớp và rung, kẻo cộng dồn thành nháy
    if (this.t - this.rode > 0.4) { this.rode = this.t; this.fire('ride', x, z, 0xffb030); }
    this.ctx?.play('chariot', { x, z });
  }
  /** sét của Zeus: một tia lớn, một chớp */
  private zeus(x: number, z: number, r: number): void {
    this.strike(x + 0.6, 14, z - 1.5, x, 0.05, z, 0.36, 0.34, 0x8a5cff, 7);
    this.plasma(x, z, r, 0xa98cff);
    this.puff(SH.GLOW, x, 0.9, z, 1, 0, 0xf0e8ff, 0x8a5cff, 4, 0.22);
    this.sparks(x, 0.4, z, 24, 9, 0xffffff, 0x8a5cff);
    this.mark(DE.CRACK, x, z, r * 0.7, r * 0.7, 2.2, 0x6a3ad0, 0.7, true, 1.5);
    this.puff(SH.SMOKE, x, 0.3, z, 8, r * 0.5, 0x6a6488, 0x1a1828, 0.9, 0.9, DUST);
    this.fire('zeus', x, z, 0xb89bff);
    this.ctx?.play('thunder', { x, z });
  }
  /** mũi giáo phóng ra rồi rút về, đúng vùng `l × w` của server */
  private thrust(x: number, z: number, yaw: number, l: number, w: number, n: number): void {
    const color = n ? 0x6fd0ff : 0x58a8ff, dx = Math.sin(yaw), dz = Math.cos(yaw);
    this.slash.thrust(x, 1.05, z, yaw, { l, w, color, dur: 0.2 });
    // chớp ở điểm xa nhất, đúng lúc mũi tới nơi
    this.after(0.05, () => { this.puff(SH.STAR, x + dx * l, 1.05, z + dz * l, 1, 0, 0xffffff, color, this.soft ? 0.7 : 1.15, 0.12); this.puff(SH.GLOW, x + dx * l, 1.05, z + dz * l, 1, 0, 0xffffff, color, 0.8, 0.1); });
    this.after(0.05, () => this.sparks(x + dx * l * 0.92, 1.05, z + dz * l * 0.92, this.soft ? 3 : 7, 4.5, 0xffffff, color, 0.06));
  }

  // ── tuyệt chiêu ──
  /** dấu chung của mọi tuyệt chiêu: vòng và cột sáng màu tướng ngay dưới chân người bấm */
  private hail(id: number, x: number, z: number, color: number): void {
    this.mark(DE.RUNE, x, z, 1.7, 1.7, 0.8, color, 1, true, 0.3, 3);
    this.bolt(x, 0, z, x, 6.5, z, 0.45, 0.5, color, 0);
    this.puff(SH.STAR, x, 0.4, z, this.soft ? 6 : 12, 0.7, 0xffffff, color, 0.34, 0.6, { up: 5 });
    this.auras.push({ id, t: 0, life: 0.5, r: 1.1, color });
  }
  private line(ax: number, az: number, bx: number, bz: number, life: number, w: number, color: number): void { this.lines.push({ ax, az, bx, bz, w, color, t: 0, life }); }
  /** hào của Achilles: nứt dần từ chân ra, hai mép sáng giữ nguyên đúng vùng làm chậm */
  private trench(e: Extract<GameEvent, { k: 'trench' }>, c: FxCtx): void {
    const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw), h = e.w / 2, ex = e.x + dx * e.l, ez = e.z + dz * e.l;
    for (const k of [-h, h]) this.line(e.x + dz * k, e.z - dx * k, ex + dz * k, ez - dx * k, e.dur, 0.13, 0xffa640);
    for (const [x, z] of [[e.x, e.z], [ex, ez]]) this.line(x - dz * h, z + dx * h, x + dz * h, z - dx * h, e.dur, 0.13, 0xffa640);
    for (let i = 0; i < 7; i++) this.after(i * 0.02, () => {
      const d = (i + 0.4) * (e.l / 7), x = e.x + dx * d, z = e.z + dz * d;
      this.mark(DE.CRACK, x, z, h * 1.15, h * 1.15, e.dur - i * 0.02, 0x080406, 0.95, false, 0.6);
      this.mark(DE.CRACK, x, z, h, h, 0.7, 0xff8a28, 0.8, true, 0.5);
      this.chips(x, 0.1, z, this.soft ? 3 : 6, 4.5, 0x8a7a66, 0.15);
      this.puff(SH.SMOKE, x, 0.15, z, 2, h, 0xc0ac8c, 0x4a3e32, 0.7, 0.45, { up: 1.4, add: false, a: 0.45 });
    });
    c.play('break', { x: e.x + dx * 2, z: e.z + dz * 2 });
  }
  /** tên đuổi dấu: một vệt từ trời cắm đúng con bị đuổi */
  private chase(at: readonly V2[]): void {
    for (const p of at) {
      this.bolt(p.x - 2.2, 8, p.z - 1.2, p.x, 0.3, p.z, 0.22, 0.13, 0xffc830, 0);
      this.mark(DE.AIM, p.x, p.z, 1.5, 0.8, 0.45, 0xffc020, 1, true, 0.15, 4);
      const b = this.solid.arrows.spawn(p.x - 1.4, 7, p.z - 0.8, 0.36); b.vx = 4.2; b.vz = 2.4; b.vy = -20.5; b.aim = true;
      this.sparks(p.x, 1, p.z, 5, 4, 0xfff4d0, 0xe8a13c, 0.07);
    }
  }
  /** ngựa nổ: sóng lửa quét đúng nón, hai mép nón loé lên */
  private blastCone(x: number, z: number, yaw: number, r: number, a: number): void {
    this.waves.push({ t: 0, x, z, yaw, r, a, dur: 0.7, reach: 0.18, color: 0xff7a18, song: false });
    for (const s of [-1, 1]) { const q = yaw + (s * a) / 2; this.line(x, z, x + Math.sin(q) * r, z + Math.cos(q) * r, 0.7, 0.16, 0xffd060); }
    for (let i = 0; i < (this.soft ? 22 : 44); i++) {
      const q = yaw + rnd(-0.5, 0.5) * a, d = Math.sqrt(Math.random()) * r, px = x + Math.sin(q) * d, pz = z + Math.cos(q) * d;
      this.puff(SH.FLAME, px, 0.2, pz, 1, 0, 0xffd050, 0xd01800, rnd(0.8, 1.3), 0.45, { up: 2.4, delay: (d / r) * 0.15 });
    }
    this.sparks(x + Math.sin(yaw), 0.8, z + Math.cos(yaw), 26, 11, 0xffe0a0, 0xff4a0a, 0.11);
    this.chips(x, 0.6, z, 20, 9, 0x6a4a30, 0.18);
    this.mark(DE.SCORCH, x + Math.sin(yaw) * r * 0.45, z + Math.cos(yaw) * r * 0.45, r * 0.4, r * 0.4, 3, 0x0a0506, 0.7, false, 1.5);
    this.fire('boom', x, z, 0xff7a18);
  }
  /** sư tử lấy đà rồi vồ: cung chấm sáng vẽ đường nhảy, vòng co lại chỗ sắp đáp */
  private pounce(e: Extract<GameEvent, { k: 'pounce' }>, c: FxCtx): void {
    this.mark(DE.SHOCK, e.tx, e.tz, 1.8, 0.6, e.dur, 0xffb030, 1);
    this.mark(DE.RING, e.tx, e.tz, 1.1, 1.1, e.dur, 0xff9020, 1, true, 0.1);
    this.dives.push(pounceBeast(e.x, e.z, e.tx, e.tz, e.dur));
    this.puff(SH.SMOKE, e.x, 0.2, e.z, 8, 0.4, 0xd8b888, 0x504030, 0.7, 0.5, { out: 2, add: false, a: 0.5 });
    c.play('growl', { x: e.x, z: e.z });
    // vệt loé mờ dần vào trong 70 ms nên bắt đầu sớm, để đỉnh sáng đúng lúc đáp
    this.after(e.dur - 0.05, () => this.mark(DE.RAYS, e.tx, e.tz, 2.8, 2.8, 0.19, 0xffc860, 0.9));
    this.after(e.dur, () => {
      this.mark(DE.SHOCK, e.tx, e.tz, 1.7, 2, 0.2, 0xffd060, 1); this.mark(DE.CRACK, e.tx, e.tz, 1.1, 1.1, 1.5, 0x0a0608, 0.85, false, 0.8);
      this.sparks(e.tx, 1, e.tz, 24, 9, 0xfff0c0, 0xff8a20); this.puff(SH.GLOW, e.tx, 0.8, e.tz, 1, 0, 0xfff4d0, 0xff8a20, 6, 0.18); this.thud(e.tx, e.tz, true);
      c.play('hitClub', { x: e.tx, z: e.tz });
    });
  }

  // ── chiêu của người chơi ──
  /** chơi chung: bớt hiệu ứng đòn thường */ soft = false;
  private skill(e: Skill, c: FxCtx): void {
    const cls = c.clsOf(e.id), yaw = Math.atan2(e.ax - e.x, e.az - e.z);
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const hand = c.actors.hand(e.id, this.v), hx = hand.x, hy = Math.max(0.8, hand.y), hz = hand.z;
    if (e.s === 'r') this.hail(e.id, e.x, e.z, CLASSES[cls].color);
    if (cls === 'perseus') this.perseus(e, c, yaw);
    else if (cls === 'odysseus') this.odysseus(e, hx, hy, hz, fx, fz);
    else if (cls === 'circe') this.circe(e, hx, hy, hz);
    else if (cls === 'heracles') this.heracles(e, c, yaw);
    else if (cls === 'orpheus') this.orpheus(e, yaw, hx, hy, hz);
    else if (cls === 'medusa') this.medusa(e, yaw);
    else if (cls === 'warrior') {
      if (e.s === 'a') {
        const n = e.n % 3, heavy = n === 2, area = cleave(n);
        // vệt đúng bằng vùng trúng (chưa kể bán kính thân quái)
        if (area.k === 'line') this.thrust(e.x, e.z, yaw, area.l, area.w, n);
        else if (area.k === 'cone') {
          const o = { r: area.r, arc: area.a, color: 0xffb648, dur: 0.38, flip: 1 as const };
          this.slash.play(e.x, 0.75, e.z, yaw, o);
          // chơi chung: đòn thường của phe mình nhạt đi một nửa
          if (!this.soft) this.slash.play(e.x, 0.45, e.z, yaw, { ...o, r: o.r * 0.8, dur: o.dur * 1.25, color: 0xff6a20 });
        }
        if (heavy) this.after(0.13, () => {
          const px = e.x + fx * 1.8, pz = e.z + fz * 1.8;
          this.mark(DE.SHOCK, px, pz, 0.3, 2.6, 0.35, 0xffb648, 1); this.mark(DE.CRACK, px, pz, 1.5, 1.5, 2.5, 0x0a0608, 0.85, false, 1.5);
          this.sparks(px, 0.3, pz, 18, 8, 0xfff0c0, 0xff8a20); this.puff(SH.SMOKE, px, 0.3, pz, 8, 1, 0xb8a890, 0x4a3e38, 0.8, 0.8, { out: 2.5, add: false, a: 0.5 });
          this.fire('castS', px, pz, 0xffb648);
        });
      } else if (e.s === 'q') {
        for (let i = 0; i < 6; i++) { const d = i * 0.85; this.puff(SH.GLOW, e.x + fx * d, 1, e.z + fz * d, 2, 0.4, 0xbfe4ff, 0x2a6ad8, 1.4, 0.3, { delay: i * 0.04 }); this.puff(SH.SMOKE, e.x + fx * d, 0.2, e.z + fz * d, 2, 0.4, 0xa89c88, 0x3a3230, 0.7, 0.6, { add: false, a: 0.5 }); }
        for (const side of [-0.7, 0, 0.7]) this.bolt(e.x + fz * side, 1, e.z - fx * side, e.x + fx * 5 + fz * side, 1, e.z + fz * 5 - fx * side, 0.22, 0.14, 0x58a8ff, 0.05);
        this.slash.play(e.x + fx * 1.2, 1, e.z + fz * 1.2, yaw, { r: 1.8, arc: 2.6, color: 0x8fd0ff, dur: 0.4 });
        this.fire('castS', e.x + fx * 2, e.z + fz * 2, 0x58a8ff);
      } else if (e.s === 'r') {
        // vòng co vào: kéo quái, không phải nổ
        // một vòng sáng co liền; nhịp giật thứ hai chỉ là nét mảnh: hai vòng sáng nối nhau quét sàn là hai lần nháy, cộng ánh chớp và đòn của trùm thì quá ngưỡng
        this.mark(DE.SHOCK, e.x, e.z, 9, 1, 0.6, 0xffc050, 0.65);
        this.after(0.2, () => this.mark(DE.RING, e.x, e.z, 7.5, 1, 0.45, 0xff7a30, 0.5));
        this.fire('castS', e.x, e.z, 0xffa030);
        this.mark(DE.RAYS, e.x, e.z, 3.5, 4.5, 1.2, 0xffa030, 0.45, true, 0.5, 1);
        this.puff(SH.FLAME, e.x, 0.3, e.z, 24, 1.2, 0xffd25a, 0xff4a0a, 0.8, 0.8, { up: 3.5 });
        this.sparks(e.x, 1.2, e.z, 30, 10, 0xfff0c0, 0xff8a20);
      }
    } else if (cls === 'mage') {
      const el = e.el ?? 'fire', [c0, c1] = ELEM[el];
      if (e.s === 'a') { this.puff(SH.GLOW, hx, hy, hz, this.soft ? 1 : 2, 0.1, c0, c1, 1.1, 0.16); this.sparks(hx, hy, hz, this.soft ? 3 : 6, 4, c0, c1, 0.06); }
      else if (e.s === 'b') { this.mark(DE.RUNE, e.x, e.z, 0.8, 1.5, 0.45, c1, 1); this.puff(SH.STAR, e.x, 0.4, e.z, 14, 0.9, c0, c1, 0.4, 0.55, { up: 3 }); }
      else if (e.s === 'q') {
        this.mark(DE.RUNE, e.ax, e.az, 3, 3, 0.75, c1, 1, true, 0.25, 1.5);
        this.mark(DE.RUNE, e.ax, e.az, 0.6, 2, 0.55, c0, 0.7, true, 0.2, -3);
        this.puff(SH.GLOW, e.ax, 0.2, e.az, 14, 2.6, c0, c1, 0.3, 0.5, { up: 2.5, delay: 0.4 });
        // cột nguyên tố đang cầm dâng lên trong lúc chờ nổ
        this.bolt(e.ax, 0, e.az, e.ax, 7.5, e.az, 0.58, 1.1, c1, 0.15);
        this.bolt(e.ax, 0, e.az, e.ax, 7.5, e.az, 0.58, 0.4, c0, 0);
        this.puff(SH.GLOW, e.ax, 0.3, e.az, 18, 0.5, c0, c1, 0.6, 0.45, { up: 9, delay: 0.3 });
        this.mark(DE.RING, e.ax, e.az, 3, 3, 0.55, c1, 1, true, 0.1);
        this.after(0.55, () => { this.explode(el, e.ax, e.az, 3); c.play(BURST[el], { x: e.ax, z: e.az }); });
      } else {
        // gọi mặt trời: vòng phép dưới chân, đường chạy do `tele` vẽ
        this.mark(DE.RUNE, e.x, e.z, 1, 1.9, 0.9, 0xffb030, 0.5, true, 0.4);
        // mặt trời lớn dần trên đầu, hai mép đường xe sáng suốt lúc chờ
        for (let i = 0; i < 5; i++) this.after(i * 0.12, () => this.puff(SH.GLOW, e.x, 3.4, e.z, 1, 0, 0xfff0b0, 0xff6a10, 0.9 + i * 0.55, 0.18));
        const road = CLASSES.mage.skills.r, half = (road.shape as { w: number }).w / 2;
        for (const k of [-half, half]) this.line(e.x + fz * k, e.z - fx * k, e.x + fx * road.range! + fz * k, e.z + fz * road.range! - fx * k, road.delay! + 0.1, 0.12, 0xffb030);
        this.puff(SH.GLOW, e.x, 2.6, e.z, 1, 0, 0xfff0b0, 0xff9a10, 1.2, 0.9);
        this.puff(SH.STAR, e.x, 0.4, e.z, 14, 0.9, 0xfff8d0, 0xffb020, 0.35, 0.6, EMBER);
      }
    } else if (cls === 'healer') {
      if (e.s === 'a') { this.puff(SH.GLOW, hx, hy, hz, this.soft ? 1 : 2, 0.1, 0xfff6c8, 0xffb830, 1, 0.18); this.puff(SH.PLUS, hx, hy, hz, this.soft ? 1 : 3, 0.25, 0xfff0a0, 0x60e0a0, 0.22, 0.45, { up: 1.2 }); }
      else if (e.s === 'q') { this.mark(DE.RUNE, e.ax, e.az, 3.2, 3.2, 0.6, 0x40e0c0, 0.9); this.after(0.15, () => { this.mark(DE.SHOCK, e.ax, e.az, 0.3, 3.6, 0.5, 0x60ffe0, 1); this.puff(SH.GLOW, e.ax, 0.2, e.az, 26, 1.2, 0xd0fff4, 0x20b0d0, 0.32, 0.8, { up: 4, out: 2.5 }); this.fire('glow', e.ax, e.az, 0x40e0c0); }); }
      else if (e.s === 'r') {
        this.mark(DE.SHOCK, e.x, e.z, 0.5, 9, 0.8, 0xfff0a0, 0.4);
        this.mark(DE.RUNE, e.x, e.z, 2, 2, 0.9, 0xffc840, 0.7, true, 0.4, 0.6);
        for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, d = i % 2 ? 2.5 : 4.5; this.puff(SH.PLUS, e.x + Math.cos(a) * d, 0.4, e.z + Math.sin(a) * d, 3, 0.8, 0xfff6c0, 0x70e890, 0.3, 1, { up: 1.8, delay: 0.25 }); }
        this.fire('glow', e.x, e.z, 0xffd060);
        // dấu trên trời đúng chỗ sét sắp giáng, suốt giây chờ
        const wait = CLASSES.healer.skills.r.delay!;
        this.mark(DE.AIM, e.x, e.z, ZEUS.r, ZEUS.r, wait, 0xb89bff, 1, true, 0.15, 2);
        this.bolt(e.x, 5, e.z, e.x, 0, e.z, wait, 0.14, 0x8a5cff, 0);
        for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; this.dot(SH.GLOW, e.x + Math.cos(a) * 1.5, 5, e.z + Math.sin(a) * 1.5, 0xc0a8ff, 0.75, wait, i * 0.012); }
        this.puff(SH.SMOKE, e.x, 5.1, e.z, 10, 1.3, 0x8a80b0, 0x282440, 1.4, wait, { add: false, a: 0.6 });
        for (let i = 1; i < 4; i++) this.after(i * wait * 0.25, () => this.bolt(e.x + rnd(-1.4, 1.4), 5, e.z + rnd(-1, 1), e.x + rnd(-1.4, 1.4), 4.2, e.z + rnd(-1, 1), 0.15, 0.09, 0xd0b8ff, 0.4));
      }
    } else {
      if (e.s === 'a') { this.puff(SH.GLOW, hx + fx * 0.6, 1.15, hz + fz * 0.6, 1, 0, 0xfff0c0, 0xe8a13c, 0.9, 0.12); this.sparks(hx + fx * 0.6, 1.15, hz + fz * 0.6, this.soft ? 2 : 4, 4, 0xffffff, 0xe8a13c, 0.05); }
      else if (e.s === 'b') {
        // táo vàng: quả bay do vùng `apple` vẽ, ở đây chỉ nhớ chỗ ném
        this.thrown.x = e.x; this.thrown.z = e.z;
        this.puff(SH.STAR, hx, hy, hz, 6, 0.2, 0xfff4b0, 0xffb020, 0.3, 0.35, { up: 1.5 });
      } else if (e.s === 'q') {
        this.mark(DE.AIM, e.ax, e.az, 4.2, 3, 0.55, 0xffb020, 1, true, 0.2, 3);
        this.puff(SH.GLOW, e.ax, 1, e.az, 3, 0.3, 0xfff0c0, 0xff9a20, 2, 0.3);
        this.puff(SH.SHARD, e.ax, 2.4, e.az, 9, 2.6, 0xfff0a0, 0xff8a10, 0.4, 0.6, { up: -1.5 });
        this.fire('glow', e.ax, e.az, 0xffa020, 0.75);
      } else {
        this.mark(DE.RUNE, e.x, e.z, 1.2, 1.8, 0.7, 0xffa838, 1);
        for (let i = 0; i < 9; i++) { const b = this.solid.arrows.spawn(e.x + rnd(-0.3, 0.3), 1.8, e.z + rnd(-0.3, 0.3), 0.55); b.t = -i * 0.035; b.vx = fx * 3 + rnd(-2, 2); b.vz = fz * 3 + rnd(-2, 2); b.vy = 24; b.aim = true; }
        this.puff(SH.GLOW, e.x, 2, e.z, 3, 0.2, 0xfff0c0, 0xe8a13c, 1.6, 0.35, { up: 6 });
      }
    }
  }

  private heracles(e: Skill, c: FxCtx, yaw: number): void {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (e.s === 'a') {
      const heavy = e.n % 2 === 1, area = cleave(e.n % 2, 'heracles');
      if (area.k !== 'cone') return;
      const o = { r: area.r, arc: area.a, color: 0xd8883a, dur: heavy ? 0.46 : 0.36, flip: (heavy ? -1 : 1) as 1 | -1 };
      this.slash.play(e.x, 0.85, e.z, yaw, o);
      if (!this.soft) this.slash.play(e.x, 0.5, e.z, yaw, { ...o, r: o.r * 0.78, dur: o.dur * 1.3, color: 0x8a4a20 });
      this.after(0.14, () => {
        const px = e.x + fx * area.r * 0.62, pz = e.z + fz * area.r * 0.62;
        this.puff(SH.SMOKE, px, 0.25, pz, heavy ? 14 : 5, heavy ? 1.1 : 0.6, 0xc0ac8c, 0x4a3e32, heavy ? 0.9 : 0.6, 0.8, { out: heavy ? 3 : 1.5, add: false, a: 0.55 });
        if (!heavy) return;
        this.chips(px, 0.2, pz, 14, 6, 0x8a7a66, 0.14);
        this.mark(DE.CRACK, px, pz, 1.4, 1.4, 2.5, 0x0a0608, 0.85, false, 1.5); this.mark(DE.SHOCK, px, pz, 0.3, 2.2, 0.35, 0xffb060, 0.8);
        this.fire('castS', px, pz, 0xffa040, 0.5);
      });
    } else if (e.s === 'b') {
      if (e.n) {
        // ném: vòng báo chỗ rơi, chạm đất thì bụi và sóng đúng vùng
        const dur = 0.25 + (0.35 * Math.hypot(e.ax - e.x, e.az - e.z)) / CLASSES.heracles.skills.b.range!, r = (CLASSES.heracles.skills.b.shape as { r: number }).r;
        this.mark(DE.RING, e.ax, e.az, r, r, dur, 0xffb050, 0.8, true, 0.1);
        this.after(dur, () => {
          this.thud(e.ax, e.az, true); this.chips(e.ax, 0.2, e.az, 12, 5, 0x8a7a66, 0.13);
          this.mark(DE.SHOCK, e.ax, e.az, 0.3, r * 1.15, 0.35, 0xffb050, 1); this.mark(DE.CRACK, e.ax, e.az, r, r, 2.5, 0x0a0608, 0.85, false, 1.5);
          this.fire('castS', e.ax, e.az, 0xffa040); this.ctx?.play('hitHeavy', { x: e.ax, z: e.az });
        });
      } else {
        this.puff(SH.SMOKE, e.x + fx, 0.4, e.z + fz, 7, 0.5, 0xc0ac8c, 0x4a3e32, 0.6, 0.6, { out: 1.5, add: false, a: 0.5 });
        this.sparks(e.x + fx, 1.1, e.z + fz, 8, 5, 0xfff0c0, 0xd87020);
      }
    } else if (e.s === 'q') {
      const r = (CLASSES.heracles.skills.q.shape as { r: number }).r * (c.actors.has(e.id, 'maul') ? HERCULES.maulR : 1);
      this.after(0.2, () => {
        this.mark(DE.SHOCK, e.x, e.z, 0.4, r, 0.4, 0xffb050, 1);
        this.mark(DE.CRACK, e.x, e.z, r, r, 3, 0x0a0608, 0.95, false, 1.5); this.mark(DE.CRACK, e.x, e.z, r, r, 0.8, 0xff9030, 0.7, true, 0.5);
        this.chips(e.x, 0.15, e.z, 30, 8, 0x8a7a66, 0.18);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; this.puff(SH.SMOKE, e.x + Math.cos(a) * r * 0.8, 0.2, e.z + Math.sin(a) * r * 0.8, 2, 0.3, 0xc0ac8c, 0x4a3e32, 0.9, 0.9, { up: 0.8, add: false, a: 0.5 }); }
        this.fire('castM', e.x, e.z, 0xffa040); c.juice.fire('slam', { at: { x: e.x, z: e.z } });
      });
    } else {
      // gầm: sóng đất, ba vệt vuốt, bờm lửa dâng; vòng vàng theo chân suốt lúc còn khoác da
      this.mark(DE.SHOCK, e.x, e.z, 0.4, 4.5, 0.5, 0xffb030, 1);
      this.mark(DE.CRACK, e.x, e.z, 2.6, 2.6, 2.5, 0x0a0608, 0.9, false, 1.2);
      for (let i = -1; i <= 1; i++) this.bolt(e.x - 1.2 + i * 0.6, 3.6, e.z, e.x + 0.4 + i * 0.6, 0.3, e.z, 0.3, 0.17, 0xffd060, 0);
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; this.puff(SH.FLAME, e.x + Math.cos(a) * 0.9, 0.3, e.z + Math.sin(a) * 0.9, 1, 0.1, 0xffe070, 0xd87010, 0.9, 0.45, { up: 3.4 }); }
      this.chips(e.x, 0.15, e.z, 16, 6, 0x8a7a66, 0.15);
      this.puff(SH.STAR, e.x, 0.4, e.z, 18, 0.8, 0xfff0c0, 0xffa010, 0.34, 0.9, { up: 3 });
      this.auras.push({ id: e.id, t: 0, life: CLASSES.heracles.skills.r.dur!, r: 1.25, color: 0xffb030 });
      this.fire('castS', e.x, e.z, 0xffb030);
    }
  }
  private thrown = { x: 0, z: 0 };
  private weapons = new WeaponHits();
  /** hướng đòn: từ người đánh sang quái */
  private from(by: number, x: number, z: number): { x: number; z: number } {
    const a = this.ctx?.actors.head(by, false, this.v), dx = a ? x - a.x : 0, dz = a ? z - a.z : 1, d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, z: dz / d };
  }
  /** một vệt thẳng các đốm từ (x, z) theo hướng d */
  private streak(x: number, y: number, z: number, dx: number, dz: number, len: number, color: number, size = 0.24, life = 0.16): void {
    const n = this.soft ? 4 : 8;
    for (let i = 0; i < n; i++) { const u = i / (n - 1); this.puff(SH.GLOW, x + dx * len * u, y, z + dz * len * u, 1, 0, 0xffffff, color, size * (1 - u * 0.6), life); }
  }
  /** một hạt đứng yên, hiện sau `delay` giây */
  private dot(shape: number, x: number, y: number, z: number, color: number, size: number, life: number, delay: number, add = true): void {
    const p = this.parts.spec(shape, color, color);
    p.x = x; p.y = y; p.z = z; p.life = life; p.delay = delay; p.s0 = size; p.s1 = size * 0.7; p.add = add;
    this.parts.emit();
  }
  private weaponHit(look: HitLook, e: Extract<GameEvent, { k: 'hit' }>, y: number): void {
    const d = this.from(e.by, e.x, e.z), px = -d.z, pz = d.x;
    // dấu trên mình quái đặt ở mặt phía người đánh, không thì chìm trong thân
    const out = look === 'cut' || look === 'bite' || look === 'pop' ? 0.65 : 0, x = e.x - d.x * out, z = e.z - d.z * out;
    // ba kiểu dưới hiện sau khi chớp trắng trên thân quái đã tắt
    if (look === 'pierce') {
      // tia đồng bắt đầu từ lưng quái, mảnh bắn ra phía sau
      for (let i = 0; i < 13; i++) { const u = i / 12, a = 0.45 + u * 3; this.dot(SH.GLOW, x + d.x * a, y + 0.15, z + d.z * a, 0xffc040, 0.8 * (1 - u * 0.7), 0.32, 0.07 + u * 0.04); }
      for (let i = 0; i < 7; i++) this.dot(SH.SHARD, x + d.x * rnd(0.9, 2.2) + px * rnd(-0.6, 0.6), y + rnd(-0.2, 0.7), z + d.z * rnd(0.9, 2.2) + pz * rnd(-0.6, 0.6), 0xffa830, 0.3, 0.35, 0.1);
    }
    else if (look === 'elem') {
      if (e.el === 'ice') { this.chips(x, y, z, 8, 4.5, 0xbfeaff, 0.12); this.puff(SH.STAR, x, y, z, 1, 0, 0xffffff, 0x80d0ff, 1.4, 0.18); }
      else if (e.el === 'shock') { for (let i = 0; i < 3; i++) this.bolt(x, y - 0.4 + i * 0.35, z, x + px * rnd(-1.1, 1.1) + d.x * rnd(-0.3, 0.3), rnd(0.15, 0.4), z + pz * rnd(-1.1, 1.1), 0.18, 0.06, 0x90e0ff, 0.4); }
      else this.puff(SH.FLAME, x, y - 0.45, z, 7, 0.25, 0xffd050, 0xd82000, 0.6, 0.45, { up: 3.2 });
    } else if (look === 'bloom') {
      this.puff(SH.RING, x, y, z, 1, 0, 0xe8ffb0, 0x40d060, 1.8, 0.35);
      const a = this.ctx?.actors.head(e.by, false, this.v), dist = a ? Math.hypot(a.x - x, a.z - z) : 2;
      this.puff(SH.PLUS, x, y, z, 2, 0.25, 0xf0ffb0, 0x50e080, 0.24, 0.5, { up: 1 });
      for (let i = 1; i <= 5; i++) this.puff(SH.GLOW, x - d.x * dist * (i / 6), y, z - d.z * dist * (i / 6), 1, 0.1, 0xffffff, 0x80e860, 0.28, 0.25, { delay: i * 0.05 });
    } else if (look === 'stuck') {
      // mũi tên cắm lại: thân gỗ, đuôi lông cam, rồi vài sợi lông rơi chậm
      const at = (a: number) => [x - d.x * a, y + 0.1 + (a - 0.3) * 0.55, z - d.z * a] as const;
      for (let i = 0; i < 14; i++) { const [ax, ay, az] = at(0.3 + i * 0.09); this.dot(SH.GLOW, ax, ay, az, 0xffe8b8, 0.24, 0.55, 0.08); }
      for (const [a, side] of [[1.45, 0.16], [1.45, -0.16], [1.62, 0.18], [1.62, -0.18]] as const) { const [ax, ay, az] = at(a); this.dot(SH.SHARD, ax + px * side, ay, az + pz * side, 0xff8010, 0.42, 0.55, 0.08, false); }
      for (let i = 0; i < 4; i++) {
        const [ax, ay, az] = at(1.2), f = this.parts.spec(SH.SHARD, 0xffa030, 0xff7010);
        f.x = ax; f.y = ay + 0.2; f.z = az; f.vx = rnd(-1.4, 1.4); f.vz = rnd(-1.4, 1.4); f.vy = rnd(0.8, 1.5); f.grav = 1.6; f.drag = 2.5; f.life = 1.1; f.delay = 0.35; f.s0 = 0.3; f.s1 = 0.2; f.tall = 2; f.add = false;
        this.parts.emit();
      }
    } else if (look === 'smash') {
      this.mark(DE.SHOCK, x, z, 0.2, 1.3, 0.25, 0xd8a060, 0.8); this.chips(x, y, z, 10, 5.5, 0x8a5a2c, 0.14);
      this.puff(SH.SMOKE, x, 0.25, z, 8, 0.4, 0xc0a880, 0x40301c, 0.75, 0.55, { out: 2.4, add: false, a: 0.6 });
    } else if (look === 'rings') {
      this.puff(SH.RING, x, y, z, 1, 0, 0xffe0f0, 0xff5aa8, 1.3, 0.25); this.puff(SH.RING, x, y, z, 1, 0, 0xffffff, 0xff78c0, 2.1, 0.35, { delay: 0.08 });
    } else if (look === 'bite') {
      // hai vết răng song song và giọt độc
      for (const k of [-0.22, 0.22]) this.streak(x + px * k - d.x * 0.2, y + 0.45, z + pz * k - d.z * 0.2, 0, 0, 0, 0xffffff, 0.6, 0.35), this.streak(x + px * k * 1.6 - d.x * 0.3, y + 0.1, z + pz * k * 1.6 - d.z * 0.3, d.x, d.z, 0.7, 0x90ff40, 0.45, 0.35);
      this.sparks(x, y, z, 8, 3.5, 0xc8ff60, 0x30a010, 0.18);
    } else if (look === 'cut') {
      const k = (this.cuts = -this.cuts), lx = px * 0.65 * k, lz = pz * 0.65 * k;
      for (let i = -9; i <= 9; i++) this.dot(SH.GLOW, x + (lx * i) / 9, y + 0.35 - (i / 9) * 1.25, z + (lz * i) / 9, 0xd0e4ff, 0.55 - Math.abs(i) * 0.035, 0.3, 0.12 + (i + 9) * 0.002);
    } else if (look === 'hole') {
      this.puff(SH.RING, x - d.x * 0.35, y, z - d.z * 0.35, 1, 0, 0xffffff, 0x20c0a8, 2.3, 0.4);
      this.streak(x + d.x * 0.6, y + 0.1, z + d.z * 0.6, d.x, d.z, 1.8, 0x30d8c0, 0.65, 0.35);
    } else {
      this.puff(SH.SMOKE, x, y, z, 6, 0.25, 0xffb0d8, 0x903070, 1, 0.55, { up: 0.6, add: false, a: 0.75 });
      for (let i = 0; i < 4; i++) { const a = this.t * 3 + i * 1.57; this.puff(SH.STAR, x + Math.cos(a) * 0.45, y + 0.15, z + Math.sin(a) * 0.45, 1, 0, 0xffffff, 0xff70c0, 0.6, 0.45, { up: 1.2 }); }
    }
  }
  private cuts = 1;
  private perseus(e: Skill, c: FxCtx, yaw: number): void {
    if (e.s === 'a') {
      const area = cleave(e.n % (CLASSES.perseus.combo ?? 1), 'perseus');
      if (area.k === 'cone') this.slash.play(e.x, 0.9, e.z, yaw, { r: area.r, arc: area.a, color: 0x9ad8ff, dur: 0.22, flip: e.n % 2 ? -1 : 1 });
    } else if (e.s === 'r') {
      this.puff(SH.SMOKE, e.x, 0.15, e.z, 12, 0.6, 0xc8d8e0, 0x404858, 0.7, 0.6, { out: 2.6, add: false, a: 0.5 });
      this.mark(DE.SHOCK, e.x, e.z, 0.3, 1.8, 0.3, 0x9ad8ff, 0.7);
    }
  }
  private odysseus(e: Skill, hx: number, hy: number, hz: number, fx: number, fz: number): void {
    if (e.s === 'a') { this.puff(SH.GLOW, hx + fx * 0.6, 1.15, hz + fz * 0.6, 1, 0, 0xfff0c0, 0x2fa3a3, 1.3, 0.16); this.sparks(hx + fx * 0.6, 1.15, hz + fz * 0.6, this.soft ? 3 : 8, 5, 0xffffff, 0x50d0d0, 0.07); }
    else if (e.s === 'b') this.puff(SH.SMOKE, hx, hy, hz, 4, 0.2, 0x8a6a30, 0x201808, 0.4, 0.4, { add: false, a: 0.6 });
    else if (e.s === 'q') this.puff(SH.SMOKE, e.ax, 0.15, e.az, 10, 1, 0xd8c8a0, 0x504030, 0.6, 0.6, { out: 1.2, add: false, a: 0.45 });
    else this.after(0.3, () => { this.puff(SH.SMOKE, e.ax, 0.2, e.az, 18, 0.9, 0xc8b08c, 0x504030, 1, 0.8, { out: 3.2, add: false, a: 0.55 }); this.mark(DE.SHOCK, e.ax, e.az, 0.5, 2.4, 0.35, 0xffd080, 0.6); });
  }
  private circe(e: Skill, hx: number, hy: number, hz: number): void {
    if (e.s === 'a') this.puff(SH.STAR, hx, hy, hz, this.soft ? 2 : 5, 0.15, 0xffe0f4, 0xff4aa8, 0.32, 0.3, { out: 1.5 });
    else if (e.s === 'b') this.puff(SH.GLOW, hx, hy, hz, 2, 0.1, 0xe8b0ff, 0x7020a0, 0.9, 0.25);
    else if (e.s === 'q') {
      const r = (CLASSES.circe.skills.q.shape as { r: number }).r;
      this.mark(DE.SHOCK, e.ax, e.az, 0.3, r, 0.4, 0xff70b8, 0.9);
      this.puff(SH.SMOKE, e.ax, 0.4, e.az, 16, r * 0.7, 0xffa0d0, 0x702060, 0.9, 0.7, { up: 1.2, add: false, a: 0.5 });
      this.puff(SH.STAR, e.ax, 0.8, e.az, 14, r * 0.8, 0xffffff, 0xff60b0, 0.35, 0.6, { up: 2 });
      this.fire('glow', e.ax, e.az, 0xff70b8, 0.6);
    } else { this.mark(DE.RUNE, e.x, e.z, 1, 2.2, 0.8, 0xff60a8, 0.8, true, 0.3, 2); this.fire('glow', e.x, e.z, 0xff60a8, 0.6); }
  }
  private moment(what: 'cloak' | 'ambush' | 'land' | 'parry' | 'pig' | 'unpig' | 'pet', x: number, z: number): void {
    const c = this.ctx!, at = { x, z };
    if (what === 'cloak') { this.puff(SH.SMOKE, x, 0.8, z, 16, 0.5, 0x8a60b0, 0x1a1028, 0.9, 0.8, { up: 0.8, add: false, a: 0.7 }); }
    else if (what === 'ambush') { this.puff(SH.STAR, x, 1.2, z, 1, 0, 0xf0d8ff, 0x8040e0, 3.2, 0.3); this.sparks(x, 1.1, z, 14, 8, 0xffffff, 0x9050f0, 0.09); this.mark(DE.SHOCK, x, z, 0.2, 2, 0.3, 0xb070ff, 0.9); }
    else if (what === 'land') {
      const r = (CLASSES.perseus.skills.r.shape as { r: number }).r;
      this.mark(DE.SHOCK, x, z, 0.4, r, 0.4, 0xc8ecff, 0.9); this.mark(DE.CRACK, x, z, r * 0.6, r * 0.6, 2, 0x101418, 0.8, false, 1);
      this.puff(SH.SMOKE, x, 0.2, z, 22, 0.8, 0xb8b0a8, 0x403830, 1, 0.8, { out: 4, add: false, a: 0.55 });
      this.chips(x, 0.3, z, 30, 9, 0x8a8078, 0.17); c.juice.fire('ride', { at }); c.play('bossSlam', at);
      // cái hố: nền cháy xém, miệng hố sáng rồi tắt, đất đá hất vòng quanh
      this.mark(DE.SCORCH, x, z, r * 0.9, r * 0.9, 2.2, 0x05070a, 0.85, false, 1);
      this.mark(DE.RING, x, z, r, r, 0.6, 0x9ad8ff, 1, true, 0.35);
      for (let i = 0; i < 12; i++) { const q = (i / 12) * 6.283; this.puff(SH.SMOKE, x + Math.cos(q) * r, 0.15, z + Math.sin(q) * r, 1, 0.2, 0xb8b0a8, 0x403830, 0.9, 0.5, { up: 2.2, add: false, a: 0.5 }); }
      this.bolt(x, 0, z, x, 7, z, 0.25, 0.8, 0xc8ecff, 0);
    } else if (what === 'parry') { this.puff(SH.STAR, x, 1.1, z, 1, 0, 0xffffff, 0x80c8ff, 2.2, 0.25); this.sparks(x, 1.1, z, 10, 6, 0xffffff, 0x90d0ff, 0.07); c.play('parry', at); }
    else if (what === 'pet') { this.puff(SH.SMOKE, x, 0.5, z, 10, 0.4, 0xffa0d0, 0x602050, 0.8, 0.6, { up: 1, add: false, a: 0.55 }); c.play('growl', at); }
    else {
      this.puff(SH.SMOKE, x, 0.6, z, 9, 0.4, 0xffb0d8, 0x803060, 0.8, 0.55, { out: 1.6, add: false, a: 0.65 });
      this.puff(SH.STAR, x, 1, z, 4, 0.3, 0xffffff, 0xff70b8, 0.28, 0.45, { up: 1.5 });
      if (what === 'pig') c.play('pig', at);
    }
  }

  private orpheus(e: Skill, yaw: number, hx: number, hy: number, hz: number): void {
    if (e.s === 'a') this.puff(SH.GLOW, hx, hy, hz, 1, 0, 0xffe0f0, 0xff5aa8, 1, 0.16);
    else if (e.s === 'q') {
      const s = CLASSES.orpheus.skills.q.shape as { r: number };
      this.waves.push({ t: 0, x: e.x, z: e.z, yaw, r: s.r, a: (CLASSES.orpheus.skills.q.shape as { a: number }).a, dur: ORPHEUS.wave + 0.15, reach: ORPHEUS.wave, color: 0xff70b0, song: true });
      this.mark(DE.SHOCK, e.x, e.z, 0.3, 2, 0.4, 0xff78b8, 0.5);
      this.fire('glow', e.x + Math.sin(yaw) * 2, e.z + Math.cos(yaw) * 2, 0xff78b8, 0.6);
    } else if (e.s === 'r') {
      // chỉ một chớp lúc gọi; vùng nguy hiểm là viền nón ở `heroes2.ts`
      this.puff(SH.GLOW, e.x, 1.4, e.z, 1, 0, 0xffe8f4, 0xff78b8, 9, 0.2);
      this.mark(DE.RUNE, e.x, e.z, 2, 2, 0.6, 0x80c8ff, 0.7, true, 0.4, 0.6);
      this.puff(SH.PLUS, e.x, 0.4, e.z, 12, 2.5, 0xffd8ec, 0xff78b8, 0.3, 1, { up: 1.8 });
      this.fire('glow', e.x, e.z, 0xff90c8);
      // đốm hồn bốc lên quanh người hát
      for (let i = 0; i < 16; i++) this.after(i * 0.03, () => { const a = i * 0.8; this.puff(SH.GLOW, e.x + Math.cos(a) * 1.8, 0.2, e.z + Math.sin(a) * 1.8, 1, 0, 0xffffff, 0x80c8ff, 0.5, 0.8, { up: 4 }); });
    }
  }
  private medusa(e: Skill, yaw: number): void {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (e.s === 'a') {
      this.bites.push({ id: e.id, t: 0, yaw });
      const r = (CLASSES.medusa.skills.a.shape as { r: number }).r;
      this.after(0.1, () => { this.sparks(e.x + fx * r * 0.7, 1.1, e.z + fz * r * 0.7, this.soft ? 3 : 7, 4, 0xe8ff90, 0x40c820, 0.06); });
    } else if (e.s === 'q') {
      this.puff(SH.SMOKE, e.ax, 0.2, e.az, 12, 1.6, 0x70c850, 0x143010, 0.9, 0.9, { add: false, a: 0.5 });
    } else if (e.s === 'r') {
      // quay mặt: vùng hiện sẵn, sáng gom về đầu; hết `turn` mới chớp và lan
      const r = (CLASSES.medusa.skills.r.shape as { r: number }).r;
      this.rims.push({ x: e.x, z: e.z, r, color: 0xc8f040, a: 0.8, t: 0, life: MEDUSA.turn });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, p = this.parts.spec(SH.GLOW, 0xfaffd0, 0x80d020); p.x = e.x + Math.cos(a) * 3; p.y = 1.9; p.z = e.z + Math.sin(a) * 3; p.vx = -Math.cos(a) * 3 / MEDUSA.turn; p.vz = -Math.sin(a) * 3 / MEDUSA.turn; p.life = MEDUSA.turn; p.s0 = 0.2; p.s1 = 0.6; this.parts.emit(); }
      this.after(MEDUSA.turn, () => {
        this.puff(SH.GLOW, e.x, 1.8, e.z, 1, 0, 0xd8ff80, 0x60a010, 3.5, 0.2);
        this.rims.push({ x: e.x, z: e.z, r, color: 0xf4ffc0, a: 1, t: 0, life: 0.35 });
        this.puff(SH.SMOKE, e.x, 0.2, e.z, 10, 1.5, 0xb0aca0, 0x3a3834, 0.8, 0.35, { out: 9, add: false, a: 0.3 });
        this.fire('castM', e.x, e.z, 0xc8f040);
      });
    }
  }
  /** rắn mổ: phóng ra từ đầu rồi rút, hai con lệch nhau */
  private serpents(dt: number): void {
    const S = this.asps;
    S.begin();
    for (let i = this.bites.length - 1; i >= 0; i--) {
      const b = this.bites[i], h = (b.t += dt) < 0.32 ? this.head(b.id) : null;
      if (!h) { this.bites.splice(i, 1); continue; }
      this.sa.set(h.x, h.y - 0.25, h.z);
      const reach = (CLASSES.medusa.skills.a.shape as { r: number }).r * Math.sin(Math.min(1, b.t / 0.24) * Math.PI);
      for (const side of [-0.35, 0.35]) {
        const a = b.yaw + side * 0.7, d = 0.5 + Math.max(0, reach) * 0.9;
        this.sb.set(this.sa.x + Math.sin(a) * d, 1.05, this.sa.z + Math.cos(a) * d);
        S.add(this.sa, this.sb, this.t + side);
      }
    }
    let nests = 0;
    for (const z of this.zones.values()) {
      if (z.kind !== 'nest' || z.dying > 0.25 || nests++ >= 4) continue;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26 + this.t * (i % 2 ? 0.7 : -0.5), d = z.r * (0.25 + (i % 3) * 0.24), x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d, dir = a + 1.9;
        this.sa.set(x, 0.1, zz); this.sb.set(x + Math.cos(dir) * 1.3, 0.16 + Math.max(0, Math.sin(this.t * 3 + i * 2)) * 0.5, zz + Math.sin(dir) * 1.3);
        S.add(this.sa, this.sb, this.t * 0.7 + i);
      }
    }
    S.end();
  }

  // ── phản ứng ──
  /** Trụ Sấm giật một loạt quái: mỗi con một tia và ít tàn lửa, cả cú chỉ một vòng, kẻo năm vòng chồng lên nhau */
  private struck(x: number, z: number, first: boolean): void {
    this.bolt(x, 8, z, x, 0.6, z, 0.3, 0.22, 0x9ad8ff, 0.8);
    this.sparks(x, 1.1, z, 10, 6, 0xffffff, 0x4ab8ff, 0.07);
    this.puff(SH.GLOW, x, 1, z, 1, 0, 0xe0f0ff, 0x3a8aff, 1.4, 0.3);
    if (!first) return;
    this.mark(DE.SHOCK, x, z, 0.4, 3.2, 0.4, 0x6ab8ff, 0.9);
    this.fire('castM', x, z, 0x6ab8ff);
  }
  private storm(b: Bolt): void {
    const R = this.rib, P = R.path, u = b.t / b.life, shape = Math.min(2, Math.floor(u * 3)), seed = b.seed + shape * 17, k = 1 - u * u * u * 0.85;
    R.fractal(b.ax, b.ay, b.az, b.bx, b.by, b.bz, b.jag, seed);
    this.trunk.set(P);
    R.add(b.w * 4.2, b.color, -0.38 * k, 0);
    R.add(b.w * 1.5, b.color, k, 0);
    R.add(b.w * 0.55, 0xffffff, k, 0);
    const len = Math.hypot(b.bx - b.ax, b.by - b.ay, b.bz - b.az);
    for (let j = 0; j < b.forks; j++) {
      const h = seed + j * 13.7, i = (2 + Math.floor(hash(h) * (R.points - 7))) * 3, l = len * (0.34 - j * 0.025), a = hash(h + 1) * 6.283;
      const x = this.trunk[i], y = this.trunk[i + 1], z = this.trunk[i + 2];
      // dựng từ ngọn về gốc: taper 2 thon dần ra ngọn
      R.fractal(x + Math.cos(a) * l, Math.max(0.08, y - l * (0.2 + hash(h + 2) * 0.7)), z + Math.sin(a) * l, x, y, z, l * 0.35, h);
      R.add(b.w * 1.1 * (1 - j * 0.09), b.color, k, 2);
    }
  }
  private trunk = new Float32Array(60);
  private react(kind: ReactKind, x: number, z: number, duo: boolean): void {
    const big = duo ? 1.3 : 1;
    if (kind === 'conduct') {
      this.strike(x, 12, z, x, 0.1, z, 0.42, 0.24 * big, 0x8a5cff, 6);
      this.plasma(x, z, 2.2 * big, 0x9a7cff);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * 6.283 + rnd(-0.25, 0.25), d = rnd(2.8, 5) * big, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
        this.strike(x, 1.1, z, px, rnd(0.2, 1), pz, 0.5, 0.07 * big, i % 2 ? 0x4ab8ff : 0x9a5cff, 1);
        this.sparks(px, 0.5, pz, 6, 6, 0xffffff, 0x8a5cff);
        this.puff(SH.GLOW, px, 0.5, pz, 1, 0, 0xe0d8ff, 0x6a3aff, 1.6, 0.4);
      }
      this.puff(SH.GLOW, x, 1, z, 3, 0.2, 0xffffff, 0x7a4aff, 4.5 * big, 0.35);
      this.mark(DE.SHOCK, x, z, 0.5, 5.2 * big, 0.5, 0x8a6cff, 1); this.mark(DE.CRACK, x, z, 3, 3.6, 1.8, 0x7a4aff, 1, true, 1.2);
    } else if (kind === 'freeze') {
      this.spikes(x, z, 2.5 * big, 1.9 * big, 0.9);
      this.mist(x, z, 2.6 * big);
      this.puff(SH.GLOW, x, 1, z, 1, 0, 0xffffff, 0x40b0ff, 2.6 * big, 0.18);
      this.puff(SH.STAR, x, 2.4, z, 16, 2.8 * big, 0xffffff, 0x9adcff, 0.24, 1.6, { up: -0.7, delay: 0.3 });
      this.mark(DE.SHOCK, x, z, 0.3, 4 * big, 0.45, 0xbfeaff, 1); this.mark(DE.FROST, x, z, 1.5, 3.2 * big, 5, 0x8cc4f0, 0.6, false, 1.5);
    } else if (kind === 'shatter') {
      this.spikes(x, z, 2 * big, 1.8 * big, 0.3);
      this.mist(x, z, 2.4 * big);
      this.chips(x, 1.1, z, 56, 12 * big, 0xbfeaff, 0.22 * big);
      this.puff(SH.SHARD, x, 1.1, z, 34, 0.6, 0xffffff, 0x50b8ff, 0.55, 0.7, { out: 11, up: 3, drag: 5 });
      this.puff(SH.GLOW, x, 1.1, z, 2, 0, 0xffffff, 0x70c8ff, 5 * big, 0.25);
      this.puff(SH.STAR, x, 1.3, z, 1, 0, 0xffffff, 0xbfeaff, 4.5 * big, 0.3);
      this.mark(DE.SHOCK, x, z, 0.2, 3.8 * big, 0.32, 0xffffff, 1); this.mark(DE.SHOCK, x, z, 0.2, 2.8 * big, 0.5, 0x60c0ff, 1);
      this.mark(DE.CRACK, x, z, 2.4 * big, 2.6 * big, 3, 0xbfeaff, 0.9, true, 2);
    } else if (kind === 'blaze') {
      for (let i = 0; i < 6; i++) this.after(i * 0.045, () => this.puff(SH.FLAME, x, 0.3 + i * 0.65, z, 9, 0.8 - i * 0.07, 0xffe070, 0xe02000, (1.6 - i * 0.14) * big, 0.6, { up: 3 }));
      for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; this.puff(SH.FLAME, x + Math.cos(a) * 0.8, 0.3, z + Math.sin(a) * 0.8, 1, 0, 0xffd050, 0xd01800, 1.2 * big, 0.55, {}); const p = this.parts.spec(SH.FLAME, 0xffc040, 0xc81400); p.x = x; p.y = 0.45; p.z = z; p.vx = Math.cos(a) * 9 * big; p.vz = Math.sin(a) * 9 * big; p.drag = 3.5; p.life = 0.6; p.s0 = 0.7; p.s1 = 1.3; this.parts.emit(); }
      this.sparks(x, 1, z, 36, 11, 0xffe090, 0xff4a0a);
      this.puff(SH.SMOKE, x, 2.6, z, 12, 1.2, 0x2a1a18, 0x0c0808, 1.5, 1.6, { up: 2.4, add: false, a: 0.6, delay: 0.35 });
      this.mark(DE.SHOCK, x, z, 0.4, 4 * big, 0.45, 0xff6a10, 1); this.mark(DE.SCORCH, x, z, 3, 3, 6, 0x0a0506, 0.8, false, 2); this.mark(DE.FIRE, x, z, 2.2, 3 * big, 1.3, 0xffffff, 0.85, true, 0.6);
    } else {
      this.puff(SH.STAR, x, 1.4, z, 1, 0, 0xfff8d0, 0xffa820, 5 * big, 0.45);
      this.slash.play(x, 1.3, z, 0.6, { r: 2.2, arc: 2.6, color: 0xffc030, dur: 0.4, roll: 0.75 });
      this.slash.play(x, 1.3, z, -0.6, { r: 2.2, arc: 2.6, color: 0xffc030, dur: 0.4, roll: -0.75, flip: -1 });
      this.sparks(x, 1.2, z, 34, 11, 0xffffff, 0xffa010, 0.11);
      this.mark(DE.SHOCK, x, z, 0.3, 2.8 * big, 0.35, 0xffc030, 1); this.mark(DE.RAYS, x, z, 1.5, 2.6, 0.55, 0xffb020, 0.9);
    }
    if (duo) {
      // hai người cùng làm: thêm vòng vàng kép, tia và sao bay lên
      // nhỏ và mờ để không che màu nguyên tố; bung cùng lúc với vòng chính, bung trễ thì màn hình sáng thêm một nhịp
      this.mark(DE.RUNE, x, z, 0.9, 2.8, 0.7, 0xffc840, 0.25, true, 0.45, 2.5);
      this.mark(DE.SHOCK, x, z, 0.6, 3.9, 0.42, 0xffd860, 0.15);
      this.puff(SH.STAR, x, 0.4, z, 26, 2, 0xfff8d0, 0xffb020, 0.45, 1.2, { up: 4.5, delay: 0.15 });
      this.bolt(x, 0, z, x, 8, z, 0.5, 0.7, 0xffc040, 0);
    }
    const col = { conduct: 0x8a5cff, freeze: 0x60c8ff, shatter: 0xbfeaff, blaze: 0xff6010, crit: 0xffb020 }[kind];
    this.fire(duo ? 'castL' : 'castM', x, z, col);
  }

  event(e: GameEvent, c: FxCtx): void {
    this.ctx = c;
    this.weapons.event(e, this.t);
    c.actors?.onMoment?.((what, x, z) => this.moment(what, x, z));
    c.actors?.onStone?.((x, z) => { this.chips(x, 1, z, 6, 2.5, 0x9a968c, 0.11); c.play('petrify', { x, z }); });
    switch (e.k) {
      case 'fell': { const o = OBJ_AT.get(e.obj); if (o) { this.logs.push({ x: o.x, z: o.z }); this.chips(o.x, 0.6, o.z, 12, 6, 0xe0b870, 0.12); this.puff(SH.SMOKE, o.x, 0.5, o.z, 5, 0.4, 0xc8b08c, 0x5a4a38, 0.45, 0.5, { out: 1.6, add: false, a: 0.35 }); c.play('timberCrack', o); } break; }
      case 'skill': this.skill(e, c); break;
      case 'dash': {
        const p = c.actors.head(e.id, false, this.v);
        if (!p) return;
        this.puff(SH.SMOKE, p.x, 0.25, p.z, 8, 0.5, 0xc8bca8, 0x4a4040, 0.7, 0.6, { out: 1.8, add: false, a: 0.55 });
        this.puff(SH.GLOW, p.x, 1, p.z, 6, 0.3, 0xbfd8ff, CLASSES[c.clsOf(e.id)].color, 0.9, 0.28, { delay: 0.16 });
        break;
      }
      case 'proj': {
        const p = this.projs.find((k) => !k.on) ?? this.projs[0];
        // nảy: vòng hồng tại chỗ đổi hướng
        if (e.look === 'note' && e.q < 0) { this.puff(SH.RING, e.x, 1.15, e.z, 1, 0, 0xffe0f0, 0xff5aa8, 1.7, 0.28); this.puff(SH.STAR, e.x, 1.2, e.z, 5, 0.2, 0xffffff, 0xff78b8, 0.3, 0.4, { out: 2.5 }); c.play('note', { x: e.x, z: e.z }); }
        p.silver = e.by > 0 && e.look === 'bolt' && c.clsOf(e.by) === 'perseus';
        p.big = e.by > 0 && e.look === 'arrow' && c.clsOf(e.by) === 'odysseus';
        if (p.silver) { this.puff(SH.STAR, e.x + Math.sin(e.yaw), 1.15, e.z + Math.cos(e.yaw), 1, 0, 0xffffff, 0x80c8ff, 1.8, 0.22); c.play('parry', { x: e.x, z: e.z }); }
        p.on = true; p.pid = e.pid; p.x = e.x; p.z = e.z; p.yaw = e.yaw; p.dx = Math.sin(e.yaw); p.dz = Math.cos(e.yaw); p.speed = e.speed; p.left = e.range; p.look = e.look; p.foe = e.by < 0; p.seed = Math.random() * 9;
        break;
      }
      case 'projEnd': {
        const p = this.projs.find((k) => k.on && k.pid === e.pid);
        if (!p) return;
        p.on = false;
        const color = p.silver ? 0xe8f4ff : LOOK[p.look];
        this.puff(SH.GLOW, e.x, 1.15, e.z, 1, 0, 0xffffff, color, e.hit ? 1.6 : 0.9, 0.18);
        if (p.look === 'fire') { this.puff(SH.FLAME, e.x, 1, e.z, 9, 0.35, 0xffd050, 0xd82000, 0.65, 0.4, { up: 2, out: 1.5 }); this.sparks(e.x, 1.1, e.z, 8, 5, 0xffd27a, 0xff4a0a, 0.06); }
        else if (p.look === 'ice') { this.chips(e.x, 1.1, e.z, 7, 4, 0xbfeaff, 0.1); this.puff(SH.SMOKE, e.x, 1, e.z, 4, 0.3, 0xdff4ff, 0x80c0e8, 0.55, 0.5, { add: false, a: 0.5 }); }
        else if (p.look === 'shock') { for (let i = 0; i < 4; i++) this.bolt(e.x, 1.1, e.z, e.x + rnd(-1.1, 1.1), rnd(0.2, 2), e.z + rnd(-1.1, 1.1), 0.2, 0.08, color, 0.5); }
        else this.sparks(e.x, 1.15, e.z, 7, 4.5, 0xffffff, color, 0.06);
        break;
      }
      case 'tele': this.tele.add(e); break;
      // `dur` tính từ lúc server báo, tin tới trễ chừng nửa nhịp mạng
      case 'rock': this.after(e.dur, () => { this.reef(e.x, e.z); c.play('flood', { x: e.x, z: e.z }); c.play('break', { x: e.x, z: e.z }); }); break;
      case 'leap': {
        // bụi lúc rời đất; bị ngắt trong lúc khuỵu thì thôi
        this.leaps.add(e.tid);
        const wait = e.t0 - c.now();
        if (wait > 0) this.after(wait, () => { if (this.leaps.has(e.tid)) this.thud(e.fx, e.fz, false); });
        break;
      }
      case 'teleEnd': {
        const t = this.tele.end(e.tid, e.hit);
        // vòng, bụi, vết nứt và cú rung có sẵn ở dưới; cú đáp chỉ thêm bụi toả ra
        if (this.leaps.delete(e.tid) && t?.hit) this.thud(t.x, t.z, true);
        if (!t || !t.hit) return;
        // thân cây chạm đất có bụi, lá, cú rung riêng (`timber`)
        const log = this.logs.findIndex((q) => Math.hypot(q.x - t.x, q.z - t.z) < 0.2);
        if (log >= 0) { this.logs.splice(log, 1); return; }
        if (t.kind === 'ally' && t.el === 'fire' && t.shape.k === 'line') return this.ride(t.x, t.z, t.yaw, t.shape.l);
        if (t.kind === 'ally' && t.el === 'shock' && t.shape.k === 'circle') return this.zeus(t.x, t.z, t.shape.r);
        // luống tre khép: đất bắn dọc dãy do `soil` lo
        if (c.stage.reed(t.x, t.z)) return;
        if (c.stage.hall && t.kind === 'danger') this.wisps(t);
        const s = t.shape, r = s.k === 'line' ? s.l / 2 : s.k === 'ring' ? s.r1 : s.r, x = t.x + (s.k === 'line' ? Math.sin(t.yaw) * r : 0), z = t.z + (s.k === 'line' ? Math.cos(t.yaw) * r : 0);
        const color = t.kind === 'ally' ? 0x40a0ff : t.kind === 'stack' ? 0xffc020 : t.kind === 'spread' ? 0x9a40ff : 0xff5020;
        if (s.k === 'circle') { this.mark(DE.SHOCK, x, z, r * 0.4, r * 1.1, 0.3, color, 0.8); this.puff(SH.SMOKE, x, 0.2, z, Math.min(10, Math.ceil(r * 2)), r * 0.8, 0x8a7a70, 0x2a2224, 0.8, 0.8, { up: 0.6, add: false, a: 0.45 }); if (r > 1.4) this.mark(DE.CRACK, x, z, r * 0.85, r * 0.85, 2, 0x0a0608, 0.7, false, 1.2); }
        else this.puff(SH.GLOW, x, 0.3, z, 8, r * 0.7, 0xffffff, color, 0.9, 0.25);
        if (r >= 3) c.juice.fire('slam', { at: { x, z } });
        break;
      }
      case 'zone': {
        const near = Math.hypot(this.thrown.x - e.x, this.thrown.z - e.z) < 16;
        this.zones.set(e.zid, { kind: e.kind, x: e.x, z: e.z, r: e.r, born: this.t, until: e.until, dying: 0, acc: 0, zid: e.zid, fx: near ? this.thrown.x : e.x, fz: near ? this.thrown.z : e.z, yaw: e.yaw });
        break;
      }
      case 'zoneEnd': {
        const z = this.zones.get(e.zid);
        if (z) { z.dying = 0.001; if (z.kind === 'snare' && z.until - c.now() > 0.1) { this.sparks(z.x, 0.4, z.z, 10, 5, 0xfff0d0, 0xc89040, 0.07); c.play('snap', z); } }
        break;
      }
      case 'hexbox': { const o = this.crateAt?.(e.obj); if (o) this.moment(e.on ? 'pig' : 'unpig', o.x, o.z); break; }
      case 'hit': {
        const by = c.clsOf(e.by);
        if (by === 'perseus' && c.actors.behind(e.id, e.by)) { this.puff(SH.STAR, e.x, 1.3, e.z, 1, 0, 0xffffff, 0xb070ff, 1.5, 0.22); this.sparks(e.x, 1.2, e.z, 6, 5, 0xffffff, 0x9a60f0, 0.06); }
        if (c.actors.stoned?.(e.id) && !e.blocked) { this.chips(e.x, 1.1, e.z, 14, 6, 0x8e8a82, 0.15); this.puff(SH.SMOKE, e.x, 1, e.z, 4, 0.4, 0xb0aca0, 0x3a3834, 0.6, 0.6, { add: false, a: 0.5 }); }
        const own = this.weapons.hit(e.by, by, e.x, e.z, this.t);
        const y = 1.15 + c.actors.lift(e.id), el = e.el, c1 = el ? ELEM[el][1] : e.blocked ? 0x70c0ff : 0xff9a40;
        if (e.blocked) {
          // đặt ở mặt khiên phía người đánh, không thì tia chìm trong thân quái
          const out = (c.actors.head(e.id, true, this.v)?.y ?? 2.4) * 0.4, by = c.actors.head(e.by, false, this.v);
          const dx = by ? by.x - e.x : 0, dz = by ? by.z - e.z : 1, d = Math.hypot(dx, dz) || 1, x = e.x + (dx / d) * out, z = e.z + (dz / d) * out;
          this.sparks(x, y, z, 10, 6, 0xffffff, 0x70c0ff); this.puff(SH.RING, x, y, z, 1, 0, 0xd0f0ff, 0x70c0ff, 1.5, 0.25);
          return;
        }
        // đòn thường của vũ khí có hình riêng, đòn nặng và chí mạng giữ thêm lớp chung
        if (own >= 0) this.weaponHit(WEAPONS[by].look, e, y);
        if (own < 0 || e.heavy || e.crit) {
          this.puff(SH.GLOW, e.x, y, e.z, 1, 0, 0xffffff, c1, e.heavy || e.crit ? 1.9 : 1.1, 0.14);
          this.sparks(e.x, y, e.z, e.heavy ? 14 : 6, e.heavy ? 8 : 5.5, el ? ELEM[el][0] : 0xfff4d0, c1, 0.07);
        }
        this.chips(e.x, y, e.z, e.kill ? 12 : e.heavy ? 4 : 2, e.kill ? 6 : 4, 0xe8ddc4, e.kill ? 0.13 : 0.08);
        if (e.crit) { this.puff(SH.STAR, e.x, y + 0.2, e.z, 1, 0, 0xfff8d0, 0xffa820, 2.6, 0.3); }
        else if (e.heavy) this.mark(DE.SHOCK, e.x, e.z, 0.2, 1.6, 0.25, c1, 0.8);
        if (e.crit || e.heavy) {
          // lực đi từ người đánh vào quái
          const by = c.actors.head(e.by, false, this.v), dx = by ? e.x - by.x : 0, dz = by ? e.z - by.z : 0, d = Math.hypot(dx, dz);
          c.juice.fire(e.crit ? 'crit' : 'heavy', { at: { x: e.x, z: e.z }, dir: d > 0.01 ? { x: dx / d, z: dz / d } : null, k: e.by === c.me ? 1 : 0.5 });
        }
        if (e.kill) { this.puff(SH.SMOKE, e.x, 0.4, e.z, 7, 0.6, 0xb8ffe8, 0x205848, 0.7, 0.9, { up: 1.2, add: false, a: 0.45 }); this.puff(SH.GLOW, e.x, 0.8, e.z, 8, 0.5, 0xc8fff0, 0x40d0a0, 0.3, 0.9, { up: 2.2 }); }
        break;
      }
      case 'react': if (e.pylon) this.struck(e.x, e.z, e.pylon === 'first'); else this.react(e.kind, e.x, e.z, e.duo); break;
      case 'hurt':
        if (e.blocked) { this.sparks(e.x, 1.2, e.z, 16, 7, 0xffffff, 0x58a8ff); this.puff(SH.RING, e.x, 1.2, e.z, 1, 0, 0xd0f0ff, 0x58a8ff, 1.6, 0.25); }
        else { this.puff(SH.GLOW, e.x, 1.2, e.z, 1, 0, 0xffa0a0, 0xd01020, 1.6, 0.2); this.sparks(e.x, 1.2, e.z, 10, 6, 0xff9090, 0xc00818); }
        // chung một màn hình thì ghế nào cũng là người đang nhìn hình này, nên nhẹ tay hơn
        if ((this.soft || e.id === c.me) && e.dmg > 0) {
          const dx = e.fx === undefined ? 0 : e.x - e.fx, dz = e.fz === undefined ? 0 : e.z - e.fz, d = Math.hypot(dx, dz);
          c.juice.fire('hurt', { dir: d > 0.01 ? { x: dx / d, z: dz / d } : null, k: Math.min(1.3, 0.5 + e.dmg / 40) * (this.soft ? 0.5 : 1) });
        }
        break;
      case 'heal': {
        const p = c.actors.head(e.id, false, this.v);
        if (p) {
          // dấu cộng trên đỉnh đầu, giữ cỡ và bay lên chậm; suối và dây hồi từng nhịp nhỏ thì chỉ một dấu
          const big = e.n >= 8;
          for (let i = 0; i < (big ? 3 : 1); i++) {
            const s = this.parts.spec(SH.PLUS, 0xc8ffb0, 0x28e060), side = i ? (i === 1 ? -0.45 : 0.45) : 0;
            s.x = p.x + side; s.y = p.y + (i ? 0.05 : 0.3); s.z = p.z; s.vy = 0.8; s.drag = 0; s.life = 0.9; s.s0 = s.s1 = (big ? 0.62 : 0.4) * (i ? 0.7 : 1); s.add = false;
            this.parts.emit();
          }
          this.puff(SH.GLOW, p.x, 0.25, p.z, 2, 0.2, 0x90ffb0, 0x20a060, 1.5, 0.45, { up: 1 });
        }
        break;
      }
      case 'down': case 'ghost': case 'up': {
        const p = c.actors.head(e.id, false, this.v);
        if (!p) return;
        if (e.k === 'down') { this.mark(DE.SHOCK, p.x, p.z, 0.3, 2.2, 0.5, 0xff2030, 1); this.puff(SH.SMOKE, p.x, 0.3, p.z, 8, 0.6, 0x801820, 0x200408, 0.8, 1, { add: false, a: 0.55 }); }
        else if (e.k === 'ghost') { this.puff(SH.SMOKE, p.x, 0.6, p.z, 14, 0.5, 0x9ad8ff, 0x204080, 0.8, 1.4, { up: 1.6 }); this.bolt(p.x, 0, p.z, p.x, 5, p.z, 0.7, 0.4, 0x60b0ff, 0.3); }
        else { this.bolt(p.x, 0, p.z, p.x, 7, p.z, 0.8, 0.8, 0xffd050, 0); this.mark(DE.RAYS, p.x, p.z, 1, 2.4, 1, 0xffd050, 0.9, true, 0.5, 1); this.puff(SH.STAR, p.x, 0.4, p.z, 20, 0.9, 0xfffbe0, 0xffc040, 0.34, 1, { up: 3, delay: 0.2 }); this.fire('glow', p.x, p.z, 0xffd060, 1.5); }
        break;
      }
      case 'spawn': {
        if (e.kind === 'tiger') this.cat = e.id;
        // thân cây đã đứng sẵn ở đó, không trồi từ đất lên như xương
        if (e.kind === 'treant') break;
        // trên bờ sông: lá xao động rồi quái bật ra; bờ còn trôi nên không để dấu dưới đất
        if (c.actors.deck !== null && Math.abs(e.x - c.actors.deck) > RAFT.w / 2) { this.puff(SH.SHARD, e.x, 0.5, e.z, 10, 0.9, 0xc8d878, 0x4a6a28, 0.26, 0.7, { up: 2.6, out: 1.8, add: false }); break; }
        const k = ENEMIES[e.kind].boss ? 2.6 : e.kind === 'brute' ? 1.7 : 1;
        this.mark(DE.RUNE, e.x, e.z, 1.1 * k, 1.1 * k, 1, 0x70ffc0, 0.85, true, 0.45, 2);
        this.mark(DE.CRACK, e.x, e.z, k, k, 2.5, 0x070408, 0.9, false, 1.2);
        this.chips(e.x, 0.1, e.z, Math.round(8 * k), 3 * k, 0x6a5a50, 0.11 * k);
        this.puff(SH.SMOKE, e.x, 0.2, e.z, Math.round(8 * k), 0.8 * k, 0x8a7a68, 0x2a2224, 0.8 * k, 1, { up: 0.7, add: false, a: 0.55, delay: 0.4 });
        this.puff(SH.GLOW, e.x, 0.1, e.z, 8, 0.7 * k, 0xc8fff0, 0x30c090, 0.3, 0.9, { up: 2.4, delay: 0.5 });
        break;
      }
      case 'eatk': {
        const p = c.actors.head(e.id, true, this.v);
        if (p) this.puff(SH.STAR, p.x, p.y * 0.8, p.z, 1, 0, 0xffe0c0, 0xff3a10, p.y > 4 ? 2.6 : 1.1, 0.35);
        break;
      }
      case 'stagger': {
        const p = c.actors.head(e.id, true, this.v);
        if (p) { this.puff(SH.STAR, p.x, p.y, p.z, 14, 0.9, 0xfff8c0, 0xffb020, 0.45, 0.9, { out: 4, up: 1 }); this.mark(DE.SHOCK, p.x, p.z, 0.5, 4, 0.45, 0xffd040, 1); c.juice.fire('slam', { at: { x: p.x, z: p.z }, k: 0.6 }); }
        break;
      }
      case 'boss': {
        const p = c.actors.head(e.id, true, this.v);
        if (!p) return;
        const x = p.x, z = p.z;
        if (c.stage.treant) { this.wood(e.what, x, z); break; }
        if (c.stage.hall) { this.tails(e.what, e.id, x, z, c); break; }
        if (e.id === this.cat) {
          for (let i = 0; i < 3; i++) this.after(i * 0.2, () => { this.mark(DE.SHOCK, x, z, 1, 10, 0.8, 0xd8a850, i ? 0.25 : 0.6); });
          this.puff(SH.SMOKE, x, 0.3, z, 20, 2, 0x9a8a68, 0x2c281c, 1.4, 1.2, { out: 5, add: false, a: 0.45 });
          this.fire(e.what === 'intro' ? 'bossIn' : 'bossPhase', x, z, 0xd8a850);
        } else if (e.what === 'intro' || e.what === 'phase') {
          for (let i = 0; i < 3; i++) this.after(i * 0.2, () => { this.mark(DE.SHOCK, x, z, 1, 12, 0.8, 0xa040ff, i ? 0.4 : 1); });
          this.mark(DE.CRACK, x, z, 5, 6, 3, 0x9a40ff, 0.9, true, 2);
          this.puff(SH.SMOKE, x, 1, z, 24, 2.4, 0x7a30b0, 0x14041e, 2, 1.6, { out: 5, up: 1.5, add: false, a: 0.6 });
          for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; this.bolt(x, 3, z, x + Math.cos(a) * 6, 0.1, z + Math.sin(a) * 6, 0.6, 0.16, 0xa040ff, 1.2); }
          this.fire(e.what === 'intro' ? 'bossIn' : 'bossPhase', x, z);
        } else if (e.what === 'split') {
          this.chips(x, 3, z, 70, 10, 0xe8ddc4, 0.24);
          this.puff(SH.SMOKE, x, 2, z, 20, 2, 0x9a70c0, 0x201030, 1.8, 1.5, { out: 4, add: false, a: 0.55 });
          this.mark(DE.SHOCK, x, z, 0.5, 8, 0.6, 0xc070ff, 1); this.fire('castL', x, z, 0xc070ff);
        } else if (e.what === 'join') {
          for (let i = 0; i < 60; i++) { const a = rnd(0, 6.283), d = rnd(4, 7), q = this.parts.spec(SH.SHARD, 0xf4e8d0, 0xc070ff); q.x = x + Math.cos(a) * d; q.y = rnd(0.2, 3); q.z = z + Math.sin(a) * d; q.vx = -Math.cos(a) * d / 0.55; q.vz = -Math.sin(a) * d / 0.55; q.life = 0.55; q.s0 = 0.5; q.s1 = 0.3; this.parts.emit(); }
          this.after(0.55, () => { this.mark(DE.SHOCK, x, z, 0.5, 9, 0.6, 0xc070ff, 1); this.bolt(x, 0, z, x, 12, z, 0.6, 1.6, 0xa040ff, 0.6); this.fire('castL', x, z, 0xc070ff); c.play('bossCrash', { x, z }); });
        } else {
          // bảy cú vỡ, chỉ hai cú loé: cú nào cũng loé thì thành bốn lần nháy trong một giây, dễ gây co giật. Ba cú cuối tối dần để cú nổ sau đó nổi hẳn lên
          for (let i = 0; i < 7; i++) this.after(i * 0.22, () => {
            const px = x + rnd(-2, 2), pz = z + rnd(-2, 2); this.chips(px, 2.5, pz, 18, 8, 0xe8ddc4, 0.2);
            if (i === 0 || i === 3) { this.puff(SH.GLOW, px, rnd(1, 4), pz, 2, 0.3, 0xffffff, 0xa040ff, 3.5, 0.3); this.mark(DE.SHOCK, px, pz, 0.3, 4, 0.4, 0xc070ff, 1); this.fire('castS', px, pz, 0xc070ff, 0.5); }
          });
          this.after(1.6, () => { this.bolt(x, 0, z, x, 14, z, 1.4, 2.4, 0xffd870, 0); this.mark(DE.RAYS, x, z, 2, 10, 2.5, 0xffd060, 0.9, true, 1.2, 0.4); this.puff(SH.STAR, x, 1, z, 50, 4, 0xfffbe0, 0xffc040, 0.55, 2, { up: 3.5, delay: 0.6 }); this.fire('bossDead', x, z); c.play('bossBlast', { x, z }); });
        }
        break;
      }
      case 'treant': this.treant(e); break;
      case 'trench': this.trench(e, c); break;
      case 'chase': this.chase(e.at); break;
      case 'pounce': this.pounce(e, c); break;
      case 'boom': if (e.yaw !== undefined) { this.blastCone(e.x, e.z, e.yaw, e.r, e.a!); break; } this.explode('fire', e.x, e.z, e.r, 'boom'); this.chips(e.x, 0.6, e.z, 16, 9, 0x6a4a30, 0.14); break;
      case 'use': {
        const p = c.actors.head(e.id, false, this.v);
        if (p) this.puff(SH.STAR, p.x, 1.4, p.z, 6, 0.6, 0xffffff, 0xffd060, 0.25, 0.6, { up: 1.5 });
        break;
      }
      case 'mark': {
        this.mark(DE.AIM, e.x, e.z, 2.4, 0.9, 0.5, 0xffd040, 1, true, 0.1, 4);
        this.mark(DE.AIM, e.x, e.z, 0.9, 0.9, 3, 0xffd040, 0.9, true, 0.6, 1.5);
        this.bolt(e.x, 0, e.z, e.x, 4, e.z, 2.2, 0.16, 0xffc030, 0);
        break;
      }
      case 'obj':
        if (e.o.kind === 'tree' && e.o.st === 0 && e.o.v > 0) { this.chips(e.o.x, 0.65, e.o.z, 5 + e.o.v * 2, 4.5, 0xe0b870, 0.1); this.leaves(e.o.x, 5, e.o.z, 3 + e.o.v * 2, 0.9, 0x8aa694, 0.8); }
        if (e.o.kind === 'thorn' && e.o.st === 2) this.leaves(e.o.x, 0.6, e.o.z, 26, 1.7, 0x5c7a50, 3.2);
        if (e.o.kind === 'brazier' && e.o.st === 1) { this.puff(SH.FLAME, e.o.x, 1, e.o.z, 16, 0.4, 0xffd050, 0xd82000, 0.7, 0.7, { up: 2.5 }); this.sparks(e.o.x, 1.2, e.o.z, 12, 5, 0xffe090, 0xff5a10); }
        break;
      case 'bell': {
        const p = this.head(e.id), vx = p?.x ?? e.x, vz = p?.z ?? e.z, dur = Math.max(0.5, e.t1 - c.now());
        this.keeper.appear(e.x, e.z, e.id, vx, vz, dur);
        this.puff(SH.SMOKE, e.x, 0.3, e.z, 26, 1.1, 0x35605a, 0x07060e, 1.3, 1.6, { up: 1.3, add: false, a: 0.7, delay: 0.4 });
        this.mark(DE.CRACK, e.x, e.z, 1.6, 1.8, dur + 1, 0x05040a, 0.9, false, 1);
        this.mark(DE.RUNE, vx, vz, 1.5, 1.2, dur, 0x58ffb0, 0.8, true, 0.3, -2);
        for (let i = 0; i < Math.floor(dur / 0.45); i++) this.after(0.5 + i * 0.45, () => { this.mark(DE.SHOCK, e.x, e.z, 0.4, 3.2, 0.6, 0xbfffd8, 0.5); this.fire('glow', e.x, e.z, 0x70ffc0, 1.25); });
        break;
      }
      case 'keeper': {
        const dark = () => this.puff(SH.SMOKE, e.x, 1.2, e.z, 16, 1, 0x35605a, 0x07060e, 1.3, 1, { out: 2.5, add: false, a: 0.65 });
        if (e.what === 'ring') for (let i = 0; i < 3; i++) this.after((i * e.dur) / 3, () => this.mark(DE.SHOCK, e.x, e.z, 0.5, 4, 0.5, 0xbfffd8, 0.55));
        else if (e.what === 'hand') { this.grips.add(e.x, e.z, e.dur); this.mark(DE.CRACK, e.x, e.z, 1.4, 1.6, e.dur + 0.8, 0x05040a, 0.9, false, 0.6); }
        else if (e.what === 'split' || e.what === 'burst') dark();
        else if (e.what === 'found') { dark(); this.mark(DE.SHOCK, e.x, e.z, 0.5, 7, 0.6, 0xffd060, 1); this.bolt(e.x, 0, e.z, e.x, 9, e.z, 0.8, 1, 0xffd870, 0); this.fire('castL', e.x, e.z, 0xffd060); }
        else if (e.what === 'bend') this.mark(DE.RUNE, e.x, e.z, 2, 1.2, e.dur, 0xffc040, 0.9, true, 0.3, -2);
        else if (e.what === 'got') { dark(); this.fire('castM', e.x, e.z, 0x50e0a0); }
        else if (e.what === 'turn') this.mark(DE.SHOCK, e.x, e.z, 0.4, 2.6, 0.4, 0xffc040, 0.9);
        else if (e.what === 'call') this.mark(DE.RUNE, e.x, e.z, 1, 3, 0.8, 0x58ffb0, 0.9, true, 0.3, 2);
        break;
      }
      case 'tiger': this.tiger(e, c); break;
      case 'goal': this.fair(e); break;
      case 'fox': if (c.stage.hall) this.den(e, c); else this.fair(e); break;
      case 'taken': this.keeper.leave(); this.shroud(e.x, e.z, true); this.mark(DE.SHOCK, e.x, e.z, 2.6, 0.3, 0.6, 0x50e0a0, 0.9); this.fire('castM', e.x, e.z, 0x50e0a0); break;
      case 'back': {
        const col = e.how === 'late' ? 0x9a90b0 : 0xffe0a0;
        this.shroud(e.x, e.z, false);
        this.bolt(e.x, 0, e.z, e.x, 8, e.z, 0.9, 0.7, e.how === 'late' ? 0x9a90b0 : 0x70ffc0, 0);
        this.mark(DE.SHOCK, e.x, e.z, 0.3, 3, 0.6, col, 1);
        this.puff(SH.STAR, e.x, 0.5, e.z, 18, 0.9, 0xfffbe0, col, 0.34, 1, { up: 2.8, delay: 0.3 });
        this.fire('castM', e.x, e.z, col);
        break;
      }
      case 'cue': {
        const col = CUES[e.n % CUES.length].color;
        CUE.color.value.setHex(col); CUE.ring.value.set(e.x, e.z, 0, 1); this.cueT = 0;
        this.puff(SH.GLOW, e.x, 1.2, e.z, 3, 0.2, 0xffffff, col, 1.6, 0.6);
        this.puff(SH.STAR, e.x, 0.6, e.z, 10, 0.8, 0xffffff, col, 0.3, 1.2, { up: 1.6 });
        break;
      }
      case 'gate': {
        const p = this.head(e.id);
        if (!p) return;
        const [c0, c1] = e.ok ? [0xd8fff0, 0x30e090] : [0xffb0a0, 0xe01830];
        this.mark(DE.SHOCK, p.x, p.z, 0.3, 3, 0.55, c1, 1);
        this.puff(e.ok ? SH.STAR : SH.SMOKE, p.x, 0.8, p.z, 18, 0.9, c0, c1, e.ok ? 0.36 : 0.8, 1, { up: 2, add: e.ok });
        if (e.ok) this.fire('glow', p.x, p.z, c1, 1.75); else this.fire('castM', p.x, p.z, c1);
        break;
      }
      case 'guide': {
        const o = OBJ_AT.get(e.obj), p = this.head(e.id);
        if (!o) return;
        this.bolt(o.x, 0, o.z, o.x, 7, o.z, 2.2, 0.45, 0xffe070, 0);
        this.mark(DE.AIM, o.x, o.z, 2.4, 1.6, 2.4, 0xffd040, 1, true, 0.5, 2);
        if (p) for (let i = 1; i < 10; i++) this.after(i * 0.07, () => this.puff(SH.STAR, p.x + (o.x - p.x) * i / 10, 0.5, p.z + (o.z - p.z) * i / 10, 2, 0.1, 0xfff8d0, 0xffb020, 0.45, 0.9));
        break;
      }
      case 'knock': {
        const o = OBJ_AT.get(e.obj);
        KNOCKS.set(e.obj, 0.55);
        if (!o) return;
        this.puff(SH.SMOKE, o.x, 0.2, o.z, 12, 0.8, 0xb0a088, 0x4a4038, 0.6, 0.9, { out: 1.4, add: false, a: 0.55 });
        this.puff(SH.SMOKE, o.x, 2.6, o.z, 5, 0.5, 0xb0a088, 0x4a4038, 0.4, 0.8, { up: -0.8, add: false, a: 0.5 });
        this.mark(DE.SHOCK, o.x, o.z, 0.5, 1.9, 0.4, 0xd8c8a0, 0.6);
        break;
      }
      case 'crackOpen': {
        const o = OBJ_AT.get(e.obj);
        if (!o) return;
        this.chips(o.x, 1.4, o.z, 30, 7, 0x8a5634, 0.18);
        this.puff(SH.SMOKE, o.x, 1, o.z, 18, 0.9, 0xb0a088, 0x2a2224, 1, 1.3, { out: 2.5, add: false, a: 0.6 });
        this.puff(SH.GLOW, o.x, 1.4, o.z, 3, 0.3, 0xffffff, e.full ? 0xffd060 : 0xb050ff, 2.6, 0.45);
        this.fire('castM', o.x, o.z, e.full ? 0xffd060 : 0xa040ff);
        break;
      }
      case 'snuff': {
        const o = OBJ_AT.get(e.obj);
        if (!o) return;
        this.puff(SH.SMOKE, o.x, 1.4, o.z, 16, 0.6, 0x9a94a8, 0x1a1620, 0.6, 1.8, { up: 1.4, add: false, a: 0.6 });
        this.mark(DE.SHOCK, o.x, o.z, 2.6, 0.3, 0.5, 0xff4060, 0.9);
        this.fire('castS', o.x, o.z, 0xff3050);
        break;
      }
      case 'unmask':
        // lớp da vỡ thành mảnh, xương lộ ra
        this.chips(e.x, 1.4, e.z, 40, 8, 0xd8a078, 0.17); this.chips(e.x, 1, e.z, 16, 6, 0x4a2440, 0.2);
        this.puff(SH.SMOKE, e.x, 1, e.z, 14, 0.6, 0x6a2a50, 0x14060f, 1, 1.1, { out: 2.4, add: false, a: 0.6 });
        this.puff(SH.GLOW, e.x, 1.3, e.z, 2, 0.1, 0xffffff, 0xff3050, 3, 0.35);
        this.mark(DE.SHOCK, e.x, e.z, 0.3, 3, 0.45, 0xff4060, 1); this.fire('castM', e.x, e.z, 0xff3050);
        break;
      case 'puff':
        this.puff(SH.SMOKE, e.x, 1, e.z, 16, 0.5, 0xb890ff, 0x2a1450, 0.9, 1, { out: 1.8, up: 0.8, add: false, a: 0.65 });
        this.puff(SH.STAR, e.x, 1.2, e.z, 8, 0.6, 0xffffff, 0xa060ff, 0.3, 0.6, { up: 1.5 });
        break;
      case 'swap': this.swapStrand(e.a, e.b, 1.3, 0x40d8ff); this.swapStrand(e.b, e.a, 1.3, 0xffa030); break;
      case 'cloth': {
        const p = this.head(e.id);
        if (!p) return;
        const y = p.y - 0.6;
        this.puff(SH.RING, p.x, y, p.z, 1, 0, e.on ? 0x9affc8 : 0xffe0a0, 0x201830, 2.2, 0.4);
        this.puff(SH.SMOKE, p.x, y, p.z, 9, 0.5, 0x1a1424, 0x05030a, 0.6, 0.8, { add: false, a: 0.8, up: e.on ? -0.4 : 1.4 });
        break;
      }
      case 'cross':
        this.bolt(e.x, 0, e.z, e.x, 6, e.z, 0.6, 0.55, 0xa878ff, 0.3);
        this.mark(DE.RUNE, e.x, e.z, 0.4, 2, 0.8, 0x60ffb0, 1, true, 0.4, 3);
        this.puff(SH.GLOW, e.x, 0.3, e.z, 22, 0.8, 0xd0ffe8, 0x8040e0, 0.34, 1, { up: 3.2, delay: 0.2 });
        this.fire('glow', e.x, e.z, 0x8a60ff, 1.5);
        break;
      default: break;
    }
  }

  /** thùng hoá lợn đang ở đâu (`main.ts` biết, fx thì không) */ crateAt: ((obj: number) => V2 | undefined) | null = null;
  beam(pts: V2[] | null, lit: boolean): void { this.beamPts = pts; this.beamLit = lit; }
  tether(key: number, a: THREE.Vector3, b: THREE.Vector3): void {
    let t = this.tethers.get(key);
    if (!t) this.tethers.set(key, (t = { a: new THREE.Vector3(), b: new THREE.Vector3(), live: 0 }));
    t.a.copy(a); t.b.copy(b); t.live = 2;
  }
  aim(o: Parameters<FxApi['aim']>[0]): void { this.aimAt = o; }

  private ribbons(cam: THREE.Camera, dt: number): void {
    const R = this.rib, P = R.path, N = R.points;
    R.begin(cam);
    for (const b of this.bolts) {
      if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) { b.on = false; continue; }
      if (b.forks >= 0) { this.storm(b); continue; }
      const k = 1 - b.t / b.life;
      // đổi hình 10 lần một giây chứ không phải mỗi khung: máy 144 Hz không nháy dày hơn
      const step = b.seed + Math.floor(b.t * 10);
      R.zigzag(b.ax, b.ay, b.az, b.bx, b.by, b.bz, b.jag, step);
      R.add(b.w * (0.4 + 0.6 * k), b.color, k * (b.jag ? 0.75 + hash(step) * 0.25 : 0.7), b.jag ? 1 : 0);
    }
    this.snakes.begin();
    for (const [key, t] of this.tethers) {
      if (--t.live < 0) { this.tethers.delete(key); continue; }
      const { a, b } = t;
      this.snakes.add(a, b, this.t);
      // quầng mảnh phía dưới để vẫn đọc ra là đang hồi máu, dấu cộng trôi dọc thân
      for (let i = 0; i < N; i++) { const u = i / (N - 1); P[i * 3] = a.x + (b.x - a.x) * u; P[i * 3 + 1] = a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * 0.25; P[i * 3 + 2] = a.z + (b.z - a.z) * u; }
      R.add(0.2, 0x30c878, 0.12, 0, true);
      const u = (this.t * 1.6) % 1;
      this.parts.add.push(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * 0.35 + 0.25, a.z + (b.z - a.z) * u, SH.PLUS, 0.32, 0.32, 0.7, 1, 0.75, 1);
    }
    this.snakes.end();
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      if ((l.t += dt) >= l.life) { this.lines.splice(i, 1); continue; }
      for (let n = 0; n < N; n++) { const u = n / (N - 1); P[n * 3] = l.ax + (l.bx - l.ax) * u; P[n * 3 + 1] = 0.12; P[n * 3 + 2] = l.az + (l.bz - l.az) * u; }
      R.add(l.w, l.color, 0.9 * Math.min(1, (l.life - l.t) * 3), 0, true);
    }
    const am = this.aimAt;
    if (am?.line) {
      // đường ngắm chiêu chạy thẳng: hai mép dải và một đầu nhọn
      const { x, z, line } = am, dx = Math.sin(line.yaw), dz = Math.cos(line.yaw), h = line.w / 2, color = am.ok ? AIM_INK.ok : AIM_INK.wait;
      for (const [side, tip] of [[-h, 0], [h, 0], [-h, h], [h, h]]) {
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1), along = tip ? line.l - tip + tip * u : line.l * u, off = tip ? side * (1 - u) : side;
          P[i * 3] = x + dx * along + dz * off; P[i * 3 + 1] = 0.1; P[i * 3 + 2] = z + dz * along - dx * off;
        }
        R.add(0.09, color, am.ok ? 0.8 : 0.55, 0, true);
      }
    }
    const bm = this.beamPts;
    if (bm) for (let s = 0; s + 1 < bm.length; s++) {
      for (let i = 0; i < N; i++) { const u = i / (N - 1); P[i * 3] = bm[s].x + (bm[s + 1].x - bm[s].x) * u; P[i * 3 + 1] = 1.1; P[i * 3 + 2] = bm[s].z + (bm[s + 1].z - bm[s].z) * u; }
      R.add(this.beamLit ? 0.26 : 0.17, this.beamLit ? 0x60ffb0 : 0xffc850, 0.85 + Math.sin(this.t * 14 + s) * 0.1, 0, true);
    }
    for (const p of this.projs) {
      if (!p.on) continue;
      const tail = p.look === 'arrow' || p.look === 'bolt' ? 1.5 : 1.9, len = Math.min(tail, 30);
      for (let i = 0; i < N; i++) { const u = 1 - i / (N - 1); P[i * 3] = p.x - p.dx * len * u; P[i * 3 + 1] = 1.15; P[i * 3 + 2] = p.z - p.dz * len * u; }
      R.add(p.big ? 0.2 : p.silver ? 0.15 : p.look === 'arrow' || p.look === 'bolt' || p.look === 'bone' || p.look === 'note' ? 0.07 : 0.24, p.silver ? 0xe8f4ff : p.big ? 0x60e0d0 : LOOK[p.look], 0.85, 2, true);
    }
    R.end();
  }

  private zoneFx(z: Zone, dt: number, now: number): void {
    // nón ngựa sắp nổ: hiện suốt lúc ngựa còn đứng, đậm dần khi gần hết giờ
    if (z.kind === 'horse' && z.yaw !== undefined && !z.dying) {
      const { r, a } = ODYSSEUS.cone, age = this.t - z.born, k = age / Math.max(0.1, age + z.until - now);
      this.under.push(z.x, 0.04, z.z, r, DE.CONE, 0x8a3008, 0.35 + 0.35 * k, 1, -z.yaw, a / 2);
      this.over.push(z.x, 0.05, z.z, r, DE.CONE, 0xff8a30, 0.2 + 0.4 * k, 1, -z.yaw, a / 2);
    }
    if (z.kind === 'snare' || z.kind === 'horse' || z.kind === 'apple') { this.ctx?.actors.prop(z.kind, z.x, z.z, z.r, this.t - z.born, z.until - now, z.dying, z.fx, z.fz); return; }
    const age = this.t - z.born, fade = z.dying ? Math.max(0, 1 - z.dying / 0.5) : 1, k = Math.min(1, age / 0.25), r = z.r * (0.4 + 0.6 * k), a = fade * k;
    const P = this.parts, seed = (z.x * 0.37 + z.z * 0.71) % 1;
    z.acc += dt * z.r * z.r * fade;
    const every = z.kind === 'fire' ? 0.32 : z.kind === 'rain' || z.kind === 'wine' ? 0.45 : 0.9;
    let n = Math.floor(z.acc / every);
    z.acc -= n * every; n = Math.min(n, 6);
    if (z.kind === 'oil') this.under.push(z.x, 0.035, z.z, r * 1.08, DE.OIL, 0xffffff, a, seed);
    else if (z.kind === 'fire') { this.under.push(z.x, 0.03, z.z, r * 1.1, DE.SCORCH, 0x0a0506, a * 0.8, seed); this.over.push(z.x, 0.05, z.z, r, DE.FIRE, 0xffffff, a * 0.75, seed); }
    else if (z.kind === 'spring') { this.under.push(z.x, 0.045, z.z, r, DE.WATER, 0x1fb8c8, a, seed); this.over.push(z.x, 0.06, z.z, r * 0.75, DE.RUNE, 0x40ffc0, a * 0.3, seed); }
    else if (z.kind === 'nest') { this.under.push(z.x, 0.035, z.z, r * 1.08, DE.OIL, 0xffffff, a * 0.6, seed); this.over.push(z.x, 0.05, z.z, r, DE.RING, 0x80e030, a * 0.55, seed); this.over.push(z.x, 0.045, z.z, r, DE.SCORCH, 0x1c5008, a * 0.7, seed); }
    else if (z.kind === 'wine') { this.under.push(z.x, 0.04, z.z, r, DE.WATER, 0x7a1898, a, seed); this.over.push(z.x, 0.05, z.z, r * 0.98, DE.RING, 0xd070ff, a * 0.5, seed); }
    else if (z.kind === 'frost') this.under.push(z.x, 0.04, z.z, r * 1.05, DE.FROST, 0xbfe8ff, a, seed);
    else { this.over.push(z.x, 0.05, z.z, r, DE.RAIN, 0xffb648, a * 0.9, seed); this.over.push(z.x, 0.055, z.z, r, DE.RING, 0xffc040, a * 0.8, seed); }
    for (let i = 0; i < n; i++) {
      const an = rnd(0, 6.283), d = Math.sqrt(Math.random()) * z.r, x = z.x + Math.cos(an) * d, zz = z.z + Math.sin(an) * d;
      if (z.kind === 'fire') {
        this.puff(SH.FLAME, x, 0.25, zz, 1, 0, 0xffc040, 0xc81000, rnd(0.55, 1), rnd(0.45, 0.75), O0);
        if (Math.random() < 0.3) this.puff(SH.GLOW, x, 0.6, zz, 1, 0, 0xffe090, 0xff4000, 0.12, 1.1, O1);
        if (Math.random() < 0.12) this.puff(SH.SMOKE, x, 1.3, zz, 1, 0, 0x2a1c1c, 0x0c080a, 0.8, 1.4, O2);
      } else if (z.kind === 'wine') this.puff(SH.RING, x, 0.12, zz, 1, 0, 0xf0c0ff, 0x9030c0, rnd(0.16, 0.34), rnd(0.35, 0.6), O5);
      else if (z.kind === 'spring') { const p = P.spec(Math.random() < 0.25 ? SH.PLUS : SH.GLOW, 0xd8fff8, 0x30c8d8); p.x = x; p.y = 0.1; p.z = zz; p.vy = rnd(0.8, 2.2); p.life = rnd(0.6, 1.1); p.s0 = rnd(0.14, 0.26); p.s1 = 0.06; P.emit(); }
      else if (z.kind === 'frost') this.puff(SH.SMOKE, x, 0.9, zz, 1, 0, 0xe8f8ff, 0x80b8e0, 0.8, 1.4, O3);
      else if (z.kind === 'rain' && !z.dying) {
        const b = this.solid.arrows.spawn(x - 1.4, 7, zz - 0.8, 0.36);
        b.vx = 4.2; b.vz = 2.4; b.vy = -20.5; b.aim = true;
        const p = P.spec(SH.SPARK, 0xfff4d0, 0xe8a13c); p.x = x; p.y = 0.15; p.z = zz; p.delay = 0.32; p.vy = 3; p.life = 0.25; p.s0 = 0.12; p.s1 = 0.02; p.tall = 4; p.stretch = true; P.emit();
        this.puff(SH.GLOW, x, 0.15, zz, 1, 0, 0xfff0c0, 0xe8a13c, 0.55, 0.45, O4);
      }
    }
  }

  private sprites(add: Sprites): void {
    for (const p of this.projs) {
      if (!p.on) continue;
      const c = p.silver ? 0xe8f4ff : LOOK[p.look], r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
      // đạn quái có quầng đỏ để phân biệt với đạn phe mình
      if (p.foe) add.push(p.x, 1.15, p.z, SH.GLOW, 1.3, 1.3, 1, 0.08, 0.04, 0.75);
      // nốt nhạc là một hình thật, nhún theo nhịp
      if (p.look === 'note') { add.push(p.x, 1.15, p.z, SH.GLOW, 0.8, 0.8, r, g, b, 0.45); this.ctx?.actors.glyph(p.x, 1.15 + Math.sin(this.t * 14 + p.seed) * 0.14, p.z, 1.25); continue; }
      if (p.look === 'charm') {
        // tia xoắn: ba đốm quay quanh đường bay
        add.push(p.x, 1.15, p.z, SH.GLOW, 0.8, 0.8, r, g, b, 0.9);
        for (let i = 0; i < 9; i++) { const d = i * 0.17, an = this.t * 20 - i * 0.9 + p.seed, w = 0.28; add.push(p.x - p.dx * d + p.dz * Math.cos(an) * w, 1.15 + Math.sin(an) * w, p.z - p.dz * d - p.dx * Math.cos(an) * w, SH.STAR, 0.34 * (1 - i / 11), 0.34 * (1 - i / 11), 1, 0.55, 0.85, 1); }
        continue;
      }
      // gậy Asclepius: đốm xanh vàng kéo hai sợi xoắn ngược pha; tên Atalanta: vệt ngắn màu nghệ
      if (p.look === 'light') for (let i = 1; i <= 8; i++) { const d = i * 0.16, an = this.t * 14 - i * 0.8; for (const k of [0, Math.PI]) { const w = Math.cos(an + k) * 0.24; add.push(p.x - p.dx * d + p.dz * w, 1.15 + Math.sin(an + k) * 0.24, p.z - p.dz * d - p.dx * w, SH.GLOW, 0.24 * (1 - i / 10), 0.24 * (1 - i / 10), k ? 0.5 : 1, 0.95, 0.35, 0.9); } }
      if (p.look === 'arrow' && !p.big && !p.silver) for (let i = 1; i <= 3; i++) add.push(p.x - p.dx * i * 0.22, 1.15, p.z - p.dz * i * 0.22, SH.GLOW, 0.22 - i * 0.04, 0.22 - i * 0.04, 1, 0.65, 0.15, 0.85 - i * 0.2);
      if (p.silver) add.push(p.x, 1.15, p.z, SH.STAR, 0.9, 0.9, 1, 1, 1, 1, this.t * 8);
      if (p.look === 'arrow' || p.look === 'bolt' || p.look === 'bone') add.push(p.x + p.dx * 0.4, 1.15, p.z + p.dz * 0.4, SH.GLOW, 0.42, 0.42, r, g, b, 0.7);
      else {
        const k = 1 + Math.sin(this.t * 30 + p.seed) * 0.12;
        add.push(p.x, 1.15, p.z, SH.GLOW, 1.35 * k, 1.35 * k, r, g, b, 0.95);
        add.push(p.x, 1.15, p.z, SH.GLOW, 0.5, 0.5, 1, 1, 1, 0.9);
        add.push(p.x, 1.15, p.z, p.look === 'ice' ? SH.SHARD : p.look === 'fire' ? SH.FLAME : SH.STAR, 0.55 * k, p.look === 'ice' ? 0.95 : 0.6 * k, r, g, b, 1, p.seed, p.look === 'ice' ? p.dx : 0, 0, p.look === 'ice' ? p.dz : 0);
      }
    }
  }

  update(dt: number, now: number, cam: THREE.PerspectiveCamera, _pixelRatio: number): void {
    this.t += dt;
    const t = this.t;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i].t <= t) { const { fn } = this.later[i]; this.later[i] = this.later[this.later.length - 1]; this.later.pop(); fn(); }
    this.under.time.value = this.over.time.value = t % 1000;
    this.under.begin(); this.over.begin();

    for (const [id, z] of this.zones) {
      if (z.dying) z.dying += dt;
      else if (now > z.until) z.dying = 0.001;
      if (z.dying > 0.5) { this.zones.delete(id); continue; }
      this.zoneFx(z, dt, now);
    }
    for (const m of this.marks) {
      if (!m.on) continue;
      m.t += dt;
      if (m.t >= m.life) { m.on = false; continue; }
      const u = m.t / m.life, grow = m.type === DE.SHOCK || m.type === DE.MIST ? 1 - (1 - u) ** 3 : Math.min(1, m.t / 0.18);
      const alpha = m.a * Math.min(1, (m.life - m.t) / m.fade) * Math.min(1, m.t * 14);
      (m.add ? this.over : this.under).push(m.x, m.add ? 0.055 : 0.02 + m.seed * 0.008, m.z, m.r0 + (m.r1 - m.r0) * grow, m.type, m.color, alpha, m.seed, m.spin * m.t, u);
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      if ((w.t += dt) >= w.dur) { this.waves.splice(i, 1); continue; }
      // đầu sóng đi cùng nhịp với server
      const front = w.r * Math.min(1, w.t / w.reach), fade = Math.min(1, (w.dur - w.t) * 4);
      this.over.push(w.x, 0.065, w.z, Math.max(0.3, front), DE.CONE, w.color, 0.9 * fade, 1, -w.yaw, w.a / 2);
      if (w.song && w.t < w.reach) for (let n = 0; n < 5; n++) { const q = w.yaw + (n / 4 - 0.5) * w.a * 0.85; this.ctx?.actors.glyph(w.x + Math.sin(q) * front, 0.9 + Math.sin(this.t * 12 + n) * 0.2, w.z + Math.cos(q) * front, 1.5); }
    }
    for (let i = this.rims.length - 1; i >= 0; i--) {
      const m = this.rims[i];
      if ((m.t += dt) >= m.life) { this.rims.splice(i, 1); continue; }
      // hình nón mở trọn vòng, chỉ lấy viền (seed âm); viền nằm ở 0,93 bán kính tấm
      this.over.push(m.x, 0.06, m.z, m.r / 0.93, DE.CONE, m.color, m.a * Math.min(1, (m.life - m.t) * 8), -1, 0, 4);
    }
    for (let i = this.dives.length - 1; i >= 0; i--) {
      const p = this.dives[i];
      if (p.t >= p.dur) { this.dives.splice(i, 1); continue; }
      this.under.push(p.at.x, 0.05, p.at.z, 1.1 - p.at.y * 0.2, DE.BLOB, 0x000000, 0.75);
    }
    for (let i = this.auras.length - 1; i >= 0; i--) {
      const u = this.auras[i], h = (u.t += dt) < u.life ? this.head(u.id) : null;
      if (!h) { this.auras.splice(i, 1); continue; }
      this.over.push(h.x, 0.06, h.z, u.r, DE.RING, u.color, 0.9 * Math.min(1, (u.life - u.t) * 3), 0.5);
    }
    this.serpents(dt);
    const am = this.aimAt;
    if (am && !am.line) this.over.push(am.x, 0.08, am.z, am.r, DE.AIM, am.ok ? AIM_INK.ok : AIM_INK.wait, am.ok ? 0.9 : 0.6, 0, am.ok ? t * 0.6 : 0);

    for (const p of this.projs) {
      if (!p.on) continue;
      const step = p.speed * dt;
      p.x += p.dx * step; p.z += p.dz * step; p.left -= step;
      if (p.left <= 0) { p.on = false; continue; }
      if (p.look === 'arrow' || p.look === 'bolt') { const b = this.solid.arrows.spawn(p.x, 1.15, p.z, 1e-4 + dt * 1.5); b.vx = p.dx * 1e-3; b.vz = p.dz * 1e-3; b.aim = true; }
      else if (p.look === 'bone') { const b = this.solid.shards.spawn(p.x, 1.15, p.z, dt * 1.5, 0xf4e8d0); b.rx = t * 18; b.sx = b.sz = 0.12; b.sy = 0.4; }
      if (Math.random() < dt * 40) {
        if (p.look === 'fire') this.puff(SH.FLAME, p.x, 1.1, p.z, 1, 0.12, 0xffb030, 0xc01000, 0.55, 0.35, O5);
        else if (p.look === 'ice') this.puff(SH.SHARD, p.x, 1.15, p.z, 1, 0.2, 0xffffff, 0x60c0ff, 0.2, 0.4, O6);
        else if (p.look === 'shock') this.bolt(p.x, 1.15, p.z, p.x - p.dx + rnd(-0.5, 0.5), 1.15 + rnd(-0.5, 0.5), p.z - p.dz + rnd(-0.5, 0.5), 0.12, 0.05, 0xa87cff, 0.35);
        else if (p.look === 'light') this.puff(SH.PLUS, p.x, 1.15, p.z, 1, 0.15, 0xfff6c0, 0x70e890, 0.18, 0.4);
      }
    }
    this.chariots.update(dt);
    for (const r of this.chariots.list) {
      // tàn lửa rải theo mét đã chạy, không theo khung
      for (; r.on && r.laid < r.front; r.laid += 0.7) {
        const x = r.x + r.dx * r.laid, z = r.z + r.dz * r.laid;
        this.puff(SH.FLAME, x, 0.5, z, 2, 0.9, 0xffc040, 0xd02800, 0.8, 0.5, EMBER);
        this.puff(SH.STAR, x, 1.2, z, 1, 0.8, 0xfff8d0, 0xffb020, 0.3, 0.7, EMBER);
      }
    }

    this.keeper.update(dt, this.follow);
    this.grips.update(dt);
    if (this.keeper.out > 0) {
      const at = this.keeper.at;
      this.smokeAcc += dt;
      if (this.smokeAcc > 0.09) {
        this.smokeAcc = 0;
        this.puff(SH.SMOKE, at.x, 0.15, at.z, 1, 0.9, 0x2a4a44, 0x07060e, 0.8, 1.5, KSMOKE);
        this.puff(SH.GLOW, at.x, 0.3, at.z, 1, 0.8, 0xa0ffd0, 0x20806a, 0.16, 1.4, O5);
      }
    }
    if (this.cueT < 2.4) {
      // ba đợt sóng liền nhau, mỗi đợt lan 0,8 giây
      this.cueT += dt;
      const u = (this.cueT % 0.8) / 0.8;
      CUE.ring.value.z = 0.4 + u * 5; CUE.ring.value.w = this.cueT < 2.4 ? (1 - u) * 0.95 : 0;
    }
    this.ribbons(cam, dt);
    const s = this.solid;
    s.spikes.update(dt); s.shards.update(dt); s.rocks.update(dt); s.arrows.update(dt);
    this.slash.update(dt);
    this.blast.update(dt);
    this.parts.update(dt);
    this.heads.begin(); this.sprites(this.heads); this.heads.end();
    this.tele.update(dt, now, this.follow);
    this.tele.hot(HOT.a, HOT.b, HOT.rad);
    this.under.end(); this.over.end();
  }
  private readonly follow = (id: number, it: { x: number; z: number }): void => {
    const p = this.ctx?.actors.head(id, false, this.v);
    if (p) { it.x = p.x; it.z = p.z; }
  };

  clear(): void { this.logs.length = 0;
    for (const l of [this.marks, this.projs, this.bolts]) for (const x of l) x.on = false;
    this.zones.clear(); this.tethers.clear(); this.later.length = 0; this.beamPts = null; this.aimAt = null;
    this.parts.clear(); this.heads.begin(); this.heads.end(); this.blast.clear(); this.slash.clear(); this.tele.clear(); this.keeper.clear(); this.grips.clear(); this.chariots.clear(); this.snakes.clear(); this.asps.clear(); this.bites.length = this.waves.length = this.lines.length = this.auras.length = this.rims.length = this.dives.length = 0; this.leaps.clear(); CUE.ring.value.w = 0; this.cueT = 9;
    for (const s of Object.values(this.solid)) s.clear();
    this.under.begin(); this.under.end(); this.over.begin(); this.over.end(); this.rib.mesh.geometry.setDrawRange(0, 0);
  }
}
