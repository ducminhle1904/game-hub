// Phòng ghép điện thoại làm tay cầm: một màn hình, tối đa 8 tay cầm. Server chỉ chuyển tin `sig` giữa hai phía (ghép WebRTC và đường dự phòng).
import type { BaseRoomInfo } from '../net/protocol.ts';
import type { GameDef } from './lane.ts';
import { Player } from './player.ts';
import { Room } from './room.ts';
import { int, num } from './validate.ts';

export interface PadRoomInfo extends BaseRoomInfo { /** id của màn hình */ screen: number }
type Sig = { t: 'sig'; to: number; d: unknown };
const MAX_DATA = 16 * 1024;

export class PadRoom extends Room {
  /** Người vào đầu tiên. Không dùng hostId: core tự chuyển chủ phòng khi chủ rớt 10 giây. */ screen = 0;
  constructor(code: string, clock: { now: number }) { super(code, clock, { maxPlayers: 9, awayGrace: 60, awayGraceLobby: 60, resync: 60 }); }
  get running(): boolean { return false; }
  start(): void {}
  stop(): void {}
  abort(): void {}
  protected step(): void {}
  protected applySettings(): void {}
  protected override entering(p: Player): void { if (!this.players.size) this.screen = p.id; }
  /** Màn hình đi hẳn thì phòng giải tán. */
  protected override removed(p: Player): void {
    if (p.id !== this.screen) return;
    for (const q of [...this.players.values()]) { q.out?.(JSON.stringify({ t: 'room', room: null })); this.remove(q.id); }
  }
  /** Chỉ nhận `sig` và đổi hồ sơ: không chat, không mời ra. */
  override handle(p: Player, msg: { t: string }): void {
    if (msg.t === 'profile') return super.handle(p, msg);
    if (msg.t !== 'sig') return;
    const { to, d } = msg as Sig;
    // chỉ màn hình <-> tay cầm
    if (to !== p.id && (p.id === this.screen || to === this.screen)) this.players.get(to)?.out?.(JSON.stringify({ t: 'sig', from: p.id, d }));
  }
  override info(): PadRoomInfo { return { ...super.info(), screen: this.screen }; }
  override save(): unknown { return { host: this.hostId, screen: this.screen }; }
  override restore(v: unknown): void {
    super.restore(v);
    const id = int((v as { screen?: unknown } | null)?.screen, 0, 1e9) ?? 0;
    this.screen = this.players.has(id) ? id : 0;
  }
}

export const padDef: GameDef<Player, PadRoom> = {
  id: 'pad', dt: 1, hidden: true,
  parse: (m) => (m.t === 'sig' && num(m.to) && m.d !== undefined && new TextEncoder().encode(JSON.stringify(m.d)).length <= MAX_DATA
    ? ({ t: 'sig', to: m.to, d: m.d } as Sig) : null),
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock) => new PadRoom(code, clock),
};
