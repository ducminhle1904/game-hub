// Phòng chờ: mã phòng, chủ phòng, cài đặt, chat, thêm bot.
import { AWAY_GRACE, AWAY_GRACE_LOBBY, DEFAULTS, MAX_PLAYERS, TICK } from '../shared/config.ts';
import type { ClientMsg, RoomInfo, RoomListing, RoomSettings, ServerMsg } from '../shared/types.ts';
import { Game } from './game.ts';
import type { Host, MapProvider } from './game.ts';
import { Player } from './player.ts';
import { cleanText, sanitizeSettings } from './protocol.ts';
import { BOT_NAMES } from './bots.ts';

let nextPlayerId = 1;
export const newPlayerId = () => nextPlayerId++;

export class Room implements Host {
  readonly code: string; readonly clock: { now: number };
  readonly players = new Map<number, Player>();
  settings: RoomSettings;
  hostId = 0;
  readonly game: Game;
  private dirty = true;
  private ticks = 0;
  private maps: MapProvider;

  constructor(code: string, maps: MapProvider, clock: { now: number }, settings: unknown = {}) {
    this.code = code; this.maps = maps; this.clock = clock;
    const base = { ...DEFAULTS, map: maps.ids.includes(DEFAULTS.map) ? DEFAULTS.map : maps.ids[0] ?? DEFAULTS.map };
    this.settings = sanitizeSettings(settings, base, maps.ids);
    this.game = new Game(this, maps);
  }
  get empty(): boolean { return ![...this.players.values()].some((p) => !p.bot); }
  changed(): void { this.dirty = true; }

  join(p: Player): boolean {
    const bots = [...this.players.values()].filter((q) => q.bot);
    if (this.players.size >= MAX_PLAYERS) {
      // Người thật được ưu tiên hơn bot
      if (!bots.length) return false;
      this.remove(bots[bots.length - 1].id);
    }
    p.score = p.kills = p.finds = p.survived = 0; p.ready = false; p.alive = false; p.team = 'spec'; p.queue = []; p.lastQ = 0; p.ack = 0;
    this.players.set(p.id, p);
    if (!this.players.get(this.hostId) || this.players.get(this.hostId)!.bot) this.hostId = p.id;
    this.changed();
    this.broadcastRoom();
    if (this.game.running) this.game.addLate(p);
    return true;
  }
  remove(id: number): void {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this.game.removed(p);
    if (this.hostId === id) this.hostId = (this.online()[0] ?? [...this.players.values()].find((q) => !q.bot))?.id ?? 0;
    this.changed();
  }
  /** người thật đang nối */
  private online(): Player[] { return [...this.players.values()].filter((p) => !p.bot && !p.awaySince); }
  /** xử lý người vắng, rồi tự bắt đầu khi mọi người (từ 2) đã sẵn sàng */
  private presence(): void {
    const now = this.clock.now, grace = this.game.running ? AWAY_GRACE : AWAY_GRACE_LOBBY;
    for (const p of [...this.players.values()]) if (p.awaySince && now - p.awaySince > grace) this.remove(p.id);
    const host = this.players.get(this.hostId), on = this.online();
    if (host?.awaySince && now - host.awaySince > 10 && on.length) { this.hostId = on[0].id; this.changed(); }
    if (!this.game.running && on.length >= 2 && on.every((p) => p.ready)) this.start();
  }
  private addBot(): void {
    const used = new Set([...this.players.values()].map((p) => p.name));
    const free = BOT_NAMES.filter((n) => !used.has(n));
    const name = free[Math.floor(Math.random() * free.length)] ?? `Bot ${nextPlayerId}`;
    const p = new Player(newPlayerId(), name, Math.floor(Math.random() * 5), true);
    p.ready = true;
    this.players.set(p.id, p);
  }
  private dropBots(): void { for (const p of [...this.players.values()]) if (p.bot) this.remove(p.id); }

  start(): void {
    if (this.game.running) return;
    this.dropBots();
    const want = Math.min(MAX_PLAYERS, Math.max(2, this.settings.fill));
    while (this.players.size < want) this.addBot();
    try { this.game.start(); } catch (e) {
      console.error('Không dựng được trận:', e);
      this.game.stop(); this.dropBots();
      this.broadcast({ t: 'error', msg: 'Không tải được map' });
    }
  }
  handle(p: Player, m: ClientMsg): void {
    const host = p.id === this.hostId;
    switch (m.t) {
      case 'profile': p.name = m.name || p.name; p.skin = m.skin; this.changed(); break;
      case 'settings':
        if (host && !this.game.running) { this.settings = sanitizeSettings(m.settings, this.settings, this.maps.ids); this.changed(); }
        break;
      case 'ready': p.ready = m.on; this.changed(); break;
      case 'start': if (host) this.start(); break;
      case 'stop': if (host && this.game.running) { this.game.stop(); this.dropBots(); } break;
      case 'kick': {
        const q = this.players.get(m.id);
        if (!host || !q || q === p) break;
        q.out?.(JSON.stringify({ t: 'room', room: null } satisfies ServerMsg));
        q.out?.(JSON.stringify({ t: 'error', msg: 'Bạn bị mời khỏi phòng' } satisfies ServerMsg));
        this.remove(q.id);
        break;
      }
      case 'chat': {
        const now = this.clock.now;
        p.chats = p.chats.filter((t) => now - t < 5);
        const text = cleanText(m.text, 200);
        if (p.chats.length >= 5 || !text) break;
        p.chats.push(now);
        this.broadcast({ t: 'chat', id: p.id, name: p.name, text });
        break;
      }
      case 'in': if (this.game.running) this.game.input(p, m.i); break;
      case 'act': if (this.game.running) this.game.act(p, m.a); break;
    }
  }
  broadcast(m: ServerMsg): void {
    const s = JSON.stringify(m);
    for (const p of this.players.values()) p.out?.(s);
  }
  info(): RoomInfo {
    const g = this.game;
    return { code: this.code, host: this.hostId, settings: this.settings, players: [...this.players.values()].map((p) => p.info()), phase: g.phase, ends: g.ends, round: g.round, last: g.last };
  }
  listing(): RoomListing {
    return { code: this.code, host: this.players.get(this.hostId)?.name ?? '', map: this.settings.map, mode: this.settings.mode, players: this.players.size, phase: this.game.phase };
  }
  broadcastRoom(): void { this.dirty = false; this.broadcast({ t: 'room', room: this.info() }); }
  tick(): void {
    this.ticks++;
    this.presence();
    const was = this.game.running;
    this.game.tick();
    if (was && !this.game.running) this.dropBots();
    if (this.dirty || (this.game.running && this.ticks % (TICK * 2) === 0)) this.broadcastRoom();
  }
}
