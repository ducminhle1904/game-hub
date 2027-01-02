// Bốn phản ứng mới và đạn mang vùng. Mỗi thứ một dáng riêng, nhìn ảnh xám vẫn ra: Nổ Nọc là bọc tròn với tia giọt,
// Ngân Vỡ là vòng âm rung với mảnh nhọn, Dẫn Dây là dây nối con này sang con kia, Đập Rơi là cột giáng xuống với vành bụi.
import * as THREE from 'three';
import { REACTS } from '../../../../shared/config.ts';
import type { GameEvent, ReactKind, V2 } from '../../../../shared/types.ts';
import { SH } from '@hub/core/render/particles.ts';
import type { FxCtx } from '../../contracts.ts';
import { DE } from '../fx-decals.ts';
import { fadeOver } from '../tele.ts';
import type { FxPort } from './index.ts';

const BLOB = 0, SHARD = 1, RING = 2, BEAM = 3;
/** chỗ trong từng lô */ const CAP = [96, 192, 48, 384] as const;
/** một miếng đang sống: đi từ a tới b trong `go` giây (dây thì dài dần tới b), cỡ s0 → s1, sống `life` giây; t âm = chờ */
interface Bit { on: boolean; kind: number; t: number; life: number; go: number; ax: number; ay: number; az: number; bx: number; by: number; bz: number; s0: number; s1: number; arc: number; drop: number; spin: number; color: number; a: number }
const OUT = /* glsl */ `attribute vec4 iCol; varying vec4 vCol; varying vec3 vN, vW;
void main(){
  vCol = iCol;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
  vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `varying vec4 vCol; varying vec3 vN, vW;
