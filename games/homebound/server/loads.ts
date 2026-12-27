// Đồ nặng (lõi lò và ba phần Tàu Nhảy): cầm, kéo, khiêng đôi, sức căng, lăn theo dốc, cắm vào chỗ. Ai cầm ghi trong a, b.
import { CORE, DT } from '../shared/config.ts';
import { LOADS } from '../shared/data.ts';
import type { SnapLoad } from '../shared/types.ts';
import type { World } from '../shared/world.ts';
import type { Player } from './player.ts';

/** vừa đủ hai người thì chừng này giây chưa tính căng, để kịp đứng vào chỗ */
const SETTLE = 0.8;
/** tâm đồ cao hơn chân khi khiêng đôi */
const LIFT = 0.55;
/** làm tròn như người, để client đoán va chạm khớp từng bit */
const q5 = (v: number) => Math.round(v * 1e5) / 1e5;

export class Load implements SnapLoad {
  x = 0; y = 0; z = 0; vx = 0; vz = 0; a = 0; b = 0; strain = 0; docked: 0 | 1 = 0;
  readonly k: number;
  private settle = 0;
  private world: World;
  constructor(world: World, k: number) { this.world = world; this.k = k; this.reset(); }

  reset(): void {
    const at = this.world.map.loads[LOADS[this.k].id];
    this.place(at.x, at.z);
    this.a = this.b = this.strain = this.settle = 0; this.docked = 0;
  }
  /** đặt xuống sàn cao nhất ở đó (lưng rùa cũng là sàn) */
  place(x: number, z: number, y = 1e3): void { this.x = q5(x); this.z = q5(z); this.y = q5(this.world.floor(this.x, this.z, y)); this.vx = this.vz = 0; }
  get target() { return this.k ? this.world.map.pad : this.world.map.dock; }
  dock(): void {
    this.docked = 1; this.a = this.b = this.strain = 0;
    this.x = q5(this.target.x); this.z = q5(this.target.z); this.y = q5(this.world.map.height(this.x, this.z)); this.vx = this.vz = 0;
  }
  holds(id: number): boolean { return this.a === id || this.b === id; }
  /** Trả false nếu ngoài tầm, đã cắm hay đủ hai người. */
  grab(p: Player): boolean {
    if (this.docked || this.b || this.holds(p.id) || Math.hypot(p.m.x - this.x, p.m.z - this.z) > CORE.grab + 0.05 || Math.abs(p.m.y - this.y) > 1.8) return false;
    if (!this.a) this.a = p.id; else { this.b = p.id; this.settle = SETTLE; }
    this.strain = 0;
    return true;
  }
  /** Buông tay. Người còn lại (nếu có) thành người kéo. */
  release(id: number): boolean {
    if (!this.holds(id)) return false;
    if (this.a === id) this.a = this.b;
    this.b = 0; this.strain = 0;
    return true;
  }
  /** Một tick. ready: chỗ cắm đã nhận được. Trả id hai người vừa tuột tay vì căng, 'dock' khi vừa cắm. */
  tick(players: ReadonlyMap<number, Player>, ready: boolean): number[] | 'dock' | null {
    if (this.docked) return null;
    const a = players.get(this.a), b = players.get(this.b), x0 = this.x, z0 = this.z, w = this.world;
    let out: number[] | null = null;
    if (a && b) {
      const d = Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z), over = Math.max(0, CORE.near - d, d - CORE.far);
      this.settle -= DT;
      if (!over) this.strain = Math.max(0, this.strain - CORE.ease * DT);
      else if (this.settle <= 0) this.strain = Math.min(1, this.strain + CORE.pull * over * DT);
      this.x = (a.m.x + b.m.x) / 2; this.z = (a.m.z + b.m.z) / 2;
      this.y = Math.max(w.map.height(this.x, this.z), (a.m.y + b.m.y) / 2) + LIFT;
      if (this.strain >= 1) { out = [this.a, this.b]; this.a = this.b = this.strain = 0; }
    } else if (a) {
      const dx = this.x - a.m.x, dz = this.z - a.m.z, d = Math.hypot(dx, dz);
      if (d > CORE.trail) { this.x = a.m.x + (dx / d) * CORE.trail; this.z = a.m.z + (dz / d) * CORE.trail; }
      // sàn trước, đẩy sau: trôi khỏi mép mai rùa thì rơi xuống tầng dưới, không kẹt trong mai
      const g = w.floor(this.x, this.z, this.y), body = { x: this.x, z: this.z, vx: 0, vz: 0 };
      w.push(body, CORE.r, g);
      this.x = body.x; this.z = body.z; this.y = w.floor(this.x, this.z, g);
    } else this.roll();
    this.x = q5(this.x); this.y = q5(this.y); this.z = q5(this.z);
    if (a || b) { this.vx = (this.x - x0) / DT; this.vz = (this.z - z0) / DT; }
    const t = this.target;
    if (ready && Math.hypot(this.x - t.x, this.z - t.z) <= (this.k ? CORE.pad : CORE.dock)) { this.dock(); return 'dock'; }
    return out;
  }
  private roll(): void {
    const w = this.world, h = w.map.height;
    const g = w.floor(this.x, this.z, this.y), onGround = g <= h(this.x, this.z) + 0.01;
    const gx = onGround ? (h(this.x + 0.3, this.z) - h(this.x - 0.3, this.z)) / 0.6 : 0, gz = onGround ? (h(this.x, this.z + 0.3) - h(this.x, this.z - 0.3)) / 0.6 : 0;
    this.vx = (this.vx - gx * CORE.roll * DT) * (1 - CORE.friction * DT);
    this.vz = (this.vz - gz * CORE.roll * DT) * (1 - CORE.friction * DT);
    const v = Math.hypot(this.vx, this.vz), k = v > CORE.hold * DT ? 1 - (CORE.hold * DT) / v : 0;
    this.vx *= k; this.vz *= k;
    this.x += this.vx * DT; this.z += this.vz * DT;
    const y = w.floor(this.x, this.z, g), x = this.x, z = this.z;
    w.push(this, CORE.r, y, CORE.bounce);
    // tựa vào đá thì nằm yên, đừng rung mãi
    if ((x !== this.x || z !== this.z) && Math.hypot(this.vx, this.vz) < 0.15) this.vx = this.vz = 0;
    const r = Math.hypot(this.x, this.z), max = w.map.rim - CORE.r;
    if (r > max) {
      const nx = this.x / r, nz = this.z / r, vn = this.vx * nx + this.vz * nz;
      this.x = nx * max; this.z = nz * max;
      if (vn > 0) { this.vx -= nx * vn * (1 + CORE.bounce); this.vz -= nz * vn * (1 + CORE.bounce); }
    }
    this.y = w.floor(this.x, this.z, y);
  }
  snap(): SnapLoad {
    const { k, x, y, z, vx, vz, a, b, strain, docked } = this;
    return { k, x, y, z, vx, vz, a, b, strain, docked };
  }
}
