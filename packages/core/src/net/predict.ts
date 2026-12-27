// Dự đoán di chuyển của mình (bước cố định) + hoà giải với server, và nội suy người chơi khác.

/** Trạng thái di chuyển tối thiểu. Đang choáng (stun > 0) thì hướng mặt theo server. */
export interface Movable { x: number; y: number; z: number; yaw: number; stun?: number }

export interface PredictorOpts<W, M extends Movable, I, P, O> {
  /** đúng hàm server đang chạy */ step: (w: W, m: M, i: I, opts: P) => O;
  dt: number;
  /** lệch quá số mét này thì nhảy thẳng tới chỗ server */ snap: number;
  start: M;
  /** số tick gộp một tin input, mặc định 2 */ batch?: number;
}
export class Predictor<W, M extends Movable, I extends { q: number }, P, O> {
  m: M;
  private prev = { x: 0, y: 0, z: 0 }; private pending: I[] = []; private out: I[] = []; private acc = 0; private seq = 0;
  /** sai lệch hình ảnh còn lại sau hoà giải, tắt dần */ private ex = 0; private ey = 0; private ez = 0;
  corrections = 0; lastError = 0;
  private cfg: PredictorOpts<W, M, I, P, O>;
  constructor(cfg: PredictorOpts<W, M, I, P, O>) { this.cfg = cfg; this.m = cfg.start; }
  reset(m: M): void { this.m = { ...m }; this.prev = { x: m.x, y: m.y, z: m.z }; this.pending = []; this.out = []; this.ex = this.ey = this.ez = 0; }
  frame(dt: number, w: W, opts: P, make: (q: number) => I, send: (l: I[]) => void, on: (o: O) => void): void {
    const DT = this.cfg.dt;
    this.acc = Math.min(this.acc + dt, 0.2);
    while (this.acc >= DT) {
      this.acc -= DT; this.prev = { x: this.m.x, y: this.m.y, z: this.m.z };
      const i = make(++this.seq); this.pending.push(i); this.out.push(i);
      on(this.cfg.step(w, this.m, i, opts));
      if (this.out.length >= (this.cfg.batch ?? 2)) send(this.take());
    }
    if (this.pending.length > 180) this.pending.splice(0, this.pending.length - 180);
    const k = Math.exp(-dt * 11); this.ex *= k; this.ey *= k; this.ez *= k;
  }
  /** Lấy input đang gộp: gửi trước một lệnh hành động để server nhận đúng thứ tự. */
  take(): I[] { const l = this.out; this.out = []; return l; }
  reconcile(srv: M, ack: number, w: W, opts: P): void {
    while (this.pending.length && this.pending[0].q <= ack) this.pending.shift();
    const m = { ...srv }; for (const i of this.pending) this.cfg.step(w, m, i, opts);
    const dx = this.m.x - m.x, dy = this.m.y - m.y, dz = this.m.z - m.z, e = Math.hypot(dx, dy, dz);
    this.lastError = e;
    if (e > 0.02) this.corrections++;
    if (e > this.cfg.snap) this.reset(m), this.ex = this.ey = this.ez = 0;
    else if (e > 1e-4) { this.ex += dx; this.ey += dy; this.ez += dz; this.prev.x -= dx; this.prev.y -= dy; this.prev.z -= dz; }
    const yaw = this.m.yaw; this.m = m; if ((m.stun ?? 0) <= 0) this.m.yaw = yaw;
  }
  get view(): { x: number; y: number; z: number } {
    const a = this.acc / this.cfg.dt, p = this.prev, m = this.m;
    return { x: p.x + (m.x - p.x) * a + this.ex, y: p.y + (m.y - p.y) * a + this.ey, z: p.z + (m.z - p.z) * a + this.ez };
  }
}

