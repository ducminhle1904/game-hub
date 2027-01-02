// Medusa: rắn trên đầu mổ (nhịp ba bện thành một con), luống đất của Ổ Rắn, bóng gorgon của Tháo Khăn.
import * as THREE from 'three';
import { CLASSES, MEDUSA, cleave } from '../../../../shared/config.ts';
import type { GameEvent } from '../../../../shared/types.ts';
import { SH } from '@hub/core/render/particles.ts';
import type { FxCtx } from '../../contracts.ts';
import { inkStd } from '../tele.ts';
import type { FxPort } from './index.ts';
import { GazeBeams } from './medusa-gaze.ts';
import { Gorgon } from './medusa-gorgon.ts';
import { Serpents } from './medusa-snakes.ts';

const CLODS = 288, /** giây quấn chân, giây rắn chui xuống */ HOLD = 1.2, SINK = 0.4;
interface Strike { on: boolean; id: number; n: number; t: number; yaw: number }
interface Burrow { on: boolean; id: number; t: number; dur: number; x: number; z: number; tx: number; tz: number; x0: number; z0: number; /** giờ bắt đầu chui xuống */ down: number; bit: boolean }
interface Unveil { on: boolean; id: number; t: number; x: number; z: number; /** giây lúc mở mắt, -1 chưa */ open: number; /** giây lúc bị huỷ */ gone: number }
/** đầu rắn nhịp ba: dài (m), phần bề rộng dải, độ cao tâm */
const BITE = { len: 1.1, w: 0.95, y: 0.5 };
const clamp = (k: number) => Math.min(1, Math.max(0, k));
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), p = new THREE.Vector3(), s3 = new THREE.Vector3();

