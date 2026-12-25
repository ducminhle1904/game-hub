// Mực Khổng Lồ: thân là model mực phóng to và nhuộm lại, thêm mắt phát sáng và xúc tu tự uốn theo từng đòn.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { round } from '@hub/core/render/round.ts';
import { vivid } from '@hub/core/render/env.ts';
import { damp, wrap } from '@hub/core/math.ts';
import { type GiantAction, type GiantState } from '../../shared/coop.ts';
import type { Assets } from '../contracts.ts';
import { waveY } from '../sim/island.ts';
import { merge, paint } from '../rig/geo.ts';

const BODY = 6, ARMS = 10, SEG = 14, SIDE = 8;
const SKIN = new THREE.Color(0xb02a68), SKIN_DARK = 0x6a1444, BELLY = 0xf29ab0;
export const WARN_COLOR: Record<GiantAction, THREE.Color> = {
  roll: new THREE.Color(0), lunge: new THREE.Color(0xff2a1a), dive: new THREE.Color(0x2a9dff), heave: new THREE.Color(0xffb31a), tired: new THREE.Color(0),
};

/** dựng thân: nướng model tĩnh, mũi áo hướng lên, nhuộm đỏ tím (giữ sáng tối), ghép mắt */
function bodyGeometry(assets: Assets): THREE.BufferGeometry {
  const root = assets.actor('squid').root;
  root.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [], v = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.geometry as THREE.BufferGeometry, n = src.getAttribute('position').count, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = src.getAttribute('color');
    if (o instanceof THREE.SkinnedMesh) o.skeleton.update();
    for (let i = 0; i < n; i++) {
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
      const l = c.getX(i) * 0.3 + c.getY(i) * 0.6 + c.getZ(i) * 0.1, k = 0.55 + Math.min(1, l * 2) * 0.75;
      col.set([SKIN.r * k, SKIN.g * k, SKIN.b * k], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(src.index);
    geos.push(g);
  });
  const geo = mergeGeometries(geos)!.toNonIndexed();
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(new THREE.Vector3()), c = geo.boundingBox!.getCenter(new THREE.Vector3());
  geo.translate(-c.x, -c.y, -c.z);
  // trục dài nhất của model thành trục đứng
  if (size.z > size.y && size.z > size.x) geo.rotateX(-Math.PI / 2);
  else if (size.x > size.y) geo.rotateZ(Math.PI / 2);
  const k = BODY / Math.max(size.x, size.y, size.z);
  geo.scale(k, k, k); geo.translate(0, BODY / 2, 0);
  return round(geo, { budget: 3000, crease: 105 }); // áo mực là chóp 4 mặt: nới góc sắc cho tròn; xúc tu đã đủ cạnh
}

/** nửa bề dày thân ở độ cao y (phía +Z), để gắn mắt đúng mặt */
function frontAt(g: THREE.BufferGeometry, y: number, x: number): number {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 20), new THREE.Vector3(0, 0, -1));
  const hit = ray.intersectObject(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))[0];
  return hit ? hit.point.z : 0.8;
}

export class Squid {
  readonly group = new THREE.Group();
  /** chỗ dây câu cắm vào */ readonly anchor = new THREE.Vector3();
  private body = new THREE.Group();
  private eyes = new THREE.Group();
  private mat: THREE.MeshStandardMaterial;
  private eyeMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private arms: THREE.Mesh;
  private ring: THREE.Mesh; private ringU = { color: { value: new THREE.Color() }, arc: { value: 1 }, alpha: { value: 0 } };
  private marker: THREE.Mesh;
  private aim = 0; private sink = 0; private lift = 0; private tilt = 0; private face = 0; private first = true;