void main(){
  // viền sáng, ruột trong: bọc nọc và quầng đạn không che mất con bên trong
  float rim = 1. - abs(dot(normalize(vN), normalize(cameraPosition - vW)));
  gl_FragColor = vec4(vCol.rgb * (.75 + .6 * rim) + .15 * max(vN.y, 0.), vCol.a * (.55 + .45 * rim));
}`;
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), d = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
const clamp = (k: number) => Math.min(1, Math.max(0, k));

export class ReactsFx {
  readonly root = new THREE.Group();
  private fx: FxPort;
  private meshes: THREE.InstancedMesh[];
  private cols: THREE.InstancedBufferAttribute[];
  private bits: Bit[] = Array.from({ length: 720 }, () => ({ on: false, kind: 0, t: 0, life: 0, go: 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, s0: 0, s1: 0, arc: 0, drop: 0, spin: 0, color: 0, a: 1 }));
  private shots = Array.from({ length: 32 }, () => ({ on: false, pid: 0, what: 'fire' as 'fire' | 'water' | 'oil', t: 0, next: 0, at: new THREE.Vector3() }));
  private n = [0, 0, 0, 0];
  /** giờ hiện tại, giờ bắt đầu đợt nổ nọc và số bọc trong đợt */ private now = 0; private burstAt = -1; private burst = 0;
  constructor(fx: FxPort) {
    this.fx = fx;
    const mat = fadeOver(new THREE.ShaderMaterial({ vertexShader: OUT, fragmentShader: FRAG, transparent: true, depthWrite: false }), 'vW');
    const geos = [new THREE.IcosahedronGeometry(1, 2), new THREE.TetrahedronGeometry(1), new THREE.TorusGeometry(1, 0.045, 5, 48).rotateX(Math.PI / 2), new THREE.CylinderGeometry(1, 1, 1, 6, 1, true)];
    this.cols = [];
    this.meshes = geos.map((geo, k) => {
      const col = new THREE.InstancedBufferAttribute(new Float32Array(CAP[k] * 4), 4);
      col.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iCol', col); this.cols.push(col);
      const mesh = new THREE.InstancedMesh(geo, mat, CAP[k]);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false;
      this.root.add(mesh);
      return mesh;
    });
  }

  event(e: GameEvent, _c: FxCtx): void {
    if (e.k === 'infuse') {
      const k = this.shots.find((x) => x.on && x.pid === e.pid && x.what === e.what) ?? this.shots.find((x) => !x.on) ?? this.shots[0];
      Object.assign(k, { on: true, pid: e.pid, what: e.what, t: 0, next: 0 });
      return;
    }
    if (e.k !== 'react') return;
    const to = e.to ?? [], big = e.duo ? 1.25 : 1, kind: ReactKind = e.kind;
    // cả bầy nổ nọc một lúc: từ bọc thứ ba trong 0,1 giây chỉ còn bọc và tia nối, không thì loá che mất quái
    let crowd = false;
    if (kind === 'rupture') {
      if (this.now - this.burstAt > 0.1) { this.burstAt = this.now; this.burst = 0; }
      crowd = ++this.burst > 2;
    }
    if (kind === 'rupture') this.rupture(e.x, e.z, to, big, crowd);
    else if (kind === 'resonate') this.resonate(e.x, e.z, to, big);
    else if (kind === 'wire') this.wire(e.x, e.z, to, big);
    else if (kind === 'slam') this.slam(e.x, e.z, big);
    else return;
    if (!crowd) this.fx.fire(e.duo ? 'castL' : 'castM', e.x, e.z, kind === 'rupture' ? 0x80e030 : kind === 'resonate' ? 0xbfe8ff : kind === 'wire' ? 0x9a8cff : 0xffb050);
  }

  private add(kind: number, o: Partial<Bit> & { life: number; color: number; ax: number; ay: number; az: number }): void {
    const b = this.bits.find((x) => !x.on);
    if (b) Object.assign(b, { t: 0, go: 0, bx: o.ax, by: o.ay, bz: o.az, s0: 0.2, s1: 0.2, arc: 0, drop: 0, spin: 0, a: 1 }, o, { on: true, kind });
  }

  /** bọc nọc phồng hết cỡ ngay lúc trúng rồi vỡ, tia giọt bắn tới đúng từng con bị lan */
  private rupture(x: number, z: number, to: V2[], big: number, crowd: boolean): void {
    const fx = this.fx, r = REACTS.rupture.r;
    this.add(BLOB, { ax: x, ay: 0.9, az: z, s0: 0.7 * big, s1: 1.25 * big, life: 0.12, color: 0x8ae030, a: crowd ? 0.35 : 0.65 });
    for (let i = 0; i < (crowd ? 0 : 9); i++) { const a = (i / 9) * 6.283; this.add(BLOB, { ax: x, ay: 0.9, az: z, bx: x + Math.sin(a) * r * 0.55, by: 0.12, bz: z + Math.cos(a) * r * 0.55, s0: 0.26, s1: 0.1, arc: 0.9, go: 0.22, life: 0.34, color: 0x6ac818 }); }
    for (const t of to) {
      this.add(BEAM, { ax: x, ay: 0.9, az: z, bx: t.x, by: 0.8, bz: t.z, s0: 0.1 * big, s1: 0.02, go: 0.08, life: 0.22, color: 0x9cf040, a: 0.9 });
      this.add(BLOB, { ax: x, ay: 0.9, az: z, bx: t.x, by: 0.8, bz: t.z, s0: 0.24, s1: 0.2, go: 0.08, life: 0.16, color: 0xc8ff60 });
      this.add(BLOB, { t: -0.08, ax: t.x, ay: 0.8, az: t.z, s0: 0.25, s1: 0.65, life: 0.2, color: 0x70d020, a: crowd ? 0.3 : 0.6 });
    }
    if (crowd) return;
    fx.mark(DE.OIL, x, z, 0.6, r * 0.6, 0.9, 0x1c3a08, 0.55, false, 0.7); fx.mark(DE.RING, x, z, r * 1.1, r * 1.1, 0.3, 0x80e030, 0.3);
    fx.puff(SH.SMOKE, x, 0.5, z, 5, 0.8, 0x70b838, 0x14280c, 0.9, 0.45, { add: false, a: 0.4 });
  }

  /** vòng âm rung lan ra hết tầm, mảnh nhọn văng tới từng con */
  private resonate(x: number, z: number, to: V2[], big: number): void {
    const r = REACTS.resonate.r;
    for (let i = 0; i < 3; i++) this.add(RING, { t: -i * 0.07, ax: x, ay: 0.5 + i * 0.35, az: z, s0: 0.4, s1: r, go: 0.24, life: 0.34, spin: 1, color: i ? 0xc8a8ff : 0xffffff, a: 0.9 - i * 0.22 });
    const shard = (tx: number, tz: number, size: number, i: number) => this.add(SHARD, { ax: x, ay: 1, az: z, bx: tx, by: 0.5, bz: tz, s0: size * big, s1: size * 0.6, arc: 0.7, go: 0.14, life: 0.3, spin: 14 + i, color: i % 3 ? 0xcfeeff : 0x9a948a });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; shard(x + Math.sin(a) * 2.2, z + Math.cos(a) * 2.2, 0.42, i); }
    to.forEach((t, i) => { for (let k = 0; k < 2; k++) shard(t.x + k * 0.5 - 0.25, t.z, 0.5, i + k); });
    this.fx.ring(x, z, r, 0xbfe8ff, 0.35);
  }

  /** điện chạy dọc dây, lần lượt con gần nhất trước, rồi dây đứt rơi xuống */
  private wire(x: number, z: number, to: V2[], big: number): void {
    const left = to.slice();
    let ax = x, az = z;
    for (let i = 0; left.length; i++) {
      let j = 0;
      for (let k = 1; k < left.length; k++) if (Math.hypot(left[k].x - ax, left[k].z - az) < Math.hypot(left[j].x - ax, left[j].z - az)) j = k;
      const [t] = left.splice(j, 1), at = i * 0.018, mx = (ax + t.x) / 2, mz = (az + t.z) / 2;
      // sợi dây: căng 0,26 giây rồi đứt đôi, mỗi nửa rơi về phía đầu của nó
      this.add(BEAM, { t: -at, ax, ay: 1, az, bx: t.x, by: 1, bz: t.z, s0: 0.065 * big, s1: 0.05, go: 0.03, life: 0.26, color: 0xe8e4ff });
      for (const [ex, ez] of [[ax, az], [t.x, t.z]]) this.add(BEAM, { t: -at - 0.26, ax: ex, ay: 1, az: ez, bx: mx, by: 1, bz: mz, s0: 0.05, s1: 0.015, drop: 0.9, life: 0.28, color: 0x8a7cff, a: 0.85 });
      this.add(BLOB, { t: -at, ax, ay: 1, az, bx: t.x, by: 1, bz: t.z, s0: 0.22, s1: 0.18, go: 0.03, life: 0.1, color: 0xffffff });
      this.add(BLOB, { t: -at - 0.03, ax: t.x, ay: 1, az: t.z, s0: 0.2, s1: 0.45, life: 0.16, color: 0x9a8cff, a: 0.6 });
      this.fx.bolt(ax, 1, az, t.x, 1, t.z, 0.26 + at, 0.07, 0x9a8cff, 0.45, 1);
      ax = t.x; az = t.z;
    }
    this.add(BLOB, { ax: x, ay: 1, az: z, s0: 0.4 * big, s1: 0.7 * big, life: 0.14, color: 0xb0a0ff, a: 0.7 });
  }

  /** cột giáng thẳng xuống con đó, hố nứt và vành bụi đúng tầm trúng */
  private slam(x: number, z: number, big: number): void {
    const fx = this.fx, r = REACTS.slam.r;
    this.add(BEAM, { ax: x, ay: 5.5, az: z, bx: x, by: 0, bz: z, s0: 0.55 * big, s1: 0.1, life: 0.18, color: 0xffe0a0, a: 0.8 });
    for (let i = 0; i < 3; i++) this.add(BEAM, { ax: x + (i - 1) * 0.5, ay: 3.8, az: z, bx: x + (i - 1) * 0.5, by: 1.2, bz: z, s0: 0.07, s1: 0.02, life: 0.14, color: 0xffffff });
    this.add(RING, { ax: x, ay: 0.25, az: z, s0: r * 0.45, s1: r, go: 0.07, life: 0.3, color: 0xffb050 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.283, px = x + Math.sin(a) * r * 0.88, pz = z + Math.cos(a) * r * 0.88;
      this.add(SHARD, { ax: x, ay: 0.2, az: z, bx: px, by: 0.15, bz: pz, s0: 0.28, s1: 0.18, arc: 0.6, go: 0.2, life: 0.45, spin: 8 + i, color: 0x8a7a66 });
      if (i % 2 === 0) fx.puff(SH.SMOKE, px, 0.25, pz, 1, 0.15, 0xc0ac8c, 0x4a3e32, 0.9, 0.5, { up: 0.6, add: false, a: 0.5 });
    }
    fx.mark(DE.CRACK, x, z, r, r, 1.6, 0x0a0608, 0.9, false, 1.2); fx.mark(DE.CRACK, x, z, r, r, 0.45, 0xff9030, 0.7, true, 0.3); fx.mark(DE.SHOCK, x, z, 0.3, r, 0.3, 0xffd8a0, 1);
  }

  update(dt: number, now: number, _cam: THREE.PerspectiveCamera): void {
    this.now = now;
    const n = this.n;
    n.fill(0);
    for (const b of this.bits) {
      if (!b.on) continue;
      b.t += dt;
      if (b.t >= b.life) { b.on = false; continue; }
      if (b.t < 0) continue;
      const u = b.t / b.life, k = b.go ? clamp(b.t / b.go) : 1, size = b.s0 + (b.s1 - b.s0) * (b.kind === RING ? k : u), fade = b.a * clamp((1 - u) * 2.5);
      let x = b.ax + (b.bx - b.ax) * k, y = b.ay + (b.by - b.ay) * k + Math.sin(k * Math.PI) * b.arc, z = b.az + (b.bz - b.az) * k;
      if (b.kind === BEAM) {
        const ay = b.ay - b.drop * u * u, by = b.by - b.drop * u * u * 0.4;
        const ex = b.go ? x : b.bx, ey = b.go ? ay + (by - ay) * k : by, ez = b.go ? z : b.bz;
        d.set(ex - b.ax, ey - ay, ez - b.az);
        const len = d.length() || 1e-4;
        q.setFromUnitVectors(UP, d.divideScalar(len));
        x = (b.ax + ex) / 2; y = (ay + ey) / 2; z = (b.az + ez) / 2;
        s.set(size, len, size);
      } else if (b.kind === RING) {
        // vòng âm: méo qua méo lại như mặt nước rung
        const w = b.spin ? 0.07 * Math.sin(b.t * 55) * (1 - k) : 0;
        q.identity(); s.set(size * (1 + w), 1 + size * 0.2, size * (1 - w));
      } else {
        q.setFromEuler(eu.set(b.t * b.spin, b.t * b.spin * 0.7, 0));
        s.setScalar(size);
      }
      this.put(b.kind, x, y, z, b.color, fade);
    }
    for (const h of this.shots) {
      if (!h.on) continue;
      h.t += dt;
      // tin `infuse` tới cùng lúc viên đạn: chờ một nhịp rồi mới coi là đã tắt
      if (!this.fx.shot(h.pid, h.at)) { if (h.t > 0.1) h.on = false; continue; }
      const { x, y, z } = h.at, puff = (h.next -= dt) <= 0;
      if (puff) h.next = 0.035;
      if (h.what === 'fire') {
        // gai lửa quay, đuôi lưỡi lửa
        for (let i = 0; i < 2; i++) { q.setFromEuler(eu.set(h.t * 11 + i * 2, h.t * 7, i)); s.setScalar(0.55 + 0.1 * Math.sin(h.t * 30 + i * 3)); this.put(SHARD, x, y, z, i ? 0xffd040 : 0xff5a10, 0.85); }
        if (puff) this.fx.puff(SH.FLAME, x, y, z, 1, 0.1, 0xffb030, 0xc01000, 0.6, 0.3);
      } else if (h.what === 'water') {
        // bóng nước tròn có vành đai, đuôi giọt
        q.identity(); s.setScalar(0.45); this.put(BLOB, x, y, z, 0x50b8ff, 0.7);
        q.setFromEuler(eu.set(0.5, h.t * 9, 0.35)); s.set(0.65, 0.8, 0.65); this.put(RING, x, y, z, 0xe0f8ff, 0.9);
        if (puff) this.fx.puff(SH.GLOW, x, y - 0.1, z, 1, 0.15, 0xe0f8ff, 0x3080ff, 0.28, 0.35, { up: -1.5 });
      } else {
        // cục dầu đen dẹt, nhỏ giọt xuống sàn
        q.setFromEuler(eu.set(h.t * 5, 0, h.t * 4)); s.set(0.56, 0.36, 0.44); this.put(BLOB, x, y, z, 0x180c24, 0.95);
        // vành tím nhạt để cục dầu không chìm vào sàn tối
        q.setFromEuler(eu.set(0.25, h.t * 6, 0)); s.set(0.6, 0.6, 0.5); this.put(RING, x, y, z, 0xb090e0, 0.9);
        if (puff) this.add(BLOB, { ax: x, ay: y - 0.2, az: z, bx: x, by: 0.05, bz: z, s0: 0.12, s1: 0.08, go: 0.25, life: 0.3, color: 0x241430 });
      }
    }
    for (let k = 0; k < 4; k++) {
      const mesh = this.meshes[k];
      mesh.count = n[k];
      if (n[k]) { mesh.instanceMatrix.needsUpdate = true; this.cols[k].needsUpdate = true; }
    }
  }
  /** đặt một miếng vào lô `k`, xoay và cỡ lấy từ `q`, `s` */
  private put(k: number, x: number, y: number, z: number, color: number, a: number): void {
    const i = this.n[k];
    if (i >= CAP[k]) return;
    this.n[k] = i + 1;
    this.meshes[k].setMatrixAt(i, m.compose(p.set(x, y, z), q, s));
    tint.setHex(color);
    this.cols[k].setXYZW(i, tint.r, tint.g, tint.b, a);
  }
  clear(): void {
    for (const b of this.bits) b.on = false;
    for (const h of this.shots) h.on = false;
    for (const mesh of this.meshes) mesh.count = 0;
    this.burstAt = -1;
  }
}
