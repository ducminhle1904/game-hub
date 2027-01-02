// Đường đi của món đang được khiêng: nhấc lên tay, đặt xuống, bay theo parabol, chạm đất rồi nảy.
import * as THREE from 'three';
import type { ObjKind, V2 } from '../../../shared/types.ts';
import { BEND, HELD_SCALE, LIFT, PUT } from './holding.ts';
import type { ObjView } from './stage-objs.ts';

/** m/s², nặng hơn thật một chút cho cú ném gọn */ const G = 22;
/** m, để xoay quanh tâm chứ không quanh đáy */
const HEIGHT: Partial<Record<ObjKind, number>> = { crate: 1, oil: 1.2, barrel: 1.5, lantern: 1.2, idol: 1.2 };
const QUARTER = Math.PI / 2;

interface Move {
  v: ObjView; mode: 'hold' | 'put' | 'fly' | 'rest'; t: number; dur: number;
  /** đáy món lúc bắt đầu chặng, và chỗ tới */ from: THREE.Vector3; to: THREE.Vector3;
  /** đáy món lúc này, chưa tính nghiêng */ pos: THREE.Vector3;
  yaw: number; yaw0: number; yawTo: number; s: number; s0: number;
  vy: number; axis: THREE.Vector3; spin: number; tilt: number; hop: number;
  /** giây nữa rời tay, âm là không ném */ wait: number; aim: V2; left: number;
  /** đã rời tay, chờ server báo chỗ nằm */ loose: boolean;
}
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), MID = new THREE.Vector3();
const near = (yaw: number, base: number) => base + Math.round((yaw - base) / QUARTER) * QUARTER;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const out3 = (k: number) => 1 - (1 - k) ** 3;

export class Carry {
  /** món vừa chạm đất; hard = bị ném */ onLand: ((kind: ObjKind, x: number, z: number, hard: boolean) => void) | null = null;
  private moves = new Map<number, Move>();

  /** Tay ai đó còn giữ món này, chưa ném đi. */
  free(id: number): boolean { return !this.moves.get(id)?.loose; }
  /** Gọi mỗi khung khi món nằm trong tay: at là chỗ của đáy món. */
  hold(v: ObjView, at: THREE.Vector3, yaw: number): void {
    let m = this.moves.get(v.def.id);
    if (m?.loose) return;
    if (!m || m.mode !== 'hold') {
      const far = Math.hypot(v.root.position.x - at.x, v.root.position.z - at.z) > 3.5;
      m = this.start(v, m, 'hold', BEND + LIFT);
      if (far) { m.t = m.dur; m.from.copy(at); }
    }
    m.to.copy(at); m.yawTo = yaw;
  }
  fly(v: ObjView, from: V2, to: V2, dur: number, wait: number): void {
    let m = this.moves.get(v.def.id);
    if (!m || m.mode !== 'hold') { m = this.start(v, m, 'hold', 0.01); m.to.set(from.x, 1, from.z); m.from.copy(m.to); m.pos.copy(m.to); wait = 0; }
    m.wait = wait; m.aim = { x: to.x, z: to.z }; m.left = Math.max(0.2, dur - wait);
  }
  /** Server báo trạng thái món. Trả true khi món còn đang chuyển động và lớp này giữ vị trí. */
  set(v: ObjView, st: number, x: number, z: number, snap: boolean, gone: boolean): boolean {
    const m = this.moves.get(v.def.id);
    if (!m) return false;
    if (gone || snap || (st !== 1 && Math.hypot(m.pos.x - x, m.pos.z - z) > 10)) { this.end(m); return false; }
    if (st === 1) { if (m.mode !== 'hold') m.loose = false; return true; }
    m.loose = false;
    if (m.mode === 'fly') { m.aim.x = x; m.aim.z = z; }
    else if (m.mode === 'hold') { this.start(v, m, 'put', PUT); m.to.set(x, 0, z); m.yawTo = near(m.yaw, this.base(v)); }
    else m.to.set(x, 0, z);
    return true;
  }
  /** Tâm các món đang trong tay hoặc đang bay quanh đây, để shader đừng khoét chúng. */
  centres(me: V2, out: THREE.Vector3[]): void {
    let n = 0;
    for (const m of this.moves.values()) {
      if (n >= out.length || Math.hypot(m.pos.x - me.x, m.pos.z - me.z) > 8) continue;
      const c = out[n++].copy(m.pos); c.y += ((HEIGHT[m.v.def.kind] ?? 1) * m.s) / 2;
    }
    while (n < out.length) out[n++].set(0, -99, 0);
  }
  clear(): void { this.moves.clear(); }

