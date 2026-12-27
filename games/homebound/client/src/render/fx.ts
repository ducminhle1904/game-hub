// Hiệu ứng: bể hạt cỡ cố định (đạn, chớp, hạt văng, bụi, sóng, vật ném vòng cung) và các vòng báo ôm đất. Chỉ vẽ bể đang có hạt.
import * as THREE from 'three';
import type { V3 } from '../../../shared/types.ts';
import type { FxApi } from '../contracts.ts';
import { bend } from './bend.ts';
import { Drape, patchGrid, type Height } from './drape.ts';

const WHITE = new THREE.Color(1, 1, 1);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), D = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
/** màu tia trúng đạn theo loài: Gai, quái bay, Nấm Con, Mẹ Gai */
export const FOE_HUES = [0x8dff6a, 0xff6ad5, 0x3aa8ff, 0xffc830];
const HOT = new THREE.Color(0xff2a12), SHOCK = 0.6, RINGS = 16, LOBS = 8, FWD = new THREE.Vector3(0, 0, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

interface Item { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; color: THREE.Color; t: number; life: number; size: number; len: number }
type Shape = (it: Item, k: number, scale: THREE.Vector3) => void;

class Pool {
  readonly mesh: THREE.InstancedMesh;
  private readonly list: Item[];
  private next = 0; private live = 0; private dirty = false;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, private readonly shape: Shape, private readonly gravity = 0, /** độ sáng còn lại theo tuổi: vật liệu cộng sáng tối dần là mờ dần */ private readonly fade?: (k: number) => number) {
    this.mesh = new THREE.InstancedMesh(geo, bend(mat), n);
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, C.set(0xffffff));
    this.list = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), color: new THREE.Color(), t: 0, life: 1, size: 1, len: 1 }));
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, ZERO);
  }
  add(life: number, size: number, color: THREE.Color): Item {
    const i = this.next, it = this.list[i];
    this.next = (i + 1) % this.list.length;
    if (it.t <= 0) this.live++;
    it.t = it.life = life; it.size = size; it.len = 1; it.v.set(0, 0, 0); it.q.identity(); it.color.copy(color);
    this.mesh.setColorAt(i, color); this.mesh.instanceColor!.needsUpdate = true;
    return it;
  }
  update(dt: number): void {
    // bể trống thì khỏi vẽ, hạt cỡ 0 vẫn tốn tam giác
    this.mesh.visible = this.live > 0;
    if (!this.live && !this.dirty) return;
    this.dirty = false;
    for (let i = 0; i < this.list.length; i++) {
      const it = this.list[i];
      if (it.t === 0) continue;
      if (it.t < 0) { it.t = 0; this.mesh.setMatrixAt(i, ZERO); this.mesh.instanceMatrix.needsUpdate = true; continue; }
      it.v.y -= this.gravity * dt; it.p.addScaledVector(it.v, dt);
      // vẽ trước rồi mới trừ tuổi: hạt sống 0,08 giây vẫn hiện đủ dù khung dài
      const k = 1 - it.t / it.life;
      this.shape(it, k, S);
      if (this.fade) { this.mesh.setColorAt(i, C.copy(it.color).multiplyScalar(this.fade(k))); this.mesh.instanceColor!.needsUpdate = true; }
      this.mesh.setMatrixAt(i, M.compose(it.p, it.q, S));
      it.t -= dt;
      if (it.t <= 0) { this.live--; it.t = -1; this.dirty = true; }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** vòng báo trên đất: viền đúng tầm, vòng trong lớn dần tới đúng lúc */
interface Warn { t: number; sec: number; x: number; y: number; z: number; r: number; color: THREE.Color }
interface Lob { t: number; sec: number; from: THREE.Vector3; to: THREE.Vector3; k: 'spit' | 'boom'; trail: number }

const glow = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

export class Fx implements FxApi {
  readonly root = new THREE.Group();
  // chia nhiều đốt để vệt đạn dài cong theo mặt đất
  private readonly bolts = new Pool(new THREE.BoxGeometry(1, 1, 1, 1, 1, 12), glow(), 16, (it, k, s) => s.set(it.size * (1 - k * 0.7), it.size * (1 - k * 0.7), it.len));
  private readonly flashes = new Pool(new THREE.OctahedronGeometry(1), glow(), 40, (it, k, s) => s.setScalar(it.size * (1 - k)));
  private readonly sparks = new Pool(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial({ toneMapped: false }), 240, (it, k, s) => s.setScalar(it.size * (1 - k * k)), 11);
  private readonly puffs = new Pool(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }), 64, (it, k, s) => s.setScalar(it.size * (0.5 + k) * (1 - k * k * k)));
  private readonly rings = new Pool(new THREE.RingGeometry(0.86, 1, 64, 1).rotateX(-Math.PI / 2), glow(), 8, (it, k, s) => { const r = 0.5 + (1 - (1 - k) ** 2) * it.size; s.set(r, 1, r); });
  /** chớp tròn của vụ nổ: vài khung */
  private readonly pops = new Pool(new THREE.IcosahedronGeometry(1, 2), glow(), 8, (it, k, s) => s.setScalar(it.size * (1 - k * 0.5)));
  /** sóng nổ, sóng đất: dừng đúng bán kính `size` (mép ngoài) rồi mờ dần */
  private readonly waves = new Pool(new THREE.RingGeometry(0.86, 1, 64, 1).rotateX(-Math.PI / 2), glow(), 8, (it, k, s) => { const r = it.size * (1 - (1 - k) ** 4); s.set(r, 1, r); }, 0, (k) => (1 - k) ** 2);
  private readonly all = [this.bolts, this.flashes, this.sparks, this.puffs, this.rings, this.pops, this.waves];
  private readonly balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), bend(new THREE.MeshBasicMaterial({ toneMapped: false })), LOBS);
  /** viền sẫm quanh đạn vòng cung: trời và cỏ sáng vẫn thấy đạn */
  private readonly rims = new THREE.InstancedMesh(this.balls.geometry, bend(new THREE.MeshBasicMaterial({ color: 0x1c0a26, side: THREE.BackSide })), LOBS);
  private readonly drape = new Drape(patchGrid(48, 1, (u, v) => [Math.cos(u * Math.PI * 2) * (0.86 + 0.14 * v), Math.sin(u * Math.PI * 2) * (0.86 + 0.14 * v)]), RINGS * 2, { opacity: 0.75, toneMapped: false });
  private readonly warns: Warn[] = Array.from({ length: RINGS }, () => ({ t: 0, sec: 1, x: 0, y: 0, z: 0, r: 1, color: new THREE.Color() }));
  private readonly lobs: Lob[] = Array.from({ length: LOBS }, () => ({ t: 0, sec: 1, from: new THREE.Vector3(), to: new THREE.Vector3(), k: 'spit' as const, trail: 0 }));
  /** sóng đất cú giậm: ôm địa hình, trộn thường cho ra màu đất; chỉ một Mẹ Gai nên một cái là đủ */
  private readonly earth = new Drape(patchGrid(72, 1, (u, v) => [Math.cos(u * Math.PI * 2) * (0.84 + 0.16 * v), Math.sin(u * Math.PI * 2) * (0.84 + 0.16 * v)]), 1, { opacity: 0, toneMapped: false });
  private readonly shock = { t: 0, x: 0, y: 0, z: 0, r: 1, alpha: 0.75 };
  private nextWarn = 0; private nextLob = 0;

  constructor() {
    for (const p of this.all) this.root.add(p.mesh);
    for (const p of [this.rings, this.waves]) (p.mesh.material as THREE.Material).side = THREE.DoubleSide;
    this.balls.frustumCulled = false; this.balls.visible = false;
    this.balls.setColorAt(0, C.set(0xffffff));
    this.rims.frustumCulled = false; this.rims.visible = false;
    for (let i = 0; i < LOBS; i++) { this.balls.setMatrixAt(i, ZERO); this.rims.setMatrixAt(i, ZERO); }
    for (let i = 0; i < RINGS * 2; i++) this.drape.hide(i);
    this.root.add(this.balls, this.rims, this.drape.mesh, this.earth.mesh);
  }
  ground(h: Height): void { this.drape.height = this.earth.height = h; }

  private warn(p: V3, r: number, sec: number, color: THREE.Color): void {
    const w = this.warns[this.nextWarn];
    this.nextWarn = (this.nextWarn + 1) % RINGS;
    w.t = w.sec = sec; w.x = p.x; w.y = p.y; w.z = p.z; w.r = r; w.color.copy(color);
  }
  ring(p: V3, r: number, sec: number): void { this.warn(p, r, sec, HOT); }
  lob(k: 'spit' | 'boom', from: V3, to: V3, sec: number, r: number): void {
    const l = this.lobs[this.nextLob];
    this.nextLob = (this.nextLob + 1) % LOBS;
    l.t = l.sec = sec; l.k = k; l.trail = 0; l.from.set(from.x, from.y, from.z); l.to.set(to.x, to.y, to.z);
    this.balls.setColorAt(this.balls.instanceColor ? this.lobs.indexOf(l) : 0, C.set(k === 'spit' ? 0xc58bff : 0xff8a2c).multiplyScalar(1.5));
    this.balls.instanceColor!.needsUpdate = true;
    this.warn(to, r, sec, C.set(k === 'spit' ? 0xb45cff : 0xff7a1e));
  }
  boom(p: V3, r: number): void {
    P.set(p.x, p.y + 0.4, p.z);
    this.pops.add(0.05, r * 0.4, C.set(0xffc060).multiplyScalar(1.6)).p.copy(P);
    this.spray(P, 30, 0xffa030, 2, r * 2, 6, 0.11);
    this.spray(P, 14, 0x6a5a6a, 1, r * 1.3, 5, 0.14);
    this.puff(p, 12, 0xd8c8b0, r * 0.14);
    this.waves.add(0.45, r, C.set(0xffb060)).p.set(p.x, p.y + 0.2, p.z);
  }
  /** cú giậm chạm đất: sóng đúng bán kính `r`, bụi bốc khắp vòng */
  quake(p: V3, r: number, tint = 0x6e4a2c, alpha = 0.75, dust = 0xa08a6c): void {
    Object.assign(this.shock, { t: SHOCK, x: p.x, y: p.y, z: p.z, r, alpha });
    this.earth.tint(0, C.set(tint));
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + Math.random() * 0.2, d = r * (i % 2 ? 0.82 : 0.5), it = this.puffs.add(0.35 + Math.random() * 0.25, 0.42 + Math.random() * 0.25, C.set(dust));
      it.p.set(p.x + Math.cos(a) * d, p.y + 0.15, p.z + Math.sin(a) * d); it.v.set(Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8);
    }
  }
  /** Mẹ Gai vỡ xác: vòng tro nhạt (không sát thương nên khác màu, mờ hơn vòng giậm), một chớp và khói */
  wreck(p: V3): void {
    this.quake(p, 4.5, 0xe8e2c0, 0.45, 0xb8b4a4);
    this.pops.add(0.05, 2.3, C.set(0xfff0b0)).p.set(p.x, p.y + 1.4, p.z);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, it = this.puffs.add(0.6 + Math.random() * 0.25, 0.7 + Math.random() * 0.4, C.set(0x8c887c));
      it.p.set(p.x + Math.cos(a) * 0.8, p.y + 0.4 + Math.random() * 1.4, p.z + Math.sin(a) * 0.8); it.v.set(Math.cos(a) * 1.4, 0.7, Math.sin(a) * 1.4);
    }
  }
  /** người trúng đòn: vài tia ở ngực, phía `from` nếu biết ai đánh, không thì toả đều */
  hit(p: V3, from: V3 | null): void {
    const toward = from ? Math.atan2(from.z - p.z, from.x - p.x) : null;
    for (let i = 0; i < 9; i++) {
      const a = toward === null ? (i / 9) * Math.PI * 2 : toward + (Math.random() - 0.5) * 1.6, speed = 1.6 + Math.random() * 1.6;
      const it = this.sparks.add(0.15 + Math.random() * 0.08, 0.07 + Math.random() * 0.04, C.set(i % 3 ? 0xff4a1a : 0xfff0c0).multiplyScalar(1.5));
      it.p.set(p.x + Math.cos(a) * 0.4, p.y + 1.05, p.z + Math.sin(a) * 0.4); it.v.set(Math.cos(a) * speed, 0.6 + Math.random() * 2, Math.sin(a) * speed);
    }
  }
  /** tia lửa hàn khi vá */
  weld(p: V3): void {
    this.spray(p, 28, 0xffd070, 2.2, 2.4, 3, 0.05);
    this.flashes.add(0.12, 0.22, C.set(0x9fd8ff).multiplyScalar(1.6)).p.set(p.x, p.y, p.z);
  }
  chips(p: V3, color: string, n = 8): void { this.spray(p, n, color, 1.1, 2.2, 3.2, 0.09); }
  sparkle(p: V3, color: string): void {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random(), it = this.flashes.add(0.5 + Math.random() * 0.3, 0.09 + Math.random() * 0.06, C.set(color).multiplyScalar(1.8));
      it.p.set(p.x + Math.cos(a) * 0.3, p.y + 0.2 + Math.random() * 0.5, p.z + Math.sin(a) * 0.3); it.v.set(0, 0.8, 0);
    }
  }
  /** đám hơi dập lửa, vá tàu: nhiều cụm toả ra, tan trong nửa giây để không che người đang làm */
  steam(p: V3): void {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.5, it = this.puffs.add(0.32 + Math.random() * 0.18, 0.14 + Math.random() * 0.1, C.set(0xf2f4ff));
      it.p.set(p.x + Math.cos(a) * 0.15, p.y + Math.random() * 0.2, p.z + Math.sin(a) * 0.15);
      it.v.set(Math.cos(a) * (0.5 + Math.random() * 0.6), 0.8 + Math.random(), Math.sin(a) * (0.5 + Math.random() * 0.6));
    }
  }

  private spray(p: V3, n: number, color: THREE.ColorRepresentation, gain: number, speed: number, up: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = speed * (0.3 + Math.random() * 0.7);
      const it = this.sparks.add(0.25 + Math.random() * 0.3, size * (0.6 + Math.random() * 0.8), C.set(color).multiplyScalar(gain));
      it.p.set(p.x, p.y, p.z); it.v.set(Math.cos(a) * r, up * (0.3 + Math.random()), Math.sin(a) * r);
      it.q.setFromAxisAngle(D.set(Math.random(), Math.random(), Math.random()).normalize(), a);
    }
  }

  bolt(from: V3, to: V3, hit: 'foe' | 'ground' | 'none', hue?: number): void {
    D.set(to.x - from.x, to.y - from.y, to.z - from.z);
    const len = D.length();
    Q.setFromUnitVectors(FWD, D.divideScalar(len || 1));
    // lõi trắng mảnh trong quầng xanh ngọc
    for (const [w, c, g] of [[0.11, 0x25e8d0, 0.9], [0.035, 0xeafffb, 2]] as const) {
      const it = this.bolts.add(0.08, w, C.set(c).multiplyScalar(g));
      it.len = len; it.q.copy(Q); it.p.set((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
    }
    this.flashes.add(0.07, 0.24, C.set(0x8ffff0).multiplyScalar(1.6)).p.set(from.x, from.y, from.z);
    if (hit === 'ground') { this.spray(to, 9, 0xffc060, 2, 3, 3.5, 0.05); this.puff(to, 3, 0x9a8a9a, 0.18); }
    else if (hit === 'foe') this.splat(to, 1, hue);
  }
  splat(p: V3, size = 1, hue = FOE_HUES[0]): void {
    this.spray(p, Math.round(8 * size), hue, 1.6, 3.5, 3, 0.08 * size);
    this.flashes.add(0.09, 0.3 * size, C.set(hue).lerp(WHITE, 0.45)).p.set(p.x, p.y, p.z);
  }
  private puff(p: V3, n: number, color: number, size: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, it = this.puffs.add(0.35 + Math.random() * 0.3, size * (0.6 + Math.random() * 0.7), C.set(color));
      it.p.set(p.x + Math.cos(a) * 0.15, p.y + 0.08, p.z + Math.sin(a) * 0.15); it.v.set(Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6);
    }
  }
  dust(p: V3, n = 3): void { this.puff(p, n, 0xc2b6a4, 0.14); }
  land(p: V3): void {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, it = this.puffs.add(0.45, 0.18, C.set(0xc2b6a4));
      it.p.set(p.x + Math.cos(a) * 0.3, p.y + 0.08, p.z + Math.sin(a) * 0.3); it.v.set(Math.cos(a) * 2, 0.3, Math.sin(a) * 2);
    }
  }
  dock(p: V3): void {
    for (const [life, r] of [[1.1, 16], [0.7, 7]] as const) this.rings.add(life, r, C.set(0x6ff5dc).multiplyScalar(1.1)).p.set(p.x, p.y + 0.3, p.z);
    P.set(p.x, p.y + 0.8, p.z);
    this.spray(P, 40, 0x9ffff0, 2, 4, 6, 0.07);
    this.flashes.add(0.35, 1.6, C.set(0x8ffff0)).p.copy(P);
  }
  update(dt: number, _cam: THREE.PerspectiveCamera): void {
    let flying = 0;
    for (const [i, l] of this.lobs.entries()) {
      if (l.t <= 0) continue;
      l.t -= dt;
      const k = Math.min(1, 1 - l.t / l.sec);
      if (l.t <= 0) {
        this.balls.setMatrixAt(i, ZERO); this.rims.setMatrixAt(i, ZERO);
        // cục nhựa vỡ thành vũng; hạt nổ để main gọi boom
        if (l.k === 'spit') { this.spray(l.to, 16, 0xc58bff, 1.4, 3, 3, 0.09); this.flashes.add(0.12, 0.6, C.set(0xc58bff)).p.copy(l.to); }
      } else {
        P.lerpVectors(l.from, l.to, k); P.y += Math.sin(Math.PI * k) * (1.2 + l.from.distanceTo(l.to) * 0.18);
        const size = l.k === 'spit' ? 0.32 : 0.26;
        this.balls.setMatrixAt(i, M.compose(P, Q.setFromAxisAngle(FWD, k * 9), S.setScalar(size)));
        this.rims.setMatrixAt(i, M.compose(P, Q, S.setScalar(size * 1.4)));
        if ((l.trail -= dt) <= 0) { l.trail = 0.05; this.flashes.add(0.18, 0.1, C.set(l.k === 'spit' ? 0x9a4cff : 0xffc060)).p.copy(P); }
        flying++;
      }
      this.balls.instanceMatrix.needsUpdate = this.rims.instanceMatrix.needsUpdate = true;
    }
    this.balls.visible = this.rims.visible = flying > 0;
    let top = 0;
    for (const [i, w] of this.warns.entries()) {
      if (w.t <= 0) continue;
      w.t -= dt;
      if (w.t <= 0) { this.drape.hide(i * 2); this.drape.hide(i * 2 + 1); continue; }
      const k = 1 - w.t / w.sec;
      this.drape.place(i * 2, w.x, w.y, w.z, 0, w.r, w.r); this.drape.tint(i * 2, w.color);
      this.drape.place(i * 2 + 1, w.x, w.y, w.z, 0, w.r * k, w.r * k); this.drape.tint(i * 2 + 1, w.color);
      top = i + 1;
    }
    this.drape.show(top * 2);
    const q = this.shock;
    if (q.t > 0) {
      const k = 1 - (q.t -= dt) / SHOCK, size = q.r * (1 - (1 - Math.min(1, k)) ** 4);
      this.earth.place(0, q.x, q.y, q.z, 0, size, size);
      (this.earth.mesh.material as THREE.MeshBasicMaterial).opacity = q.alpha * Math.max(0, 1 - k) ** 1.5;
      this.earth.show(q.t > 0 ? 1 : 0);
    }
    for (const p of this.all) p.update(dt);
  }
}
