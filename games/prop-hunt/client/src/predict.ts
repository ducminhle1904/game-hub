// Dự đoán di chuyển của mình (60Hz cố định) + hoà giải với server, và nội suy người chơi khác.
import type { Input, MoveState, SnapPlayer } from '../../shared/types.ts';
import { DT, INTERP } from '../../shared/config.ts';
import { newMove, step } from '../../shared/world.ts';
import type { StepOpts, StepOut, World } from '../../shared/world.ts';

export class Predictor {
  m: MoveState = newMove({ x: 0, y: 0, z: 0 });
  private prev = { x: 0, y: 0, z: 0 }; private pending: Input[] = []; private out: Input[] = []; private acc = 0; private seq = 0;
  /** sai lệch hình ảnh còn lại sau hoà giải, tắt dần */ private ex = 0; private ey = 0; private ez = 0;
  corrections = 0; lastError = 0;
  reset(m: MoveState): void { this.m = { ...m }; this.prev = { x: m.x, y: m.y, z: m.z }; this.pending = []; this.out = []; this.ex = this.ey = this.ez = 0; }
  frame(dt: number, w: World, opts: StepOpts, make: (q: number) => Input, send: (l: Input[]) => void, on: (o: StepOut) => void): void {
    this.acc = Math.min(this.acc + dt, 0.2);
    while (this.acc >= DT) {
      this.acc -= DT; this.prev = { x: this.m.x, y: this.m.y, z: this.m.z };
      const i = make(++this.seq); this.pending.push(i); this.out.push(i);
      on(step(w, this.m, i, opts));
      if (this.out.length >= 2) { send(this.out); this.out = []; }
    }
    if (this.pending.length > 180) this.pending.splice(0, this.pending.length - 180);
    const k = Math.exp(-dt * 11); this.ex *= k; this.ey *= k; this.ez *= k;
  }
  reconcile(srv: MoveState, ack: number, w: World, opts: StepOpts): void {
    while (this.pending.length && this.pending[0].q <= ack) this.pending.shift();
    const m = { ...srv }; for (const i of this.pending) step(w, m, i, opts);
    const dx = this.m.x - m.x, dy = this.m.y - m.y, dz = this.m.z - m.z, e = Math.hypot(dx, dy, dz);
    this.lastError = e;
    if (e > 0.02) this.corrections++;
    if (e > 3) this.reset(m), this.ex = this.ey = this.ez = 0;
    else if (e > 1e-4) { this.ex += dx; this.ey += dy; this.ez += dz; this.prev.x -= dx; this.prev.y -= dy; this.prev.z -= dz; }
    const yaw = this.m.yaw; this.m = m; if (m.stun <= 0) this.m.yaw = yaw;
  }
  get view(): { x: number; y: number; z: number } {
    const a = this.acc / DT, p = this.prev, m = this.m;
    return { x: p.x + (m.x - p.x) * a + this.ex, y: p.y + (m.y - p.y) * a + this.ey, z: p.z + (m.z - p.z) * a + this.ez };
  }
}

interface Rec { t: number; s: SnapPlayer }
export class Remotes {
  private buf = new Map<number, Rec[]>(); latest = new Map<number, SnapPlayer>();
  push(now: number, list: SnapPlayer[]): void {
    this.latest = new Map(list.map((s) => [s.id, s]));
    for (const s of list) { let b = this.buf.get(s.id); if (!b) this.buf.set(s.id, (b = [])); if (!b.length || now > b[b.length - 1].t) b.push({ t: now, s }); if (b.length > 40) b.shift(); }
    for (const id of this.buf.keys()) if (!this.latest.has(id)) this.buf.delete(id);
  }
  at(id: number, serverNow: number): SnapPlayer | null {
    const b = this.buf.get(id); if (!b?.length) return null;
    const t = serverNow - INTERP; let i = b.length - 1; while (i > 0 && b[i].t > t) i--;
    const a = b[i], n = b[i + 1]; if (!n || t <= a.t) return a.s;
    const k = (t - a.t) / (n.t - a.t); if (Math.hypot(n.s.x - a.s.x, n.s.z - a.s.z) > 3) return k > 0.5 ? n.s : a.s;
    let dy = (n.s.yaw - a.s.yaw) % (Math.PI * 2); if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2;
    return { ...a.s, x: a.s.x + (n.s.x - a.s.x) * k, y: a.s.y + (n.s.y - a.s.y) * k, z: a.s.z + (n.s.z - a.s.z) * k, yaw: a.s.yaw + dy * k };
  }
  clear(): void { this.buf.clear(); this.latest.clear(); }
}