export class MedusaFx {
  readonly root = new THREE.Group();
  private fx: FxPort; private ctx: FxCtx | null = null; private t = 0;
  private snakes = new Serpents(); private gorgon = new Gorgon(); private clods: THREE.InstancedMesh; private nc = 0; /** hai tia nhìn lúc mở mắt */ private rays = new GazeBeams(0.6);
  private strikes: Strike[] = Array.from({ length: 12 }, () => ({ on: false, id: 0, n: 0, t: 0, yaw: 0 }));
  private burrows: Burrow[] = Array.from({ length: 16 }, () => ({ on: false, id: 0, t: 0, dur: 1, x: 0, z: 0, tx: 0, tz: 0, x0: 0, z0: 0, down: 0, bit: false }));
  private unveils: Unveil[] = Array.from({ length: 4 }, () => ({ on: false, id: 0, t: 0, x: 0, z: 0, open: -1, gone: -1 }));
  private head = new THREE.Vector3(); private end = new THREE.Vector3();
  constructor(fx: FxPort) {
    this.fx = fx;
    this.clods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1), inkStd(new THREE.MeshStandardMaterial({ emissive: 0x24140a, roughness: 1, flatShading: true })), CLODS);
    // đất nâu lẫn vụn đá xám
    const tint = new THREE.Color();
    for (let i = 0; i < CLODS; i++) this.clods.setColorAt(i, tint.setHex([0x8a5a30, 0x6e4524, 0xa87a48, 0x9a948a][i % 4]));
    this.clods.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.clods.count = 0; this.clods.frustumCulled = false;
    this.root.add(this.snakes.root, this.gorgon.root, this.clods, this.rays.mesh);
  }
  event(e: GameEvent, c: FxCtx): void {
    this.ctx = c;
    const fx = this.fx;
    if (e.k === 'skill' && c.clsOf(e.id) === 'medusa') {
      const yaw = Math.atan2(e.ax - e.x, e.az - e.z);
      if (e.s === 'a') {
        const k = this.strikes.find((x) => !x.on) ?? this.strikes[0], n = e.n % 3, area = cleave(n, 'medusa');
        Object.assign(k, { on: true, id: e.id, n, t: 0, yaw });
        const far = area.k === 'line' ? area.l : area.k === 'cone' ? area.r : 0, x = e.x + Math.sin(yaw) * far, z = e.z + Math.cos(yaw) * far;
        if (area.k === 'line') { fx.strip(e.x, e.z, yaw, area.l, area.w, 0xb0ff40, 0.25); fx.sparks(x, 0.9, z, 4, 4, 0xf4ffc0, 0x50d020, 0.05); }
        else { if (area.k === 'cone') fx.cone(e.x, e.z, yaw, area.r, area.a, 0x80c830, 0.16); fx.sparks(e.x + Math.sin(yaw) * far * 0.8, 0.9, e.z + Math.cos(yaw) * far * 0.8, 6, 4, 0xe8ff90, 0x40c820, 0.06); }
      } else if (e.s === 'r') {
        if (!e.n) {
          const u = this.unveils.find((x) => !x.on) ?? this.unveils[0];
          Object.assign(u, { on: true, id: e.id, t: 0, x: e.x, z: e.z, open: -1, gone: -1 });
          fx.puff(SH.STAR, e.x, 1.6, e.z, 1, 0, 0xffffff, 0xc8f040, 0.9, 0.3);
        } else {
          const u = this.unveils.find((x) => x.on && x.id === e.id && x.open < 0 && x.gone < 0);
          if (!u) return;
          u.open = u.t; u.x = e.x; u.z = e.z;
          fx.puff(SH.GLOW, e.x, 1.8, e.z, 1, 0, 0xd8ff80, 0x60a010, 1, 0.15);
          fx.fire('castM', e.x, e.z, 0xc8f040, 0.35);
        }
      }
    } else if (e.k === 'asps') {
      for (const a of e.at) {
        const b = this.burrows.find((x) => !x.on) ?? this.burrows[0];
        Object.assign(b, { on: true, id: a.id, t: 0, dur: e.dur, x: a.x, z: a.z, tx: a.x, tz: a.z, x0: e.x, z0: e.z, down: e.dur + HOLD, bit: false });
      }
      fx.chips(e.x, 0.15, e.z, 8, 3, 0x6a5238, 0.1);
    } else if (e.k === 'down' || e.k === 'ghost') {
      for (const u of this.unveils) if (u.on && u.id === e.id && u.open < 0 && u.gone < 0) u.gone = u.t;
    }
  }
  update(dt: number, _now: number, cam: THREE.PerspectiveCamera): void {
    this.t += dt;
    let live = 0, shades = 0;
    for (const k of this.strikes) if (k.on) live += 3;
    for (const b of this.burrows) if (b.on) live++;
    for (const u of this.unveils) if (u.on) shades++;
    this.snakes.begin(live > 8); this.nc = 0;
    for (const k of this.strikes) if (k.on) this.strike(k, dt, cam);
    for (const b of this.burrows) if (b.on) this.burrow(b, dt);
    this.snakes.end();
    this.clods.count = this.nc; if (this.nc) this.clods.instanceMatrix.needsUpdate = true;
    this.gorgon.begin(this.t, cam, shades); this.rays.begin(this.t);
    for (const u of this.unveils) if (u.on) this.unveil(u, dt);
    this.gorgon.end(); this.rays.end();
  }
  clear(): void {
    for (const k of [...this.strikes, ...this.burrows, ...this.unveils]) k.on = false;
    this.snakes.begin(); this.snakes.end(); this.gorgon.begin(this.t); this.gorgon.end(); this.rays.begin(this.t); this.rays.end(); this.clods.count = 0;
  }

  /** rắn từ đầu lao ra: đỉnh sau 33 ms (lúc server tính trúng), giữ một nhịp rồi rút */
  private strike(k: Strike, dt: number, cam: THREE.Camera): void {
    k.t += dt;
    const third = k.n === 2, life = third ? 0.38 : 0.22, h = k.t < life ? this.ctx?.actors.head(k.id, false, this.head) : null;
    if (!h) { k.on = false; return; }
    const area = cleave(k.n, 'medusa'), P = this.snakes.P, hold = third ? 0.22 : 0.1;
    const out = clamp(k.t / 0.033) * (1 - clamp((k.t - hold) / (life - hold)) ** 1.5), thin = 1 - 0.5 * clamp((k.t - hold) / (life - hold));
    const y0 = h.y - 0.25, N = third ? 40 : 18;
    for (let j = 0; j < 3; j++) {
      const yaw = third ? k.yaw : k.yaw + (j - 1 + (k.n ? 0.25 : -0.25)) * (area.k === 'cone' ? area.a * 0.38 : 0.4);
      let far = (area.k === 'line' ? area.l : area.k === 'cone' ? area.r * (j === 1 ? 0.95 : 0.85) : 3) - 0.4;
      // nhịp ba: mũi rắn nhìn từ máy quay dừng đúng mép dải (vật cao hơn sàn trông như lấn xa hơn), thân dừng ở gáy
      if (third) far = this.nose(cam, h.x, h.z, k.yaw, far + 0.4) - BITE.len;
      const fx = Math.sin(yaw), fz = Math.cos(yaw), len = Math.max(0.4, far * out);
      for (let i = 0; i <= N; i++) {
        const d = (i / N) * len, drop = clamp(d / 1.4), low = third ? BITE.y : 0.9;
        let side = 0, y = y0 + (low - y0) * drop + Math.sin(drop * Math.PI) * 0.25;
        if (third) {
          // ba sợi bện quanh nhau, chụm lại ở cổ
          const a = d * 3.2 + (j * Math.PI * 2) / 3 - this.t * 7, r = 0.2 * Math.min(1, d) * (1 - clamp((i / N - 0.78) / 0.2));
          side = Math.cos(a) * r; y += Math.sin(a) * r;
        } else side = Math.sin(d * 2.6 - this.t * 22 + j * 2) * 0.16 * Math.sin((i / N) * Math.PI);
        P[i].set(h.x + fx * d + fz * side, y, h.z + fz * d - fx * side);
      }
      if (third) {
        this.snakes.lay(N + 1, 0.07 * thin, 0.12 * thin, 0);
        // há lúc lao, tới mép thì táp một nhịp rồi rút về
        if (!j && area.k === 'line') this.snakes.bite(h.x + fx * (len - 0.05), BITE.y, h.z + fz * (len - 0.05), yaw, BITE.len * (0.5 + 0.5 * thin), BITE.w * area.w * thin, 1 - clamp((k.t - 0.1) / 0.04));
      }
      else this.snakes.lay(N + 1, 0.05 * thin, 0.1 * thin, 1.7 * thin);
    }
  }

  /** quãng dọc `yaw` tính từ (x, z) để mũi rắn ở độ cao của nó, chiếu từ máy quay xuống sàn, rơi đúng mép `l` */
  private nose(cam: THREE.Camera, x: number, z: number, yaw: number, l: number): number {
    const t = cam.position.y / (cam.position.y - BITE.y), c = (cam.position.x - x) * Math.sin(yaw) + (cam.position.z - z) * Math.cos(yaw);
    return Math.min(l, (l - (1 - t) * c) / t);
  }

  /** một luống đất chạy từ chân Medusa tới con mồi, rắn trồi lên quấn chân */
  private burrow(b: Burrow, dt: number): void {
    b.t += dt;
    if (b.t >= b.down + SINK && b.t >= b.dur + 0.9) { b.on = false; return; }
    const alive = this.ctx?.actors.head(b.id, true, this.end), P = this.snakes.P, fx = this.fx;
    if (alive) { b.tx = alive.x; b.tz = alive.z; } else b.down = Math.min(b.down, Math.max(b.t, b.dur + 0.1));
    const dx = b.tx - b.x0, dz = b.tz - b.z0, l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l;
    // đường luồn lượn nhẹ, dừng ngay mép chân con mồi
    const at = (u: number, out: THREE.Vector3, y: number) => { const w = Math.sin(u * Math.PI * 2.4 + b.id) * 0.3 * Math.sin(u * Math.PI), d = u * Math.max(0, 1 - 0.4 / l); return out.set(b.x0 + dx * d + sx * w, y, b.z0 + dz * d + sz * w); };
    const front = clamp(b.t / b.dur), n = Math.min(40, Math.ceil(l / 0.22));
    for (let i = 1; i <= n && this.nc < CLODS; i++) {
      const u = i / n, age = b.t - u * b.dur;
      if (age < 0) break;
      const k = clamp(age / 0.07) * (1 - clamp((age - 0.6) / 0.5));
      if (k <= 0) continue;
      const r = (0.13 + ((i * 37) % 5) * 0.025) * k, off = (((i * 53) % 7) / 7 - 0.5) * 0.3;
      at(u, p, r * 0.45); p.x += sx * off; p.z += sz * off;
      this.clods.setMatrixAt(this.nc++, m.compose(p, q.setFromEuler(e3.set(i, i * 2.3, i * 0.7)), s3.set(r * 1.25, r * 1.05, r * 1.25)));
    }
    if (b.t < b.dur) {
      // lưng rắn nhấp nhô ngay đầu luống
      for (let i = 0; i <= 10; i++) { const u = clamp(front - (10 - i) * (0.09 / l)); at(u, P[i], 0.08 + Math.max(0, Math.sin(i * 1.3 - b.t * 24)) * 0.17); }
      this.snakes.lay(11, 0.05, 0.11, 1.4);
      return;
    }
    if (!b.bit) {
      b.bit = true;
      fx.chips(b.tx, 0.15, b.tz, 7, 4, 0x6a5238, 0.11); fx.puff(SH.SMOKE, b.tx, 0.2, b.tz, 4, 0.4, 0x8ad060, 0x203810, 0.6, 0.5, { add: false, a: 0.45 });
      if (alive) fx.sparks(b.tx, 0.7, b.tz, 10, 4, 0xe8ff90, 0x40c820);
    }
    const rise = clamp((b.t - b.dur) / 0.033), sink = clamp((b.t - b.down) / SINK), y = -sink * 1.2;
    if (sink >= 1) return;
    const N = 40;
    for (let i = 0; i <= N; i++) {
      const u = i / N, a = u * Math.PI * 4.6 + b.id + b.t * 1.5, tip = clamp((u - 0.86) / 0.14), r = (0.52 - 0.1 * u) * (1 - tip * 0.5);
      P[i].set(b.tx + Math.cos(a) * r, y + 0.04 + u * (alive ? 1 : 0.6) * rise + tip * 0.1, b.tz + Math.sin(a) * r);
    }
    this.snakes.lay(N + 1, 0.09 * (1 - sink * 0.8), 0.11 * (1 - sink * 0.8), 1.5 * (1 - sink));
  }

  private unveil(u: Unveil, dt: number): void {
    u.t += dt;
    // quá lâu không có tin mở mắt thì coi như huỷ
    if (u.open < 0 && u.gone < 0 && u.t > MEDUSA.turn + 0.6) u.gone = u.t;
    const end = u.gone >= 0 ? u.gone : u.open >= 0 ? u.open + 0.4 : -1, fade = end < 0 ? 1 : 1 - clamp((u.t - end) / 0.5);
    if (fade <= 0) { u.on = false; return; }
    if (u.t < MEDUSA.turn * 0.4) return;
    const g = clamp((u.t - MEDUSA.turn * 0.4) / (MEDUSA.turn * 0.55)), grow = 1 - (1 - g) ** 3, open = u.open < 0 ? 0 : clamp((u.t - u.open) / 0.033);
    const since = u.t - u.open, sweep = u.open < 0 ? 0 : clamp(0.55 + since / 0.07), glare = u.open < 0 ? 0 : (1 - clamp((since - 0.1) / 0.45));
    const r = (CLASSES.medusa.skills.r.shape as { r: number }).r, h = glare > 0 ? this.ctx?.actors.head(u.id, false, this.head) : null;
    // hai tia đối nhau từ mắt Medusa, mỗi tia quét nửa vòng nên cả hai đủ một vòng, tàn cùng đĩa
    if (h) for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + 0.35 + clamp(since / 0.4) * Math.PI, w = glare * fade;
      this.rays.add(h.x + Math.sin(a) * 0.55, h.y - 0.45, h.z + Math.cos(a) * 0.55, h.x + Math.sin(a) * r, 0.08, h.z + Math.cos(a) * r, w);
    }
    this.gorgon.add(u.x, u.z, grow, grow * fade, open, sweep, glare, r);
  }
}