  constructor(assets: Assets) {
    this.mat = vivid(assets.solid.clone()); this.mat.roughness = 0.55;
    const geo = bodyGeometry(assets);
    const body = new THREE.Mesh(geo, this.mat); this.body.add(body);
    // hai mắt to vàng, đồng tử dọc, mí xếch giận dữ
    const parts: THREE.BufferGeometry[] = [];
    const y = BODY * 0.4;
    for (const s of [-1, 1]) {
      const x = s * 0.55, z = frontAt(geo, y, x);
      parts.push(paint(new THREE.SphereGeometry(0.48, 20, 14).scale(1, 0.85, 0.5).translate(x, y, z), 0xffd21f));
      parts.push(paint(new THREE.SphereGeometry(0.19, 12, 9).scale(0.55, 1.7, 0.5).translate(x - s * 0.06, y - 0.03, z + 0.23), 0x14060c));
      parts.push(paint(new RoundedBoxGeometry(1.1, 0.24, 0.3, 2, 0.11).rotateZ(s * 0.42).translate(x, y + 0.42, z + 0.16), SKIN_DARK));
    }
    this.eyes.add(new THREE.Mesh(merge(parts), this.eyeMat)); this.body.add(this.eyes);

    const n = ARMS * (SEG + 1) * SIDE, col = new Float32Array(n * 3), idx: number[] = [], c = new THREE.Color();
    for (let a = 0; a < ARMS; a++) for (let i = 0; i <= SEG; i++) for (let j = 0; j < SIDE; j++) {
      const at = a * (SEG + 1) * SIDE + i * SIDE + j;
      c.set(j === 0 ? BELLY : i % 2 ? SKIN_DARK : SKIN.getHex()).toArray(col, at * 3);
      if (i < SEG) { const b = a * (SEG + 1) * SIDE + i * SIDE + ((j + 1) % SIDE); idx.push(at, b, at + SIDE, b, b + SIDE, at + SIDE); }
    }
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    ag.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    ag.setAttribute('color', new THREE.BufferAttribute(col, 3)); ag.setIndex(idx);
    this.arms = new THREE.Mesh(ag, this.mat); /* không đổ bóng, giữ ngân sách tam giác */ this.arms.frustumCulled = false;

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

  /** foam(x, y, z, cỡ) để toé nước; target = chỗ người bị nhắm, null = không */
  update(dt: number, t: number, g: GiantState, target: THREE.Vector3 | null, foam: (x: number, y: number, z: number, s: number) => void): void {
    const act = g.warn?.action ?? g.action, warn = g.warn ? g.warn.k : 0, water = waveY(g.x, g.z, t), ease = damp(6, dt);
    const toT = target ? Math.atan2(target.x - g.x, target.z - g.z) : Math.PI - g.h;
    if (this.first) { this.first = false; this.face = toT; }
    this.face += wrap(toT - this.face) * ease;
    const lunge = act === 'lunge', dive = act === 'dive', heave = act === 'heave', tired = act === 'tired';
    // thế: lunge ngả sau lấy đà rồi chúi tới; dive rụt xuống; heave vươn cao; tired gục
    const wantTilt = lunge ? (g.warn ? -0.45 : 0.75) : tired ? 0.55 : heave ? -0.1 : 0;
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
        ey = THREE.MathUtils.lerp(ey, g.warn ? 4.8 + Math.sin(t * 15 + a) * 0.2 : 1.8, this.aim);
      }
      this.p2.set(ex, water + ey - rise - this.sink * 0.6, ez);
      this.p1.set(g.x + sx * out * mr, water + my - rise - this.sink * 0.4, g.z + sz * out * mr);
      const r0 = long ? 0.34 : 0.46;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, v = 1 - u;
        this.c.set(0, 0, 0).addScaledVector(this.p0, v * v).addScaledVector(this.p1, 2 * v * u).addScaledVector(this.p2, u * u);
        const curl = Math.sin(w * 1.6 - u * 6) * 0.3 * u;
        this.c.x += sz * curl; this.c.z -= sx * curl;
        this.tan.copy(this.p1).sub(this.p0).multiplyScalar(v).addScaledVector(this.nv.copy(this.p2).sub(this.p1), u).normalize();
        this.nx.set(sz, 0, -sx); this.ny.crossVectors(this.tan, this.nx).normalize(); this.nx.crossVectors(this.ny, this.tan);
        // ngọn tua dài phình thành chuỳ giác
        const r = long && i >= SEG - 2 ? (i === SEG ? 0.06 : 0.3) : r0 * (1 - u * 0.9);
        for (let j = 0; j < SIDE; j++) {
          const th = (j / SIDE) * Math.PI * 2;
          this.nv.set(0, 0, 0).addScaledVector(this.ny, -Math.cos(th)).addScaledVector(this.nx, Math.sin(th));
          const at = a * (SEG + 1) * SIDE + i * SIDE + j;
          nor.setXYZ(at, this.nv.x, this.nv.y, this.nv.z);
          pos.setXYZ(at, this.c.x + this.nv.x * r, this.c.y + this.nv.y * r, this.c.z + this.nv.z * r);
        }
      }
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
