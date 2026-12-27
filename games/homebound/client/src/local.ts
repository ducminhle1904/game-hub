// Chơi một mình: chạy đúng lane của server ngay trong trang. Giao diện như Net của core.
import { lane } from '@hub/core/server/lane.ts';
import type { Lane, Link } from '@hub/core/server/lane.ts';
import { homebound } from '../../server/def.ts';
import { Room } from '../../server/room.ts';
import type { ClientMsg, ServerMsg } from '../../shared/types.ts';

export class LocalNet {
  readonly token = 'solo-'.padEnd(20, '0'); readonly ping = 0;
  onMsg: (m: ServerMsg) => void = () => {}; onState: (up: boolean) => void = () => {}; onTaken: () => void = () => {};
  /** tạm dừng: thế giới và đồng hồ cùng đứng */ paused = false;
  private lane: Lane | null = null; private link: Link | null = null; private inbox: string[] = []; private t = 0; private beat = 0;
  private seed: number;
  /** cùng hạt giống với cảnh sau menu: vào chơi không phải dựng lại */
  constructor(seed: number) { this.seed = seed; }
  open(): void {
    this.close();
    this.lane = lane({ ...homebound, room: (code, clock) => new Room(code, clock, this.seed) }); this.t = 0; this.beat = 0; this.paused = false;
    this.link = this.lane.connect({ send: (s) => { this.inbox.push(s); }, close: () => {}, open: true, backlog: () => 0 });
    this.onState(true);
  }
  follow(): void {}
  close(): void { this.link?.closed(); this.link = null; this.lane = null; this.inbox = []; }
  send(m: ClientMsg): void { this.link?.message(JSON.stringify(m)); }
  /** Gọi mỗi khung, trước khi đọc time. */
  tick(dt: number): void {
    if (!this.lane) return;
    if (!this.paused) {
      // lane cắt người im quá 8 giây: báo còn sống, kể cả lúc tab vừa hiện lại
      if ((this.beat -= dt) <= 0 || dt > 0.09) { this.beat = 1; this.send({ t: 'ping', c: performance.now() }); }
      this.t += dt; this.lane.advance(dt);
    }
    for (let i = 0; i < 8 && this.inbox.length; i++) for (const s of this.inbox.splice(0)) this.onMsg(JSON.parse(s) as ServerMsg);
  }
  get time(): number { return this.t; }
  get view(): number { return this.t; }
}
