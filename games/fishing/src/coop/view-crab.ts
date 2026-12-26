// Cua Dung Nham (Đảo Hỏa Sơn): thân, càng, chân, mắt là model tự dựng (heroes/crab.py); khói, tàn lửa, ánh đỏ trên nước vẽ tại đây.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { damp, wrap } from '@hub/core/math.ts';
import type { GiantState } from '../../shared/coop.ts';
import type { Assets } from '../contracts.ts';
import { waveY } from '../sim/island.ts';
import { BossFx, faceDock, WARN_COLOR, nightGlow, type BossView, type Foam } from './boss.ts';

/** khớp ngón trên so với cổ tay, khớp với heroes/crab.py (Y lên, +Z là trước) */
const HINGE = new THREE.Vector3(0, 0.3, 1.1);
/** càng 0 là càng to (bên phải của cua), càng 1 nhỏ hẳn */ const SIZE = [1.5, 0.95], SIDE = [-1, 1];
/** đầu càng cách cổ tay chừng này lần cỡ */ const REACH = 2.45;
const LEGS = 6, PUFFS = 130, SMOKE = 46, STEAM = 40, RINGS = 4, SEG = 32;
const Z = new THREE.Vector3(0, 0, 1);

/** một càng đang ở đâu: cổ tay, hướng (yaw, pitch), độ mở */
interface ClawPose { at: THREE.Vector3; yaw: number; pitch: number; open: number }
const pose = (): ClawPose => ({ at: new THREE.Vector3(), yaw: 0, pitch: 0, open: 0 });

function puffMaterial(height: { value: number }): THREE.ShaderMaterial {
  // trộn kiểu nhân sẵn alpha: khói có alpha thì che, tàn lửa alpha 0 thì cộng sáng, chung một lượt vẽ
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { height },
    vertexShader: `attribute vec4 tint; attribute float size; varying vec4 c; varying float seed; uniform float height;
      void main(){ c = tint; seed = float(gl_VertexID); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = size * height * projectionMatrix[1][1] * 0.5 / -mv.z; }`,
    fragmentShader: `varying vec4 c; varying float seed;
      void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0;
        // méo mép theo góc để cụm khói không tròn như đĩa
        float a = atan(p.y, p.x), r = length(p) * (1.0 + 0.16 * sin(a * 3.0 + seed) + 0.1 * sin(a * 5.0 - seed * 2.0));
        // mép méo có thể vươn ra ngoài ô sprite: tắt hẳn trước mép để không lộ cạnh vuông
        float soft = (1.0 - smoothstep(0.05, 1.0, r)) * (1.0 - smoothstep(0.65, 0.98, length(p)));
        vec4 col = c * soft;
        if (c.a == 0.0) { // tàn lửa: đốm tròn mềm, đuôi ngắn mờ kéo xuống vì nó đang bay lên
          vec2 h = p - vec2(0.0, -0.4);
          float dot_ = 1.0 - smoothstep(0.08, 0.42, length(h));
          float t = clamp(h.y / 0.95, 0.0, 1.0);
          float tail = step(0.0, h.y) * (1.0 - t) * (1.0 - smoothstep(0.0, 0.36 * (1.0 - t) + 0.04, abs(h.x)));
          col = c * max(dot_, tail * 0.35);
        }
        gl_FragColor = col;
        #include <colorspace_fragment>
      }`,
  });
}

export class Crab implements BossView {
  readonly group = new THREE.Group();
  readonly anchor = new THREE.Vector3();
  private body = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  /** 0 khi đang chớp màu báo đòn, để màu đó không bị pha */ private glow = { value: 1 };
  private lavaMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private eyeMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private claws: THREE.InstancedMesh; private pincers: THREE.InstancedMesh; private limbs: THREE.InstancedMesh; private eyes: THREE.InstancedMesh;
  private puffs: THREE.Points; private height = { value: 900 };
  private water: THREE.Mesh; private waterU = { time: { value: 0 }, power: { value: 0 } };
  private fx = new BossFx();
  private cur = [pose(), pose()]; private want = pose();
  private face = 0; private lift = 0; private pitch = 0; private roll = 0; private heat = 0.8; private squint = 1; private first = true;
  private m = new THREE.Matrix4(); private m2 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private v = new THREE.Vector3(); private s = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3();
  private tgt = new THREE.Vector3(); private look = new THREE.Vector3();

