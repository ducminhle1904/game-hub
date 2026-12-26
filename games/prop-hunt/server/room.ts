// Phần phòng riêng của Prop Hunt: cài đặt, bot, trận đấu. Người chơi, chủ phòng, chat, giữ chỗ ở core.
import { newPlayerId } from '@hub/core/server/player.ts';
import { Room as BaseRoom } from '@hub/core/server/room.ts';
import { AWAY_GRACE, AWAY_GRACE_LOBBY, DEFAULTS, MAX_PLAYERS, TICK } from '../shared/config.ts';
import type { ClientMsg, RoomInfo, RoomListing, RoomSettings } from '../shared/types.ts';
import { Game } from './game.ts';
import type { Host, MapProvider } from './game.ts';
import { Player } from './player.ts';
import { sanitizeSettings } from './protocol.ts';
import { BOT_NAMES } from './bots.ts';

export class Room extends BaseRoom<Player> implements Host {
  settings: RoomSettings;
  readonly game: Game;
  private maps: MapProvider;

  constructor(code: string, maps: MapProvider, clock: { now: number }, settings: unknown = {}) {
    super(code, clock, { maxPlayers: MAX_PLAYERS, awayGrace: AWAY_GRACE, awayGraceLobby: AWAY_GRACE_LOBBY, resync: TICK * 2 });
    this.maps = maps;
    const base = { ...DEFAULTS, map: maps.ids.includes(DEFAULTS.map) ? DEFAULTS.map : maps.ids[0] ?? DEFAULTS.map };
    this.settings = sanitizeSettings(settings, base, maps.ids);
    this.game = new Game(this, maps);
  }
  get running(): boolean { return this.game.running; }

  matchOver(): void {
    const all = [...this.players.values()].filter((p) => p.team !== 'spec');
    this.record('match', { map: this.settings.map, mode: this.settings.mode }, all.map((p) => ({
      p, result: { score: p.score, rank: 1 + all.filter((q) => q.score > p.score).length, finds: p.finds, survived: p.survived },
    })));
  }
  save(): unknown { return { ...(super.save() as object), settings: this.settings, playing: this.running }; }
  /** Trận đang đấu không dựng lại được: về sảnh, nối lại thì báo lý do. */
  restore(v: unknown): void {
    super.restore(v);
    const s = (v ?? {}) as { settings?: unknown; playing?: unknown };
    this.applySettings(s.settings ?? {});
    if (s.playing === true) this.interrupted = new Set(this.players.keys());
  }
  private interrupted = new Set<number>();

  protected entering(p: Player): void { p.score = p.kills = p.finds = p.survived = 0; p.ready = false; p.alive = false; p.team = 'spec'; p.queue = []; p.lastQ = 0; p.ack = 0; }
  protected joined(p: Player): void { if (this.running) this.game.addLate(p); }
  protected removed(p: Player): void { this.game.removed(p); }
  resume(p: Player): void {
    if (this.interrupted.delete(p.id)) p.out?.(JSON.stringify({ t: 'error', msg: 'Máy chủ vừa cập nhật nên trận bị dừng, mọi người về sảnh.' }));
    if (this.running) this.game.sendRound(p);
  }
  protected applySettings(settings: unknown): void { this.settings = sanitizeSettings(settings, this.settings, this.maps.ids); }
  private addBot(): void {
    const used = new Set([...this.players.values()].map((p) => p.name));
    const free = BOT_NAMES.filter((n) => !used.has(n));
    const id = newPlayerId(), name = free[Math.floor(Math.random() * free.length)] ?? `Bot ${id}`;
    const p = new Player(id, name, Math.floor(Math.random() * 5), true);
    p.ready = true;
    this.players.set(p.id, p);
  }

  start(): void {
    if (this.running) return;
    this.dropBots();
    const want = Math.min(MAX_PLAYERS, Math.max(2, this.settings.fill));
    while (this.players.size < want) this.addBot();
    try { this.game.start(); } catch (e) {
      console.error('Không dựng được trận:', e);
      this.game.stop(); this.dropBots();
      this.broadcast({ t: 'error', msg: 'Không tải được map' });
    }
  }
  stop(): void { this.game.stop(); this.dropBots(); }
  abort(): void { this.game.stop(); }
  handle(p: Player, m: ClientMsg): void {
    if (m.t === 'in') { if (this.running) this.game.input(p, m.i); }
    else if (m.t === 'act') { if (this.running) this.game.act(p, m.a); }
    else super.handle(p, m);
  }
  info(): RoomInfo {
    const g = this.game, base = super.info();
    return { ...base, players: base.players as RoomInfo['players'], settings: this.settings, phase: g.phase, ends: g.ends, round: g.round, last: g.last };
  }
  listing(): RoomListing {
    return { ...super.listing(), map: this.settings.map, mode: this.settings.mode, phase: this.game.phase };
  }
  protected step(): void {
    const was = this.running;
    this.game.tick();
    if (was && !this.running) this.dropBots();
  }
}
