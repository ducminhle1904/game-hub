// Lõi lò: cầm, kéo, khiêng đôi, sức căng, lăn theo dốc, cắm vào ổ. Ai cầm ghi trong a, b.
import { CORE, DT } from '../shared/config.ts';
import { RIM } from '../shared/map.ts';
import type { SnapCore } from '../shared/types.ts';
import type { World } from '../shared/world.ts';
import type { Player } from './player.ts';

/** vừa đủ hai người thì chừng này giây chưa tính căng, để kịp đứng vào chỗ */
const SETTLE = 0.8;
/** tâm lõi cao hơn chân khi khiêng đôi */
const LIFT = 0.55;

export class Core implements SnapCore {
  x = 0; y = 0; z = 0; vx = 0; vz = 0; a = 0; b = 0; strain = 0; docked: 0 | 1 = 0;
  private settle = 0;
  private world: World;
  constructor(world: World) { this.world = world; this.reset(); }

  reset(): void {
    const at = this.world.map.core;
    this.place(at.x, at.z);
    this.a = this.b = this.strain = this.settle = 0; this.docked = 0;
  }
  place(x: number, z: number): void { this.x = x; this.z = z; this.y = this.world.map.height(x, z); this.vx = this.vz = 0; }
  holds(id: number): boolean { return this.a === id || this.b === id; }
  /** Trả false nếu ngoài tầm, đã cắm hay đủ hai người. */
  grab(p: Player): boolean {
    if (this.docked || this.b || this.holds(p.id) || Math.hypot(p.m.x - this.x, p.m.z - this.z) > CORE.grab || Math.abs(p.m.y - this.y) > 1.8) return false;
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
  /** Một tick. Trả id hai người vừa tuột tay vì căng, 'dock' khi vừa cắm. */
  tick(players: ReadonlyMap<number, Player>): number[] | 'dock' | null {
    if (this.docked) return null;
    const a = players.get(this.a), b = players.get(this.b), x0 = this.x, z0 = this.z;
    let out: number[] | null = null;
    if (a && b) {
      const d = Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z), over = Math.max(0, CORE.near - d, d - CORE.far);
      this.settle -= DT;
      if (!over) this.strain = Math.max(0, this.strain - CORE.ease * DT);
      else if (this.settle <= 0) this.strain = Math.min(1, this.strain + CORE.pull * over * DT);
      this.x = (a.m.x + b.m.x) / 2; this.z = (a.m.z + b.m.z) / 2;
      this.y = Math.max(this.world.map.height(this.x, this.z), (a.m.y + b.m.y) / 2) + LIFT;
      if (this.strain >= 1) { out = [this.a, this.b]; this.a = this.b = this.strain = 0; }
    } else if (a) {
      const dx = this.x - a.m.x, dz = this.z - a.m.z, d = Math.hypot(dx, dz);
      if (d > CORE.trail) { this.x = a.m.x + (dx / d) * CORE.trail; this.z = a.m.z + (dz / d) * CORE.trail; }
      const body = { x: this.x, z: this.z, vx: 0, vz: 0 };
      this.world.push(body, CORE.r, this.world.map.height(this.x, this.z));
      this.x = body.x; this.z = body.z; this.y = this.world.map.height(this.x, this.z);
    } else this.roll();
    if (a || b) { this.vx = (this.x - x0) / DT; this.vz = (this.z - z0) / DT; }
    if (Math.hypot(this.x - this.world.map.dock.x, this.z - this.world.map.dock.z) <= CORE.dock) {
      this.docked = 1; this.a = this.b = this.strain = 0;
      this.place(this.world.map.dock.x, this.world.map.dock.z);
      return 'dock';
    }
    return out;
  }
  private roll(): void {
    const h = this.world.map.height;
    const gx = (h(this.x + 0.3, this.z) - h(this.x - 0.3, this.z)) / 0.6, gz = (h(this.x, this.z + 0.3) - h(this.x, this.z - 0.3)) / 0.6;
    this.vx = (this.vx - gx * CORE.roll * DT) * (1 - CORE.friction * DT);
    this.vz = (this.vz - gz * CORE.roll * DT) * (1 - CORE.friction * DT);
    const v = Math.hypot(this.vx, this.vz), k = v > CORE.hold * DT ? 1 - (CORE.hold * DT) / v : 0;
    this.vx *= k; this.vz *= k;
    this.x += this.vx * DT; this.z += this.vz * DT;
    const x = this.x, z = this.z;
    this.world.push(this, CORE.r, h(x, z), CORE.bounce);
    // tựa vào đá thì nằm yên, đừng rung mãi
    if ((x !== this.x || z !== this.z) && Math.hypot(this.vx, this.vz) < 0.15) this.vx = this.vz = 0;
    const r = Math.hypot(this.x, this.z), max = RIM - CORE.r;
    if (r > max) {
      const nx = this.x / r, nz = this.z / r, vn = this.vx * nx + this.vz * nz;
      this.x = nx * max; this.z = nz * max;
      if (vn > 0) { this.vx -= nx * vn * (1 + CORE.bounce); this.vz -= nz * vn * (1 + CORE.bounce); }
    }
    this.y = h(this.x, this.z);
  }
  snap(): SnapCore {
    const { x, y, z, vx, vz, a, b, strain, docked } = this;
    return { x, y, z, vx, vz, a, b, strain, docked };
  }
}
