// Ghim bàn chân thú bốn chân xuống đất. Clip đi chỉ có một tốc độ lùi cho cả bốn chân, mà thân vừa đi vừa xoay thì mỗi chân cần một tốc độ khác (chân trước quét ngang khi cua),
// nên lúc chạm đất từng bàn chân giữ nguyên chỗ trên mặt đất, lúc nhấc lên thì trả dần về clip. Cua gắt tới hết tầm chân thì nhấc lên bước lại một bước ngắn, như thú thật. Chỉ chỉnh xương sau mixer, không đụng vị trí thân.
import * as THREE from 'three';

/** khớp gốc, khớp gối, bàn chân */
const LEGS = [['armL', 'foreL', 'handL'], ['armR', 'foreR', 'handR'], ['thighL', 'shinL', 'footL'], ['thighR', 'shinR', 'footR']] as const;
/** cao hơn mặt đất chừng này (m) thì bàn chân bắt đầu buông, chừng này thì buông hẳn; lệch khỏi clip nhiều nhất (con to, con nhỏ: chân con nhỏ với không tới nửa mét); tốc độ trả về clip (1/giây) */
const TOUCH = 0.02, FREE = 0.06, REACH = 0.5, SHORT = 0.36, BACK = 16;
/** lệch quá `want` m mà chưa chân nào khác đang bước thì bước lại, quá `must` thì bước ngay (nhiều nhất hai chân một lúc); một bước dài `sec` giây, nhấc cao `up` m; đặt chân đón trước `lead` giây quét, nhiều nhất `ahead` m */
const STEP = { want: 0.2, must: 0.3, sec: 0.13, up: 0.13, lead: 0.12, ahead: 0.22 };
interface Leg { bones: [THREE.Object3D, THREE.Object3D, THREE.Object3D]; clip: THREE.Quaternion[]; /** độ cao bàn chân lúc đứng, theo model */ rest: number; /** chỗ clip đặt bàn chân ở khung trước */ last: THREE.Vector3; /** đang lệch khỏi clip: ngang trên mặt đất, y là độ nhấc thêm */ off: THREE.Vector3; /** đang bước lại: 0..1, -1 = không; lệch lúc bắt đầu bước */ step: number; from: THREE.Vector3 }

const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion();
const H = v(), K = v(), F = v(), G = v(), A = v(), B = v(), turn = q(), paw = q(), up = q(), L = v(), M = new THREE.Matrix4();
/** xoay xương một góc tính theo thế giới, quanh gốc của nó */
function spin(b: THREE.Object3D, world: THREE.Quaternion): void {
  b.parent!.getWorldQuaternion(up);
  b.quaternion.premultiply(up).premultiply(world).premultiply(up.invert());
  b.updateWorldMatrix(false, true);
}

