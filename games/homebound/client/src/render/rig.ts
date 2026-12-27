// Camera sau vai phải. Nhìn theo yaw/pit (không lookAt nhân vật) nên tâm ngắm trống, nhân vật lệch trái.
import * as THREE from 'three';
import { clamp, damp, smooth } from '@hub/core/math.ts';
import type { MapData } from '../../../shared/map.ts';
import type { V3 } from '../../../shared/types.ts';
import type { RigApi } from '../contracts.ts';

const FOV = 58, AIM_FOV = 42, MIN = -35 * (Math.PI / 180), MAX = 60 * (Math.PI / 180), AIM_TIME = 0.15;

export class Rig implements RigApi {
  yaw = Math.PI; pitch = -0.05; aim = 0;
  private k = 0; private dist = 4.2; private y = 0; private shakeA = 0; private t = 0;
  constructor(private map: MapData) {}
  look(dx: number, dy: number, sens: number): void {
    const s = 0.0024 * sens * (1 - 0.45 * this.aim);
    this.yaw = (this.yaw - dx * s) % (Math.PI * 2);
    this.pitch = clamp(this.pitch - dy * s, MIN, MAX);
  }
  shake(a: number): void { this.shakeA = Math.min(1, Math.max(this.shakeA, a)); }
  snap(p: V3): void { this.y = p.y; this.dist = 4.2; this.k = this.aim = this.shakeA = 0; }
  update(cam: THREE.PerspectiveCamera, to: V3, aiming: boolean, dt: number): void {
    this.k = clamp(this.k + (aiming ? dt : -dt) / AIM_TIME, 0, 1);
    this.aim = smooth(0, 1, this.k);
    const a = this.aim;
    this.y += (to.y - this.y) * damp(18, dt); // bậc đá, nhảy: khỏi giật
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const shoulder = 1.35 - 0.15 * a, want = 4.2 - 1.5 * a, up = this.y + 1.9 - 0.18 * a;
    // vai phải: f x lên = (-cos, 0, sin)
    let px = to.x, pz = to.z;
    const side = this.clear(px, up, pz, -fz, 0, fx, shoulder);
    px -= fz * side; pz += fx * side;
    const free = this.clear(px, up, pz, -fx * cp, -sp, -fz * cp, want);
    this.dist += (free - this.dist) * damp(free < this.dist ? 40 : 4, dt);
    const d = Math.min(this.dist, want);
    const x = px - fx * cp * d, z = pz - fz * cp * d;
    cam.position.set(x, Math.max(up - sp * d, this.map.height(x, z) + 0.35), z);
    this.t += dt;
    this.shakeA = Math.max(0, this.shakeA - dt * 2.6);
    const s = this.shakeA * this.shakeA * 0.05;
    cam.rotation.set(this.pitch + Math.sin(this.t * 71) * s, this.yaw + Math.PI + Math.sin(this.t * 57 + 2) * s, Math.sin(this.t * 43 + 4) * s * 0.6, 'YXZ');
    const fov = FOV + (AIM_FOV - FOV) * a;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }
  /** đi được bao xa từ một điểm theo hướng đã cho mà không đâm vào nhà, đá (hình trụ) */
  private clear(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): number {
    const h = dx * dx + dz * dz;
    let free = max;
    for (const c of this.map.solids) {
      if (c.r < 0.4) continue;
      const ox = x - c.x, oz = z - c.z, r = c.r + 0.25, b = ox * dx + oz * dz, q = ox * ox + oz * oz - r * r;
      if (h < 1e-6 || b * b - h * q < 0) continue;
      // q < 0: người đứng sát tường, bỏ qua mặt đó để camera không dí vào gáy
      const t = (-b - Math.sqrt(b * b - h * q)) / h;
      if (q < 0 ? b <= 0 : t < 0 || t >= free) continue;
      const at = Math.max(0, t);
      if (y + dy * at < this.map.height(c.x, c.z) + c.h + 0.2) free = Math.min(free, Math.max(0.4, at - 0.1));
    }
    return free;
  }
}
