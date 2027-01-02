// Chơi một mình: chạy đúng lane của server ngay trong trang, không mạng, không tốn hạn mức. Giao diện như Net của core.
import { lane } from '@hub/core/server/lane.ts';
import type { Lane, Link } from '@hub/core/server/lane.ts';
import { makeDungeon } from '../../server/def.ts';
import type { ClientMsg, ServerMsg } from '../../shared/types.ts';

export class LocalNet {
  readonly token = 'solo-'.padEnd(20, '0'); readonly ping = 0;
  onMsg: (m: ServerMsg) => void = () => {}; onState: (up: boolean) => void = () => {}; onTaken: () => void = () => {};
  /** tạm dừng: thế giới và đồng hồ cùng đứng */ paused = false;
  private lane: Lane | null = null; private link: Link | null = null; private inbox: string[] = []; private t = 0; private beat = 0;
  open(): void {
    this.close();
    this.lane = lane(makeDungeon({ force: new URLSearchParams(location.search).get('thu') ?? undefined })); this.t = 0; this.beat = 0; this.paused = false;
    this.link = this.lane.connect({ send: (s) => { this.inbox.push(s); }, close: () => {}, open: true, backlog: () => 0 });
    this.onState(true);
  }
  follow(): void {}
  close(): void { this.link?.closed(); this.link = null; this.lane = null; this.inbox = []; }
  send(m: ClientMsg): void { this.link?.message(JSON.stringify(m)); }
  /** Gọi mỗi khung, trước khi đọc time. */
  tick(dt: number): void {
    if (!this.lane) return;
    // lane cắt người im quá 8 giây: báo còn sống trước khi chạy, kể cả lúc đang nghỉ hay tab vừa hiện lại
    if ((this.beat -= dt) <= 0 || dt > 0.09) { this.beat = 1; this.send({ t: 'ping', c: performance.now() }); }
    if (!this.paused) { this.t += dt; this.lane.advance(dt); }
    // tin xử lý xong có thể sinh tin mới (chào, tạo phòng): đọc tới khi hết
    for (let i = 0; i < 8 && this.inbox.length; i++) for (const s of this.inbox.splice(0)) {
      const m = JSON.parse(s) as ServerMsg;
      if (m.t === 's' && m.now > this.t) this.t = m.now;
      this.onMsg(m);
    }
  }
  get time(): number { return this.t; }
  get view(): number { return this.t; }
}
