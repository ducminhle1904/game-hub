// Hai đoạn phim: tàu nổ và khoang rơi xuống Rêu; Tàu Nhảy rời Rêu. Vật trong phim tự chiếu sáng (space.ts) nên không đụng đèn của cảnh.
// Cảnh ngoài không gian đặt cao trên đầu bản đồ, bọc trong vòm đen nên trời và sương phía sau không lọt vào.
import * as THREE from 'three';
import { smooth, clamp, rng } from '@hub/core/math.ts';
import { CINE } from '../../../shared/config.ts';
import type { V3 } from '../../../shared/types.ts';
import type { CineApi } from '../contracts.ts';
import { disposeTree, loadParts, planet, spaceLit, stars } from './space.ts';

const O = new THREE.Vector3(0, 600, 0), FOV = 50, PUFFS = 260;
const A = new THREE.Vector3(), B = new THREE.Vector3();
/** chỗ phụt và hướng của vệt lửa: puff() dùng P nên phải để riêng */
const FROM = new THREE.Vector3(), DIR = new THREE.Vector3();
const lerp = THREE.MathUtils.lerp;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

export class Cine implements CineApi {
  readonly root = new THREE.Group();
  active: 'crash' | 'liftoff' | null = null;
  fade = 0;
  space = false;
  private t = 0;
  private readonly at = new THREE.Vector3();
  private ship: THREE.Object3D | null = null;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly inner = new THREE.Group(); private readonly whole = new THREE.Group(); private readonly pieces: THREE.Mesh[] = [];
  private readonly pod = new THREE.Group(); private readonly rocket = new THREE.Group();
  private lever = new THREE.Mesh(); private door = new THREE.Group();
  private readonly reu = planet(0x2f7d6c, 0x9fc86a, 0x8fe8ff);
  private readonly red = planet(0xa8402e, 0xe08a54, 0xff9a70);
  private readonly ice = planet(0x6f9fd8, 0xeaf6ff, 0xbfe4ff);
  private readonly sky = stars(700, 280, 9);
  private veil!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private flash!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private shock!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private fire!: THREE.InstancedMesh; private smoke!: THREE.InstancedMesh;
  private readonly seeds = new Float32Array(PUFFS * 4);

