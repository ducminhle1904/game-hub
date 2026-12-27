// Bốn loài: Gai và quái bay theo ổ, Nấm Con trộm kho, Mẹ Gai tới lúc hâm máy; cộng đợt tấn công vào trại.
// Mọi đòn đều báo trước (st 2) ít nhất 0,5 giây.
import { clamp, wrap } from '@hub/core/math.ts';
import { BODY, BOOM, BOSS, DT, FLY, FOE, LAMP, SHIELD, THIEF } from '../shared/config.ts';
import { CAMP_R } from '../shared/map.ts';
import type { V2, V3 } from '../shared/types.ts';
import type { FoeBody, FoeHost, FoesApi } from './parts.ts';
import type { Player } from './player.ts';

export const GAI = 0, BAY = 1, TROM = 2, ME = 3;
/** quái theo ổ không vào trại */
const KEEP = CAMP_R + 2;
/** số mốc vị trí giữ để bù trễ: hơn 0,35 giây */
const HISTORY = 26;
/** sau một cú khựng, chừng này giây không khựng nữa: bắn liên tục không khoá cứng được quái */
const POISE = 0.9;
/** đêm: Gai đi xa ổ và thấy xa thêm chừng này */
const NIGHT = 0.4;
/** quái đợt tấn công bỏ trại đuổi người trong tầm này */
const NOTICE = 8;
/** đợt tấn công không tiến thêm được chừng này giây thì dời chỗ */
const STUCK = 15;
/** nhìn lại mục tiêu mỗi chừng này giây: tia nhìn là thứ tốn nhất */
const LOOK = 0.2;
/** hạt nổ làm Mẹ Gai choáng */
const DAZE = 1;
const KINDS = [
  { r: FOE.r, h: FOE.h, hp: FOE.hp }, { r: FLY.r, h: FLY.h, hp: FLY.hp }, { r: THIEF.r, h: THIEF.h, hp: THIEF.hp }, { r: BOSS.r, h: BOSS.h, hp: BOSS.hp },
];

export interface Foe extends FoeBody {
  /** ổ, -1 = không thuộc ổ nào */ nest: number;
  /** giây còn lại của trạng thái */ t: number;
  rest: number; poise: number; angry: number; home: boolean; bit: Set<number>;
  wx: number; wz: number; wait: number;
  /** vận tốc bị hạt nổ đẩy */ kx: number; kz: number;
  /** id người đang nhắm, 0 = không */ aim: number; look: number;
  /** đòn đang báo trước: lao, phun, cắn khiên, giậm */ move: 'lunge' | 'spit' | 'bite' | 'slam';
  /** quái bay: phía lượn */ side: number;
  /** đợt tấn công: quãng tới đích ngắn nhất từng đạt, và bao lâu rồi chưa ngắn thêm */ best: number; stuck: number;
  /** Mẹ Gai: giây tới lần giậm kế */ slam: number;
  /** Nấm Con: đang tới kho, đang đứng lấy, đang chạy */ job: 'go' | 'take' | 'run';
  loot: { k: number; n: number } | null;
  hist: { t: number; x: number; y: number; z: number }[];
}

export class Foes implements FoesApi {
  list: Foe[] = [];
  /** mỗi con ở ổ đã gục một mục: ổ nào, bao lâu rồi */
  private gone: { nest: number; t: number }[] = [];
  /** cục nhựa đang bay: con phun có gục thì vẫn rơi */
  private shots: { x: number; z: number; t: number; id: number }[] = [];
  private thiefIn: number = THIEF.every;
  private ids = 1;
  private host: FoeHost;
  constructor(host: FoeHost) { this.host = host; this.reset(); }

