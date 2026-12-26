// Kỳ Lân Biển (Đảo Băng Tâm): thân, đuôi, vây, sừng, mắt là model tự dựng (heroes/narwhal.py); sương băng và cụm băng vẽ ở đây.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { damp, wrap } from '@hub/core/math.ts';
import type { GiantState } from '../../shared/coop.ts';
import type { Assets } from '../contracts.ts';
import { waveY } from '../sim/island.ts';
import { BossFx, faceDock, WARN_COLOR, nightGlow, type BossView, type Foam } from './boss.ts';

// khớp xoay, cùng toạ độ với heroes/narwhal.py (đổi sang Y lên, mặt nhìn +Z)
const HORN_AT = [0, 0.95, 3.95] as const, HORN_UP = 0.66, HORN_LEN = 4.1, TAIL_AT = [0, 0.1, -2.6] as const, MOUTH_AT = [0, -0.45, 4.12] as const, EYE_Y = 0.62;
/** tâm thân -> chóp sừng, tính theo mặt bằng */ const REACH = 7.3;
const ICE = 18, PUFFS = 90, BURST = 0.7;
const { clamp, lerp } = THREE.MathUtils, smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

export class Narwhal implements BossView {
  readonly group = new THREE.Group();
  readonly anchor = new THREE.Vector3();
  private body = new THREE.Group();
  private tail = new THREE.Group(); private fins: THREE.Group[] = []; private horn = new THREE.Group();
  private eyes: THREE.Mesh; private tongue: THREE.Mesh;
  private mat: THREE.MeshStandardMaterial; private hornMat: THREE.MeshStandardMaterial;
  private eyeMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  /** 0 khi đang chớp màu báo đòn */ private glow = { value: 1 };
  private ice: THREE.InstancedMesh; private iceMat: THREE.MeshStandardMaterial;
  /** giây từ lúc viên băng vỡ, -1 = còn nguyên */ private broken = new Float32Array(ICE).fill(-1);
  private iceAt = new THREE.Vector3(); private iceYaw = 0; private grow = 0;
  private mist: THREE.Points; private puffs = 0;
  private fx = new BossFx();
  private face = 0; private pitch = 0; private roll = 0; private sink = 0; private adv = -2.5; private tailUp = 0; private since = 0; private act = ''; private first = true;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private tip = new THREE.Vector3();

