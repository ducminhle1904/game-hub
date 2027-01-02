// Thú của Circe: mỗi loài đúng hai InstancedMesh (thân, chân). Chân quay theo quãng đường đã đi nên bàn chân đứng yên khi chạm đất.
import * as THREE from 'three';
import { loadSolids } from './assets.ts';
import { surface } from './materials.ts';

export type Beast = 'pig' | 'wolf' | 'lion';
export interface BeastView { id: number; kind: Beast; x: number; z: number; yaw: number; bite: boolean; /** phóng to theo cỡ con quái đã hoá */ size?: number }
export const BEAST_CAP: Record<Beast, number> = { pig: 30, wolf: 16, lion: 4 };
const KINDS = Object.keys(BEAST_CAP) as Beast[];
/** lệch pha bốn chân theo thứ tự hông: chạy nước kiệu, hai chân chéo đi cùng nhau */
const OFFSET = [0, 0.5, 0.5, 0];
/** thời gian hiện ra, biến mất, và một nhịp cắn (giây) */
const GROW = 0.15, BITE = 0.3;

/** Cú vồ của sư tử: fx báo, `Beasts` đưa con sư tử gần nhất bay theo cung; `at` là chỗ thân đang ở, để vẽ bóng. */
export interface Pounce { x: number; z: number; tx: number; tz: number; dur: number; t: number; id?: number; ox: number; oz: number; at: { x: number; y: number; z: number } }
const pounces: Pounce[] = [];
export function pounceBeast(x: number, z: number, tx: number, tz: number, dur: number): Pounce {
  const p: Pounce = { x, z, tx, tz, dur, t: 0, ox: x, oz: z, at: { x, y: 0, z } };
  pounces.push(p);
  return p;
}
const HIGH = 1.6, SHORT = 0.9, SETTLE = 0.15;

interface State { kind: Beast; x: number; z: number; yaw: number; dist: number; move: number; size: number; bite: number; biting: boolean; seen: number; big: number }
interface Rig { body: THREE.InstancedMesh; legs: THREE.InstancedMesh; hips: number[][]; n: number }

const LIFT: Record<Beast, THREE.Color> = { pig: new THREE.Color(2.3, 1.9, 1.7), wolf: new THREE.Color(1.9, 1.7, 1.4), lion: new THREE.Color(1.4, 1.35, 1.2) };
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const P = new THREE.Vector3(), S = new THREE.Vector3();

export class Beasts {
  readonly root = new THREE.Group();
  private rigs: Partial<Record<Beast, Rig>> = {};
  private all = new Map<number, State>();
  private frame = 0;

  async load(): Promise<void> {
    const parts = await loadSolids('circe_beasts'), mat = surface({ vertexColors: true, roughness: 0.7 });
    for (const kind of KINDS) {
      const body = parts.get(`${kind}_body`), leg = parts.get(`${kind}_leg`);
      if (!body || !leg || this.rigs[kind]) continue;
      const mesh = (g: THREE.BufferGeometry, cap: number) => {
        const m = new THREE.InstancedMesh(g, mat, cap);
        // khối bao tính lúc chưa có con nào là rỗng, three sẽ cắt bỏ mãi
        m.frustumCulled = false; m.castShadow = true; m.count = 0; this.root.add(m);
        // đèn hầm tím xanh nuốt màu hồng, vàng: nhân sáng màu cho đọc được
        for (let i = 0; i < cap; i++) m.setColorAt(i, LIFT[kind]);
        return m;
      };
      this.rigs[kind] = { body: mesh(body, BEAST_CAP[kind]), legs: mesh(leg, BEAST_CAP[kind] * 4), hips: body.userData.hips as number[][], n: 0 };
    }
  }

  ready(kind: Beast): boolean { return !!this.rigs[kind]; }

