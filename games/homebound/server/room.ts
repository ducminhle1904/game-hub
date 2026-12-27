// Phòng của Đường Về: vào là chơi, không có sảnh chờ. Người chơi, chủ phòng, chat, giữ chỗ ở core.
import { newPlayerId } from '@hub/core/server/player.ts';
import { Room as BaseRoom } from '@hub/core/server/room.ts';
import { isObj, num } from '@hub/core/server/validate.ts';
import { AWAY_GRACE, MAX_PLAYERS, TICK, VITALS } from '../shared/config.ts';
import { N_ITEMS } from '../shared/data.ts';
import type { ClientMsg, Setup } from '../shared/types.ts';
import { Game } from './game.ts';
import { Player } from './player.ts';
import { parseSave } from './protocol.ts';

export class Room extends BaseRoom<Player> {
  readonly game: Game;

  constructor(code: string, clock: { now: number }, seed = Math.floor(Math.random() * 0x7fffffff), setup: Setup = {}) {
    super(code, clock, { maxPlayers: MAX_PLAYERS, awayGrace: AWAY_GRACE, awayGraceLobby: AWAY_GRACE, resync: TICK * 2 });
    this.game = new Game(this, seed, setup);
    if (setup.solo) this.join(new Player(newPlayerId(), 'Mít', 3, true));
  }
  get running(): boolean { return true; }
  start(): void {}
  stop(): void {}
  /** tick ném lỗi: dựng lại thế giới từ bản lưu, không mất hành trình */
  abort(): void {
    this.game.restart();
    for (const p of this.players.values()) { p.queue = []; p.refill(); this.game.spawn(p); this.game.send(p); }
  }
  protected step(): void { this.game.tick(); }
  protected applySettings(): void {}
  protected entering(p: Player): void {
    p.queue = []; p.last = null; p.lastQ = p.ack = p.held = 0;
    p.pack.fill(0); p.refill();
  }
  protected joined(p: Player): void { this.game.spawn(p); this.game.send(p); }
  protected removed(p: Player): void { this.game.left(p); }
  resume(p: Player): void { this.game.send(p); }
  handle(p: Player, m: ClientMsg): void {
    const g = this.game;
    if (m.t === 'in') g.input(p, m.i);
    else if (m.t === 'item') g.item(p, m.i, m.yaw, m.pit);
    else if (m.t === 'craft') g.craft(p, m.i);
    else if (m.t === 'toss') g.toss(p, m.k, m.n);
    else if (m.t === 'skip') { if (p.id === this.hostId) g.skip(); }
    else super.handle(p, m);
  }
  save(): unknown {
    return {
      ...(super.save() as object), game: this.game.dump(),
      players: [...this.players.values()].filter((p) => !p.bot).map((p) => ({ id: p.id, x: p.m.x, y: p.m.y, z: p.m.z, yaw: p.m.yaw, hp: p.hp, o2: p.o2, en: p.en, pack: p.pack, down: p.wake ? p.wake - this.clock.now : 0 })),
    };
  }
  /** Quái sinh lại từ đầu, không ai còn cầm gì; màn mở đầu đang dở thì chơi lại. */
  restore(v: unknown): void {
    super.restore(v);
    const s = isObj(v) ? v : {};
    this.game.load(s.game, parseSave);
    for (const q of this.players.values()) this.game.spawn(q);
    for (const q of Array.isArray(s.players) ? s.players : []) {
      if (!isObj(q) || !num(q.id)) continue;
      const p = this.players.get(q.id);
      if (!p) continue;
      const stat = (x: unknown) => (num(x) ? Math.min(VITALS.max, Math.max(0, x)) : VITALS.max);
      if (num(q.x) && num(q.z)) { this.game.teleport(p, q.x, q.z); if (num(q.y)) p.m.y = q.y; if (num(q.yaw)) p.m.yaw = q.yaw; }
      p.hp = stat(q.hp); p.o2 = stat(q.o2); p.en = stat(q.en);
      const pack = Array.isArray(q.pack) ? q.pack : [];
      p.pack = Array.from({ length: N_ITEMS }, (_, k) => { const n: unknown = pack[k]; return num(n) ? Math.max(0, Math.floor(n)) : 0; });
      if (num(q.down) && q.down > 0) p.wake = this.clock.now + q.down;
    }
  }
}
