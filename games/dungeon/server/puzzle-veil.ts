// Vực tối: cầu tàng hình và bóng ẩn, chỉ người đeo Khăn Bịt Mắt thấy.
import { CLASSES, MOVE, PUZZLE, SCALE, USE_RANGE } from '../shared/config.ts';
import { VEIL } from '../shared/tricks.ts';
import { PF } from '../shared/types.ts';
import type { FloorRoom, ObjDef, Puzzle, V2 } from '../shared/types.ts';
import { inside } from './encounters.ts';
import type { Foes } from './foes.ts';
import type { Player } from './player.ts';
import { seerPath } from './puzzles.ts';
import type { Part, Sim } from './sim.ts';

/** quái trong phòng tối đa, tính cả bóng ẩn */
const MAX_ROOM = 8;
/** đeo rồi cởi cách nhau ít nhất chừng này giây: mạng trễ hay bấm hai lần không làm khăn nhấp nháy */
const SWAP_CD = 0.6;
type Veil = Extract<Puzzle, { kind: 'veil' }>;

export class VeilPuzzle implements Part {
  private room: FloorRoom | null = null;
  private since = 0; private hint = 0; private next = 0; private ready = 0;
  private safe: number[] = [];
  private back = new Map<number, V2>();
  private sent = new Set<number>();
  private home: V2 = { x: 0, z: 0 };
  private s: Sim; private foes: Foes;
  constructor(s: Sim, foes: Foes) { this.s = s; this.foes = foes; }

  private get z(): Veil { return this.room!.puzzle as Veil; }
  /** hàng ô của một điểm; ngoài [0, nz) là ngoài lưới */
  private row(at: V2): number { const z = this.z; return Math.floor((at.z - z.z0) / z.size); }
  private onGrid(at: V2): boolean { const i = this.row(at); return i >= 0 && i < this.z.nz; }
  /** chỗ đứng ở mép lối vào */
  private edge(gap: number): number { const z = this.z; return z.dir === 1 ? z.z0 - gap : z.z0 + z.nz * z.size + gap; }
  private still(p: Player): void { p.m.vx = p.m.vz = p.m.kx = p.m.kz = p.m.dash = 0; }
  /** ô an toàn người này đang thấy, null = không thấy */
  view(p: Player): number[] | null { return this.sent.has(p.id) ? this.safe : null; }

  start(r: FloorRoom): void {
    this.room = r; this.since = this.s.now; this.hint = 0; this.back.clear(); this.sent.clear();
    const z = this.z, cloth = this.s.obj(z.cloth);
    this.safe = seerPath({ ...z, kind: 'seer', altar: z.cloth }, () => this.s.rand());
    this.home = { x: cloth.x, z: cloth.z };
    this.next = this.s.now + VEIL.every; this.ready = 0;
    // cửa đóng lúc có người đã đứng giữa lưới thì đưa về đầu lối vào
    for (const p of this.s.all()) if (this.onGrid(p.m)) { p.m.z = this.edge(1); this.still(p); }
    for (let i = 0; i < VEIL.lurkers; i++) {
      const k = this.safe[Math.floor(((i + 1) * (this.safe.length - 1)) / VEIL.lurkers)];
      this.foes.spawn('lurker', z.x0 + ((k % z.nx) + 0.5) * z.size, z.z0 + (Math.floor(k / z.nx) + 0.5) * z.size, r.id, true);
    }
  }

  private show(p: Player, on: boolean): void {
    if (on === this.sent.has(p.id)) return;
    if (on) this.sent.add(p.id); else this.sent.delete(p.id);
    this.s.seer(p, this.room!.id, on ? this.safe : null);
  }
  /** Cởi khăn: rơi tại chỗ, đang trên vực thì về mép. */
  private drop(o: ObjDef, p: Player | undefined): void {
    if (p) {
      o.x = p.m.x; o.z = this.onGrid(p.m) ? this.edge(0.6) : p.m.z;
      this.s.flag(p, PF.VEIL, false);
      this.s.ev({ k: 'cloth', id: p.id, on: false });
      if (this.hint < 2) this.show(p, false);
    }
    this.s.setObj(o, 0, 0);
  }
  private wearer(o: ObjDef): Player | undefined { return o.st === 1 ? this.s.party().find((p) => p.id === o.v) : undefined; }

