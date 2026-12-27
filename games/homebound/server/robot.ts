// Mít, robot đi cùng người chơi một mình: tạo input như người, không giành việc của chủ.
import { wrap } from '@hub/core/math.ts';
import { BODY, CORE, DOWN, GUN, MOVE, REACH, SHIP } from '../shared/config.ts';
import { DOORS, POD, ROOMS } from '../shared/ship.ts';
import type { ShipMap } from '../shared/ship.ts';
import { BTN } from '../shared/types.ts';
import type { Input, ShipState, SnapLoad, V2 } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import type { FoeBody, FoesApi, Host, RobotApi } from './parts.ts';
import type { Player } from './player.ts';

/** những thứ robot cần thấy mà Host không có */
export interface RobotView {
  /** null khi đang ở trong tàu */ foes(): FoesApi | null;
  loads(): readonly SnapLoad[]; ship(): ShipState | null;
  /** CampState.launch và seats */ launch(): number; seats(): readonly number[];
}
/** đi theo: xa hơn `far` thì bước tới, gần hơn `tight` thì tránh ra */
const FAR = 2.8, TIGHT = 1.6;
/** quái trong tầm này thì bắn; bắn thưa gấp đôi người nên sát thương bằng nửa */
const SIGHT = 14, CADENCE = GUN.every * 2;
/** xa quá, hoặc kẹt chừng này giây, thì dịch về sau lưng chủ */
const LOST = 25, JAMMED = 3;
const ROOM_IDS = ['bridge', 'lab', 'cargo', 'engine', 'bay'] as const;

const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
type Room = keyof typeof ROOMS;
const roomOf = (p: V2): Room => (Object.keys(ROOMS) as Room[]).find((k) => { const [x0, x1, z0, z1] = ROOMS[k]; return p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1; }) ?? 'hall';
/** trong tàu: khác phòng thì đi qua cửa (mọi phòng đều mở ra hành lang) */
export function viaDoors(from: V2, to: V2): V2 {
  const a = roomOf(from), b = roomOf(to);
  if (a === b) return to;
  const d = DOORS[ROOM_IDS.indexOf((a === 'hall' ? b : a) as (typeof ROOM_IDS)[number])];
  const [x0, x1, z0, z1] = ROOMS[a === 'hall' ? b : a];
  // phía của phòng so với cửa
  const room = d.along === 'x' ? Math.sign((z0 + z1) / 2 - d.z) : Math.sign((x0 + x1) / 2 - d.x), side = a === 'hall' ? -room : room;
  const lined = Math.abs(d.along === 'x' ? from.x - d.x : from.z - d.z) < 0.6, k = lined ? -side : side;
  return d.along === 'x' ? { x: d.x, z: d.z + k } : { x: d.x + k, z: d.z };
}

export class Robot implements RobotApi {
  private host: Host;
  private view: RobotView;
  private q = 0;
  private fired = -9;
  private jam = 0;
  private side = 1;
  private lx = 0;
  private lz = 0;
  private walking = false;
  constructor(host: Host, view: RobotView) { this.host = host; this.view = view; }