  update(dt: number): void {
    for (const m of this.moves.values()) {
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      if (m.mode === 'hold') {
        const e = m.t < BEND && m.dur > BEND ? 0 : out3(Math.min(1, (m.t - (m.dur > BEND ? BEND : 0)) / Math.max(0.01, m.dur - (m.dur > BEND ? BEND : 0))));
        m.pos.lerpVectors(m.from, m.to, e); m.s = m.s0 + (HELD_SCALE - m.s0) * e; m.yaw = m.yaw0 + wrap(m.yawTo - m.yaw0) * e;
        if (m.wait >= 0 && (m.wait -= dt) < 0) this.launch(m);
      } else if (m.mode === 'put') {
        const e = out3(k);
        m.pos.set(m.from.x + (m.to.x - m.from.x) * e, m.from.y * (1 - k * k), m.from.z + (m.to.z - m.from.z) * e);
        m.s = m.s0 + (1 - m.s0) * e; m.yaw = m.yaw0 + wrap(m.yawTo - m.yaw0) * e;
        if (k >= 1) this.land(m, false);
      } else if (m.mode === 'fly') {
        const t = Math.min(m.t, m.dur);
        m.pos.set(m.from.x + (m.to.x - m.from.x) * k, Math.max(0, m.from.y + m.vy * t - (G * t * t) / 2), m.from.z + (m.to.z - m.from.z) * k);
        m.s = m.s0 + (1 - m.s0) * Math.min(1, t / 0.18); m.yaw = m.yaw0 + wrap(m.yawTo - m.yaw0) * k; m.tilt = m.spin * k;
        if (k >= 1) this.land(m, true);
      } else {
        // nảy: mỗi cú thấp hơn hẳn cú trước, trượt nốt quãng còn lại
        const h = m.hop, T = 2 * Math.sqrt((2 * h) / G);
        m.pos.x += (m.to.x - m.pos.x) * Math.min(1, dt * 9); m.pos.z += (m.to.z - m.pos.z) * Math.min(1, dt * 9);
        if (h > 0.012) {
          const q = Math.min(1, m.t / T);
          m.pos.y = 4 * h * q * (1 - q); m.tilt = Math.sin(q * Math.PI) * h * 0.9;
          if (q >= 1) { m.t = 0; m.hop *= 0.2; }
        } else { m.pos.y = 0; m.tilt = 0; if (!m.loose && Math.hypot(m.to.x - m.pos.x, m.to.z - m.pos.z) < 0.01) { this.end(m); m.v.root.position.set(m.to.x, 0, m.to.z); continue; } }
      }
      this.place(m);
    }
  }

  private base(v: ObjView): number { return (v.def.r * Math.PI) / 180; }
  private start(v: ObjView, old: Move | undefined, mode: Move['mode'], dur: number): Move {
    const m: Move = old ?? {
      v, mode, t: 0, dur, from: new THREE.Vector3(), to: new THREE.Vector3(), pos: v.root.position.clone(), yaw: 2 * Math.atan2(v.root.quaternion.y, v.root.quaternion.w), yaw0: 0, yawTo: 0, s: 1, s0: 1,
      vy: 0, axis: new THREE.Vector3(1, 0, 0), spin: 0, tilt: 0, hop: 0, wait: -1, aim: { x: 0, z: 0 }, left: 0, loose: false,
    };
    m.mode = mode; m.t = 0; m.dur = dur; m.from.copy(m.pos); m.yaw0 = m.yaw; m.s0 = m.s; m.tilt = 0; m.wait = -1;
    v.held = true; this.moves.set(v.def.id, m);
    return m;
  }
  private launch(m: Move): void {
    const { aim, left } = m;
    this.start(m.v, m, 'fly', left);
    const dx = aim.x - m.pos.x, dz = aim.z - m.pos.z, d = Math.hypot(dx, dz), crate = m.v.def.kind === 'crate';
    // thùng gỗ chạm đất sớm một chút rồi trượt tới chỗ nằm; bình và thùng nổ vỡ ngay chỗ chạm
    const slide = crate ? Math.min(0.55, d * 0.12) : 0, f = d > 0.01 ? (d - slide) / d : 1;
    m.to.set(m.pos.x + dx * f, 0, m.pos.z + dz * f);
    m.vy = (G * left) / 2 - m.pos.y / left;
    if (d > 0.01) m.axis.set(dz / d, 0, -dx / d);
    // thùng gỗ phải đáp đúng mặt: quăng xa thì lộn trọn một vòng, gần thì bay thẳng
    m.spin = crate ? (d > 3.5 ? Math.PI * 2 : 0) : d * 0.75;
    m.yawTo = near(m.yaw, this.base(m.v)); m.loose = true;
  }
  private land(m: Move, hard: boolean): void {
    const kind = m.v.def.kind;
    this.onLand?.(kind, m.pos.x, m.pos.z, hard);
    if (hard) m.to.set(m.aim.x, 0, m.aim.z);
    m.mode = 'rest'; m.t = 0; m.tilt = 0; m.s = 1; m.yaw = m.yawTo; m.pos.y = 0;
    m.hop = kind !== 'crate' && hard ? 0 : hard ? 0.3 : 0.05;
  }
  private end(m: Move): void {
    this.moves.delete(m.v.def.id);
    m.v.held = false; m.v.root.scale.setScalar(1); m.v.root.quaternion.setFromAxisAngle(UP, m.mode === 'rest' ? m.yaw : this.base(m.v));
  }
  private place(m: Move): void {
    const r = m.v.root, h = ((HEIGHT[m.v.def.kind] ?? 1) * m.s) / 2;
    r.scale.setScalar(m.s); r.quaternion.setFromAxisAngle(UP, m.yaw);
    if (m.tilt) r.quaternion.premultiply(Q.setFromAxisAngle(m.axis, m.tilt));
    MID.set(0, h, 0).applyQuaternion(r.quaternion);
    r.position.set(m.pos.x - MID.x, m.pos.y + h - MID.y, m.pos.z - MID.z);
  }
}