  constructor(assets: Assets) {
    this.mat = vivid(assets.solid.clone()); this.mat.roughness = 0.6;
    nightGlow(this.mat, this.glow);
    // clone: dispose() giải phóng mọi lưới trong group, không được đụng bản trong kho
    const geo = (n: string) => assets.prop(n).clone();
    const many = (n: string, mat: THREE.Material, count: number) => {
      const o = new THREE.InstancedMesh(geo(n), mat, count);
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; this.body.add(o); return o;
    };
    this.body.add(new THREE.Mesh(geo('crab'), this.mat), new THREE.Mesh(geo('crabLava'), this.lavaMat));
    this.claws = many('crabClaw', this.mat, 2); this.pincers = many('crabPincer', this.mat, 2);
    this.limbs = many('crabLimb', this.mat, LEGS * 2 + 4); this.eyes = many('crabEye', this.eyeMat, 2);

    const pg = new THREE.BufferGeometry();
    for (const [name, n] of [['position', 3], ['tint', 4], ['size', 1]] as const) pg.setAttribute(name, new THREE.BufferAttribute(new Float32Array(PUFFS * n), n).setUsage(THREE.DynamicDrawUsage));
    this.puffs = new THREE.Points(pg, puffMaterial(this.height)); this.puffs.frustumCulled = false; this.puffs.renderOrder = 4;
    const size = new THREE.Vector2();
    this.puffs.onBeforeRender = (r) => { const rt = r.getRenderTarget(); this.height.value = rt ? rt.height : r.getDrawingBufferSize(size).y; };

    // ánh dung nham hắt xuống nước: vành lưới uốn theo sóng, chỉ cộng sáng
    const wg = new THREE.RingGeometry(0.05, 1, SEG, RINGS).rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.waterU,
      vertexShader: `varying vec2 p; void main(){ p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `varying vec2 p; uniform float time, power;
        void main(){ float r = length(p), fade = smoothstep(1.0, 0.3, r);
          // vệt ngang lăn tăn như bóng đèn trên sóng
          float wave = sin(p.y * 38.0 + sin(p.x * 9.0 + time * 1.3) * 2.2 - time * 2.4) * sin(p.x * 13.0 - time * 0.9 + p.y * 7.0);
          float a = fade * (0.16 + 0.5 * smoothstep(0.1, 0.8, wave)) * power;
          gl_FragColor = vec4(1.0, 0.3, 0.05, a);
          #include <colorspace_fragment>
        }`,
    }));
    this.water.frustumCulled = false; this.water.renderOrder = 2;
    this.group.add(this.body, this.water, this.puffs, this.fx.group);
  }

  /** đốt chân/tay từ `from` tới `to` (toạ độ thân) */
  private limb(i: number, from: THREE.Vector3, to: THREE.Vector3, r: number): void {
    const d = this.v.subVectors(to, from), len = d.length() || 1e-3;
    this.q.setFromUnitVectors(Z, d.divideScalar(len));
    this.limbs.setMatrixAt(i, this.m.compose(from, this.q, this.s.set(r, r, len)));
  }

  /** thế càng i theo đòn, ghi vào this.want */
  private clawWant(i: number, t: number, g: GiantState, act: GiantState['action'], target: boolean): void {
    const w = this.want, s = SIDE[i], warn = g.warn?.k ?? 0, big = i === 0, idle = Math.sin(t * 1.7 + i * 2);
    const set = (x: number, y: number, z: number, yaw: number, pitch: number, open: number) => { w.at.set(x, y, z); w.yaw = yaw; w.pitch = pitch; w.open = open; };
    // nghỉ: hai càng thủ hai bên, thỉnh thoảng kẹp tách một cái
    set(s * (big ? 4.4 : 3.6), (big ? 1.3 : 1.2) + idle * 0.2, big ? 2 : 2.4, -s * 1.15, 0.45 + idle * 0.08, 0.5 + Math.max(0, Math.sin(t * 2.3 + i * 3)) * 0.35);
    if (act === 'lunge') {
      if (!big) set(3.4, 1.0, 2.6, -0.35, 0.2, 0.25);
      else if (g.warn) set(-4.6, 2.35 + Math.sin(t * 18) * 0.08 * warn, 1.6, 0.6, 1.05, 0.35 + 0.65 * Math.min(1, warn * 1.6));
      else {
        // vươn về phía người bị nhắm nhưng đầu càng dừng cách họ hơn 3 m
        const dx = target ? this.tgt.x : 0, dz = target ? this.tgt.z : 10, far = Math.min(8, Math.hypot(dx, dz) - 3.2), yaw = Math.atan2(dx, dz);
        const back = far - REACH * SIZE[0], snap = Math.pow(Math.abs(Math.sin(t * 5)), 0.4);
        set(Math.sin(yaw) * back - 1.2 * Math.cos(yaw), 1.3, Math.max(2.6, Math.cos(yaw) * back), yaw + 0.1, -0.08, 0.1 + 0.7 * (1 - snap));
      }
    } else if (act === 'heave') {
      // chắp trước ngực; lúc ra đòn thì bấu chặt
      set(s * (big ? 2.7 : 1.9), 0.25 + (g.warn ? 0 : g.heave * 0.25), big ? 3.1 : 3.3, -s * (big ? 1.35 : 1.3), big ? 0.12 : 0.05, g.warn ? 0.6 * (1 - warn * 0.7) : 0.02);
    } else if (act === 'heat') {
      if (g.warn || !target) set(s * (big ? 4.1 : 3.6), 0.7, 2.3, -s * 0.25, 0.1, 0.3);
      else if (big) set(-4.2, 0.6, 2, 0.15, 0.05, 0.15);
      else {
        // càng nhỏ chỉ thẳng vào người tới lượt
        const x = 3.1, z = 2.9, yaw = Math.atan2(this.tgt.x - x, this.tgt.z - z);
        set(x, 3 + Math.sin(t * 7) * 0.1, z, yaw, -0.08, 0.06);
      }
    } else if (act === 'tired') set(s * (big ? 4.1 : 3.6), big ? 0.35 : 0.25, big ? 2.5 : 2.9, s * 0.15, -0.12, 0.55);
  }

  update(dt: number, t: number, g: GiantState, target: THREE.Vector3 | null, foam: Foam): void {
    const act = g.warn?.action ?? g.action, warn = g.warn?.k ?? 0, water = waveY(g.x, g.z, t), ease = damp(7, dt);
    const tired = act === 'tired', heat = act === 'heat', heave = act === 'heave', lunge = act === 'lunge';
    // thân chỉ nghiêng theo người chơi, không quay hẳn: mai và mặt luôn đọc được
    const toT = target ? Math.atan2(target.x - g.x, target.z - g.z) : faceDock(g);
    const wantFace = wrap(toT) * (lunge || heat ? 0.6 : 0.3);
    if (this.first) this.face = wantFace;
    this.face += wrap(wantFace - this.face) * ease;
    const k = THREE.MathUtils.clamp(g.k, 0, 1), up = k * k * (3 - 2 * k);
    this.lift += ((tired ? -0.45 : heave && !g.warn ? g.heave * 1.2 : lunge && g.warn ? 0.35 : 0) - this.lift) * ease;
    this.pitch += ((tired ? 0.14 : lunge ? (g.warn ? -0.14 : 0.08) : heave ? -0.06 : 0) - this.pitch) * ease;
    this.roll += ((tired ? 0.09 : lunge && g.warn ? -0.08 : 0) - this.roll) * ease;
    const shake = g.warn ? Math.sin(t * 34) * 0.07 * warn : heave ? Math.sin(t * 27) * 0.09 : 0;
    this.body.position.set(g.x + shake, water + 0.3 + this.lift - (1 - up) * 6.5 + Math.sin(t * 1.5) * (tired ? 0.04 : 0.1), g.z);
    this.body.rotation.set(this.pitch, this.face, this.roll + (heave ? Math.sin(t * 19) * 0.02 : Math.sin(t * 0.9) * 0.015), 'YXZ');
    const breath = Math.sin(t * (tired ? 3.2 : 1.9)) * 0.018;
    this.body.scale.set(1 - breath * 0.5, 1 + breath, 1 - breath * 0.5);
    this.body.updateMatrix(); this.body.updateMatrixWorld();
    if (target) this.tgt.copy(target).applyMatrix4(this.m2.copy(this.body.matrix).invert());

    // càng và tay
    for (let i = 0; i < 2; i++) {
      const c = this.cur[i], w = this.want, sz = SIZE[i], side = SIDE[i];
      this.clawWant(i, t, g, act, !!target);
      const f = this.first ? 1 : ease;
      c.at.lerp(w.at, f); c.yaw += wrap(w.yaw - c.yaw) * f; c.pitch += (w.pitch - c.pitch) * f; c.open += (w.open - c.open) * (this.first ? 1 : damp(16, dt));
      this.q.setFromEuler(this.e.set(-c.pitch, c.yaw, side * 0.12));
      this.claws.setMatrixAt(i, this.m.compose(c.at, this.q, this.s.setScalar(sz)));
      this.m2.copy(this.m); // ngón trên đi theo bàn càng rồi mới xoay quanh khớp
      this.m.makeRotationX(-c.open * 0.95).setPosition(HINGE);
      this.pincers.setMatrixAt(i, this.m.premultiply(this.m2));
      const sh = this.a.set(side * 2.6, 0.85, 0.9), elbow = this.b.addVectors(sh, c.at).multiplyScalar(0.5);
      elbow.x += side * (i ? 0.7 : 0.9); elbow.y -= 0.25;
      this.limb(LEGS * 2 + i * 2, sh, elbow, 0.34 * sz + 0.1);
      this.limb(LEGS * 2 + i * 2 + 1, elbow, c.at, 0.3 * sz + 0.08);
    }
    this.claws.instanceMatrix.needsUpdate = this.pincers.instanceMatrix.needsUpdate = true;

    // sáu chân: khuỷu chìa ra rồi cắm xuống nước
    for (let i = 0; i < LEGS; i++) {
      const side = i < 3 ? -1 : 1, n = i % 3, z = 0.7 - n * 1.15, step = Math.sin(t * (heave ? 13 : tired ? 0.8 : 2.2) + i * 2.1);
      const hip = this.a.set(side * 2.7, 0.55, z * 0.8), knee = this.b.set(side * (4.3 - n * 0.1), (tired ? 0.55 : 1.2) - this.lift * 0.3 + step * 0.14, z * 1.2 + step * 0.1);
      const foot = this.c.set(side * (tired ? 5.4 : 4.9 - n * 0.15), -0.9 - this.lift + Math.max(0, step) * 0.22, z * 1.5 + step * 0.18);
      this.limb(i * 2, hip, knee, 0.54); this.limb(i * 2 + 1, knee, foot, 0.45);
      if (k > 0.05) for (let j = 0; j < 3; j++) {
        const life = (t * 1.3 + i * 0.37 + j / 3) % 1, x = side * (4.75 - n * 0.15);
        this.v.set(x + Math.cos(i + j * 2.4) * life * 0.7, 0, z * 1.45 + Math.sin(i * 3 + j * 2) * life * 0.7).applyMatrix4(this.body.matrix);
        foam(this.v.x, water + Math.sin(life * Math.PI) * 0.22, this.v.z, 0.13 * (1 - life));
      }
    }
    this.limbs.instanceMatrix.needsUpdate = true;

    // mắt: liếc theo người bị nhắm; mệt thì lim dim và đảo vòng
    this.squint += ((tired ? 0.34 : 1) - this.squint) * ease;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      this.a.set(side * 0.95, 2.3, 2.55);
      if (tired) this.e.set(Math.sin(t * 2.4 + i * 3) * 0.3, Math.cos(t * 2.4 + i * 3) * 0.35, side * 0.2);
      else if (target) {
        this.look.subVectors(this.tgt, this.a);
        this.e.set(THREE.MathUtils.clamp(-Math.atan2(this.look.y, Math.hypot(this.look.x, this.look.z)), -0.35, 0.35), THREE.MathUtils.clamp(Math.atan2(this.look.x, this.look.z), -0.6, 0.6), 0);
      } else this.e.set(0, Math.sin(t * 0.7) * 0.2, 0);
      this.eyes.setMatrixAt(i, this.m.compose(this.a, this.q.setFromEuler(this.e), this.s.set(1, this.squint, 1)));
    }
    this.eyes.instanceMatrix.needsUpdate = true;
    this.eyeMat.color.setScalar(tired ? 0.6 : 1.1);

    // dung nham: báo heat thì sáng dần, đang heat thì đập nhanh dần theo từng nhịp, mệt thì nguội
    let want = 0.85 + Math.sin(t * 2.1) * 0.12;
    if (tired) want = 0.16;
    else if (heat) want = g.warn ? 0.7 + warn * warn * 1.1 : 0.85 + 0.95 * Math.abs(Math.sin(Math.PI * 5 * g.heave * g.heave));
    else if (g.warn) want = 1.1;
    this.heat += (want - this.heat) * damp(heat && !g.warn ? 30 : 4, dt);
    const hot = Math.max(0, this.heat - 1);
    this.lavaMat.color.setRGB(Math.min(1.5, 0.12 + this.heat), this.heat * (1 + hot * 0.5), this.heat * (1 + hot * 1.2));

    const flash = g.warn ? (0.3 + 0.7 * Math.abs(Math.sin(t * (6 + warn * 10)))) * (0.35 + warn * 0.65) * (heat ? 0.25 : heave ? 0.35 : 0.7) : 0;
    this.mat.emissive.copy(WARN_COLOR[act]).multiplyScalar(flash).addScalar(0.012);
    this.glow.value = g.warn ? Math.max(0, 1 - warn * 4) : 1;
    this.anchor.set(0, 0.65, 2.75).applyMatrix4(this.body.matrix);
    this.anchor.y = Math.max(this.anchor.y, water + 0.15);

    // ánh trên nước, lưới đi theo sóng
    const pos = this.water.geometry.getAttribute('position') as THREE.BufferAttribute, uv = this.water.geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = g.x + (uv.getX(i) - 0.5) * 17, z = g.z - (uv.getY(i) - 0.5) * 14;
      pos.setXYZ(i, x, waveY(x, z, t) + 0.07, z);
    }
    pos.needsUpdate = true;
    this.waterU.time.value = t; this.waterU.power.value = this.heat * 0.6 * up;

    // bọt quanh bụng; đang heat thì sủi quanh thân, đang trồi thì tung nước
    const rising = k > 0.02 && k < 0.95, n = rising || heat ? 44 : 30;
    for (let i = 0; i < n; i++) {
      const life = (t * (heat || rising ? 2 : 1) + i * 0.618) % 1, a = i * 2.4, r = 1 + life * (rising ? 0.5 : 0.22) + (heat ? (i % 4) * 0.08 : 0);
      foam(g.x + Math.cos(a) * 3.3 * r, water + Math.sin(life * Math.PI) * (rising ? 1.2 : heat ? 0.5 : 0.2), g.z + Math.sin(a) * 2.4 * r, (rising ? 0.2 : 0.15) * (1 - life * 0.8));
    }
    this.puff(t, g, act, water);
    this.fx.update(t, g, target, water, foam);
    this.first = false;
  }

  /** khói miệng núi lửa, hơi nước quanh thân, tàn lửa; tính thẳng từ t, không giữ trạng thái */
  private puff(t: number, g: GiantState, act: GiantState['action'], water: number): void {
    const geo = this.puffs.geometry, pos = geo.getAttribute('position') as THREE.BufferAttribute, tint = geo.getAttribute('tint') as THREE.BufferAttribute, size = geo.getAttribute('size') as THREE.BufferAttribute;
    const heat = act === 'heat', warn = g.warn?.k ?? 0, up = g.k;
    const smoke = act === 'tired' ? 0.22 : heat ? (g.warn ? 0.25 + warn * 0.6 : 0.8) : 0.3;
    const steam = heat ? (g.warn ? warn * 0.5 : 1) : up < 0.95 ? 0.8 : act === 'tired' ? 0.25 : 0;
    const ember = act === 'tired' ? 0 : heat ? (g.warn ? warn : 1) : 0.25;
    const top = this.a.set(0, 3.3, 0).applyMatrix4(this.body.matrix);
    for (let i = 0; i < PUFFS; i++) {
      const h = (i * 0.618034) % 1, a = i * 2.39996;
      if (i < SMOKE) {
        const life = (t * 0.28 + i / SMOKE) % 1, r = 0.25 + life * 1.1, grey = 0.16 + h * 0.08 + life * 0.22;
        const al = smoke * Math.min(1, life * 7) * (1 - life) * (up > 0.6 ? 1 : 0);
        pos.setXYZ(i, top.x + Math.cos(a) * r * 0.6 + life * life * 1.8, top.y + life * 3.6, top.z + Math.sin(a) * r * 0.5);
        tint.setXYZW(i, grey * al * 1.2 + al * 0.25 * (1 - life) * (1 - life), grey * al, grey * al, al);
        size.setX(i, 0.7 + life * 2.2);
      } else if (i < SMOKE + STEAM) {
        const life = (t * 0.55 + i * 0.137) % 1, al = steam * 0.42 * Math.sin(life * Math.PI) * (1 - life * 0.5);
        pos.setXYZ(i, g.x + Math.cos(a) * (3.7 + h * 1.4), water + 0.1 + life * 1.7, g.z + Math.sin(a) * (2.6 + h) + 0.3);
        tint.setXYZW(i, al * 0.85, al * 0.82, al * 0.82, al);
        size.setX(i, 0.6 + life * 1.5);
      } else {
        const life = (t * (0.45 + h * 0.35) + h * 7) % 1, al = ember * (1 - life) * Math.min(1, life * 8) * (up > 0.6 ? 1 : 0);
        pos.setXYZ(i, top.x + Math.cos(a + life * 3) * (0.3 + life * 2.6 * h), top.y + life * (2 + h * 2.5) - life * life * 0.8, top.z + Math.sin(a + life * 2) * (0.3 + life * 1.8));
        tint.setXYZW(i, al * 1.6, al * (0.75 - life * 0.5), al * 0.1, 0);
        size.setX(i, 0.28 + h * 0.2);
      }
    }
    pos.needsUpdate = tint.needsUpdate = size.needsUpdate = true;
  }

  dispose(): void {
    for (const o of [...this.body.children, this.water, this.puffs] as THREE.Mesh[]) { o.geometry.dispose(); if (o instanceof THREE.InstancedMesh) o.dispose(); }
    for (const m of [this.mat, this.lavaMat, this.eyeMat, this.water.material, this.puffs.material] as THREE.Material[]) m.dispose();
    this.fx.dispose(); this.group.removeFromParent();
  }
}
