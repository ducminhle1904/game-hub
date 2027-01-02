// Đuôi của cáo: chín đuôi Hồ Tinh, hay một đuôi của Cáo Con và con cáo nhỏ. Clip không đụng tới đuôi, mọi chuyển động ở đây: dáng theo tên clip đang diễn,
// sóng chạy từ gốc ra chót, trễ lại khi thân xoay, không xuyên sàn. Tắt đuôi bằng cách thu xương gốc của nó về 0; đuôi còn lại tự giãn ra cho đều.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';

/** dáng nghỉ trong fox.json, xoè hình nón: hai đuôi cạnh nhau lệch STEP độ quanh trục lưng, mỗi đuôi ngả ra sau LEAN độ; đuôi dài LEN mét. Trùng STEP, LEAN, LEN ở packages/assets/tools/dungeon/beasts/fox.py */
const REST = { step: 21, lean: 35, len: 2.5 }, D = Math.PI / 180;
/** mất ba đuôi một lần, rải đều cả nan: chỗ này chỉ số đuôi (0..8) nào đi trước */
const GONE = [1, 4, 7, 0, 3, 6, 2, 8, 5];
/** spread: nửa góc xoè của chín đuôi; lean: ngả ra sau, 90 = duỗi ngang, 150 = quặp xuống bụng; one: lean của con một đuôi; curl: cong mỗi đốt; sway: biên độ sóng; hz: nhịp sóng; limp: buông xuống đất 0..1 (độ, trừ hz và limp) */
interface Mood { spread: number; lean: number; one: number; curl: number; sway: number; hz: number; limp: number }
const mood = (spread: number, lean: number, one: number, curl: number, sway: number, hz: number, limp = 0): Mood => ({ spread, lean, one, curl, sway, hz, limp });
// góc camera của game cao chừng 52 độ: nan ngả 55 đến 70 thì hướng nào cũng đếm được đuôi, dựng đứng hơn là nhìn từ sau các đuôi chập làm một
const IDLE = mood(86, 58, 62, 9, 6, 0.32);
const MOODS: Record<string, Mood> = {
  idle: IDLE, walk: mood(76, 64, 76, 7, 7, 0.9), run: mood(56, 80, 92, 4, 8, 1.9), stalk: mood(50, 88, 98, 5, 4, 0.8), pounce: mood(66, 72, 84, 4, 7, 1.2), land: mood(92, 48, 48, 8, 5, 1.2),
  sweep: mood(70, 88, 92, 2, 4, 1.5), toss: mood(100, 30, 30, 6, 5, 1.6), sing: mood(98, 36, 44, 8, 9, 0.5), stun: mood(70, 84, 112, -4, 9, 0.5), fall: mood(84, 74, 86, 0, 12, 1.4, 0.3), down: mood(88, 84, 92, 2, 5, 0.4, 0.9), rise: mood(76, 68, 80, 2, 8, 1, 0.3),
  peek: mood(78, 52, 52, 10, 15, 1.7), cower: mood(40, 132, 150, -14, 2, 2.4, 0.5), flee: mood(40, 88, 104, 0, 7, 2.2), hit: mood(96, 44, 60, 4, 12, 1.6), die: mood(88, 92, 104, 2, 3, 0.3, 1), hop: mood(60, 60, 74, 6, 8, 1.4), spit: mood(80, 34, 40, 8, 6, 1.4),
};
interface Tail { bones: [THREE.Object3D, THREE.Object3D, THREE.Object3D]; side: THREE.Vector3; back: THREE.Vector3; undo: THREE.Quaternion; /** 1 = còn, 0 = đã mất */ k: number; /** góc trong nan */ at: number }

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q = new THREE.Quaternion(), p = new THREE.Quaternion(), up = new THREE.Quaternion(), away = new THREE.Quaternion(), dir = new THREE.Vector3(), lay = new THREE.Vector3(), at = new THREE.Vector3();
/** hướng của một đuôi trong nan phẳng: lệch `turn` trong mặt nan, cả mặt nan ngả ra sau `lean` (radian) */
const aim = (out: THREE.Quaternion, turn: number, lean: number): THREE.Quaternion => out.setFromAxisAngle(X, -lean).multiply(p.setFromAxisAngle(Z, turn));

export class Tails {
  private list: Tail[] = []; /** đích đi trước, dáng đuổi theo sau: đổi clip thì đuôi tăng tốc dần chứ không giật */ private aimed: Mood = { ...IDLE }; private now: Mood = { ...IDLE }; private phase = 0; private lag = 0; private yaw = 0; private fresh = true; private hips: THREE.Object3D; private left: number;
  /** model: xương còn ở dáng nghỉ. only: con một đuôi, chỉ dùng đuôi giữa */
  constructor(model: THREE.Object3D, private only = false) {
    this.hips = model.getObjectByName('hips')!;
    for (let i = 1; i <= 9; i++) {
      const rest = new THREE.Quaternion().setFromAxisAngle(Z, (5 - i) * REST.step * D).multiply(p.setFromAxisAngle(X, -REST.lean * D));
      this.list.push({ bones: ['a', 'b', 'c'].map((c) => model.getObjectByName(`tail${i}${c}`)!) as Tail['bones'], side: X.clone().applyQuaternion(rest), back: Z.clone().applyQuaternion(rest), undo: rest.invert(), k: 1, at: (5 - i) * REST.step * D });
    }
    this.left = only ? 1 : 9;
  }
  /** còn mấy đuôi; snap: đặt luôn, không diễn (vào lại giữa trận) */
  set(n: number, snap = false): void { this.left = this.only ? 1 : n; if (snap) this.fresh = true; }
  reset(): void { this.left = this.only ? 1 : 9; this.fresh = true; this.phase = this.lag = 0; }
  /** dáng chỉ còn một đuôi giữa (con cáo nhỏ), trả về thì về đúng số đuôi cũ */
  single(on: boolean): void { if (on !== this.only) { this.only = on; this.fresh = true; } }