  think(p: Player): Input {
    const m = p.m, now = this.host.now;
    this.q = Math.max(this.q, p.lastQ) + 1;
    const i: Input = { q: this.q, b: 0, mx: 0, mz: 0, yaw: m.yaw, pit: 0, v: now - 0.1 };
    const owner = this.host.players().find((q) => q !== p && !q.bot && !q.awaySince);
    if (p.down || !owner) { this.walking = false; return i; }
    const moved = Math.hypot(m.x - this.lx, m.z - this.lz);
    this.jam = this.walking && moved < 0.008 ? this.jam + 1 / 60 : Math.max(0, this.jam - 1 / 30);
    this.lx = m.x; this.lz = m.z;
    if (this.catchUp(p, owner)) return i;

    const ship = this.view.ship();
    const go = (to: V2, stop = 0.3) => {
      if (ship) { const via = viaDoors(m, to); if (via !== to) { to = via; stop = 0.1; } }
      const d = dist(m, to);
      if (d <= stop) return;
      i.mx = (to.x - m.x) / d; i.mz = (to.z - m.z) / d;
      if (d > 6 || Math.hypot(owner.m.vx, owner.m.vz) > MOVE.walk + 0.3 && d > 1) i.b |= BTN.RUN;
    };
    /** bấm E một cái: nhả ra rồi mới bấm lại được */
    const tap = () => { if (!(p.held & BTN.USE)) i.b |= BTN.USE; };

    const load = this.view.loads().find((l) => !l.docked && (l.a === owner.id || l.b === owner.id));
    const mine = this.view.loads().find((l) => l.a === p.id || l.b === p.id);
    if (mine && mine !== load) tap();
    else if (owner.down) {
      if (dist(m, owner.m) > DOWN.range - 0.4) go(owner.m); else i.b |= BTN.USE;
    } else if (mine) this.carry(i, p, owner);
    else if (load && !load.b) {
      if (dist(m, load) <= CORE.grab - 0.2) tap(); else go(load);
    } else if (this.view.launch() === 2) {
      const map = this.host.world.map, at = map.pad;
      if (!this.view.seats().includes(p.id)) { if (dist(m, at) <= map.sites.frame.rad + REACH - 0.3) tap(); else go(at); }
    } else if (!ship || !this.tend(i, p, owner, ship, go, tap)) this.follow(i, p, owner, go);

    this.shoot(i, p, !!mine);
    // kẹt: lách ngang và thử nhảy
    if ((i.mx || i.mz) && this.jam > 0.5) {
      if (this.jam % 1.2 < 0.02) this.side = -this.side;
      const a = Math.atan2(i.mx, i.mz) + (this.side * Math.PI) / 2.5;
      i.mx = Math.sin(a); i.mz = Math.cos(a); i.b |= BTN.JUMP;
    }
    const l = Math.hypot(i.mx, i.mz);
    if (l > 1) { i.mx /= l; i.mz /= l; }
    this.walking = l > 0.2;
    return i;
  }
  /** xa hoặc kẹt, mà chủ đang không nhìn: hiện lại sau lưng chủ */
  private catchUp(p: Player, owner: Player): boolean {
    const d = dist(p.m, owner.m);
    if (d <= LOST && !(this.jam > JAMMED && d > 4)) return false;
    const yaw = owner.last?.yaw ?? owner.m.yaw, seen = (a: V2) => Math.abs(wrap(Math.atan2(a.x - owner.m.x, a.z - owner.m.z) - yaw)) < 1.75;
    const at = { x: owner.m.x - Math.sin(yaw) * 2.5, z: owner.m.z - Math.cos(yaw) * 2.5, vx: 0, vz: 0 };
    if (seen(p.m)) return false;
    this.host.world.push(at, BODY.r, this.host.world.map.height(at.x, at.z));
    if (seen(at) || (this.view.ship() && roomOf(at) !== roomOf(owner.m))) { at.x = owner.m.x; at.z = owner.m.z; }
    p.m = newMove(at); p.m.y = this.host.world.map.height(at.x, at.z);
    this.jam = 0; this.walking = false;
    return true;
  }
  /** đầu kia của món nặng: đi cùng nhịp với chủ, giữ đúng khoảng cách */
  private carry(i: Input, p: Player, owner: Player): void {
    const d = dist(p.m, owner.m) || 1, k = (d - CORE.rest) * 1.2, speed = MOVE.walk * CORE.duo;
    i.mx = owner.m.vx / speed + ((owner.m.x - p.m.x) / d) * k;
    i.mz = owner.m.vz / speed + ((owner.m.z - p.m.z) / d) * k;
    if (Math.hypot(owner.m.vx, owner.m.vz) > speed + 0.3) i.b |= BTN.RUN;
  }
  /** việc trong tàu: ôm thùng về khoang, dập lửa gần nhất, gom thùng. Trả false nếu không có việc. */
  private tend(i: Input, p: Player, owner: Player, ship: ShipState, go: (to: V2, stop?: number) => void, tap: () => void): boolean {
    const map = this.host.world.map as ShipMap, m = p.m;
    if (ship.crates.some((c) => c.by === p.id)) { go(POD, 0); return true; }
    // sắp nổ: theo chủ hoặc vào khoang
    if (ship.until - this.host.now < 20) { if (roomOf(owner.m) !== 'bay') { go(POD, 1.5); return true; } return false; }
    /** chủ đang đứng đó làm thì để chủ */
    const taken = (a: V2) => dist(owner.m, a) < 2.5;
    const nearest = <T extends V2>(list: T[]) => list.filter((a) => !taken(a)).sort((a, b) => dist(m, a) - dist(m, b))[0] as T | undefined;
    const fire = nearest(ship.fires.map((f) => ({ ...map.fires[f.i] })));
    if (fire && dist(m, fire) < 12) {
      // đứng ngoài tầm bỏng mà vẫn với tới
      if (dist(m, fire) <= SHIP.burn + 0.5 && roomOf(m) === roomOf(fire)) { i.b |= BTN.USE; i.yaw = Math.atan2(fire.x - m.x, fire.z - m.z); }
      else go(fire, SHIP.burn + 0.35);
      return true;
    }
    const crate = nearest(ship.crates.filter((c) => c.by === 0));
    if (!crate) return false;
    if (dist(m, crate) <= REACH && roomOf(m) === roomOf(crate)) tap(); else go(crate, 1);
    return true;
  }
  /** đi theo cách 2 tới 3 m, không đứng chắn đường */
  private follow(i: Input, p: Player, owner: Player, go: (to: V2, stop?: number) => void): void {
    const d = dist(p.m, owner.m);
    if (d > FAR) { go(owner.m, FAR - 0.4); return; }
    const v = Math.hypot(owner.m.vx, owner.m.vz), dx = p.m.x - owner.m.x, dz = p.m.z - owner.m.z;
    const ahead = v > 0.5 && (dx * owner.m.vx + dz * owner.m.vz) / (v * (d || 1)) > 0.6;
    if (ahead) {
      // chủ đi thẳng vào mình: né ngang
      const s = dx * owner.m.vz - dz * owner.m.vx > 0 ? 1 : -1;
      i.mx = (s * owner.m.vz) / v; i.mz = (-s * owner.m.vx) / v;
    } else if (d < TIGHT) { i.mx = dx / (d || 1); i.mz = dz / (d || 1); }
  }
  private shoot(i: Input, p: Player, carrying: boolean): void {
    const foes = this.view.foes(), now = this.host.now;
    if (!foes || carrying || i.b & BTN.USE || now - this.fired < CADENCE - 1e-6 || p.en < GUN.cost) return;
    const from = { x: p.m.x, y: p.m.y + BODY.muzzle, z: p.m.z };
    let best: FoeBody | null = null, near = SIGHT;
    for (const f of foes.list) {
      const d = dist(f, p.m);
      if (f.st === 5 || d >= near) continue;
      const dx = f.x - from.x, dy = f.y + foes.size(f).h / 2 - from.y, dz = f.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
      if (this.host.world.rayGround(from, { x: dx / l, y: dy / l, z: dz / l }, l) < l - foes.size(f).r) continue;
      best = f; near = d;
    }
    if (!best) return;
    const at = foes.past(best, i.v);
    i.yaw = Math.atan2(at.x - from.x, at.z - from.z);
    i.pit = Math.atan2(at.y + foes.size(best).h / 2 - from.y, Math.hypot(at.x - from.x, at.z - from.z));
    i.b |= BTN.FIRE;
    this.fired = now;
  }
}
