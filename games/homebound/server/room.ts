// Phòng của Đường Về: vào là chơi, không có sảnh chờ. Người chơi, chủ phòng, chat, giữ chỗ ở core.
import { Room as BaseRoom } from '@hub/core/server/room.ts';
import { isObj, num } from '@hub/core/server/validate.ts';
import { AWAY_GRACE, MAX_PLAYERS, TICK, VITALS } from '../shared/config.ts';
import type { ClientMsg } from '../shared/types.ts';
import { Game } from './game.ts';
import type { Player } from './player.ts';

export class Room extends BaseRoom<Player> {
  readonly game: Game;
  /** giờ server lúc mở phòng: client tính trời tối dần theo đây */
  born: number;

  constructor(code: string, clock: { now: number }, seed = Math.floor(Math.random() * 0x7fffffff)) {
    super(code, clock, { maxPlayers: MAX_PLAYERS, awayGrace: AWAY_GRACE, awayGraceLobby: AWAY_GRACE, resync: TICK * 2 });
    this.born = clock.now;
    this.game = new Game(this, seed);
  }
  get running(): boolean { return true; }
  start(): void {}
  stop(): void {}
  /** tick ném lỗi: dựng lại góc trại, người chơi về chỗ xuất phát */
  abort(): void {
    this.game.build(this.game.seed);
    for (const p of this.players.values()) { p.queue = []; p.refill(); this.game.spawn(p); this.game.send(p); }
  }
  protected step(): void { this.game.tick(); }
  protected applySettings(): void {}
  protected entering(p: Player): void {
    p.queue = []; p.last = null; p.lastQ = p.ack = p.held = 0;
    p.refill();
  }
  protected joined(p: Player): void { this.game.spawn(p); this.game.send(p); }
  protected removed(p: Player): void { if (this.game.core.release(p.id)) this.game.ev({ e: 'drop', why: 'let' }); }
  resume(p: Player): void { this.game.send(p); }
  handle(p: Player, m: ClientMsg): void {
    if (m.t === 'in') this.game.input(p, m.i);
    else if (m.t === 'again') this.game.again();
    else super.handle(p, m);
  }
  save(): unknown {
    const c = this.game.core;
    return {
      ...(super.save() as object), seed: this.game.seed, born: this.born, core: { x: c.x, z: c.z, docked: c.docked },
      players: [...this.players.values()].map((p) => ({ id: p.id, x: p.m.x, y: p.m.y, z: p.m.z, yaw: p.m.yaw, hp: p.hp, o2: p.o2, en: p.en, down: p.wake ? p.wake - this.clock.now : 0 })),
    };
  }
  /** Quái sinh lại từ đầu, không ai còn cầm lõi. */
  restore(v: unknown): void {
    super.restore(v);
    const s = isObj(v) ? v : {};
    if (num(s.seed)) this.game.build(s.seed);
    if (num(s.born)) this.born = s.born;
    const c = s.core;
    if (isObj(c) && num(c.x) && num(c.z)) { this.game.core.place(c.x, c.z); this.game.core.docked = c.docked ? 1 : 0; }
    for (const q of this.players.values()) this.game.spawn(q);
    for (const q of Array.isArray(s.players) ? s.players : []) {
      if (!isObj(q) || !num(q.id)) continue;
      const p = this.players.get(q.id);
      if (!p) continue;
      const stat = (x: unknown) => (num(x) ? Math.min(VITALS.max, Math.max(0, x)) : VITALS.max);
      if (num(q.x) && num(q.z)) { this.game.teleport(p, q.x, q.z); if (num(q.y)) p.m.y = q.y; if (num(q.yaw)) p.m.yaw = q.yaw; }
      p.hp = stat(q.hp); p.o2 = stat(q.o2); p.en = stat(q.en);
      if (num(q.down) && q.down > 0) p.wake = this.clock.now + q.down;
    }
  }
}