  /** clip: tên clip đang diễn ở nửa thân dưới; phase: lệch sóng giữa các con; root: gốc nhân vật đã đặt chỗ của khung này */
  update(dt: number, clip: string, phase: number, root: THREE.Object3D): void {
    const want = MOODS[clip.slice(clip.indexOf('/') + 1)] ?? IDLE, m = this.now, k = this.fresh ? 1 : damp(14, dt), yaw = root.rotation.y;
    for (const key of Object.keys(m) as (keyof Mood)[]) { this.aimed[key] += (want[key] - this.aimed[key]) * k; m[key] += (this.aimed[key] - m[key]) * k; }
    this.phase = (this.phase + m.hz * dt * Math.PI * 2) % (Math.PI * 200);
    const spun = this.fresh ? 0 : Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) / Math.max(dt, 1e-3);
    this.yaw = yaw; this.lag += (THREE.MathUtils.clamp(-spun * 0.16, -0.7, 0.7) - this.lag) * (this.fresh ? 1 : damp(6, dt));
    // hông so với gốc nhân vật, để biết đâu là sàn
    root.updateWorldMatrix(true, false); this.hips.updateWorldMatrix(true, false);
    root.getWorldQuaternion(up).invert().multiply(this.hips.getWorldQuaternion(q)); away.copy(up).invert();
    const size = this.hips.getWorldScale(at).y, alive = this.only ? 1 : this.left, half = this.only ? 0 : m.spread * (0.6 + 0.4 * (alive - 1) / 8) * D;
    let rank = 0;
    for (let i = 0; i < 9; i++) {
      const t = this.list[i], on = this.only ? i === 4 : GONE.indexOf(i) >= 9 - alive;
      t.k = this.fresh ? +on : Math.max(0, Math.min(1, t.k + (on ? dt : -dt) / 0.35));
      // co lại có phồng lên một nhịp trước khi mất
      const s = t.k * t.k * (3 - 2 * t.k) * (1 + 0.5 * Math.sin(Math.PI * t.k) * (on ? 0 : 1));
      t.bones[0].scale.setScalar(Math.max(1e-4, s));
      if (on) { const slot = alive > 1 ? half * (1 - (2 * rank++) / (alive - 1)) : 0; t.at += (slot - t.at) * (this.fresh ? 1 : damp(5, dt)); }
      if (t.k <= 0) continue;
      const w = this.phase + phase - (this.only ? 0 : i * 1.1), wave = m.sway * D;
      // nan so le trước sau một chút cho có bề dày
      aim(q, t.at + wave * 0.5 * Math.sin(w), ((this.only ? m.one : m.lean + (i % 2 ? 5 : -5)) + m.sway * 0.35 * Math.sin(w * 0.7 + 1)) * D);
      // trễ lại khi thân xoay: quay cả đuôi quanh trục đứng của thân
      q.premultiply(p.setFromAxisAngle(Y, this.lag));
      // sàn: chót đuôi không thấp hơn 15 cm; buông thì hạ dần xuống đó
      dir.copy(Y).applyQuaternion(q).applyQuaternion(up); t.bones[0].getWorldPosition(at);
      const low = THREE.MathUtils.clamp((0.15 - at.y / size) / REST.len, -0.95, 0.5), y = Math.max(low, dir.y + (low - dir.y) * m.limp * 0.9);
      if (Math.abs(y - dir.y) > 1e-4) {
        const flat = Math.hypot(dir.x, dir.z) || 1e-3, g = Math.sqrt(1 - y * y) / flat;
        lay.set(dir.x * g, y, dir.z * g); q.premultiply(p.copy(away).multiply(p2.setFromUnitVectors(dir, lay)).multiply(up));
      }
      t.bones[0].quaternion.copy(q).multiply(t.undo);
      for (let j = 1; j < 3; j++) t.bones[j].quaternion.setFromAxisAngle(t.side, (m.curl + m.sway * 0.6 * Math.sin(w * 0.7 + 1 - j)) * D * (1 - m.limp * 0.7)).multiply(p.setFromAxisAngle(t.back, wave * (0.6 + j * 0.5) * Math.sin(w - j * 0.95) + this.lag * 0.45));
    }
    this.fresh = false;
  }
}
const p2 = new THREE.Quaternion();
