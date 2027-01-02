// Kiệu hoa: thân, đèn bốn góc, hai cánh rèm, chóp đuôi cọp, lễ vật. Hội Cầu Đêm đặt nó đứng yên ở cuối tầng, Đèo Rước Dâu và trận Hồ Tinh cho nó đi bằng `Ride`.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { Drift } from '@hub/core/render/motion.ts';
import { KIEU } from '../../../shared/config.ts';
import { U } from './cutaway.ts';
import { glow, MAT } from './materials.ts';
import { fadeOver } from './tele.ts';

const LAMP = glow(0xffb050, 1.7);
/** chỗ treo rèm so với kiệu: lệch ngang, cao, sâu (khớp `pass.glb`) */ export const CURTAIN = { x: 0.86, y: 2, z: 0.96 } as const;
/** kiệu lơ lửng cách mặt đất chừng này m */ export const HOVER = 0.35;
export class Litter {
  readonly root = new THREE.Group(); readonly curtains: THREE.Mesh[] = []; readonly tail: THREE.Mesh; readonly lamps: THREE.Mesh;
  constructor(pass: Map<string, THREE.BufferGeometry>) {
    const add = (name: string, mat: THREE.Material, solid = true) => { const m = new THREE.Mesh(pass.get(name), mat); m.castShadow = m.receiveShadow = solid; this.root.add(m); return m; };
    add('kieu', MAT.solid); this.lamps = add('kieu_glow', LAMP, false);
    for (const s of [1, -1]) { const c = add('kieu_curtain', MAT.solid); c.position.set(s * CURTAIN.x, CURTAIN.y, CURTAIN.z); c.userData.s = s; this.curtains.push(c); }
    this.tail = add('kieu_tail', MAT.solid); this.tail.visible = false;
  }
  /** open: 0 rèm khép, 1 vén hết; sway: độ lay của rèm; tail: có chóp đuôi thò ra không */
  pose(t: number, open: number, tail: boolean, sway = Math.sin(t * 1.3) * 0.015): void {
    for (const c of this.curtains) { c.scale.x = c.userData.s * (1 - open * 0.78); c.rotation.z = sway * c.userData.s; }
    this.tail.visible = tail; this.tail.rotation.y = Math.sin(t * 1.7) * 0.12;
  }
}

/** nón vàng chỉ xuống đầu những con đang giữ kiệu: nhìn là biết đánh con nào */
export class Pins {
  readonly mesh: THREE.InstancedMesh; private max: number;
  constructor(max: number) {
    this.max = max; this.mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.9, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.7) }), max);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
  }
  /** `y` là chỗ mũi nón nhún quanh */
  set(now: number, at: readonly { x: number; y: number; z: number }[]): void {
    const n = (this.mesh.count = Math.min(this.max, at.length));
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, PIN.makeRotationY(now * 1.5).setPosition(at[i].x, at[i].y + 0.3 * Math.sin(now * 5), at[i].z));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
const PIN = new THREE.Matrix4();