  update(list: readonly BeastView[], dt: number): void {
    const frame = ++this.frame;
    for (const v of list) {
      let s = this.all.get(v.id);
      if (!s) this.all.set(v.id, (s = { kind: v.kind, x: v.x, z: v.z, yaw: v.yaw, dist: v.id * 0.37, move: 0, size: 0, bite: 0, biting: false, seen: 0, big: 1 }));
      const d = Math.hypot(v.x - s.x, v.z - s.z), step = d < 2 ? d : 0;
      s.dist += step;
      s.move += ((step > dt * 0.05 ? 1 : 0) - s.move) * Math.min(1, dt * 14);
      if (v.bite && !s.biting) s.bite = BITE;
      s.biting = v.bite; s.kind = v.kind; s.x = v.x; s.z = v.z; s.yaw = v.yaw; s.seen = frame; s.big = v.size ?? 1;
    }
    for (const k of KINDS) { const r = this.rigs[k]; if (r) r.n = 0; }
    for (let i = pounces.length - 1; i >= 0; i--) if ((pounces[i].t += dt) >= pounces[i].dur + SETTLE) pounces.splice(i, 1);
    for (const p of pounces) {
      if (p.id !== undefined) continue;
      let near = 2.5;
      for (const [id, s] of this.all) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (s.kind === 'lion' && d < near) { near = d; p.id = id; p.ox = s.x; p.oz = s.z; } }
    }
    for (const [id, s] of this.all) {
      const gone = s.seen !== frame;
      s.size = Math.max(0, Math.min(1, s.size + (gone ? -dt : dt) / GROW));
      if (gone && s.size === 0) { this.all.delete(id); continue; }
      s.bite = Math.max(0, s.bite - dt);
      const r = this.rigs[s.kind];
      if (!r || r.n >= BEAST_CAP[s.kind]) continue;
      const i = r.n++;
      let x = s.x, y = 0, z = s.z, yaw = s.yaw, tilt = 0;
      const p = pounces.find((q) => q.id === id);
      if (p) {
        // server dừng sư tử sát con quái, còn snapshot đi trễ: tự tính đường bay rồi trả dần về snapshot
        const u = Math.min(1, p.t / p.dur), dx = p.tx - p.ox, dz = p.tz - p.oz, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - SHORT) / d;
        const back = Math.max(0, (p.t - p.dur) / SETTLE);
        x = p.ox + dx * k * u; z = p.oz + dz * k * u; y = Math.sin(u * Math.PI) * HIGH;
        x += (s.x - x) * back; z += (s.z - z) * back;
        yaw = Math.atan2(dx, dz); tilt = u < 1 ? -Math.cos(u * Math.PI) * 0.45 : 0;
        p.at.x = x; p.at.y = y; p.at.z = z;
      }
      const air = y > 0.01;
      if (air) s.move = 0;
      M.compose(P.set(x, y, z), Q.setFromEuler(E.set(tilt, yaw, 0, 'YXZ')), S.setScalar(s.size * s.big));
      const snap = s.bite > 0 ? Math.sin((1 - s.bite / BITE) * Math.PI) : 0;
      // cắn: chỉ thân chồm tới, chân đứng yên tại chỗ
      L.compose(P.set(0, snap * 0.06, snap * 0.22), Q.setFromEuler(E.set(snap * 0.18, 0, 0)), S.setScalar(1));
      r.body.setMatrixAt(i, L.premultiply(M));
      for (let j = 0; j < 4; j++) {
        const [hx, hy, hz] = r.hips[j];
        // nửa chu kỳ chống đất bàn chân lùi đúng bằng quãng thân tiến (chu kỳ = 4 biên độ), nửa sau nhấc lên vung tới
        const a = hy * 0.4, p = (s.dist / (4 * a) + OFFSET[j]) % 1;
        const z = (p < 0.5 ? a * (1 - 4 * p) : a * (4 * p - 3)) * s.move;
        const lift = p < 0.5 ? 0 : Math.sin((p - 0.5) * 2 * Math.PI) * 0.22 * s.move;
        const len = Math.hypot(z, hy) / hy;
        // trên không: chân trước vươn tới, chân sau duỗi ra sau, không đạp
        L.compose(P.set(hx, hy, hz), Q.setFromEuler(E.set(air ? (hz > 0 ? -0.9 : 0.9) : -Math.atan2(z, hy), 0, 0)), S.set(1, len * (1 - lift), 1));
        r.legs.setMatrixAt(i * 4 + j, L.premultiply(M));
      }
    }
    for (const k of KINDS) {
      const r = this.rigs[k];
      if (!r) continue;
      r.body.count = r.n; r.legs.count = r.n * 4;
      r.body.instanceMatrix.needsUpdate = r.legs.instanceMatrix.needsUpdate = true;
    }
  }
}