export class Plant {
  private legs: Leg[] = []; private fresh = true; private bent = false; /** chỗ của thân ở khung trước */ private was = new THREE.Matrix4();
  /** gọi lúc xương còn ở dáng nghỉ */
  constructor(model: THREE.Object3D) {
    model.updateMatrixWorld(true);
    // thân đã mang cỡ của loài: con nhỏ phải chia lại, không thì `update` nhân cỡ hai lần và tưởng chân đang nhấc. Con to (cọp) giữ dư vài cm như cũ, dáng đi đã chỉnh theo nó
    const size = Math.min(1, model.getWorldScale(v()).y);
    for (const names of LEGS) {
      const bones = names.map((n) => model.getObjectByName(n)) as Leg['bones'];
      if (bones.every(Boolean)) this.legs.push({ bones, clip: [q(), q(), q()], rest: bones[2].getWorldPosition(v()).y / size, last: v(), off: v(), step: -1, from: v() });
    }
  }
  reset(): void { this.restore(); this.fresh = true; for (const l of this.legs) { l.off.set(0, 0, 0); l.step = -1; } }
  /** Trả xương về đúng clip; gọi trước khi mixer chạy, vì mixer không ghi lại giá trị không đổi. */
  restore(): void {
    if (!this.bent) return;
    this.bent = false;
    for (const l of this.legs) l.bones.forEach((b, i) => b.quaternion.copy(l.clip[i]));
  }
  /** on: đang đi hay chạy trên đất. root: gốc nhân vật, đã đặt chỗ của khung này. */
  update(dt: number, on: boolean, root: THREE.Object3D): void {
    if (!on && this.fresh) return;
    root.updateMatrixWorld(true);
    let busy = on, stepping = this.legs.filter((l) => l.step >= 0).length;
    // thân dời từ khung trước sang khung này; phần tiến thẳng thì clip đã lo
    M.copy(root.matrixWorld).invert().premultiply(this.was);
    const fx = Math.sin(root.rotation.y), fz = Math.cos(root.rotation.y), go = Math.hypot(root.position.x - this.was.elements[12], root.position.z - this.was.elements[14]);
    const due: Leg[] = [];
    for (const l of this.legs) {
      F.setFromMatrixPosition(l.bones[2].matrixWorld);
      const high = F.y - root.position.y - l.rest * root.scale.y, hold = on ? 1 - THREE.MathUtils.smoothstep(high, TOUCH, FREE) : 0;
      // chỗ nên đặt chân: trước hướng thân sắp quét nó đi
      if (this.fresh || !on) L.set(0, 0, 0); else L.copy(F).applyMatrix4(M).sub(F).negate().multiplyScalar(STEP.lead / dt).setY(0).add(A.set(-fx * go, 0, -fz * go).multiplyScalar(STEP.lead / dt)).clampLength(0, STEP.ahead);
      if (l.step >= 0) {
        l.step = Math.min(1, l.step + dt / STEP.sec);
        const k = l.step * l.step * (3 - 2 * l.step);
        l.off.lerpVectors(l.from, L, k).setY(Math.sin(Math.PI * l.step) * STEP.up);
        if (l.step === 1 || !on) l.step = -1;
      } else {
        if (!this.fresh) { l.off.x -= (F.x - l.last.x) * hold; l.off.z -= (F.z - l.last.z) * hold; }
        l.off.sub(L).multiplyScalar(Math.exp(-BACK * (1 - hold) * dt)).add(L).clampLength(0, root.scale.y < 1 ? SHORT : REACH);
        if (hold > 0.5 && l.off.length() > STEP.want) due.push(l);
      }
      l.last.copy(F);
      if (l.off.lengthSq() > 1e-6) { busy = true; this.bend(l); }
    }
    // chân lệch xa nhất bước trước: xét theo thứ tự cố định thì lúc xoay tại chỗ hai chân trước giành hết lượt, hai chân sau bị kéo lê
    for (const l of due.sort((a, b) => b.off.lengthSq() - a.off.lengthSq())) if (stepping < (l.off.length() > STEP.must ? 2 : 1)) { l.step = 0; l.from.copy(l.off); stepping++; }
    this.was.copy(root.matrixWorld);
    this.fresh = !busy;
  }
  /** IK hai khớp: co duỗi gối cho đủ tầm rồi xoay cả chân về đích; bàn chân giữ nguyên hướng. */
  private bend(l: Leg): void {
    const [top, mid, foot] = l.bones;
    // mọi chân đều phải nhớ dáng clip trước khi chân nào bị bẻ
    if (!this.bent) { this.bent = true; for (const o of this.legs) o.bones.forEach((b, i) => o.clip[i].copy(b.quaternion)); }
    foot.getWorldQuaternion(paw);
    H.setFromMatrixPosition(top.matrixWorld); K.setFromMatrixPosition(mid.matrixWorld);
    G.copy(F).add(l.off);
    const a = H.distanceTo(K), b = K.distanceTo(F), d = THREE.MathUtils.clamp(H.distanceTo(G), Math.abs(a - b) + 0.01, (a + b) * 0.999);
    A.subVectors(H, K).normalize(); B.subVectors(F, K).normalize();
    const now = A.angleTo(B), want = Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    A.cross(B);
    if (A.lengthSq() > 1e-8) { spin(mid, turn.setFromAxisAngle(A.normalize(), want - now)); F.setFromMatrixPosition(foot.matrixWorld); }
    spin(top, turn.setFromUnitVectors(A.subVectors(F, H).normalize(), B.subVectors(G, H).normalize()));
    foot.parent!.getWorldQuaternion(up);
    foot.quaternion.copy(up.invert().multiply(paw)); foot.updateWorldMatrix(false, true);
  }
}