  async load(): Promise<void> {
    const [ship, jump, desk] = await Promise.all([loadParts('haiau'), loadParts('jumpship'), loadParts('cockpit')]);
    const lit = spaceLit(), dim = spaceLit(0.85);
    const mesh = (g: THREE.BufferGeometry, parent: THREE.Object3D, m: THREE.Material = lit) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); return o; };
    // trong khoang nhìn ra: khoang đuôi tàu, khoang cứu sinh, cần gạt, cửa sập hai cánh
    for (const n of ['bay', 'bayGlow', 'podIn', 'hall', 'ceil', 'alarm']) mesh(ship(n), this.inner, n.endsWith('Glow') ? glowMat(1.5) : n === 'alarm' ? glowMat(1, 0xff3a2a) : dim);
    const pivot = desk.at('lever');
    const [, lever] = ['leverBase', 'lever'].map((n) => {
      const o = mesh(desk(n).translate(-pivot.x, -pivot.y, -pivot.z), this.inner);
      o.position.set(2.4, 0.9, 15.2); o.rotation.y = Math.PI;
      return o;
    });
    this.lever = lever;
    for (const s of [-1, 1]) {
      const d = mesh(paint(new THREE.BoxGeometry(1.5, 2.9, 0.16), 0x4a5061), this.door);
      mesh(paint(new THREE.BoxGeometry(0.14, 2.9, 0.2), 0xf2c14e), d).position.x = -s * 0.69;
      d.position.set(s * 2.3, 1.45, 15.9); d.userData.side = s;
    }
    this.inner.add(this.door);
    mesh(ship('out'), this.whole);
    for (let i = 1; i <= 5; i++) {
      const g = ship(`break${i}`);
      g.computeBoundingBox();
      const c = g.boundingBox!.getCenter(new THREE.Vector3()), o = mesh(g.translate(-c.x, -c.y, -c.z), this.root);
      o.userData.home = c; this.pieces.push(o);
    }
    mesh(ship('podOut'), this.pod).position.y = -1.6;
    for (const n of ['jsFrame', 'jsEngine', 'jsCell', 'jsNose']) mesh(jump(n), this.rocket);
    mesh(jump('jsFuelGlow'), this.rocket, glowMat(2));

    this.veil = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.MeshBasicMaterial({ color: 0x05061a, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false }));
    this.veil.renderOrder = -50; this.sky.points.renderOrder = -49;
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff0d0).multiplyScalar(3), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.shock = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fd8ff).multiplyScalar(2), side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const ball = new THREE.IcosahedronGeometry(1, 1);
    this.fire = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), PUFFS);
    this.smoke = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, fog: false }), PUFFS);
    for (const m of [this.fire, this.smoke]) { m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set(0)); }
    const rand = rng(31);
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = rand();
    this.root.add(this.veil, this.sky.points, this.inner, this.whole, this.pod, this.rocket, this.reu, this.red, this.ice, this.flash, this.shock, this.fire, this.smoke);
    this.root.visible = false;
  }

  play(k: 'crash' | 'liftoff', at: V3, ship: THREE.Object3D | null): void {
    this.active = k; this.t = 0; this.fade = 0; this.at.set(at.x, at.y, at.z);
    this.ship = ship; if (ship) ship.visible = false;
    this.root.visible = true;
  }

  update(dt: number, cam: THREE.PerspectiveCamera): boolean {
    if (!this.active) return false;
    this.t += dt;
    const dur = CINE[this.active], t = Math.min(this.t, dur);
    for (const o of this.root.children) o.visible = false;
    for (const p of this.pieces) p.visible = false;
    this.fire.count = this.smoke.count = 0;
    this.space = false;
    cam.up.set(0, 1, 0);
    if (cam.fov !== FOV) { cam.fov = FOV; cam.updateProjectionMatrix(); }
    if (this.active === 'crash') this.crash(t, cam);
    else this.liftoff(t, cam);
    if (this.veil.visible) { this.veil.position.copy(cam.position); this.sky.points.position.copy(cam.position); this.sky.points.visible = true; this.sky.t.value = t; }
    for (const m of [this.fire, this.smoke]) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true;
    }
    if (this.t < dur) return false;
    this.stop();
    return true;
  }

  private stop(): void {
    this.active = null; this.root.visible = false; this.fade = 0; this.space = false;
    if (this.ship) this.ship.visible = true;
    this.ship = null;
  }

  private void(alpha = 1): void { this.veil.visible = true; this.veil.material.opacity = alpha; }

  private puff(m: THREE.InstancedMesh, x: number, y: number, z: number, s: number, r: number, g: number, b: number): void {
    const i = m.count;
    if (i >= PUFFS || s <= 0) return;
    m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.identity(), S.setScalar(s)));
    m.setColorAt(i, C.setRGB(r, g, b));
    m.count = i + 1;
  }

  /** vệt lửa sau một vật đang bay theo hướng -dir */
  private trail(t: number, from: THREE.Vector3, dir: THREE.Vector3, len: number, wide: number, n = 90): void {
    const s = this.seeds;
    for (let i = 0; i < n; i++) {
      const k = (t * (1.4 + s[i * 4 + 3]) + s[i * 4]) % 1, spread = wide * (0.3 + k);
      this.puff(this.fire, from.x + dir.x * k * len + (s[i * 4 + 1] - 0.5) * spread, from.y + dir.y * k * len + (s[i * 4 + 2] - 0.5) * spread, from.z + dir.z * k * len + (s[i * 4 + 3] - 0.5) * spread,
        wide * 0.42 * (1 - k * 0.6), 2.2 * (1 - k), 0.9 * (1 - k) * (1 - k), 0.25 * (1 - k) ** 3);
    }
  }

  private shake(cam: THREE.PerspectiveCamera, amp: number): void {
    if (this.still) return;
    cam.position.x += Math.sin(this.t * 53) * amp; cam.position.y += Math.sin(this.t * 67) * amp;
  }

  private crash(t: number, cam: THREE.PerspectiveCamera): void {
    const look = B;
    if (t < 2.4) {
      // 1. trong khoang: nhìn ra, cần gạt sập xuống, hai cánh cửa khép
      this.space = true; this.void();
      this.inner.visible = true; this.inner.position.copy(O);
      const k = smooth(0.7, 1.05, t), shut = smooth(1.35, 2.1, t);
      this.lever.rotation.x = lerp(0, -1.15, k);
      for (const d of this.door.children) d.position.x = (d.userData.side as number) * lerp(2.35, 0.75, shut);
      // cận cần gạt, rồi từ trong khoang nhìn cửa khép
      if (t < 1.25) { cam.position.set(O.x + 0.5, O.y + 1.75, O.z + 13.7); look.set(O.x + 2.2, O.y + 1.15, O.z + 15.4); }
      else { cam.position.set(O.x + 0.2, O.y + 1.65, O.z + 17.4); look.set(O.x + 0.3, O.y + 1.2, O.z + 12); }
      this.shake(cam, 0.012 + 0.02 * smooth(1, 2.2, t));
      this.fade = Math.max(smooth(2.1, 2.4, t), 1 - smooth(0.02, 0.17, Math.abs(t - 1.25)));
    } else if (t < 4.6) {
      // 2. khoang bắn khỏi đuôi: chậm rồi vút
      const u = t - 2.4;
      this.space = true; this.void();
      this.whole.visible = this.pod.visible = true; this.whole.position.copy(O);
      const d = u < 0.5 ? u * 2 : 1 + (u - 0.5) ** 2 * 12;
      this.pod.position.set(O.x, O.y + 1.6, O.z + 20 + d); this.pod.rotation.set(Math.PI / 2, 0, 0); this.pod.scale.setScalar(1);
      this.trail(t, FROM.set(0, 0, -1.6).add(this.pod.position), DIR.set(0, 0, -1), 5, 1.4, 60);
      cam.position.set(O.x + 34 - u * 2, O.y + 11, O.z + 42);
      look.set(O.x, O.y + 1, O.z + 8 + Math.min(14, d * 0.3));
      this.fade = 1 - smooth(0, 0.3, u);
    } else if (t < 7) {
      // 3. tàu vỡ: chớp lặng, một nhịp dừng, rồi sóng nổ hất các mảnh ra
      const u = t - 4.6;
      this.space = true; this.void();
      const burst = Math.max(0, u - 0.55), go = 1 - Math.exp(-burst * 1.3);
      this.pieces.forEach((p, i) => {
        p.visible = true;
        const h = p.userData.home as THREE.Vector3, n = i - 2;
        p.position.set(O.x + h.x + (i % 2 ? 1 : -1) * go * (3 + i), O.y + h.y + n * go * 1.6 + (i % 3 - 1) * go * 3, O.z + h.z + n * (go * 6 + burst * 0.8));
        p.rotation.set(burst * 0.13 * n + go * 0.1 * n, burst * 0.09 * (i % 2 ? 1 : -1), burst * 0.11 * n);
      });
      this.flash.visible = !this.still && u > 0.1;
      this.flash.position.copy(O);
      this.flash.scale.setScalar(2 + burst * 9 + smooth(0.1, 0.5, u) * 3);
      this.flash.material.opacity = clamp(u < 0.55 ? smooth(0.1, 0.4, u) * 0.6 : 0.7 - burst * 0.9, 0, 1);
      this.shock.visible = burst > 0 && burst < 1.6;
      this.shock.position.copy(O); this.shock.rotation.set(-Math.PI / 2 + 0.22, 0, 0.15);
      this.shock.scale.setScalar(2 + burst * 34); this.shock.material.opacity = clamp(0.7 - burst / 2.2, 0, 1);
      const s = this.seeds;
      for (let i = 0; i < 150 && burst > 0; i++) {
        const r = go * (6 + s[i * 4 + 3] * 16), a = s[i * 4] * 6.283, y = s[i * 4 + 1] * 2 - 1, q = Math.sqrt(1 - y * y), hot = Math.max(0, 1 - burst * (0.4 + s[i * 4 + 2]));
        this.puff(this.fire, O.x + Math.cos(a) * q * r, O.y + y * r * 0.6, O.z + Math.sin(a) * q * r, (0.08 + s[i * 4 + 2] * 0.3) * (0.4 + hot), 2.2 * hot + 0.3, 0.9 * hot + 0.12, 0.2 * hot);
      }
      this.pod.visible = true; this.pod.position.set(O.x + u * 4, O.y + 1.6 - u * u * 1.5, O.z + 55.7 + u * 34); this.pod.rotation.set(Math.PI / 2, u * 0.8, 0);
      this.trail(t, FROM.set(0, 0, -1.6).add(this.pod.position), DIR.set(0, 0, -1), 5, 1.4, 60);
      const w = smooth(0, 1.4, u);
      cam.position.set(O.x + lerp(29.6, 44, w), O.y + lerp(11, 14, w), O.z + lerp(42, 30, w) + u * 2);
      look.set(O.x, O.y + 1 - w, O.z + lerp(18.7, 6, w));
      this.shake(cam, burst > 0 ? 0.25 * Math.exp(-burst * 3) : 0);
      this.fade = smooth(2.15, 2.4, u);
    } else if (t < 8.9) {
      // 4. lao xuống hành tinh xanh, lửa khí quyển
      const u = t - 7, k = u / 1.9;
      this.space = true; this.void();
      this.reu.visible = this.pod.visible = true;
      this.reu.position.set(O.x, O.y - 150, O.z - 60); this.reu.scale.setScalar(125); this.reu.rotation.set(0.6, u * 0.04, 0);
      this.pod.position.set(O.x, O.y - k * k * 9, O.z - k * k * 5);
      this.pod.rotation.set(-0.5 - u * 0.2, u * 0.7, 0.25);
      A.set(0, 0.86, 0.5);
      if (u > 0.5) this.trail(t, this.pod.position, A, 7 + u * 4, 1.6 + u * 0.5, 150);
      cam.position.set(O.x + 7 - u, O.y + 6 - k * k * 7, O.z + 12 - u * 1.5);
      look.set(this.pod.position.x, this.pod.position.y - 1.5, this.pod.position.z);
      this.shake(cam, 0.04 + u * 0.05);
      this.fade = Math.max(1 - smooth(0, 0.25, u), smooth(1.65, 1.9, u));
    } else {
      // 5. rơi xuống rừng cạnh trại, màn sáng, đen, rồi mở mắt
      const u = t - 8.9, hit = 0.85, k = clamp(u / hit, 0, 1), g = this.at;
      if (u < 1.35) {
        this.pod.visible = u < hit;
        this.pod.position.set(g.x + (1 - k) * 34, g.y + 1.6 + (1 - k) ** 1.4 * 46, g.z - (1 - k) * 30);
        this.pod.rotation.set(-0.6, u * 3, 0.5);
        if (u < hit) this.trail(t, this.pod.position, A.set(34, 46, -30).normalize(), 12, 1.8, 130);
        const boom = u - hit;
        if (boom > 0) {
          for (let i = 0; i < 90; i++) { const s = this.seeds, a = s[i * 4] * 6.283, r = boom * (4 + s[i * 4 + 1] * 14); this.puff(this.smoke, g.x + Math.cos(a) * r, g.y + s[i * 4 + 2] * boom * 8, g.z + Math.sin(a) * r, 0.5 + boom * (1 + s[i * 4 + 3] * 2.4), 0.55, 0.45, 0.42); }
          this.flash.visible = !this.still; this.flash.position.set(g.x, g.y + 1, g.z);
          this.flash.scale.setScalar(2 + boom * 60); this.flash.material.opacity = clamp(1.4 - boom * 2, 0, 1);
        }
        cam.position.set(g.x - 13, g.y + 4.5, g.z + 16);
        look.set(g.x + (1 - k) * 9, g.y + 1.5 + (1 - k) * 9, g.z - (1 - k) * 8);
        this.shake(cam, boom > 0 ? 0.3 * Math.exp(-boom * 5) : 0);
        this.fade = Math.max(1 - smooth(0, 0.2, u), smooth(1.05, 1.35, u));
      } else {
        // đầu ngóc dậy khi mắt còn nhắm (lia nhanh lúc sáng là loé nhiều lần); giảm chuyển động thì không lia
        const w = this.still ? 1 : smooth(1, 2.1, u);
        cam.position.set(g.x, g.y + lerp(0.45, 1.7, w), g.z + 5);
        look.set(g.x, g.y + lerp(7, 1.2, w), g.z - 4);
        // mở mắt một lần, chậm: chớp thêm là quá ngưỡng nháy
        this.fade = 1 - smooth(1.35, 2.1, u);
      }
    }
    cam.lookAt(look);
  }

  private liftoff(t: number, cam: THREE.PerspectiveCamera): void {
    const look = B, g = this.at, s = this.seeds;
    this.rocket.visible = true; this.rocket.rotation.set(0, 0, 0); this.rocket.scale.setScalar(1);
    if (t < 6.6) {
      // bệ phun khói, nhấc chậm, lơ lửng một nhịp, rồi vút
      const rise = t < 1.4 ? 0 : t < 3.6 ? smooth(1.4, 3.6, t) * 3.2 : 3.2 + (t - 3.6) ** 2 * 9;
      const power = smooth(0.2, 1.4, t);
      this.rocket.position.set(g.x, g.y + rise, g.z);
      this.trail(t, FROM.copy(this.rocket.position).setY(this.rocket.position.y + 0.6), DIR.set(0, -1, 0), 1.5 + power * 4 + smooth(3.6, 4.4, t) * 5, 0.6 + power * 1.3, 110);
      for (let i = 0; i < 130; i++) {
        const k = (t * (0.35 + s[i * 4 + 3] * 0.3) + s[i * 4 + 2]) % 1, a = s[i * 4] * 6.283, r = 1 + k * (5 + s[i * 4 + 1] * 7) * power;
        this.puff(this.smoke, g.x + Math.cos(a) * r, g.y + 0.3 + k * k * 2.5 * s[i * 4 + 1], g.z + Math.sin(a) * r, power * (0.25 + k * 1.3) * (1 - k * k) * (1 - smooth(4, 6, t) * 0.7), 0.82, 0.74, 0.72);
      }
      if (t < 4.3) {
        cam.position.set(g.x + 11, g.y + 1.6, g.z + 13);
        look.set(g.x, g.y + 3 + rise * 0.85, g.z);
        this.shake(cam, power * 0.035 * (1 - smooth(3.8, 4.3, t)));
      } else {
        // bám theo tàu, trời chuyển dần sang sao
        const k = smooth(4.3, 5.2, t);
        cam.position.set(g.x + lerp(11, 9, k), g.y + Math.max(1.6, lerp(1.6, rise - 3, k)), g.z + lerp(13, 12, k));
        look.set(g.x, g.y + lerp(3 + rise * 0.85, rise + 3, k), g.z);
        this.shake(cam, 0.03);
        const dark = smooth(4.8, 6.3, t);
        if (dark > 0) this.void(dark);
        this.space = dark >= 1;
      }
      this.fade = smooth(6.3, 6.6, t);
    } else {
      // ngoài không gian: Rêu lùi lại thành quả cầu có vành sáng, rồi quay sang hai hành tinh kế
      const u = t - 6.6, k = smooth(0, 4.2, u);
      this.space = true; this.void();
      this.reu.visible = this.red.visible = this.ice.visible = true;
      this.reu.position.set(O.x, O.y - lerp(105, 120, k), O.z + lerp(10, 95, k)); this.reu.scale.setScalar(lerp(95, 40, k)); this.reu.rotation.set(0.6, u * 0.03, 0);
      this.red.position.set(O.x - 62, O.y + 22, O.z - 190); this.red.scale.setScalar(17);
      this.ice.position.set(O.x + 48, O.y - 4, O.z - 215); this.ice.scale.setScalar(11);
      this.rocket.position.set(O.x - k * 9, O.y - 3 + u * 0.25, O.z - k * 8);
      this.rocket.rotation.set(-smooth(0.6, 3, u) * 0.6, 0, smooth(0.6, 3, u) * 0.95);
      A.set(0, -1, 0).applyEuler(this.rocket.rotation);
      this.trail(t, FROM.copy(A).multiplyScalar(-0.6).add(this.rocket.position), A, 7, 1.6, 120);
      const turn = smooth(1.2, 4, u);
      cam.position.set(O.x + lerp(12, 7, turn), O.y + lerp(12, 3, turn), O.z + lerp(-8, 19, turn));
      look.set(O.x + lerp(0, -4, turn), O.y + lerp(-14, 2, turn), O.z + lerp(8, -50, turn));
      // ghé mắt theo tàu để nó không trôi khỏi khung giữa lúc quay sang hai hành tinh
      look.lerp(this.rocket.position, 0.5 * smooth(0.4, 2, u));
      this.fade = Math.max(1 - smooth(0, 0.35, u), smooth(CINE.liftoff - 0.6, CINE.liftoff, t));
    }
    cam.lookAt(look);
  }

  dispose(): void { this.stop(); disposeTree(this.root); this.pieces.length = 0; }
}

function glowMat(k: number, color?: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ vertexColors: color === undefined, color: new THREE.Color(color ?? 0xffffff).multiplyScalar(k), fog: false });
}
/** khối đơn tô một màu đỉnh, để dùng chung vật liệu của phim */
function paint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