  constructor(assets: Assets) {
    this.mat = vivid(assets.solid.clone()); this.mat.roughness = 0.55; nightGlow(this.mat, this.glow);
    this.hornMat = vivid(assets.solid.clone()); this.hornMat.roughness = 0.3; nightGlow(this.hornMat, this.glow);
    // clone: dispose() giải phóng mọi lưới trong group, không được đụng bản trong kho
    const mesh = (name: string, mat: THREE.Material) => new THREE.Mesh(assets.prop(name).clone(), mat);
    this.eyes = mesh('narwhalEyes', this.eyeMat); this.tongue = mesh('narwhalTongue', this.mat); this.tongue.position.fromArray(MOUTH_AT);
    this.horn.add(mesh('narwhalHorn', this.hornMat)); this.horn.position.fromArray(HORN_AT); this.horn.rotation.x = -HORN_UP;
    this.tail.add(mesh('narwhalTail', this.mat)); this.tail.position.fromArray(TAIL_AT);
    for (const side of [-1, 1]) {
      const fin = new THREE.Group(); fin.add(mesh('narwhalFin', this.mat));
      fin.position.set(side * 1.6, -0.4, 1.4); fin.scale.x = side; this.fins.push(fin);
    }
    this.body.add(mesh('narwhalBody', this.mat), this.eyes, this.tongue, this.horn, this.tail, ...this.fins);
    this.body.rotation.order = 'YXZ';

    // tinh thể băng: ngoại lệ được cạnh sắc; trong mờ để người bị nhắm vẫn thấy trùm
    const crystal = new THREE.LatheGeometry([[0, 0], [0.13, 0.08], [0.17, 0.62], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 6).toNonIndexed();
    crystal.computeVertexNormals();
    this.iceMat = new THREE.MeshStandardMaterial({ color: 0xbdf2ff, emissive: 0x2f9fcf, emissiveIntensity: 0.55, roughness: 0.15, transparent: true, opacity: 0.78 });
    this.ice = new THREE.InstancedMesh(crystal, this.iceMat, ICE); this.ice.frustumCulled = false; this.ice.visible = false;

    // hạt sương / vòi nước: một lượt vẽ, mỗi hạt là đĩa mờ
    const pg = new THREE.BufferGeometry(), height = { value: 900 };
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PUFFS * 3), 3));
    pg.setAttribute('puff', new THREE.BufferAttribute(new Float32Array(PUFFS * 2), 2)); // cỡ (m), độ đậm
    this.mist = new THREE.Points(pg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color(0xd4f7ff) }, height },
      vertexShader: `attribute vec2 puff; varying float a; uniform float height; void main(){ a = puff.y; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = puff.x * projectionMatrix[1][1] * height * 0.5 / max(-mv.z, 0.5); }`,
      fragmentShader: `uniform vec3 color; varying float a; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(color, a * (1.0 - d * d));
        #include <colorspace_fragment>
      }`,
    }));
    this.mist.frustumCulled = false; this.mist.renderOrder = 4;
    // cỡ hạt tính theo điểm ảnh của khung đang vẽ
    const size = new THREE.Vector2();
    this.mist.onBeforeRender = (r) => { height.value = r.getRenderTarget()?.height ?? r.getDrawingBufferSize(size).y; };
    this.group.add(this.body, this.ice, this.mist, this.fx.group);
  }

  private puff(x: number, y: number, z: number, size: number, alpha: number): void {
    if (this.puffs >= PUFFS) return;
    const i = this.puffs++;
    (this.mist.geometry.attributes.position as THREE.BufferAttribute).setXYZ(i, x, y, z);
    (this.mist.geometry.attributes.puff as THREE.BufferAttribute).setXY(i, size, alpha);
  }

  update(dt: number, t: number, g: GiantState, target: THREE.Vector3 | null, foam: Foam): void {
    const act = g.warn?.action ?? g.action, warn = g.warn?.k ?? 0, water = waveY(g.x, g.z, t), ease = damp(6, dt);
    const key = g.warn ? `!${act}` : act;
    if (key !== this.act) { this.act = key; this.since = 0; } else this.since += dt;
    const lunge = act === 'lunge', dive = act === 'dive', freeze = act === 'freeze', tired = act === 'tired', run = !g.warn, s = this.since;
    this.puffs = 0;

    const toT = target ? Math.atan2(target.x - g.x, target.z - g.z) : faceDock(g);
    // lúc thường quay chếch 3/4 để sừng và thân đọc được; nhắm ai thì quay thẳng hơn
    const wantFace = toT + (lunge ? 0.08 : freeze ? 0.3 : 0.6);
    // chỗ tiến xa nhất: chóp sừng còn cách người 4,5 m
    const maxAdv = Math.min(10, target ? Math.hypot(target.x - g.x, target.z - g.z) : 10) - 4.5 - REACH; // 10 = tới đầu cầu
    let pitch = -0.16 + Math.sin(t * 1.3) * 0.025, roll = Math.sin(t * 0.9) * 0.035, sink = 0, adv = -2.5, rate = 6;
    let tailUp = -0.15 + 0.85 * smooth(0.55, 1, Math.sin(t * 0.95)); // thỉnh thoảng nhô đuôi
    if (lunge && g.warn) { // ngửa đầu rồi hạ sừng ngắm
      pitch = warn < 0.45 ? -0.55 : 0.34; adv = maxAdv - 2.3; rate = 9; tailUp = 0.5;
    } else if (lunge) {
      const go = s < 0.9;
      pitch = go ? 0.42 : -0.12; adv = go ? maxAdv : -2.5; rate = go ? 12 : 3; tailUp = Math.sin(t * 16) * 0.5;
    } else if (dive && g.warn) { // hít hơi, phun vòi
      pitch = -0.3; sink = -0.45 * warn;
    } else if (dive) {
      pitch = 1.15; sink = s < 0.9 ? 0.2 : 7; rate = s < 0.9 ? 6 : 1.6; tailUp = 1.0; adv = -1.5;
    } else if (freeze) {
      pitch = g.warn ? 0.06 : 0.14; sink = -0.25; // chóp sừng phát sáng phải nằm trong khung
    } else if (tired) {
      pitch = 0.04; roll = -0.55; sink = 0.25; tailUp = -0.25;
    }
    if (this.first) { this.first = false; this.face = wantFace; this.pitch = pitch; this.roll = roll; this.sink = sink; this.adv = adv; this.tailUp = tailUp; }
    this.face += wrap(wantFace - this.face) * ease;
    const eased = damp(rate, dt);
    this.pitch += (pitch - this.pitch) * eased; this.adv += (adv - this.adv) * eased;
    this.roll += (roll - this.roll) * damp(4, dt); this.sink += (sink - this.sink) * damp(dive ? rate : 3, dt); this.tailUp += (tailUp - this.tailUp) * damp(5, dt);

    const k = smooth(0, 1, clamp(g.k, 0, 1)), shake = g.warn ? Math.sin(t * 34) * 0.07 * warn : 0;
    const fx = Math.sin(this.face), fz = Math.cos(this.face);
    const b = this.body;
    b.position.set(g.x + fx * this.adv + fz * shake, water + 0.2 - this.sink + Math.sin(t * 1.5) * 0.1 - (1 - k) * 7.5, g.z + fz * this.adv - fx * shake);
    b.rotation.set(this.pitch - (1 - k) * 0.75, this.face, this.roll); // trồi lên: sừng ra khỏi nước trước
    const breath = g.warn && dive ? warn * 0.12 : tired ? Math.sin(t * 6) * 0.035 : Math.sin(t * 2) * 0.012;
    b.scale.set(1 + breath, 1 + breath * 1.3, 1);
    this.tail.rotation.set(this.tailUp, Math.sin(t * 1.4) * 0.12, 0);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      this.fins[i].rotation.z = side * (-0.3 + Math.sin(t * (tired ? 1 : 2.2) + i) * (lunge && run ? 0.45 : 0.16));
      this.fins[i].rotation.y = side * (lunge && run ? 0.7 : 0.1);
    }
    const lid = tired ? 0.22 : lunge ? 0.8 : (t % 4.3) < 0.12 ? 0.15 : 1; // lim dim khi mệt, thỉnh thoảng chớp
    this.eyes.scale.y = lid; this.eyes.position.y = EYE_Y * (1 - lid);
    this.eyeMat.color.setScalar(tired ? 0.8 : 1.1);
    this.tongue.visible = tired; this.tongue.rotation.z = Math.sin(t * 6) * 0.08; this.tongue.scale.y = 1 + Math.sin(t * 6) * 0.07;

    // chớp màu báo đòn; freeze thì sừng sáng dần
    const flash = g.warn ? (0.3 + 0.7 * Math.abs(Math.sin(t * (6 + warn * 10)))) * (0.35 + warn * 0.55) : 0;
    this.mat.emissive.copy(WARN_COLOR[act]).multiplyScalar(freeze ? flash * 0.25 : flash).addScalar(0.012);
    this.hornMat.emissive.copy(WARN_COLOR[act]).multiplyScalar(freeze ? (g.warn ? warn * 0.9 : 0.75 + Math.sin(t * 18) * 0.15) : flash).addScalar(0.07);
    this.glow.value = g.warn ? Math.max(0, 1 - warn * 4) : 1;

    b.updateMatrixWorld(true);
    this.tip.set(0, 0, HORN_LEN).applyMatrix4(this.horn.matrixWorld);
    this.anchor.set(-1.75, 0.15, 0.7).applyMatrix4(b.matrix); // bên sườn phía người chơi, dưới mắt nên dây không cắt mặt
    this.anchor.y = Math.max(this.anchor.y, water + 0.15);

    const up = k > 0.05;
    // bọt quanh thân; lặn, lao, trồi lên thì tung nhiều
    const wild = (dive && run && s < 2) || (lunge && run && s < 1) || (k > 0.02 && k < 0.95);
    if (up) for (let i = 0, n = wild ? 90 : 44; i < n; i++) {
      const life = (t * (wild ? 2.2 : 1) + i * 0.618) % 1, a = i * 2.399, jit = ((i * 7) % 11) * 0.07, w = 1.6 + jit + life * (wild ? 1.6 : 0.7), l = 2.6 + jit + life * (wild ? 1.6 : 0.7);
      const x = Math.cos(a) * w, z = Math.sin(a) * l - 0.2;
      foam(g.x + fx * this.adv + fz * x + fx * z, water + Math.sin(life * Math.PI) * (wild ? 1.5 : 0.2), g.z + fz * this.adv - fx * x + fz * z, (wild ? 0.2 : 0.13) * (1 - life * 0.75));
    }
    // phun vòi ở lỗ thở (trước lúc lặn), thở phì phò lúc mệt
    const spout = dive && g.warn ? Math.min(1, warn * 2) : tired ? Math.max(0, Math.sin(t * 3)) * 0.45 : 0;
    if (up && spout > 0.02) {
      this.v.set(0, 1.85, 1.7).applyMatrix4(b.matrix);
      for (let i = 0; i < 70; i++) {
        const life = (t * 1.5 + i * 0.618) % 1, a = i * 2.399, out = life * life * 1.5 * (0.4 + (i % 5) * 0.15), h = Math.sin(life * Math.PI * 0.72) * 3.6 * spout;
        this.puff(this.v.x + Math.cos(a) * out * spout, this.v.y + h, this.v.z + Math.sin(a) * out * spout, 0.22 + life * 0.5, 0.85 * (1 - life * life));
      }
    }
    if (up && freeze) this.frost(t, warn, run, s, target);
    this.updateIce(dt, t, g, freeze && run, target);

    const attr = this.mist.geometry.attributes;
    this.mist.geometry.setDrawRange(0, this.puffs); this.mist.visible = this.puffs > 0;
    attr.position.needsUpdate = attr.puff.needsUpdate = true;
    this.fx.update(t, g, target, water, foam);
  }

  /** báo trước: hơi lạnh tụ về chóp sừng; ra đòn: luồng sương bay về chân người bị nhắm */
  private frost(t: number, warn: number, run: boolean, s: number, target: THREE.Vector3 | null): void {
    const tip = this.tip;
    if (!run) {
      for (let i = 0; i < 40; i++) {
        const life = (t * 1.6 + i * 0.618) % 1, a = i * 2.399, c = Math.cos(i * 1.7), r = (1 - life) * 1.5, q = Math.sqrt(1 - c * c) * r;
        this.puff(tip.x + Math.cos(a) * q, tip.y + c * r, tip.z + Math.sin(a) * q, 0.14 + 0.12 * warn, warn * life);
      }
      this.puff(tip.x, tip.y, tip.z, 0.4 + warn * 1.2 + Math.sin(t * 20) * 0.1, 0.9 * warn);
      return;
    }
    this.puff(tip.x, tip.y, tip.z, 0.8, 0.7);
    if (!target) return;
    const reach = Math.min(1, s * 2.5);
    for (let i = 0; i < 80; i++) {
      // dừng trước mặt người ta 1,2 m và sà xuống chân, không che mắt
      const life = (t * 1.3 + i / 80) % 1, q = life * reach, a = i * 2.399 + t * 3, r = 0.08 + q * 0.4, d = Math.hypot(target.x - tip.x, target.z - tip.z), end = q * Math.max(0, 1 - 2 / (d || 1));
      this.puff(lerp(tip.x, target.x, end) + Math.cos(a) * r, lerp(tip.y, target.y + 0.15, Math.sin(end * Math.PI / 2)) + Math.sin(a) * r * 0.5, lerp(tip.z, target.z, end) + Math.sin(a) * r, 0.2 + q * 0.3, 0.55 * (1 - q * 0.75));
    }
  }

  /** cụm băng bao dây và cần: vỡ dần theo heave, hết đòn thì bung nốt */
  private updateIce(dt: number, t: number, g: GiantState, on: boolean, target: THREE.Vector3 | null): void {
    if (on && target) {
      if (!this.ice.visible) { this.broken.fill(-1); this.grow = 0; this.ice.visible = true; }
      this.iceAt.copy(target); this.iceYaw = Math.atan2(g.x - target.x, g.z - target.z);
    }
    if (!this.ice.visible) return;
    this.grow = Math.min(1, this.grow + dt * 2.5);
    let left = 0;
    for (let i = 0; i < ICE; i++) {
      // thứ tự vỡ rải quanh vòng (7 nguyên tố cùng nhau với 18)
      if (this.broken[i] < 0 && (!on || g.heave >= (((i * 7) % ICE) + 1) / ICE - 0.01)) this.broken[i] = 0; else if (this.broken[i] >= 0) this.broken[i] += dt;
      const a = this.iceYaw + (i / ICE) * Math.PI * 2, ahead = Math.cos(a - this.iceYaw), r = 0.72 + (i % 3) * 0.17;
      // phía nhìn về trùm thấp, hai bên và sau lưng cao hơn
      const h = (ahead > 0.5 ? 0.42 : 0.95) + ((i * 5) % 7) * 0.08, age = Math.max(0, this.broken[i]), gone = age / BURST;
      if (gone < 1) left++;
      this.v.set(this.iceAt.x + Math.sin(a) * (r + age * 2.4), this.iceAt.y + age * 3.2 - age * age * 7, this.iceAt.z + Math.cos(a) * (r + age * 2.4));
      this.e.set(0.34 + age * 9, a, age * 7, 'YXZ'); this.q.setFromEuler(this.e);
      const size = gone >= 1 ? 0 : this.grow * (age > 0 ? 0.6 * (1 - gone) : 1);
      this.s.set(size, size * h * (age > 0 ? 0.6 : 1), size);
      this.ice.setMatrixAt(i, this.m.compose(this.v, this.q, this.s));
      // mảnh vụn lấp lánh lúc vỡ
      if (age > 0 && gone < 1) for (let j = 0; j < 2; j++) this.puff(this.v.x + Math.sin(i + j * 3) * age, this.v.y + 0.3 + j * 0.2, this.v.z + Math.cos(i * 2 + j) * age, 0.14, 1 - gone);
    }
    this.ice.instanceMatrix.needsUpdate = true;
    this.iceMat.emissiveIntensity = 0.5 + Math.sin(t * 7) * 0.12;
    if (!left) this.ice.visible = false;
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose(); });
    this.ice.dispose(); this.iceMat.dispose(); (this.mist.material as THREE.Material).dispose();
    this.mat.dispose(); this.hornMat.dispose(); this.eyeMat.dispose(); this.fx.dispose();
    this.group.removeFromParent();
  }
}
