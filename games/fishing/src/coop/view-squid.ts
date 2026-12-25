// Mực Khổng Lồ: thân và mắt là model tự dựng (heroes/squid.py), xúc tu kèm giác hút tự uốn theo từng đòn.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { damp, wrap } from '@hub/core/math.ts';
import { type GiantAction, type GiantState } from '../../shared/coop.ts';
import type { Assets } from '../contracts.ts';
import { waveY } from '../sim/island.ts';
import { merge, paint } from '../rig/geo.ts';

const BODY = 6, ARMS = 10, SEG = 20, SIDE = 10;
// màu da khớp với heroes/squid.py
const SKIN = new THREE.Color(0xc2477f), SKIN_DARK = new THREE.Color(0x80235c), BELLY = new THREE.Color(0xf3a2b6);
export const WARN_COLOR: Record<GiantAction, THREE.Color> = {
  roll: new THREE.Color(0), lunge: new THREE.Color(0xff2a1a), dive: new THREE.Color(0x2a9dff), heave: new THREE.Color(0xffb31a), tired: new THREE.Color(0),
};

// giác hút: hai hàng, mỗi hàng ROW cái; mỗi cái là một vành nổi 8 cạnh lõm giữa
const ROW = 8, CUP = 8, CUP_V = CUP * 2 + 1;
const ARM_V = (SEG + 1) * SIDE, SUCK_AT = ARMS * ARM_V;
const LONG_AT = [0.2, 0.36, 0.52, 0.74, 0.79, 0.84, 0.89, 0.94]; // tay dài: phần lớn giác nằm trên lá mái chèo
/** mỗi đốt nhớ: tâm, hai trục tiết diện, hai bán trục — để đặt giác hút lên đúng mặt ống */
const RING = 11;

