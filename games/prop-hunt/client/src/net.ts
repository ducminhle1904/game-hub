// WebSocket có tự kết nối lại + đồng hồ server.
import type { ClientMsg, ServerMsg } from '../../shared/types.ts';

export class Net {
  private ws: WebSocket | null = null;
  private offset = -Infinity; ping = 0; private lag = -1;
  onMsg: (m: ServerMsg) => void = () => {}; onState: (up: boolean) => void = () => {};
  private retry = 300; private waiting = 0; private watch = 0;
  /** mã bí mật của tab này để server nhận lại đúng người sau khi rớt mạng / F5 */
  readonly token = tabToken();
  connect(): void {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    this.ws = ws; this.waiting = 1;
    // Mất mạng ngầm thì trình duyệt không báo close: chờ trả lời quá ~6 giây coi như đứt
    this.watch ||= window.setInterval(() => { if (this.waiting && ++this.waiting > 7) this.drop(); }, 1000);
    ws.onopen = () => { this.offset = -Infinity; this.retry = 300; this.waiting = 0; this.onState(true); };
    ws.onclose = (e) => {
      // 4001 = tab khác đã nhận chỗ, không giành lại
      if (e.code === 4001) { this.waiting = 0; this.onState(false); dispatchEvent(new Event('ph:taken')); } else this.drop();
    };
    ws.onmessage = (e) => {
      this.waiting = 0;
      const m = JSON.parse(e.data as string) as ServerMsg;
      if (m.t === 'pong') { this.ping = performance.now() - m.c; this.sync(m.now + this.ping / 2000); const l = Math.min(0.12, this.ping / 2000); this.lag = this.lag < 0 ? l : this.lag + (l - this.lag) * 0.2; }
      else if (m.t === 's') this.sync(m.now);
      this.onMsg(m);
    };
  }
  /** Lấy mẫu nhanh nhất làm chuẩn, trôi dần để bám nếu đồng hồ lệch. */
  private sync(now: number): void { const o = now - performance.now() / 1000; this.offset = o > this.offset || this.offset - o > 1 ? o : this.offset + (o - this.offset) * 0.01; }
  get time(): number { return performance.now() / 1000 + (Number.isFinite(this.offset) ? this.offset : 0); }
  /** Mốc giờ để vẽ người khác: lùi thêm độ trễ một chiều, nếu không snapshot luôn tới muộn và hình bị khựng. */
  get view(): number { return this.time - Math.max(0, this.lag); }
  send(m: ClientMsg): void { if (this.ws?.readyState === WebSocket.OPEN) { this.ws.send(JSON.stringify(m)); if (m.t === 'ping') this.waiting ||= 1; } }
  private drop(): void {
    const ws = this.ws!; ws.onopen = ws.onclose = ws.onmessage = null; ws.close();
    this.ws = null; this.waiting = 0; this.onState(false);
    setTimeout(() => this.connect(), this.retry); this.retry = Math.min(2000, this.retry * 2);
  }
}
/** crypto.randomUUID không có trên http LAN */
function tabToken(): string {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    const t = sessionStorage.getItem('ph.token') ?? make();
    sessionStorage.setItem('ph.token', t);
    return t;
  } catch { return make(); }
}
