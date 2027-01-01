// Vào phòng thì khoá cửa; phòng giao tranh thả quái theo đợt; sạch thì mở. Cầu thang mở khi mọi phòng đã xong.
import { ENEMIES, LEVEL, MAX_FOES, MOVE, SCALE } from '../shared/config.ts';
import type { EnemyKind, FloorRoom, V2 } from '../shared/types.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import type { Part, Sim } from './sim.ts';

const ENTER_WAIT = 4, INSET = 1.2;

export const inside = (r: FloorRoom, p: V2, pad = 0) => p.x >= r.x0 + pad && p.x <= r.x1 - pad && p.z >= r.z0 + pad && p.z <= r.z1 - pad;

/** Quái của một đợt theo cỡ nhóm và mức khó. Đợt viết cho 1 người ở mức Vừa. */
export function waveList(wave: Partial<Record<EnemyKind, number>>, size: number, level: 0 | 1 | 2): EnemyKind[] {
  return (Object.entries(wave) as [EnemyKind, number][]).flatMap(([kind, c]) => {
    // quái đặc biệt tăng ít theo số người, không theo độ đông của mức khó; bóng dài mỗi đợt một con
    const n = Math.max(1, Math.round(c * (ENEMIES[kind].few ? SCALE.few[size - 1] * (level === 0 ? SCALE.easyFew : 1) : LEVEL.count[level][size - 1])));
    return Array<EnemyKind>(kind === 'brute' ? Math.min(n, SCALE.brutes[size - 1]) : kind === 'longarm' ? 1 : n).fill(kind);
  });
}

/** Nhịp đợt do bộ phận của tầng giữ: đợt thứ n (từ 0) đã tới lúc chưa, thả một con, và sạch quái rồi thì phòng đã xong hẳn chưa. */
export interface Pace { due(n: number): boolean; put(kind: EnemyKind, r: FloorRoom): void; done(): boolean }

export class Encounters implements Part {
  private first = new Map<number, number>();
  private wave = -1; private size = 0; private queue: EnemyKind[] = [];
  /** giờ được thả đợt sau, 0 = chưa tới lúc chờ */ private restAt = 0;
  private s: Sim; private foes: Foes;
  /** loài có chỗ hiện riêng (Cá Xương trong rãnh) */ readonly home: Partial<Record<EnemyKind, (r: FloorRoom) => V2>> = {};
  /** phòng có nhịp riêng (bè): theo id phòng */ readonly pace = new Map<number, Pace>();
  /** luật của tầng bảo khoan vào phòng này dù đã đủ người */ hold?: (r: FloorRoom) => boolean;
  /** luật của tầng chọn chỗ hiện cho mọi loài; null = chọn như thường */ place?: (r: FloorRoom) => V2 | null;
  private started: (r: FloorRoom) => void;
  /** số chỗ phải chừa cho trò đang chờ thả quái */
  private owed: () => number;
  constructor(s: Sim, foes: Foes, started: (r: FloorRoom) => void, owed: () => number = () => 0) { this.s = s; this.foes = foes; this.started = started; this.owed = owed; }

  tick(): void {
    const s = this.s, r = s.active;
    if (r) {
      for (const p of s.all()) if (!inside(r, p.m, -0.3)) this.pull(p, r);
      if (r.waves) this.waves(r);
      return;
    }
    let open = true;
    for (const room of s.floor.rooms) {
      if ((room.kind !== 'fight' && room.kind !== 'puzzle' && room.kind !== 'boss') || s.done.has(room.id)) continue;
      open = false;
      const up = s.alive(), inn = up.filter((p) => inside(room, p.m, INSET));
      if (!inn.length) { this.first.delete(room.id); continue; }
      if (!this.first.has(room.id)) this.first.set(room.id, s.now);
      if (inn.length !== up.length && s.now - this.first.get(room.id)! < ENTER_WAIT) continue;
      if (!this.hold?.(room)) return this.begin(room, inn[0]);
      this.first.set(room.id, s.now);
    }
    if (open) for (const o of s.floor.objs) if (o.kind === 'stairs' && s.obj(o.id).st === 0) s.setObj(s.obj(o.id), 1);
  }

