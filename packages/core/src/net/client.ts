// WebSocket có tự kết nối lại + đồng hồ server.

const RETRY_MIN = 300, RETRY_MAX = 8000;

/** C = tin client gửi, S = tin server trả. Snapshot của game đặt `t: 's'` kèm `now` để đồng hồ bám theo. */
export class Net<C extends { t: string }, S extends { t: string }> {
  private ws: WebSocket | null = null;
  private offset = -Infinity; ping = 0; private lag = -1;
  onMsg: (m: S) => void = () => {}; onState: (up: boolean) => void = () => {};
  /** tab khác đã nhận chỗ của tab này */ onTaken: () => void = () => {};
  private retry = RETRY_MIN; private waiting = 0; private watch = 0; private pinger = 0; private again = 0;
  /** query của phòng đang nối; null = đang đóng, không tự nối */ private query: string | null = null;
  private game: string;
  /** mã bí mật của tab này để server nhận lại đúng người sau khi rớt mạng / F5 */
  readonly token: string;
  constructor(game: string) {
    this.game = game; this.token = tabToken(game);
    addEventListener('online', () => this.now());
    document.addEventListener('visibilitychange', () => {
      this.now();
      // báo ngay lúc ẩn: sau đó trình duyệt bóp hẹn giờ, server phải biết để chờ lâu hơn
      this.ping_();
    });
  }
  /** Chỉ nối khi vào phòng. null = tạo phòng mới. */
  open(code: string | null): void {
    this.close();
    this.query = code === null ? 'new=1' : `room=${encodeURIComponent(code)}`;
    this.connect();
    // Ping đều: vừa đo độ trễ vừa là thứ duy nhất phát hiện mất Wi-Fi
    this.pinger = window.setInterval(() => this.ping_(), 1000);
    // Mất mạng ngầm thì trình duyệt không báo close: chờ trả lời quá ~6 giây coi như đứt
    this.watch = window.setInterval(() => { if (this.waiting && ++this.waiting > 7) this.drop(); }, 1000);
  }
  /** Server đã cho mã: lần nối lại sau vào đúng phòng đó. */
  follow(code: string): void { if (this.query !== null) this.query = `room=${encodeURIComponent(code)}`; }
  /** Đóng hẳn, không tự nối lại. */
  close(): void {
    this.query = null;
    clearInterval(this.pinger); clearInterval(this.watch); clearTimeout(this.again);
    this.again = 0; this.retry = RETRY_MIN; this.ping = 0; this.lag = -1;
    this.detach();
  }
  private connect(): void {
    this.again = 0;
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${this.game}?${this.query}`);
    this.ws = ws; this.waiting = 1;
    ws.onopen = () => { this.offset = -Infinity; this.retry = RETRY_MIN; this.waiting = 0; this.onState(true); };
    ws.onclose = (e) => {
      // 4001 = tab khác đã nhận chỗ, không giành lại
      if (e.code === 4001) { this.close(); this.onState(false); this.onTaken(); } else this.drop();
    };
    ws.onmessage = (e) => {
      this.waiting = 0;
      const m = JSON.parse(e.data as string) as { t: string; c: number; now: number };
      if (m.t === 'pong') { this.ping = performance.now() - m.c; this.sync(m.now); const l = this.ping / 2000; this.lag = this.lag < 0 ? l : this.lag + (l - this.lag) * 0.2; }
      else if (m.t === 's') this.sync(m.now);
      this.onMsg(m as unknown as S);
    };
  }
  private ping_(): void { this.send({ t: 'ping', c: performance.now(), r: this.ping ? Math.round(this.ping) : undefined, bg: document.hidden || undefined }); }
  /** Có mạng lại hoặc tab hiện lại: đang chờ thì thử ngay. */
  private now(): void { if (this.again && !document.hidden) { clearTimeout(this.again); this.connect(); } }
  /** offset = giờ ghi trong gói tới nhanh nhất, trôi dần để bám nếu đồng hồ lệch. Pong và snapshot phải cùng một cách tính: chỉ pong cộng độ trễ thì mỗi giây đồng hồ giật một nhịp, người khác chạy bị khựng. */
  private sync(now: number): void { const o = now - performance.now() / 1000; this.offset = o > this.offset || this.offset - o > 1 ? o : this.offset + (o - this.offset) * 0.01; }
  /** Giờ server lúc này: giờ của gói vừa tới cộng độ trễ một chiều. */
  get time(): number { return this.view + Math.max(0, this.lag); }
  /** Mốc giờ để vẽ người khác: không cộng độ trễ, nếu không snapshot luôn tới muộn và hình bị khựng. */
  get view(): number { return performance.now() / 1000 + (Number.isFinite(this.offset) ? this.offset : 0); }
  send(m: C | { t: 'ping'; c: number; r?: number; bg?: true }): void { if (this.ws?.readyState === WebSocket.OPEN) { this.ws.send(JSON.stringify(m)); if (m.t === 'ping') this.waiting ||= 1; } }
  private detach(): void {
    const ws = this.ws;
    if (ws) { ws.onopen = ws.onclose = ws.onmessage = null; ws.close(); }
    this.ws = null; this.waiting = 0;
  }
  private drop(): void {
    this.detach(); this.onState(false);
    if (this.query === null) return;
    // ±30%: cả phòng không dồn vào cùng lúc sau mỗi lần cập nhật server
    this.again = window.setTimeout(() => this.connect(), this.retry * (0.7 + Math.random() * 0.6));
    this.retry = Math.min(RETRY_MAX, this.retry * 2);
  }
}
/** crypto.randomUUID không có trên http LAN */
function tabToken(game: string): string {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    const key = `${game}.token`, t = sessionStorage.getItem(key) ?? make();
    sessionStorage.setItem(key, t);
    return t;
  } catch { return make(); }
}
