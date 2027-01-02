// Đoạn 2 của Hồ Tinh: kiệu đi từ cửa điện tới bệ trước ngai, bóng giả của nó ra níu lại. Luật đi, dừng, lùi, hồi máu của kiệu là của shared/kieu.ts và server/kieu.ts, như ở Đèo Rước Dâu.
// Trùm chỉ gọi `start`, `tick`, `back`, `end`; kiệu tới bệ thì `home` bật, trùm nhảy xuống vén rèm.
import { FOX, KIEU } from '../shared/config.ts';
import { bridal, LITTER } from '../shared/fox.ts';
import type { Hall } from '../shared/fox.ts';
import { crewOf, easeOf, paceOf, spotAt } from '../shared/kieu.ts';
import { yawTo } from '../shared/shapes.ts';
import { ACT, EF } from '../shared/types.ts';
import type { GameEvent, V2 } from '../shared/types.ts';
import { footing, helpless } from './foes.ts';
import type { Foes } from './foes.ts';
import { tend } from './kieu.ts';
import type { Foe, Sim } from './sim.ts';

const B = FOX.bride;
type Ev = Extract<GameEvent, { k: 'fox' }>;
/** hits: đã trúng mấy đòn; at: lúc trúng đòn gần nhất */ interface Ghost { f: Foe; hp: number; hits: number; at: number }
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export class Bride {
  /** đang rước */ on = false; dist = 0; v = 0; mood = -1; /** tin mới nhất về kiệu, gửi lại cho người vào lại */ told: Ev | null = null;
  private healAt = 0; private next = 0; private ghosts: Ghost[] = []; private homeward = false;
  private s: Sim; private foes: Foes; private hall: () => Hall;
  constructor(s: Sim, foes: Foes, hall: () => Hall) { this.s = s; this.foes = foes; this.hall = hall; }
  get home(): boolean { return this.on && !this.homeward && this.dist >= bridal(this.hall()).len - 1e-6; }
  get list(): Foe[] { return this.ghosts.map((q) => q.f); }

  start(): void { this.on = true; this.homeward = false; this.dist = this.v = 0; this.mood = -1; this.next = this.s.now + B.first; this.show(); }
  end(): void { for (const q of [...this.ghosts]) this.gone(q.f); this.on = false; this.s.kieu = null; this.told = null; this.mood = -1; }
  /** xong một lượt vén rèm: kiệu lướt về cửa để rước lại */
  back(): void { this.homeward = true; this.next = Infinity; }

  tick(k: Foe, dt: number): void {
    const s = this.s, T = bridal(this.hall());
    if (!this.on) return;
    if (this.homeward) {
      this.v = -B.glide; this.dist = Math.max(0, this.dist + this.v * dt);
      if (!this.dist) { this.homeward = false; this.v = 0; this.next = s.now + 1; }
    }
    const at = spotAt(T, this.dist);
    for (const q of [...this.ghosts]) this.haunt(q, at, dt);
    if (!this.homeward && !this.home) {
      if (!this.ghosts.length && s.now >= this.next) this.split(k, at);
      const guards = crewOf(at, s.alive().map((p) => p.m)), cling = this.ghosts.filter((q) => q.f.ai.cling).length, want = paceOf(guards, cling, 0) * B.pace;
      this.v = easeOf(this.v, want, dt);
      this.dist = Math.min(T.len, Math.max(0, this.dist + this.v * dt));
      if (!this.dist && this.v < 0) this.v = 0;
      if (this.home) { this.v = 0; for (const q of [...this.ghosts]) this.gone(q.f); }
      this.say(this.home ? LITTER.home : cling ? (this.v < 0 ? LITTER.back : LITTER.stop) : guards ? LITTER.go : LITTER.wait);
      if (this.mood === LITTER.go && s.now >= this.healAt) { this.healAt = s.now + 1; tend(s, at); }
    }
    this.show();
  }
  private show(): void { const a = spotAt(bridal(this.hall()), this.dist); this.s.kieu = { x: a.x, z: a.z, v: this.v, dist: this.dist }; }
  private say(n: number): void {
    if (n === this.mood) return;
    this.mood = n; const a = this.s.kieu ?? this.hall().route[0];
    this.s.ev((this.told = { k: 'fox', what: 'kieu', id: 0, x: a.x, z: a.z, t: this.s.now, dur: 0, n }));
  }

  // ── Bóng giả ──
  /** Nó rũ đuôi, bóng tách ra ở quanh kiệu, hiện đủ lâu cho người chơi kịp thấy rồi mới chạy tới níu. */
  private split(k: Foe, at: V2): void {
    const s = this.s, n = B.ghosts[s.size - 1], turn = yawTo(at.x, at.z, k.x, k.z), r = this.hall().room;
    for (let i = 0; i < n; i++) {
      const a = turn + (i - (n - 1) / 2) * 1.1, x = Math.min(r.x1 - 1.5, Math.max(r.x0 + 1.5, at.x + Math.sin(a) * B.far)), z = Math.min(r.z1 - 1.5, Math.max(r.z0 + 1.5, at.z + Math.cos(a) * B.far));
      const f = this.foes.spawn('singer', x, z, r.id, true), to = footing(s, f, x, z, { x: at.x, z: at.z });
      f.x = to.x; f.z = to.z; f.hp = f.mhp = B.hp; f.yaw = yawTo(f.x, f.z, at.x, at.z); f.ai.hold = true; f.ai.efx = EF.SHADOW; f.spawn = s.now + B.show;
      this.ghosts.push({ f, hp: f.hp, hits: 0, at: 0 });
      s.ev({ k: 'fox', what: 'hush', id: f.id, x: f.x, z: f.z, t: s.now, dur: 0, n: 1 });
    }
    this.next = s.now + B.every[s.size - 1];
  }
  private haunt(q: Ghost, at: V2, dt: number): void {
    const s = this.s, f = q.f;
    f.vx = f.vz = 0; f.act = ACT.IDLE;
    // mỗi đòn trúng tính một lần, đòn nhiều nhịp trong chớp mắt cũng là một
    if (f.hp < q.hp - 1 && s.now > q.at + 0.15) { q.hits++; q.at = s.now; }
    if (q.hits >= B.hits || f.dead) { this.gone(f); return; }
    f.hp = q.hp = Math.round(B.hp * (1 - (q.hits / B.hits) * 0.5));
    f.stagger = 0;
    if (f.spawn > s.now || helpless(f, s.now)) { f.ai.cling = false; return; }
    const d = dist(f, at);
    f.ai.cling = d <= KIEU.foe - 0.6;
    if (f.ai.cling) { f.act = ACT.CAST; this.foes.turn(f, at.x, at.z, 9, dt); if (d > 2.4) return; }
    if (d > 2.6) { const v = this.foes.path(f, at); this.foes.step(f, v.x, v.z, B.run, dt); this.foes.turn(f, at.x, at.z, 9, dt); }
  }
  private gone(f: Foe): void {
    const i = this.ghosts.findIndex((q) => q.f === f);
    if (i < 0) return;
    this.ghosts.splice(i, 1); this.s.cancel(f); this.s.foes.delete(f.id);
    this.s.ev({ k: 'fox', what: 'hush', id: f.id, x: f.x, z: f.z, t: this.s.now, dur: 0, n: 1 });
    // tan hết thì nhóm được yên một quãng cho kiệu đi
    if (!this.ghosts.length) this.next = Math.max(this.next, this.s.now + B.calm);
  }
}