  tick(): void {
    const r = this.room, s = this.s;
    if (!r || s.active !== r) return;
    const z = this.z, t = s.now - this.since, cloth = s.obj(z.cloth);
    if (this.hint < 2 && t >= PUZZLE.hint[this.hint]) {
      this.hint++;
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
    }
    if (cloth.st === 1 && !this.wearer(cloth)?.active) this.drop(cloth, this.wearer(cloth));
    for (const p of s.alive()) {
      const iz = this.row(p.m);
      if (!this.onGrid(p.m) || !inside(r, p.m, -0.5)) {
        const bz = iz < 0 ? Math.min(p.m.z, z.z0 - 0.8) : iz >= z.nz ? Math.max(p.m.z, z.z0 + z.nz * z.size + 0.8) : p.m.z;
        this.back.set(p.id, { x: p.m.x, z: bz });
        continue;
      }
      const ix = Math.min(z.nx - 1, Math.max(0, Math.floor((p.m.x - z.x0) / z.size)));
      if (this.safe.includes(iz * z.nx + ix)) { this.back.set(p.id, { x: z.x0 + (ix + 0.5) * z.size, z: z.z0 + (iz + 0.5) * z.size }); continue; }
      s.ev({ k: 'spike', i: iz * z.nx + ix });
      const to = this.back.get(p.id) ?? { x: p.m.x, z: this.edge(1) };
      p.m.x = to.x; p.m.z = to.z; this.still(p);
      // chia lại hệ số theo số người: vực không đau thêm khi đông
      s.hurtPlayer(p, VEIL.fallDmg / SCALE.dmg[s.size - 1], { pure: true });
    }
    // người không đeo (và ai rớt mạng rồi nối lại) chỉ thấy đường khi đã gợi ý lần hai
    for (const p of s.all()) {
      if (p.awaySince) { this.sent.delete(p.id); continue; }
      this.show(p, this.hint >= 2 || !!CLASSES[p.cls].seePath || (cloth.st === 1 && cloth.v === p.id));
    }
    this.monsters(r);
  }

  private monsters(r: FloorRoom): void {
    const s = this.s, z = this.z;
    let n = 0;
    for (const f of s.foes.values()) if (!f.dead && f.room === r.id) n++;
    if (s.now >= this.next) {
      this.next = s.now + VEIL.every;
      // một mình: đeo khăn thì không thấy lính, nên lính ít đi một nửa
      const solo = s.party().filter((p) => !p.awaySince).length <= 1;
      const count = Math.min(MAX_ROOM - n, solo ? Math.ceil(VEIL.minions / 2) : VEIL.minions);
      for (let i = 0; i < count; i++) {
        const x = (r.x0 + r.x1) / 2 + (i % 2 ? 3 : -3) + s.rand() - 0.5, at = this.edge(2);
        this.foes.spawn('minion', s.world.free(x, at, 0.6) ? x : (r.x0 + r.x1) / 2, at, r.id);
      }
    }
    // lính không qua được vực, bóng ẩn không rời cầu
    const lo = z.z0, hi = z.z0 + z.nz * z.size;
    for (const f of s.foes.values()) {
      if (f.room !== r.id) continue;
      if (f.kind === 'lurker') f.z = Math.min(hi - 0.3, Math.max(lo + 0.3, f.z));
      else f.z = z.dir === 1 ? Math.min(f.z, lo - MOVE.radius) : Math.max(f.z, hi + MOVE.radius);
    }
  }

  use(p: Player, o: ObjDef): boolean {
    if (!this.room || this.s.active !== this.room || p.life !== 'up') return false;
    const z = this.z;
    if (o.id === z.cloth) {
      if (this.s.now < this.ready) return true;
      this.ready = this.s.now + SWAP_CD;
      if (o.st === 1 && o.v === p.id) this.drop(o, p);
      else if (o.st === 0 && Math.hypot(o.x - p.m.x, o.z - p.m.z) <= USE_RANGE) {
        this.s.setObj(o, 1, p.id);
        this.s.flag(p, PF.VEIL, true);
        this.s.ev({ k: 'cloth', id: p.id, on: true });
        this.show(p, true);
      }
      return true;
    }
    if (o.id !== z.lever) return false;
    this.s.setObj(o, 1);
    this.solve();
    return true;
  }
  /** Gỡ khăn, đường sáng và quái của phòng. */
  private stop(): void {
    const r = this.room!, cloth = this.s.obj(this.z.cloth), who = this.wearer(cloth);
    if (who) this.drop(cloth, who);
    for (const p of this.s.party()) this.show(p, false);
    this.foes.clearRoom(r.id);
  }
  private solve(): void {
    const r = this.room!;
    this.stop();
    this.s.setObj(this.s.obj(this.z.cloth), 2, 0);
    this.room = null;
    this.s.clear(r, 'solved');
  }
  left(p: Player): void {
    if (!this.room) return;
    const o = this.s.obj(this.z.cloth);
    if (o.st === 1 && o.v === p.id) this.drop(o, p);
    this.sent.delete(p.id);
  }
  reset(r: FloorRoom): void {
    if (this.room !== r) return;
    this.stop();
    const z = this.z, cloth = this.s.obj(z.cloth);
    cloth.x = this.home.x; cloth.z = this.home.z;
    this.s.setObj(cloth, 0, 0);
    this.s.setObj(this.s.obj(z.lever), 0);
    this.room = null;
  }
}