  reset(): void {
    this.list = []; this.gone = []; this.shots = []; this.thiefIn = THIEF.every;
    this.host.world.map.nests.forEach((n, i) => { for (let k = 0; k < n.n; k++) this.fromNest(i, k); });
  }
  private make(k: number, x: number, z: number, nest = -1, raid = false): Foe {
    const hp = KINDS[k].hp;
    const f: Foe = { id: this.ids++, k, nest, raid, x, y: 0, z, yaw: this.host.rand() * Math.PI * 2, hp, max: hp, st: 0, t: 0, rest: 0, poise: 0, angry: 0, home: false, bit: new Set(), wx: x, wz: z, wait: 0, kx: 0, kz: 0, aim: 0, look: 0, move: 'lunge', side: this.ids % 2 ? 1 : -1, best: Infinity, stuck: 0, slam: BOSS.slamEvery, job: 'go', loot: null, hist: [] };
    this.host.world.push({ x, z, vx: 0, vz: 0 }, KINDS[k].r, -1e3);
    this.settle(f, Math.hypot(x, z));
    this.list.push(f);
    return f;
  }
  private fromNest(i: number, k: number): void {
    const n = this.host.world.map.nests[i], a = (k / n.n) * Math.PI * 2 + this.host.rand();
    const f = this.make(n.k === 'bay' ? BAY : GAI, n.x + Math.sin(a) * 2.5, n.z + Math.cos(a) * 2.5, i);
    f.wx = n.x; f.wz = n.z;
  }

