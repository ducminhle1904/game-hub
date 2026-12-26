// Phòng chờ: người chơi, chủ phòng, sẵn sàng, mời ra, chat, giữ chỗ khi rớt mạng. Luật chơi nằm ở lớp con.
import type { BaseRoomInfo, BaseRoomListing, CommonClientMsg, CommonServerMsg } from '../net/protocol.ts';
import type { Player } from './player.ts';
import { cleanText } from './validate.ts';

export interface RoomRules {
  maxPlayers: number;
  /** giây giữ chỗ người rớt mạng: giữa trận / ở sảnh */ awayGrace: number; awayGraceLobby: number;
  /** số tick giữa hai lần gửi lại thông tin phòng khi đang trong trận */ resync: number;
}

/** Một mục lịch sử: chỉ gồm người có tài khoản. */
export interface MatchRecord { kind: string; info: object; players: { uid: string; name: string; result: object }[] }

export abstract class Room<P extends Player = Player> {
  readonly code: string; readonly clock: { now: number };
  readonly players = new Map<number, P>();
  hostId = 0;
  private dirty = true;
  private ticks = 0;
  private rules: RoomRules;
  onRecord?: (r: MatchRecord) => void;

  constructor(code: string, clock: { now: number }, rules: RoomRules) { this.code = code; this.clock = clock; this.rules = rules; }

  /** đang trong trận */ abstract get running(): boolean;
  abstract start(): void;
  /** chủ phòng dừng trận */ abstract stop(): void;
  /** tick ném lỗi: bỏ trận để phòng còn dùng được */ abstract abort(): void;
  /** một bước mô phỏng của game */ protected abstract step(): void;
  protected abstract applySettings(settings: unknown): void;
  /** đặt lại trạng thái người vừa vào phòng */ protected entering(_p: P): void {}
  protected joined(_p: P): void {}
  protected removed(_p: P): void {}
  /** gửi lại trận đang chơi cho người vừa nối lại */ resume(_p: P): void {}

  protected record(kind: string, info: object, list: { p: P; result: object }[]): void {
    const players = list.flatMap(({ p, result }) => (p.uid ? [{ uid: p.uid, name: p.name, result }] : []));
    if (players.length) this.onRecord?.({ kind, info, players });
  }
  /** Phần cần sống qua lần khởi động lại; người chơi do lane lưu. */
  save(): unknown { return { host: this.hostId }; }
  restore(v: unknown): void {
    const host = (v as { host?: unknown } | null)?.host;
    this.hostId = typeof host === 'number' && this.players.has(host) ? host : [...this.players.keys()][0] ?? 0;
  }

  get empty(): boolean { return ![...this.players.values()].some((p) => !p.bot); }
  changed(): void { this.dirty = true; }

  join(p: P): boolean {
    const bots = [...this.players.values()].filter((q) => q.bot);
    if (this.players.size >= this.rules.maxPlayers) {
      // Người thật được ưu tiên hơn bot
      if (!bots.length) return false;
      this.remove(bots[bots.length - 1].id);
    }
    this.entering(p);
    this.players.set(p.id, p);
    if (!this.players.get(this.hostId) || this.players.get(this.hostId)!.bot) this.hostId = p.id;
    this.changed();
    this.broadcastRoom();
    this.joined(p);
    return true;
  }
  remove(id: number): void {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    this.removed(p);
    if (this.hostId === id) this.hostId = (this.online()[0] ?? [...this.players.values()].find((q) => !q.bot))?.id ?? 0;
    this.changed();
  }
  protected dropBots(): void { for (const p of [...this.players.values()]) if (p.bot) this.remove(p.id); }
  /** người thật đang nối */
  private online(): P[] { return [...this.players.values()].filter((p) => !p.bot && !p.awaySince); }
  /** xử lý người vắng, rồi tự bắt đầu khi mọi người (từ 2) đã sẵn sàng */
  private presence(): void {
    const now = this.clock.now, grace = this.running ? this.rules.awayGrace : this.rules.awayGraceLobby;
    for (const p of [...this.players.values()]) if (p.awaySince && now - p.awaySince > grace) this.remove(p.id);
    const host = this.players.get(this.hostId), on = this.online();
    if (host?.awaySince && now - host.awaySince > 10 && on.length) { this.hostId = on[0].id; this.changed(); }
    if (!this.running && on.length >= 2 && on.every((p) => p.ready)) this.start();
  }
  /** Tin trong phòng. Lớp con xử lý tin riêng rồi đưa phần còn lại xuống đây. */
  handle(p: P, msg: { t: string }): void {
    const m = msg as CommonClientMsg, host = p.id === this.hostId;
    switch (m.t) {
      case 'profile': p.name = m.name || p.name; p.skin = m.skin; this.changed(); break;
      case 'settings':
        if (host && !this.running) { this.applySettings(m.settings); this.changed(); }
        break;
      case 'ready': p.ready = m.on; this.changed(); break;
      case 'start': if (host) this.start(); break;
      case 'stop': if (host && this.running) this.stop(); break;
      case 'kick': {
        const q = this.players.get(m.id);
        if (!host || !q || q === p) break;
        q.out?.(JSON.stringify({ t: 'room', room: null } satisfies CommonServerMsg));
        q.out?.(JSON.stringify({ t: 'error', msg: 'Bạn bị mời khỏi phòng' } satisfies CommonServerMsg));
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
    }
  }
  broadcast(m: object): void {
    const s = JSON.stringify(m);
    for (const p of this.players.values()) p.out?.(s);
  }
  info(): BaseRoomInfo { return { code: this.code, host: this.hostId, players: [...this.players.values()].map((p) => p.info()) }; }
  listing(): BaseRoomListing { return { code: this.code, host: this.players.get(this.hostId)?.name ?? '', players: this.players.size }; }
  broadcastRoom(): void { this.dirty = false; this.broadcast({ t: 'room', room: this.info() } as CommonServerMsg); }
  tick(): void {
    this.ticks++;
    this.presence();
    this.step();
    if (this.dirty || (this.running && this.ticks % this.rules.resync === 0)) this.broadcastRoom();
  }
}