// ── Vầng kiệu ──
export type Mood = 'wait' | 'go' | 'stop' | 'back';
const MOODS: Mood[] = ['wait', 'go', 'stop', 'back'];
/** Mỗi trạng thái khác cả màu lẫn hoa văn: chờ là chấm trắng, đi là mũi tên xanh chạy tới, bị giữ là vòng đứt có sọc chéo đỏ hồng, lùi là hai vòng có mũi tên chạy ngược. Ánh ấm bên ngoài là vùng đèn kiệu đang che chở. */
const AURA = () => fadeOver(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: U.time, a: { value: 0 }, b: { value: 0 }, k: { value: 1 }, ward: { value: 4 }, roar: { value: 9 } },
  vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `
uniform float t, a, b, k, ward, roar; varying vec2 p;
const float R = ${KIEU.near.toFixed(1)};
vec4 look(float m){
  float r = length(p), an = atan(p.x, p.y), ring = smoothstep(.15, .07, abs(r - R)), band = smoothstep(2.5, 2.9, r) * smoothstep(R, R - .2, r);
  if (m < .5) { float s = 6.2832 / 20., d = length(vec2((fract(an / s + t * .03) - .5) * s * R, r - R)); return vec4(.85, .92, 1., smoothstep(.2, .12, d) * (.6 + .25 * sin(t * 2.5))); }
  if (m < 1.5) return vec4(.42, 1., .66, max(ring * .95, band * bars(.6, (p.y + abs(p.x) * .6) * .8 - t * 1.1) * .42));
  if (m < 2.5) { float u = fract(an * 14. / 6.2832), dash = smoothstep(.27, .33, u) * smoothstep(1., .94, u), h = max(bars(.78, (p.x + p.y) * .8), bars(.78, (p.x - p.y) * .8)); return vec4(1., .22, .5, max(ring * dash, band * h * .5) * (.85 + .15 * sin(t * 5.))); }
  return vec4(1., .3, .78, max(max(ring, smoothstep(.1, .05, abs(r - R - .4))), band * bars(.5, (abs(p.x) * .6 - p.y) * .5 - t * .9) * .75));
}
void main(){
  vec4 x = look(a), y = look(b); x.a *= 1. - k; y.a *= k;
  float r = length(p), w = smoothstep(ward, ward - 2.5, r) * .11 + smoothstep(.12, .03, abs(r - ward)) * .3 * step(R + .6, ward);
  float al = max(x.a, y.a); vec3 c = mix(vec3(1., .72, .38), (x.rgb * x.a + y.rgb * y.a) / max(.001, x.a + y.a), smoothstep(0., .1, al));
  float g = smoothstep(1.1, 0., abs(r - roar * 15.)) * smoothstep(.9, .2, roar);
  gl_FragColor = vec4(mix(c, vec3(1., .78, .3), g) * (1. + al * .35), max(max(al, w), g * .8));
}`,
}), '(modelMatrix * vec4(position, 1.)).xyz');
/** vòng của vầng đi theo kiệu, không thì kiệu chạy là nó nhoè; phần còn lại của tấm vẫn là sàn */
const AURA_GO: Drift = {
  vertex: 'uniform mat4 uWas; varying vec2 p; void main(){ p = position.xz; vec4 w = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * w; vNow = uEye * w; vOld = uEyeWas * (uWas * vec4(position, 1.)); }',
  on: `varying vec2 p; bool on(){ return abs(length(p) - ${KIEU.near.toFixed(1)} - .15) < .4; }`,
};
/** đèn kiệu: đi thì ấm và sáng, đứng chờ thì dịu, bị giữ thì đỏ */ const GO = glow(0xffc060, 2), REST = glow(0xffb050, 1.1), HELD = glow(0xff4860, 1.9);
/** Kiệu đang đi: thân nhún, nghiêng, lắc, đèn và vầng dưới đất theo trạng thái. Chỗ đứng do bên gọi đưa. */
export class Ride {
  readonly aura: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; mood: Mood = 'wait'; /** độ lay của rèm */ sway = 0;
  private glowAt = 1; private fade = 1; private tilt = 0; private shake = 0; private litter: Litter;
  constructor(litter: Litter) {
    this.litter = litter; this.aura = new THREE.Mesh(new THREE.PlaneGeometry(28, 28).rotateX(-Math.PI / 2), AURA()); this.aura.renderOrder = 2; this.aura.name = 'vầng kiệu'; this.aura.userData.drift = AURA_GO;
  }
  feel(m: Mood): void {
    if (m === this.mood) return;
    const u = this.aura.material.uniforms; u.a.value = MOODS.indexOf(this.mood); u.b.value = MOODS.indexOf(m); this.fade = 0;
    if (m === 'stop' || m === 'back') this.shake = 1;
    this.mood = m;
  }
  /** cọp trong kiệu gầm: một vòng sáng loang ra */ roar(): void { this.aura.material.uniforms.roar.value = 0; }
  /** k.yaw là chiều đi; `face` là mặt rèm quay về đâu, khác chiều đi khi kiệu đi giật lùi */
  move(dt: number, k: { x: number; z: number; yaw: number; v: number }, face = k.yaw): void {
    const t = U.time.value, g = this.litter.root, moving = Math.min(1, Math.abs(k.v) / 1.2), way = Math.cos(face - k.yaw);
    this.shake = Math.max(0, this.shake - dt * 2.2); this.fade = Math.min(1, this.fade + dt * 5);
    // là là trên mặt đường, nhún theo nhịp bước lúc đi; bị giật thì nghiêng rồi lắc tắt dần
    this.tilt += ((this.mood === 'back' || (this.mood === 'stop' && k.v < 0) ? -0.06 : 0.02 * moving) - this.tilt) * damp(4, dt);
    g.position.set(k.x, HOVER + Math.sin(t * 1.9) * 0.035 + Math.abs(Math.sin(t * 4.2)) * 0.05 * moving, k.z);
    g.rotation.set(this.tilt * way + Math.sin(t * 26) * 0.02 * this.shake, face, Math.sin(t * 2.1) * 0.014 * moving + Math.sin(t * 22) * 0.035 * this.shake, 'YXZ');
    this.sway = Math.sin(t * 1.9) * (0.015 + 0.03 * moving) + this.shake * Math.sin(t * 19) * 0.08;
    const lit = this.mood === 'stop' || this.mood === 'back' ? HELD : this.mood === 'go' ? GO : REST; if (this.litter.lamps.material !== lit) this.litter.lamps.material = lit;
    const u = this.aura.material.uniforms, ward = this.mood === 'go' ? KIEU.ward.r : KIEU.near;
    this.glowAt += (ward - this.glowAt) * damp(4, dt); u.k.value = this.fade; u.ward.value = this.glowAt; u.roar.value += dt;
    this.aura.position.set(k.x, 0.085, k.z); this.aura.rotation.y = k.yaw;
  }
  dispose(): void { this.aura.geometry.dispose(); this.aura.material.dispose(); }
}