  /** vị trí của quái vào lúc t */
  past(f: FoeBody, t: number): V3 {
    const h = (f as Foe).hist;
    for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= t + 1e-6) return h[i];
    return h[0] ?? f;
  }
  size(f: FoeBody): { r: number; h: number } { return KINDS[f.k]; }
  get raiders(): number { return this.list.reduce((s, f) => s + (f.raid && f.st !== 5 ? 1 : 0), 0); }

  /** Trúng đòn: khựng, cả ổ nổi giận, Nấm Con đánh rơi đồ. Trả true nếu con này gục. */
  hit(body: FoeBody, dmg: number, by: number): boolean {
    const f = body as Foe;
    if (f.st === 5) return false;
    f.hp -= dmg;
    if (f.nest >= 0) for (const q of this.list) if (q.nest === f.nest && q.st !== 5) { q.angry = by; q.home = false; q.look = 0; }
    if (f.k === TROM) {
      f.job = 'run';
      if (f.loot) { this.host.spill({ x: f.x, z: f.z }, f.loot.k, f.loot.n); f.loot = null; }
      f.wait = 0; f.angry = by;
    }
    if (f.hp <= 0) {
      f.hp = 0; f.st = 5; f.t = 1.5;
      if (f.nest >= 0) this.gone.push({ nest: f.nest, t: 0 });
      return true;
    }
    if (f.k === BAY) f.side = -f.side;
    if (f.k !== ME && f.k !== TROM && f.poise <= 0 && f.st !== 3) { f.st = 4; f.t = FOE.stagger; f.poise = POISE; }
    return false;
  }
  blast(at: V3, r: number, dmg: number, by: number): void {
    for (const f of this.list) {
      if (f.st === 5) continue;
      const s = KINDS[f.k], dx = f.x - at.x, dz = f.z - at.z, d = Math.hypot(dx, dz);
      if (Math.hypot(d, f.y + s.h / 2 - at.y) > r + s.r) continue;
      this.host.ev({ e: 'foeHit', id: f.id, dmg });
      if (this.hit(f, dmg, by)) this.host.ev({ e: 'foeDie', id: f.id });
      else if (f.k === ME) { f.st = 4; f.t = DAZE; }
      else if (d > 1e-4) { f.kx = (dx / d) * BOOM.knock; f.kz = (dz / d) * BOOM.knock; }
    }
  }
  raid(n: number, boss: boolean): void {
    const dirs = [this.host.rand() * Math.PI * 2];
    if (n > 3 && this.host.rand() < 0.5) dirs.push(dirs[0] + Math.PI * (0.6 + this.host.rand() * 0.8));
    const spot = (i: number) => {
      const a = dirs[i % dirs.length] + (this.host.rand() - 0.5) * 0.45, d = 41 + this.host.rand() * 13;
      return { x: Math.sin(a) * d, z: Math.cos(a) * d };
    };
    const flyers = this.host.day >= 3 ? Math.round(n / 3) : 0;
    for (let i = 0; i < n; i++) { const p = spot(i); this.make(i < flyers ? BAY : GAI, p.x, p.z, -1, true); }
    if (boss) {
      const p = spot(0), f = this.make(ME, p.x, p.z, -1, true), mates = this.host.players().filter((q) => !q.bot && !q.awaySince).length;
      f.hp = f.max = BOSS.hp + BOSS.perMate * Math.max(0, mates - 1);
    }
  }

  tick(): void {
    const all = this.host.players(), now = this.host.now;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i];
      if (f.st === 5) { if ((f.t -= DT) <= 0) this.list.splice(i, 1); continue; }
      const was = Math.hypot(f.x, f.z);
      if (f.kx || f.kz) {
        f.x += f.kx * DT; f.z += f.kz * DT; f.kx *= 0.9; f.kz *= 0.9;
        if (Math.hypot(f.kx, f.kz) < 0.3) f.kx = f.kz = 0;
      }
      if (f.k === TROM) { if (this.thief(f)) { this.list.splice(i, 1); continue; } }
      else this.think(f, all);
      this.settle(f, was);
      const h = f.hist.length >= HISTORY ? f.hist.shift()! : { t: 0, x: 0, y: 0, z: 0 };
      h.t = now; h.x = f.x; h.y = f.y; h.z = f.z;
      f.hist.push(h);
    }
    this.land(all);
    this.sneak(all);
    this.respawn(all);
  }
  private respawn(all: Player[]): void {
    for (let i = this.gone.length - 1; i >= 0; i--) {
      const g = this.gone[i], n = this.host.world.map.nests[g.nest];
      g.t += DT;
      if (g.t < FOE.respawn || all.some((p) => !p.awaySince && Math.hypot(p.m.x - n.x, p.m.z - n.z) < FOE.respawnClear)) continue;
      this.gone.splice(i, 1);
      this.fromNest(g.nest, i % n.n);
    }
  }
  /** cục nhựa tới nơi: ai đứng trong splash thì trúng, rồi để lại vũng */
  private land(all: Player[]): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      if ((s.t -= DT) > 1e-9) continue;
      this.shots.splice(i, 1);
      const y = this.host.world.map.height(s.x, s.z);
      for (const p of all) if (p.active && Math.abs(p.m.y - y) < 2 && Math.hypot(p.m.x - s.x, p.m.z - s.z) <= FLY.splash) this.host.hurt(p, FLY.dmg, s.id);
      this.host.pool({ x: s.x, z: s.z });
    }
  }
  /** ban ngày, trời yên: chốc chốc một Nấm Con mọc ở xa */
  private sneak(all: Player[]): void {
    if (this.host.day < THIEF.from || this.host.night > 0 || this.host.storming || this.list.some((f) => f.k === TROM) || (this.thiefIn -= DT) > 0) return;
    for (let k = 0; k < 8; k++) {
      const a = this.host.rand() * Math.PI * 2, d = 55 + this.host.rand() * 15, x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (all.some((p) => Math.hypot(p.m.x - x, p.m.z - z) < 20)) continue;
      this.make(TROM, x, z);
      this.thiefIn = THIEF.every;
      return;
    }
  }
  /** Trả true khi Nấm Con biến mất. */
  private thief(f: Foe): boolean {
    const map = this.host.world.map;
    if (f.job === 'take') {
      f.st = 0;
      if ((f.t -= DT) > 0) return false;
      f.loot = this.host.steal(THIEF.take);
      if (f.loot) this.host.ev({ e: 'steal', k: f.loot.k, n: f.loot.n });
      f.job = 'run';
      return false;
    }
    if (f.job === 'go') {
      if (this.host.night > 0 || this.host.storming) f.job = 'run';
      else if (Math.hypot(f.x - map.store.x, f.z - map.store.z) <= 2) { f.job = 'take'; f.t = 1; }
      else this.walk(f, map.store, THIEF.speed);
      return false;
    }
    const opened = this.host.caches;
    let to: V2 | null = null, near = Infinity;
    for (const [i, c] of map.caches.entries()) {
      const d = Math.hypot(c.x - f.x, c.z - f.z);
      if (!(opened & (1 << i)) && d < near) { near = d; to = c; }
    }
    if (!to) { const r = Math.hypot(f.x, f.z) || 1; to = { x: (f.x / r) * 90, z: (f.z / r) * 90 }; near = Math.hypot(to.x - f.x, to.z - f.z); }
    // kẹt lâu quá thì chui mất
    if (near < 1.5 || (f.wait += DT) > 40) return true;
    this.walk(f, to, f.angry || f.loot ? THIEF.flee : THIEF.speed);
    return false;
  }

  /** tách nhau, ra khỏi đá, tránh đèn, khiên và trại, đặt xuống đất. was: cách tâm trại trước bước này */
  private settle(f: Foe, was: number): void {
    const s = KINDS[f.k];
    for (const q of this.list) {
      // Mẹ Gai không nhường ai
      if (q === f || q.st === 5 || (f.k === ME && q.k !== ME)) continue;
      const dx = f.x - q.x, dz = f.z - q.z, d = Math.hypot(dx, dz), min = s.r + KINDS[q.k].r;
      if (d < min && d > 1e-4) { f.x += (dx / d) * (min - d) * 0.5; f.z += (dz / d) * (min - d) * 0.5; }
    }
    const b = { x: f.x, z: f.z, vx: 0, vz: 0 };
    this.host.world.push(b, s.r, this.host.world.map.height(f.x, f.z));
    if (!f.raid && f.k !== TROM) {
      for (const l of this.host.lamps()) out(b, l.x, l.z, LAMP.r);
      out(b, 0, 0, KEEP);
    } else if (f.raid && this.host.shield > 0 && was >= CAMP_R - 0.01) out(b, 0, 0, CAMP_R);
    f.x = b.x; f.z = b.z; f.y = this.host.world.map.height(f.x, f.z) + (f.k === BAY ? FLY.up : 0);
  }
  private sees(f: Foe, p: Player): boolean {
    const o = { x: f.x, y: f.y + 0.8, z: f.z }, dx = p.m.x - o.x, dy = p.m.y + 1 - o.y, dz = p.m.z - o.z, l = Math.hypot(dx, dy, dz);
    return l < 1e-3 || this.host.world.rayGround(o, { x: dx / l, y: dy / l, z: dz / l }, l) >= l - 0.05;
  }
  /** người đáng đánh nhất: ai đang khiêng đồ nặng trước, rồi tới người gần. Đợt tấn công nhắm người ở gần, hết khiên thì cả người trong trại. */
  private target(f: Foe, all: Player[], sight: number, leash: number): Player | null {
    let best: Player | null = null, score = Infinity;
    for (const p of all) {
      if (!p.active) continue;
      const d = Math.hypot(p.m.x - f.x, p.m.z - f.z), home = Math.hypot(p.m.x, p.m.z);
      if (f.raid) { if (d > (f.k === BAY ? FLY.keep + 4 : NOTICE) && !(this.host.shield <= 0 && home <= KEEP)) continue; }
      else if (home <= KEEP || (f.angry ? d > leash : d > sight || !this.sees(f, p))) continue;
      const s = d - (this.host.carrying(p) ? 1000 : 0);
      if (s < score) { score = s; best = p; }
    }
    return best;
  }
  private walk(f: Foe, to: V2, speed: number): void {
    let dx = to.x - f.x, dz = to.z - f.z;
    const l = Math.hypot(dx, dz), r = KINDS[f.k].r;
    if (l < 0.3) { f.st = 0; return; }
    dx /= l; dz /= l;
    // lách: vật chắn trước mặt thì cộng thêm hướng tiếp tuyến về phía thoáng hơn
    let sx = dx, sz = dz;
    for (const s of this.host.world.near(f.x, f.z)) {
      const ox = s.x - f.x, oz = s.z - f.z, d = Math.hypot(ox, oz), ahead = ox * dx + oz * dz;
      if (ahead <= 0 || ahead > l || d > s.r + r + 1) continue;
      const side = ox * dz - oz * dx > 0 ? -1 : 1, k = 1.4 * clamp(1 - (d - s.r - r), 0, 1);
      sx += dz * side * k; sz -= dx * side * k;
    }
    const n = Math.hypot(sx, sz) || 1;
    f.x += (sx / n) * speed * DT; f.z += (sz / n) * speed * DT;
    f.yaw = wrap(f.yaw + wrap(Math.atan2(sx, sz) - f.yaw) * 0.2);
    f.st = 1;
  }
  private windup(f: Foe, move: Foe['move'], sec: number, at: V2): void {
    f.st = 2; f.t = sec; f.move = move; f.yaw = Math.atan2(at.x - f.x, at.z - f.z);
    if (move === 'slam') this.host.ev({ e: 'slam', id: f.id, r: BOSS.slam, for: sec });
    else this.host.ev({ e: 'foeTele', id: f.id, for: sec });
  }
  /** hết báo trước */
  private strike(f: Foe, all: Player[]): void {
    f.st = 3; f.bit.clear();
    f.t = f.move === 'lunge' ? (f.k === ME ? BOSS.lunge : FOE.lunge) : 0.2;
    if (f.move === 'bite') this.host.biteShield(SHIELD.bite);
    else if (f.move === 'slam') {
      for (const p of all) if (p.active && !p.m.air && Math.hypot(p.m.x - f.x, p.m.z - f.z) <= BOSS.slam) this.host.hurt(p, BOSS.slamDmg, f.id);
    } else if (f.move === 'spit') {
      const p = all.find((q) => q.id === f.aim);
      if (!p) return;
      // điểm rơi khoá ngay lúc phun: chạy đi là né được
      const to = { x: p.m.x, y: this.host.world.map.height(p.m.x, p.m.z), z: p.m.z };
      this.shots.push({ x: to.x, z: to.z, t: FLY.fly, id: f.id });
      this.host.ev({ e: 'spit', id: f.id, from: { x: f.x, y: f.y + FLY.h / 2, z: f.z }, to, for: FLY.fly });
    }
  }
  private lunge(f: Foe, all: Player[]): void {
    const boss = f.k === ME, speed = boss ? BOSS.lungeSpeed : FOE.lungeSpeed, r = KINDS[f.k].r;
    f.x += Math.sin(f.yaw) * speed * DT; f.z += Math.cos(f.yaw) * speed * DT;
    for (const p of all) {
      if (!p.active || f.bit.has(p.id) || Math.abs(p.m.y - f.y) > 1.4 || Math.hypot(p.m.x - f.x, p.m.z - f.z) > r + BODY.r + 0.15) continue;
      // một cú lao chỉ trúng một người
      for (const q of all) f.bit.add(q.id);
      this.host.hurt(p, boss ? BOSS.dmg : FOE.dmg, f.id);
    }
  }
  private think(f: Foe, all: Player[]): void {
    f.poise -= DT;
    if (f.st === 4) { if ((f.t -= DT) <= 0) f.st = 0; return; }
    if (f.st === 2) { if ((f.t -= DT) <= 1e-9) this.strike(f, all); return; }
    if (f.st === 3) {
      if (f.move === 'lunge') this.lunge(f, all);
      if ((f.t -= DT) <= 0) { f.st = 0; f.rest = f.k === ME ? BOSS.rest : f.k === BAY ? FLY.every - FLY.tele : f.move === 'bite' ? FOE.rest * 1.5 : FOE.rest; }
      return;
    }
    if (f.k === ME && (f.slam -= DT) <= 0) {
      f.slam = BOSS.slamEvery;
      this.windup(f, 'slam', BOSS.slamTele, { x: f.x + Math.sin(f.yaw), z: f.z + Math.cos(f.yaw) });
      return;
    }
    // quái bay vừa phun vẫn lượn, chỉ chưa phun tiếp
    const resting = f.rest > 0;
    if (resting) { f.rest -= DT; if (f.k !== BAY) { f.st = 0; return; } }
    if (f.raid) this.assault(f, all, resting);
    else this.roam(f, all, resting);
  }
  private aimed(f: Foe, all: Player[], sight: number, leash: number): Player | null {
    let p = all.find((q) => q.id === f.aim && q.active) ?? null;
    if ((f.look -= DT) <= 0 || (f.aim && !p)) {
      f.look = LOOK;
      p = this.target(f, all, sight, leash);
      f.aim = p?.id ?? 0;
    }
    // người vừa vào trại thì quái ổ bỏ ngay
    return p && !f.raid && Math.hypot(p.m.x, p.m.z) <= KEEP ? null : p;
  }
  /** đánh một người: Gai và Mẹ Gai áp sát rồi lao, quái bay giữ khoảng rồi phun */
  private fight(f: Foe, p: Player, resting: boolean): void {
    const d = Math.hypot(p.m.x - f.x, p.m.z - f.z);
    if (f.k === BAY) {
      if (!resting && d <= FLY.sight && this.sees(f, p)) { this.windup(f, 'spit', FLY.tele, p.m); return; }
      // lượn: vừa giữ khoảng FLY.keep vừa dạt ngang, thỉnh thoảng đổi phía
      if ((f.wait -= DT) <= 0) { f.wait = 0.8 + this.host.rand() * 1.4; f.side = -f.side; }
      const ux = (p.m.x - f.x) / (d || 1), uz = (p.m.z - f.z) / (d || 1), k = clamp((d - FLY.keep) / 2, -1, 1);
      this.walk(f, { x: f.x + (ux * k - uz * f.side * 0.8) * 2, z: f.z + (uz * k + ux * f.side * 0.8) * 2 }, FLY.speed);
      f.yaw = Math.atan2(ux, uz);
    } else if (d <= (f.k === ME ? BOSS.reach : FOE.reach) && this.sees(f, p)) this.windup(f, 'lunge', f.k === ME ? BOSS.tele : FOE.tele, p.m);
    else this.walk(f, p.m, f.k === ME ? BOSS.speed : FOE.speed);
  }
  /** quái ổ: thơ thẩn, đuổi, về ổ khi đi xa hoặc khi bão */
  private roam(f: Foe, all: Player[], resting: boolean): void {
    const nest = this.host.world.map.nests[f.nest], bay = f.k === BAY, speed = bay ? FLY.speed : FOE.speed;
    const bold = bay ? 1 : 1 + NIGHT * this.host.night, leash = FOE.leash * bold;
    const away = Math.hypot(f.x - nest.x, f.z - nest.z);
    if (this.host.storming) { f.angry = f.aim = 0; if (away > 3) this.walk(f, nest, speed); else f.st = 0; return; }
    if (away > leash) { f.home = true; f.angry = 0; }
    if (f.home) {
      f.hp = Math.min(f.max, f.hp + f.max * 0.5 * DT);
      if (away < 3) f.home = false; else { this.walk(f, nest, speed); return; }
    }
    const p = this.aimed(f, all, bay ? FLY.sight : FOE.sight * bold, leash);
    if (p) { this.fight(f, p, resting); return; }
    f.angry = 0;
    if ((f.wait -= DT) <= 0) {
      f.wait = 2 + this.host.rand() * 4;
      const a = this.host.rand() * Math.PI * 2, d = this.host.rand() * 5;
      f.wx = nest.x + Math.sin(a) * d; f.wz = nest.z + Math.cos(a) * d;
    }
    this.walk(f, { x: f.wx, z: f.wz }, FOE.wander);
  }
  /** đợt tấn công: vào trại, gặp người gần thì đánh, còn khiên thì cắn khiên */
  private assault(f: Foe, all: Player[], resting: boolean): void {
    const map = this.host.world.map, p = this.aimed(f, all, 0, 0);
    if (p && !(this.host.shield > 0 && Math.hypot(f.x, f.z) >= CAMP_R - 0.01 && Math.hypot(p.m.x, p.m.z) < CAMP_R - FOE.reach)) {
      this.fight(f, p, resting);
      this.unstick(f, p.m, f.st === 1 && f.k !== BAY);
      return;
    }
    const goal = f.k === ME ? map.pad : map.store, r = Math.hypot(f.x, f.z);
    if (this.host.shield > 0 && r <= CAMP_R + 0.6 && r >= CAMP_R - 0.5) {
      if (!resting) this.windup(f, 'bite', f.k === ME ? BOSS.tele : FOE.tele, map.store);
      else f.st = 0;
      f.best = Infinity; f.stuck = 0;
      return;
    }
    const d = Math.hypot(goal.x - f.x, goal.z - f.z);
    if (d > 3) this.walk(f, goal, f.k === ME ? BOSS.speed : f.k === BAY ? FLY.speed : FOE.speed);
    else f.st = 0;
    this.unstick(f, goal, d > 3);
  }
  /** kẹt sau đá lâu quá thì dời tới chỗ thoáng gần đó, để đợt nào cũng dọn xong được */
  private unstick(f: Foe, to: V2, walking: boolean): void {
    const d = Math.hypot(to.x - f.x, to.z - f.z);
    if (!walking || d < f.best - 1) { f.best = d; f.stuck = 0; return; }
    if ((f.stuck += DT) < STUCK) return;
    const r = KINDS[f.k].r, a = Math.atan2(to.x - f.x, to.z - f.z);
    for (let i = 0; i < 16; i++) {
      // thử thẳng về đích trước, rồi xoè dần hai bên
      const t = a + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.4, x = f.x + Math.sin(t) * 5, z = f.z + Math.cos(t) * 5;
      if (this.host.world.near(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r + 0.3)) continue;
      f.x = x; f.z = z;
      break;
    }
    f.best = Infinity; f.stuck = 0;
  }
}
/** đẩy thân ra ngoài vòng tròn */
function out(b: V2, x: number, z: number, r: number): void {
  const dx = b.x - x, dz = b.z - z, d = Math.hypot(dx, dz);
  if (d < r && d > 1e-4) { b.x = x + (dx / d) * r; b.z = z + (dz / d) * r; }
}