/** màu và chỉ số của xúc tu + giác hút, không đổi theo khung */
function armGeometry(): THREE.BufferGeometry {
  const n = SUCK_AT + ARMS * 2 * ROW * CUP_V, col = new Float32Array(n * 3), idx: number[] = [], c = new THREE.Color();
  for (let a = 0; a < ARMS; a++) for (let i = 0; i <= SEG; i++) for (let j = 0; j < SIDE; j++) {
    const at = a * ARM_V + i * SIDE + j, belly = Math.max(0, Math.cos((j / SIDE) * Math.PI * 2));
    c.copy(SKIN_DARK).lerp(SKIN, Math.min(1, (i / SEG) * 2.5)).lerp(BELLY, belly * belly * 0.9).toArray(col, at * 3);
    if (i < SEG) { const b = a * ARM_V + i * SIDE + ((j + 1) % SIDE); idx.push(at, b, at + SIDE, b, b + SIDE, at + SIDE); }
  }
  const rim = new THREE.Color(0xffd3a0), hole = new THREE.Color(0xe98a7a);
  for (let s = 0; s < ARMS * 2 * ROW; s++) {
    const o = SUCK_AT + s * CUP_V;
    for (let k = 0; k < CUP_V; k++) (k < CUP * 2 ? rim : hole).toArray(col, (o + k) * 3);
    for (let k = 0; k < CUP; k++) {
      const a = o + k, b = o + ((k + 1) % CUP);
      idx.push(a, b, b + CUP, a, b + CUP, a + CUP, a + CUP, b + CUP, o + CUP * 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}

/** Dạ quang: chỗ nào gần như không được chiếu (ban đêm) thì da tự ửng theo màu của nó, viền sáng hơn để đọc được dáng.
 * Tự đo độ sáng nhận được nên ban ngày không đổi, khỏi cần biết giờ. */
function nightGlow(m: THREE.MeshStandardMaterial, amount: { value: number }): void {
  const patch = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    s.uniforms.uGlow = amount;
    s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `float lit = dot(outgoingLight - totalEmissiveRadiance, vec3(.3, .59, .11)) / max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), .02);
float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
outgoingLight += diffuseColor.rgb * uGlow * (1.0 - smoothstep(.2, .55, lit)) * (.13 + .55 * rim * rim);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}|glow`;
}

export class Squid {
  readonly group = new THREE.Group();
  /** chỗ dây câu cắm vào */ readonly anchor = new THREE.Vector3();
  private body = new THREE.Group();
  private eyes = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  /** 0 khi đang chớp màu báo đòn, để màu đó không bị pha */ private glow = { value: 1 };
  private eyeMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private arms: THREE.Mesh;
  private ring: THREE.Mesh; private ringU = { color: { value: new THREE.Color() }, arc: { value: 1 }, alpha: { value: 0 } };
  private marker: THREE.Mesh;
  private aim = 0; private sink = 0; private lift = 0; private tilt = 0; private face = 0; private first = true;

  constructor(assets: Assets) {
    this.mat = vivid(assets.solid.clone()); this.mat.roughness = 0.55;
    nightGlow(this.mat, this.glow);
    // clone: dispose() giải phóng mọi lưới trong group, không được đụng bản trong kho
    this.body.add(new THREE.Mesh(assets.prop('giantSquid').clone(), this.mat));
    this.eyes.add(new THREE.Mesh(assets.prop('giantSquidEyes').clone(), this.eyeMat)); this.body.add(this.eyes);
    this.arms = new THREE.Mesh(armGeometry(), this.mat); /* không đổ bóng, giữ ngân sách tam giác */ this.arms.frustumCulled = false;

    // vòng báo đòn trên mặt nước; arc < 1 khi là thanh tiến độ cùng cuốn
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.ringU,
      vertexShader: `varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec2 p; uniform vec3 color; uniform float arc, alpha;
        void main(){ float a = fract(atan(p.x, -p.y) / 6.28318 + 1.0); gl_FragColor = vec4(color, a <= arc ? alpha : alpha * 0.18);
          #include <colorspace_fragment>
        }`,
    }));
    this.ring.frustumCulled = false; this.ring.renderOrder = 3;
    // mũi tên đỏ trên đầu người bị nhắm, và vệt trên mặt nước hướng tới họ
    this.marker = new THREE.Mesh(merge([
      paint(new THREE.ConeGeometry(0.28, 0.55, 5).rotateX(Math.PI), 0xff2a1a),
      paint(new THREE.BoxGeometry(0.16, 0.45, 0.16).translate(0, 0.52, 0), 0xff2a1a),
    ]), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, depthTest: false, transparent: true }));
    this.marker.renderOrder = 19;
    this.group.add(this.body, this.arms, this.ring, this.marker);
  }

  private p0 = new THREE.Vector3(); private p1 = new THREE.Vector3(); private p2 = new THREE.Vector3(); private c = new THREE.Vector3();
  private tan = new THREE.Vector3(); private nx = new THREE.Vector3(); private ny = new THREE.Vector3(); private nv = new THREE.Vector3();

  private rings = new Float32Array((SEG + 1) * RING); private e1 = new THREE.Vector3(); private e2 = new THREE.Vector3();

  /** đặt một giác hút ở chỗ u dọc xúc tu, góc th tính từ giữa bụng */
  private sucker(pos: THREE.BufferAttribute, nor: THREE.BufferAttribute, o: number, u: number, th: number, long: boolean): void {
    const R = this.rings, i = Math.min(SEG - 1, Math.floor(u * SEG)), f = u * SEG - i, a = i * RING, b = a + RING;
    const at = (k: number) => R[a + k] + (R[b + k] - R[a + k]) * f;
    const rx = at(9), ry = at(10), co = Math.cos(th), si = Math.sin(th);
    this.e1.set(at(3), at(4), at(5)); this.e2.set(at(6), at(7), at(8));
    this.c.set(at(0), at(1), at(2)).addScaledVector(this.e1, co * ry).addScaledVector(this.e2, si * rx);
    const n = this.ny.set(0, 0, 0).addScaledVector(this.e1, co / ry).addScaledVector(this.e2, si / rx).normalize();
    const t = this.tan.set(R[b] - R[a], R[b + 1] - R[a + 1], R[b + 2] - R[a + 2]);
    t.addScaledVector(n, -t.dot(n)).normalize();
    const s = this.nx.crossVectors(n, t), size = long && u > 0.7 ? 0.17 * Math.min(1, (1.02 - u) * 6) : Math.min(0.2, ry * 0.52);
    for (let k = 0; k < CUP_V; k++) {
      const ang = (k % CUP) / CUP * Math.PI * 2, rad = k < CUP ? 1 : k < CUP * 2 ? 0.66 : 0, up = k < CUP ? -0.1 : k < CUP * 2 ? 0.5 : 0.22;
      const ct = Math.cos(ang) * rad, st = Math.sin(ang) * rad;
      pos.setXYZ(o + k, this.c.x + (t.x * ct + s.x * st + n.x * up) * size, this.c.y + (t.y * ct + s.y * st + n.y * up) * size, this.c.z + (t.z * ct + s.z * st + n.z * up) * size);
      const out = k < CUP ? 0.8 : k < CUP * 2 ? 0.25 : 0;
      this.nv.set(n.x + (t.x * Math.cos(ang) + s.x * Math.sin(ang)) * out, n.y + (t.y * Math.cos(ang) + s.y * Math.sin(ang)) * out, n.z + (t.z * Math.cos(ang) + s.z * Math.sin(ang)) * out).normalize();
      nor.setXYZ(o + k, this.nv.x, this.nv.y, this.nv.z);
    }
  }

  /** foam(x, y, z, cỡ) để toé nước; target = chỗ người bị nhắm, null = không */
  update(dt: number, t: number, g: GiantState, target: THREE.Vector3 | null, foam: (x: number, y: number, z: number, s: number) => void): void {
    const act = g.warn?.action ?? g.action, warn = g.warn ? g.warn.k : 0, water = waveY(g.x, g.z, t), ease = damp(6, dt);
    const toT = target ? Math.atan2(target.x - g.x, target.z - g.z) : Math.PI - g.h;
    if (this.first) { this.first = false; this.face = toT; }
    this.face += wrap(toT - this.face) * ease;
    const lunge = act === 'lunge', dive = act === 'dive', heave = act === 'heave', tired = act === 'tired';
    // thế: lunge ngả sau lấy đà rồi chúi tới; dive rụt xuống; heave vươn cao; tired gục
    const wantTilt = lunge ? (g.warn ? -0.45 : 0.06) : tired ? 0.55 : heave ? -0.1 : 0;
    const wantLift = lunge && g.warn ? 0.6 : heave ? 1.1 : tired ? -1.0 : 0;
    const wantSink = dive ? (g.warn ? warn * 0.8 : 3.6) : 0;
    this.tilt += (wantTilt - this.tilt) * ease; this.lift += (wantLift - this.lift) * ease; this.sink += (wantSink - this.sink) * damp(3, dt);
    this.aim += ((lunge ? 1 : 0) - this.aim) * ease;
    const k = THREE.MathUtils.clamp(g.k, 0, 1), rise = (1 - k) * (BODY + 1.5);
    const shake = g.warn ? Math.sin(t * 34) * 0.09 * warn : heave ? Math.sin(t * 26) * 0.07 : 0;
    const base = water - 0.5 + this.lift - this.sink - rise + Math.sin(t * 1.7) * 0.15;
    this.body.position.set(g.x + shake, base, g.z);
    this.body.rotation.set(this.tilt, this.face, tired ? 0.28 : Math.sin(t * 1.1) * 0.06, 'YXZ');
    const puff = 1 + (g.warn ? warn * 0.1 * (0.5 + 0.5 * Math.sin(t * 14)) : Math.sin(t * 2.2) * 0.025);
    this.body.scale.set(puff, 2 - puff, puff);
    this.eyeMat.color.setScalar(tired ? 0.45 : 1.15);
    // chớp màu theo đòn sắp ra
    const flash = g.warn ? (0.35 + 0.65 * Math.abs(Math.sin(t * (6 + warn * 10)))) * (0.4 + warn * 0.6) : 0;
    this.mat.emissive.copy(WARN_COLOR[act]).multiplyScalar(flash).addScalar(0.015);
    this.glow.value = g.warn ? Math.max(0, 1 - warn * 4) : 1;
    this.body.updateMatrix();
    this.anchor.set(0, BODY * 0.22, 0.75).applyMatrix4(this.body.matrix);
    this.anchor.y = Math.max(this.anchor.y, water + 0.15);

    // xúc tu: đường cong bậc hai từ gốc thân, qua điểm giữa, tới ngọn
    const pos = this.arms.geometry.getAttribute('position') as THREE.BufferAttribute, nor = this.arms.geometry.getAttribute('normal') as THREE.BufferAttribute;
    const fx = Math.sin(this.face), fz = Math.cos(this.face);
    for (let a = 0; a < ARMS; a++) {
      const long = a >= 8, ang = long ? this.face + (a === 8 ? -1.25 : 1.25) : this.face + Math.PI / 8 + (a * Math.PI) / 4;
      const sx = Math.sin(ang), sz = Math.cos(ang), w = t * (tired ? 0.8 : lunge ? 4 : 2) + a * 1.9;
      const out = long ? 3.9 : 3.4 + (a % 3) * 0.5, front = !long && Math.cos(ang - this.face) > 0.8;
      this.p0.set(g.x + sx * 0.6, base + 0.8, g.z + sz * 0.6);
      let ey = long ? 3.4 + Math.sin(w) * 0.8 : front ? 0.1 : 0.9 + Math.sin(w * 0.8) * 0.9, my = long ? 3 : front ? 0.6 : 1.7 + Math.sin(w) * 0.4, ex = g.x + sx * out + Math.sin(w * 0.7) * 0.5, ez = g.z + sz * out + Math.cos(w * 0.9) * 0.5, mr = 0.65;
      if (heave) { ey = 4.6 + Math.sin(t * 9 + a) * 0.35; my = 0.4; mr = 1; ex = g.x + sx * 2.8; ez = g.z + sz * 2.8; }
      else if (dive) { ey = -1; my = 1.2; }
      else if (tired) { ey = -0.15; my = 0.7; }
      if (long && this.aim > 0.01) { // hai tua dài vươn về người bị nhắm
        const side = a === 8 ? -1 : 1, far = g.warn ? 2.2 : 5.5;
        ex = THREE.MathUtils.lerp(ex, g.x + fx * far - fz * side * 0.9, this.aim); ez = THREE.MathUtils.lerp(ez, g.z + fz * far + fx * side * 0.9, this.aim);
        if (!g.warn) my = THREE.MathUtils.lerp(my, 0.7, this.aim); // lúc quật tới: cuống tua đi thấp, không vắt ngang mắt
        ey = THREE.MathUtils.lerp(ey, g.warn ? 4.8 + Math.sin(t * 15 + a) * 0.2 : 1.8, this.aim);
      }
      this.p2.set(ex, water + ey - rise - this.sink * 0.6, ez);
      this.p1.set(g.x + sx * out * mr, water + my - rise - this.sink * 0.4, g.z + sz * out * mr);
      const r0 = long ? 0.34 : 0.48, ring = this.rings;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, v = 1 - u;
        this.c.set(0, 0, 0).addScaledVector(this.p0, v * v).addScaledVector(this.p1, 2 * v * u).addScaledVector(this.p2, u * u);
        const curl = Math.sin(w * 1.6 - u * 6) * 0.3 * u;
        this.c.x += sz * curl; this.c.z -= sx * curl;
        this.tan.copy(this.p1).sub(this.p0).multiplyScalar(v).addScaledVector(this.nv.copy(this.p2).sub(this.p1), u).normalize();
        this.nx.set(sz, 0, -sx); this.ny.crossVectors(this.tan, this.nx).normalize(); this.nx.crossVectors(this.ny, this.tan);
        // mặt bụng (e1) vặn dần về phía người chơi và lên trên để thấy giác hút; thêm chút nx cho khỏi lật khi hai hướng triệt nhau
        this.e1.set(fx * 0.8, 0.6, fz * 0.8); this.e1.addScaledVector(this.tan, -this.e1.dot(this.tan)).addScaledVector(this.ny, -0.35).addScaledVector(this.nx, 0.2).normalize();
        this.e2.crossVectors(this.tan, this.e1);
        let rx = r0 * (0.1 + 0.9 * v ** 0.9), ry = rx;
        if (long) { // tay dài: cuống thon rồi xoè thành lá mái chèo dẹt
          const q = Math.max(0, (u - 0.66) / 0.34), leaf = Math.sin(Math.PI * q ** 0.75) ** 0.8;
          ry = i === SEG ? 0.02 : r0 * (1 - 0.6 * u) * (1 - 0.5 * q); rx = i === SEG ? 0.02 : ry + 0.46 * (i === SEG ? 0 : leaf);
        } else if (i === SEG) rx = ry = 0.015;
        this.c.toArray(ring, i * RING); this.e1.toArray(ring, i * RING + 3); this.e2.toArray(ring, i * RING + 6); ring[i * RING + 9] = rx; ring[i * RING + 10] = ry;
        for (let j = 0; j < SIDE; j++) {
          const th = (j / SIDE) * Math.PI * 2, co = Math.cos(th), si = Math.sin(th), at = a * ARM_V + i * SIDE + j;
          this.nv.set(0, 0, 0).addScaledVector(this.e1, co * ry).addScaledVector(this.e2, si * rx);
          pos.setXYZ(at, this.c.x + this.nv.x, this.c.y + this.nv.y, this.c.z + this.nv.z);
          this.nv.set(0, 0, 0).addScaledVector(this.e1, co / ry).addScaledVector(this.e2, si / rx).normalize();
          nor.setXYZ(at, this.nv.x, this.nv.y, this.nv.z);
        }
      }
      for (let s = 0; s < 2 * ROW; s++) this.sucker(pos, nor, SUCK_AT + (a * 2 * ROW + s) * CUP_V, long ? LONG_AT[s >> 1] : 0.13 + (s >> 1) * 0.102, s % 2 ? 0.55 : -0.55, long);
      // chỗ xúc tu xuyên mặt nước
      if (k > 0.05) for (let i = 0; i < 2; i++) {
        const life = (t * 1.4 + a * 0.37 + i * 0.5) % 1;
        foam(this.p2.x + Math.sin(a * 7 + i * 3) * life, water + Math.sin(life * Math.PI) * 0.3, this.p2.z + Math.cos(a * 5 + i * 2) * life, 0.11 * (1 - life));
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;

    // bọt quanh thân; dive thì sùng sục, trồi lên thì tung nước
    const n = dive || (k > 0.02 && k < 0.95) ? 36 : 18;
    for (let i = 0; i < n; i++) {
      const life = (t * (dive ? 2.4 : 1.2) + i * 0.618) % 1, a = i * 2.4, r = 1.1 + life * (dive ? 2 : 1.1) + (i % 3) * 0.2;
      foam(g.x + Math.cos(a) * r, water + Math.sin(life * Math.PI) * (dive ? 1.3 : 0.35), g.z + Math.sin(a) * r, (dive ? 0.26 : 0.13) * (1 - life * 0.8));
    }

    const u = this.ringU;
    this.ring.visible = k > 0.05 && (!!g.warn || heave);
    if (this.ring.visible) {
      u.color.value.copy(WARN_COLOR[act]); u.arc.value = g.warn ? 1 : g.heave; u.alpha.value = 0.9;
      // vòng co vào dần: hết co là đòn ra
      this.ring.position.set(g.x, water + 0.3, g.z); this.ring.scale.setScalar(g.warn ? 7.5 - warn * 3 + Math.sin(t * 12) * 0.12 : 4.8);
    }
    this.marker.visible = lunge && !!target;
    if (this.marker.visible) {
      this.marker.position.set(target!.x, target!.y + 2.75 + Math.abs(Math.sin(t * 8)) * 0.25, target!.z);
      this.marker.rotation.y = t * 3;
      // bọt chạy thành vệt từ mực tới người đó
      const dx = target!.x - g.x, dz = target!.z - g.z;
      for (let i = 0; i < 14; i++) { const q = (i / 14 + t * 1.5) % 1; foam(g.x + dx * q, water + 0.15, g.z + dz * q, 0.2 * (1 - q * 0.5)); }
    }
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.mat.dispose(); this.eyeMat.dispose(); (this.ring.material as THREE.Material).dispose(); (this.marker.material as THREE.Material).dispose();
    this.group.removeFromParent();
  }
}
