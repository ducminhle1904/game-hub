// Ôm đồ trước ngực: hai tay với tới hai bên món (IK hai khúc), thân ngả ra sau cho có sức nặng, ném thì nhún xuống rồi hất lên.
import * as THREE from 'three';
import { THROW } from '../../../shared/config.ts';
import type { ObjKind } from '../../../shared/types.ts';

/** Món thu nhỏ chừng này khi nằm trong tay, để vừa vòng tay và không che mặt. */
export const HELD_SCALE = 0.78;
/** m, lúc đứng yên. y: đáy món, z: tâm món cách người, r: nửa bề ngang, grip: chỗ tay chạm tính từ đáy */
interface Hold { y: number; z: number; r: number; grip: number }
const HOLDS: Partial<Record<ObjKind, Hold>> = {
  crate: { y: 0.52, z: 0.8, r: 0.4, grip: 0.3 },
  oil: { y: 0.44, z: 0.78, r: 0.38, grip: 0.4 },
  barrel: { y: 0.34, z: 0.84, r: 0.43, grip: 0.5 },
  lantern: { y: 0.6, z: 0.74, r: 0.3, grip: 0.3 },
  idol: { y: 0.4, z: 0.8, r: 0.32, grip: 0.4 },
};
/** giây: chờ nhân vật cúi xuống, nhấc lên, đặt xuống. Món và tay đi cùng nhịp này */
export const BEND = 0.1, LIFT = 0.24, PUT = 0.24;
/** giây: nhún xong, và tay còn vươn theo sau khi món rời tay */
const DIP = THROW.windup * 0.6, FOLLOW = 0.25;

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3();
const Q = new THREE.Quaternion(), QP = new THREE.Quaternion(), QI = new THREE.Quaternion(), AXIS = new THREE.Vector3();
/** Xoay xương theo phép xoay q tính trong hệ thế giới. */
function turn(bone: THREE.Object3D, q: THREE.Quaternion): void {
  bone.parent!.getWorldQuaternion(QP); QI.copy(QP).invert();
  bone.quaternion.premultiply(QP.premultiply(q).premultiply(QI));
  bone.updateWorldMatrix(false, true);
}
/** Đưa bàn tay tới đích: tính khuỷu bằng định lý cos, khuỷu chĩa về phía pole. w: 0 giữ clip, 1 bám hẳn. */
function reach(up: THREE.Object3D, low: THREE.Object3D, hand: THREE.Object3D, to: THREE.Vector3, pole: THREE.Vector3, w: number): void {
  A.setFromMatrixPosition(up.matrixWorld); B.setFromMatrixPosition(low.matrixWorld); C.setFromMatrixPosition(hand.matrixWorld);
  const l1 = A.distanceTo(B), l2 = B.distanceTo(C);
  T.copy(C).lerp(to, w); D.copy(T).sub(A);
  const d = Math.min(D.length(), (l1 + l2) * 0.999); D.normalize(); T.copy(A).addScaledVector(D, d);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
  // khuỷu cũng chuyển dần từ dáng của clip
  E.copy(A).addScaledVector(D, along).addScaledVector(P, out).lerp(B, 1 - w);
  turn(up, Q.setFromUnitVectors(B.sub(A).normalize(), E.sub(A).normalize()));
  B.setFromMatrixPosition(low.matrixWorld); C.setFromMatrixPosition(hand.matrixWorld);
  turn(low, Q.setFromUnitVectors(C.sub(B).normalize(), T.sub(B).normalize()));
}

export class Holding {
  /** 0..1 tay đã bám vào món */ w = 0;
  /** main.ts gọi pose() trong khung này: đang ôm */ asked = false;
  private kind: ObjKind = 'crate'; private bob = 0;
  /** giây từ lúc cúi xuống nhấc */ private up = 9;
  /** giây từ lúc bắt đầu đặt xuống, âm là không đặt */ private down = -1;
  /** giây từ lúc bấm ném, âm là không ném */ private toss = -1;
  /** server đã nhận cú ném, chưa nhận thì đứng nhún chờ */ private go = false; private late = 0;
  private spine: THREE.Object3D; private chest: THREE.Object3D; private arms: THREE.Object3D[][]; private saved: { bone: THREE.Object3D; q: THREE.Quaternion }[]; private dirty = false;
  private rest: number; private pole = new THREE.Vector3(); private grip = new THREE.Vector3();

