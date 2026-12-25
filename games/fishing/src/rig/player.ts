// Điều khiển góc nhìn thứ nhất: đi, trượt theo vật cản và mép nước. yaw 0 = -Z, dương = quay trái.
import * as THREE from 'three';
import { groundAt, onDeck, OBSTACLES } from '../sim/island.ts';
import { damp } from '@hub/core/math.ts';

const EYE = 1.65, BODY = 0.3, STEP = 0.6;
const DEG = [0, 0.5, -0.5, 1, -1, 1.35, -1.35];

/** Mặt đất để đi: thêm dốc ảo ở đầu cầu phía bờ (sàn y=1 mà bãi cát ≈0, quá bậc 0.6). */
export function walkY(x: number, z: number): number {
  const g = groundAt(x, z);
  return Math.abs(x) <= 1.3 && z > -8.2 && z < -5 ? Math.max(g, 1 - (z + 8.2) * 0.3) : g;
}

export class Player {
  readonly pos = new THREE.Vector3(0, 1, -26.4);
  yaw = 0; pitch = -0.1; speed = 0;
  private vx = 0; private vz = 0; private phase = 0;
  private camera: THREE.Camera;

  constructor(camera: THREE.Camera) { this.camera = camera; this.pos.y = walkY(this.pos.x, this.pos.z); }

  look(dx: number, dy: number, sens: number): void {
    this.yaw -= dx * 0.0022 * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022 * sens, -1.35, 1.35);
  }

  canStand(x: number, z: number): boolean {
    if (!onDeck(x, z) && walkY(x, z) < -0.35) return false;
    for (const o of OBSTACLES) {
      const r = o.r + BODY, d = Math.hypot(x - o.x, z - o.z);
      // đã lỡ ở trong vòng thì vẫn cho đi ra
      if (d < r - 1e-4 && d <= Math.hypot(this.pos.x - o.x, this.pos.z - o.z)) return false;
    }
    return true;
  }

  private tryMove(dx: number, dz: number): boolean {
    let x = this.pos.x + dx, z = this.pos.z + dz;
    for (const o of OBSTACLES) { // đẩy ra mép vòng tròn => tự trượt quanh
      const r = o.r + BODY, ox = x - o.x, oz = z - o.z, d = Math.hypot(ox, oz);
      if (d < r && d > 1e-5) { x = o.x + (ox / d) * r; z = o.z + (oz / d) * r; }
    }
    if (!this.canStand(x, z) || walkY(x, z) - walkY(this.pos.x, this.pos.z) > STEP) return false;
    this.pos.x = x; this.pos.z = z; return true;
  }

  /** ngồi thuyền: gọi mỗi khung thay cho update, y = độ cao MẮT. pos.y giữ quy ước mắt - 1.65 để phép ngắm vẫn đúng */
  seat(x: number, y: number, z: number): void {
    this.vx = this.vz = this.speed = 0;
    this.pos.set(x, y - EYE, z);
    this.camera.position.set(x, y, z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  update(dt: number, move: { x: number; y: number }, run: boolean, locked: boolean): void {
    dt = Math.min(dt, 0.05);
    const len = Math.max(1, Math.hypot(move.x, move.y)), top = locked ? 0 : run ? 5.2 : 3.2;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), mx = move.x / len, my = move.y / len;
    const k = locked ? 1 : damp(10, dt);
    this.vx += ((c * mx - s * my) * top - this.vx) * k;
    this.vz += ((-c * my - s * mx) * top - this.vz) * k;
    const ox = this.pos.x, oz = this.pos.z;
    const dx = this.vx * dt, dz = this.vz * dt;
    if (dx * dx + dz * dz > 1e-10) {
      // bị chặn thì thử lệch dần hai bên để trượt theo mép
      for (const a of DEG) {
        const ca = Math.cos(a), sa = Math.sin(a);
        if (this.tryMove((dx * ca - dz * sa) * ca, (dx * sa + dz * ca) * ca)) break;
      }
    }
    this.speed = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4);
    this.pos.y += (walkY(this.pos.x, this.pos.z) - this.pos.y) * damp(14, dt);
    this.phase += this.speed * dt * 3.6;
    const bob = Math.sin(this.phase) * 0.035 * Math.min(1, this.speed / 3.2);
    this.camera.position.set(this.pos.x, this.pos.y + EYE + bob, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