  private begin(r: FloorRoom, lead: Player): void {
    const s = this.s;
    s.active = r; this.wave = -1; this.queue = []; this.size = 0; this.restAt = 0;
    for (const id of r.doors) s.setObj(s.obj(id), 1);
    for (const p of s.all()) if (p !== lead && !inside(r, p.m, INSET)) this.pull(p, r, lead);
    s.ev({ k: 'room', id: r.id, what: 'enter', n: 0 });
    this.started(r);
  }
  /** Đưa người còn ngoài vào cạnh đồng đội đang ở trong. */
  private pull(p: Player, r: FloorRoom, lead?: Player): void {
    const mate = lead ?? this.s.all().find((q) => q !== p && inside(r, q.m));
    const at = mate ? mate.m : { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    let x = at.x, z = at.z;
    for (let k = 0; k < 8; k++) {
      const tx = at.x + Math.sin(k * 0.8 + p.id) * 1.1, tz = at.z + Math.cos(k * 0.8 + p.id) * 1.1;
      if (inside(r, { x: tx, z: tz }, MOVE.radius) && this.s.world.free(tx, tz, MOVE.radius)) { x = tx; z = tz; break; }
    }
    p.m.x = x; p.m.z = z; p.m.vx = p.m.vz = p.m.kx = p.m.kz = p.m.dash = 0;
  }
  /** Chỗ hiện quái: ưu tiên xa người. */
  spot(r: FloorRoom): V2 {
    const s = this.s, up = s.alive();
    const list = r.spots?.length ? r.spots : [{ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }];
    const far = list.filter((a) => up.every((p) => Math.hypot(p.m.x - a.x, p.m.z - a.z) > 6));
    const from = far.length ? far : list, a = from[Math.floor(s.rand() * from.length)];
    const x = a.x + s.rand() - 0.5, z = a.z + s.rand() - 0.5;
    return s.world.free(x, z, 0.6) ? { x, z } : a;
  }
  private waves(r: FloorRoom): void {
    const s = this.s, waves = r.waves!, pace = this.pace.get(r.id);
    let n = 0;
    for (const f of s.foes.values()) if (!f.dead && f.room === r.id) n++;
    // mức Dễ luôn giữ nhịp thường để không bị dồn đông
    const rush = (s.level > 0 && r.early?.[s.level - 1]) || 0.25;
    const due = !this.queue.length && this.wave < waves.length - 1 && (this.wave < 0 || n < this.size * rush) && (pace?.due(this.wave + 1) ?? true);
    if (due && !this.restAt) this.restAt = s.now + (this.wave < 0 ? 0 : LEVEL.rest[s.level]);
    if (due && s.now >= this.restAt) {
      this.restAt = 0; this.wave++;
      this.queue = waveList(waves[this.wave], s.size, s.level);
      this.size = this.queue.length;
      s.ev({ k: 'room', id: r.id, what: 'wave', n: this.wave + 1 });
    }
    while (this.queue.length && n < LEVEL.alive[s.level][s.size - 1] && s.foes.size + this.owed() < MAX_FOES) {
      const kind = this.queue.shift()!;
      if (pace) pace.put(kind, r);
      else { const a = this.home[kind]?.(r) ?? this.place?.(r) ?? this.spot(r); this.foes.spawn(kind, a.x, a.z, r.id); }
      n++;
    }
    if (!n && !this.queue.length && this.wave >= waves.length - 1 && (pace?.done() ?? true)) s.clear(r, 'clear');
  }

  reset(r: FloorRoom): void {
    this.foes.clearRoom(r.id);
    this.first.clear(); this.queue = []; this.wave = -1; this.restAt = 0;
    for (const id of r.doors) this.s.setObj(this.s.obj(id), 0);
  }
}