interface Rec<S> { t: number; s: S }
/** độ lùi tự co giãn: tăng / hạ tối đa bao nhiêu giây mỗi giây */ const UP = 0.1, FALL = 0.01;
/** hụt quá ngần này giây là đứng hẳn (ẩn tab, đứt mạng, máy khựng), không phải mạng chập chờn */ const STALL = 0.25;
/** dư ra cho an toàn, giây */ const SPARE = 0.005;
/** hai lần muộn cách nhau trong ngần này giây mới là mạng chập chờn */ const AGAIN = 5;
export class Remotes<S extends { id: number; x: number; y: number; z: number; yaw: number }> {
  private buf = new Map<number, Rec<S>[]>(); latest = new Map<number, S>();
  private cfg: { interp: number; snap: number; hold?: number; max?: number };
  /** giây đang vẽ lùi; lệnh cần bù trễ gửi đúng số này */ delay: number;
  private want: number; private lateAt = -Infinity; private last = Infinity; private stalled = false;
  /**
   * hold: giây. Người kia gửi tư thế thưa hơn nhịp snapshot thì snapshot lặp lại tư thế cũ; bỏ bản lặp để nội suy đi đều thay vì đi rồi khựng.
   * max: giây. Có thì độ lùi tự co giãn từ interp tới max theo độ muộn của snapshot: truyền `view` cho `push` và gọi `tick` mỗi khung.
   */
  constructor(cfg: { interp: number; snap: number; hold?: number; max?: number }) { this.cfg = cfg; this.delay = this.want = cfg.interp; }
  /** view: mốc giờ vẽ lúc snapshot này tới */
  push(now: number, list: S[], view?: number): void {
    const { interp, max } = this.cfg;
    if (max && view !== undefined) {
      // cần lùi chừng này thì lúc chờ gói này vẫn còn đích để nội suy tới; gói đầu thì chưa đo được
      const need = view - this.last;
      if (need > -Infinity) {
        // sau lúc đứng hẳn, gói dồn về đều cũ: bỏ qua tới khi có gói tới đúng hẹn
        if (need > STALL) this.stalled = true; else if (need < interp) this.stalled = false;
        let grow = interp;
        // muộn lẻ loi một lần (máy khựng một nhịp) chưa tính, vài giây sau muộn lần nữa mới giãn
        if (!this.stalled && need > interp) { if (now - this.lateAt < AGAIN) grow = need + SPARE; this.lateAt = now; }
        this.want = Math.min(max, Math.max(grow, this.want - (now - this.last) * FALL));
      }
      this.last = now;
    }
    this.latest = new Map(list.map((s) => [s.id, s]));
    for (const s of list) { let b = this.buf.get(s.id); if (!b) this.buf.set(s.id, (b = [])); const e = b[b.length - 1]; if (e && this.cfg.hold && now - e.t < this.cfg.hold && s.x === e.s.x && s.y === e.s.y && s.z === e.s.z && s.yaw === e.s.yaw) continue; if (!e || now > e.t) b.push({ t: now, s }); if (b.length > 40) b.shift(); }
    for (const id of this.buf.keys()) if (!this.latest.has(id)) this.buf.delete(id);
  }
  /** Trượt dần tới độ lùi cần có. Tăng chậm hơn thời gian thực nên mốc vẽ không đi lùi. */
  tick(dt: number): void { this.delay = Math.min(this.want, this.delay + dt * UP); }
  at(id: number, serverNow: number): S | null {
    const b = this.buf.get(id); if (!b?.length) return null;
    const t = serverNow - this.delay; let i = b.length - 1; while (i > 0 && b[i].t > t) i--;
    const a = b[i], n = b[i + 1]; if (!n || t <= a.t) return a.s;
    const k = (t - a.t) / (n.t - a.t); if (Math.hypot(n.s.x - a.s.x, n.s.z - a.s.z) > this.cfg.snap) return k > 0.5 ? n.s : a.s;
    let dy = (n.s.yaw - a.s.yaw) % (Math.PI * 2); if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2;
    return { ...a.s, x: a.s.x + (n.s.x - a.s.x) * k, y: a.s.y + (n.s.y - a.s.y) * k, z: a.s.z + (n.s.z - a.s.z) * k, yaw: a.s.yaw + dy * k };
  }
  clear(): void { this.buf.clear(); this.latest.clear(); this.delay = this.want = this.cfg.interp; this.lateAt = -Infinity; this.last = Infinity; this.stalled = false; }
}