  constructor(rig: THREE.Object3D) {
    const bone = (n: string) => rig.getObjectByName(n) ?? rig.getObjectByName(n.replace('.', ''))!;
    this.spine = bone('spine'); this.chest = bone('chest');
    this.arms = ['l', 'r'].map((s) => [bone(`upperarm.${s}`), bone(`lowerarm.${s}`), bone(`hand.${s}`)]);
    this.saved = [this.spine, ...this.arms.flatMap((a) => a.slice(0, 2))].map((b) => ({ bone: b, q: new THREE.Quaternion() }));
    rig.updateWorldMatrix(true, true);
    this.rest = this.chest.getWorldPosition(A).y;
  }
  get tossing(): boolean { return this.toss >= 0; }
  reset(): void { this.restore(); this.w = 0; this.asked = false; this.toss = this.down = -1; this.go = false; }
  /** đang ôm, đang ném, hoặc tay chưa về hẳn */ get busy(): boolean { return this.asked || this.toss >= 0 || this.w > 0; }
  /** tay theo món xuống tới sàn rồi mới buông */ lower(): void { this.down = 0; }
  /** Bắt đầu nhún ném. sure: server đã báo ném. Trả số giây nữa món rời tay. */
  heave(sure: boolean): number {
    if (this.toss < 0) { this.toss = this.late = 0; this.go = false; }
    if (sure) this.go = true;
    return Math.max(0, THROW.windup - this.toss);
  }
  /** Chỗ của món (đáy, tâm) trong tay người đứng ở x, y, z quay hướng yaw. */
  pose(kind: ObjKind, x: number, y: number, z: number, yaw: number, out: THREE.Vector3): THREE.Vector3 {
    if (!this.busy) this.up = 0;
    this.kind = kind; this.asked = true; this.down = -1;
    const h = HOLDS[kind] ?? HOLDS.crate!, f = h.z + this.push();
    return out.set(x + Math.sin(yaw) * f, y + h.y + this.bob + this.lift(), z + Math.cos(yaw) * f);
  }
  /** nhún xuống rồi hất lên, m */
  private lift(): number { const t = this.toss; return t < 0 ? 0 : t < DIP ? -0.2 * Math.sin((t / DIP) * Math.PI * 0.5) : (-0.2 + 0.75 * Math.min(1, (t - DIP) / (THROW.windup - DIP))) * this.after(); }
  private push(): number { const t = this.toss; return t < DIP ? 0 : 0.3 * Math.min(1, (t - DIP) / (THROW.windup - DIP)) * this.after(); }
  /** món đã rời tay: tay vươn theo rồi thu về */
  private after(): number { return 1 - Math.max(0, Math.min(1, (this.toss - THROW.windup) / FOLLOW)); }
  /** Trả xương về clip trước khi mixer chạy: mixer bỏ qua xương mà clip không đổi giữa hai khung. */
  restore(): void { if (this.dirty) { for (const s of this.saved) s.bone.quaternion.copy(s.q); this.dirty = false; } }
  /** Gọi sau mixer, khi gốc nhân vật đã ở đúng chỗ của khung này. */
  apply(dt: number, root: THREE.Object3D, yaw: number): void {
    if (this.toss >= 0) {
      this.toss += dt;
      if (!this.go && this.toss > DIP) { this.toss = DIP; if ((this.late += dt) > 0.6) this.toss = -1; }
      if (this.toss > THROW.windup + FOLLOW) this.toss = -1;
    }
    this.restore();
    this.up += dt;
    if (this.down >= 0 && (this.down += dt) > PUT) this.down = -1;
    const on = this.asked || this.toss >= 0 || this.down >= 0;
    // 1 = tay ở sát sàn
    const sink = this.down >= 0 ? (this.down / PUT) ** 2 : (1 - Math.max(0, Math.min(1, (this.up - BEND) / LIFT))) ** 3;
    this.asked = false;
    this.w = Math.max(0, Math.min(1, this.w + (on ? dt / 0.12 : -dt / 0.18)));
    if (this.w <= 0) { this.bob = 0; return; }
    root.updateWorldMatrix(true, true);
    this.bob += ((this.chest.getWorldPosition(A).y - root.position.y - this.rest) * 0.7 - this.bob) * Math.min(1, dt * 18);
    for (const s of this.saved) s.q.copy(s.bone.quaternion);
    this.dirty = true;
    const k = this.w * this.w * (3 - 2 * this.w), sn = Math.sin(yaw), cs = Math.cos(yaw), h = HOLDS[this.kind] ?? HOLDS.crate!;
    // ngả sau khi ôm, cúi khi nhún, ưỡn khi hất
    const lean = this.toss < 0 ? -0.13 : this.toss < DIP ? -0.13 + 0.38 * (this.toss / DIP) : 0.25 - 0.45 * Math.min(1, (this.toss - DIP) / 0.12);
    turn(this.spine, Q.setFromAxisAngle(AXIS.set(cs, 0, -sn), lean * k));
    const f = h.z + this.push() - 0.2, y = root.position.y + (h.y + this.bob + this.lift()) * (1 - sink) + h.grip;
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1, [up, low, hand] = this.arms[i];
      this.grip.set(root.position.x + sn * f + cs * side * h.r, y, root.position.z + cs * f - sn * side * h.r);
      this.pole.set(cs * side * 0.8 - sn * 0.2, -0.7, -sn * side * 0.8 - cs * 0.2);
      reach(up, low, hand, this.grip, this.pole, k);
    }
  }
}
