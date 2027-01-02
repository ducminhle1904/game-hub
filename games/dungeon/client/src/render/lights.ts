// Ánh lửa của tầng: bể đèn điểm cố định (đổi số đèn là biên dịch lại shader), vệt sáng giả cho đèn còn lại, ngọn lửa và tàn lửa.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import type { FloorData, Placed } from '../../../shared/types.ts';
import { LOWER_PARS, U } from './cutaway.ts';
import { FIELD_PARS, FIELD_UNI } from './materials.ts';
import { LOOKS } from './looks.ts';
import { LAMP } from './stage-lantern.ts';

const POOL = 8;
/** vị trí ngọn lửa trên model: [x, y, z, cỡ] */
const FLAMES: Record<string, number[][]> = {
  'hall/lantern_standing': [[0, 0.42, 0, 0.34]],
  'dun/torch_mounted': [[0, 1.12, 0.12, 0.62]],
  'dun/candle_triple': [[-0.14, 0.82, 0.05, 0.16], [0.13, 0.95, -0.03, 0.17]], 'hall/candle_triple': [[-0.14, 0.82, 0.05, 0.16], [0.13, 0.95, -0.03, 0.17]],
  'dun/candle_thin': [[0, 0.98, 0, 0.16]], 'hall/candle_thin': [[0, 0.88, 0, 0.16]], 'hall/candle_melted': [[0, 0.66, 0, 0.18]],
  'hall/shrine_candles': [[-0.3, 1.0, 0.35, 0.16], [0.32, 0.9, 0.38, 0.16]], 'hall/skull_candle': [[0, 1.24, 0, 0.22]],
  'dun/shelf_small_candles': [[-0.22, 0.9, 0.02, 0.15], [0.2, 0.78, 0, 0.14]],
};
export interface Flame { x: number; y: number; z: number; s: number; wall: boolean; obj?: number; /** đuốc tường: hướng mặt tường (rad) */ face?: number }

/** nhấp nháy chậm, không đều: hai lớp nhiễu giá trị; cùng công thức ở JS và GLSL */
const FLICK = /* glsl */ `
float fh(float i){ return fract(sin(i * 127.1) * 43758.5453); }
float fn(float x){ float i = floor(x), f = fract(x); return mix(fh(i), fh(i + 1.), f * f * (3. - 2. * f)); }
float flick(float t, float s){ return .8 + .27 * fn(t * 2.3 + s) + .13 * fn(t * 6.1 + s * 3.7); }`;
const fh = (i: number) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
const fn = (x: number) => { const i = Math.floor(x), f = x - i; return fh(i) + (fh(i + 1) - fh(i)) * f * f * (3 - 2 * f); };
const flick = (t: number, s: number) => 0.8 + 0.27 * fn(t * 2.3 + s) + 0.13 * fn(t * 6.1 + s * 3.7);

/** quầng ấm hắt lên tường quanh đuốc: tấm áp tường, mép tan hẳn */
const HALO_VERT = /* glsl */ `
attribute vec4 aHalo; uniform float uTime; varying vec2 vUv; varying float vK; varying vec3 vWp;
${LOWER_PARS}
${FLICK}
void main(){
  vUv = position.xy / vec2(.75, .85); vK = flick(uTime, aHalo.x * 7.31 + aHalo.z * 3.17) * (1. - lowerK(aHalo.xyz));
  vec3 p = aHalo.xyz + vec3(cos(aHalo.w), 0., -sin(aHalo.w)) * position.x * 2.4 + vec3(0., position.y * 2.5 + .15, 0.);
  vWp = p + vec3(sin(aHalo.w), 0., cos(aHalo.w)) * .2; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
const HALO_FRAG = /* glsl */ `
varying vec2 vUv; varying float vK; varying vec3 vWp;
${FIELD_PARS}
void main(){ float d = length(vUv * vec2(1., .9)); float k = max(0., 1. - d); k = k * k * (.35 + .65 * k);
  gl_FragColor = vec4(roomShade(vec3(.55, .22, .055) * k * vK, vWp), 1.); }`;

const FLAME_VERT = /* glsl */ `
attribute vec4 aFlame; attribute vec2 aInfo; uniform float uTime, uScale; varying vec2 vUv; varying float vSeed; varying vec3 vWp;
${LOWER_PARS}
void main(){
  vUv = uv; vSeed = fract(aFlame.x * 7.31 + aFlame.z * 3.17);
  vec3 o = aFlame.xyz; float s = aFlame.w * aInfo.y;
  if (aInfo.x > .5) s *= 1. - lowerK(o);
  vec4 mv = viewMatrix * vec4(o, 1.);
  float sway = sin(uTime * 7. + vSeed * 30.) * .06 * uv.y;
  mv.xy += vec2((position.x + sway) * s, (position.y + .38) * s * (1. + .12 * sin(uTime * 11. + vSeed * 17.)));
  mv.z += .25;
  vWp = o; gl_Position = projectionMatrix * mv;
}`;
const FLAME_FRAG = /* glsl */ `
uniform float uTime; varying vec2 vUv; varying float vSeed; varying vec3 vWp;
${FIELD_PARS}
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 p = vUv - vec2(.5, .3);
  float w = n(vec2(vUv.x * 4. + vSeed * 9., vUv.y * 3.5 - uTime * 4.)) - .5;
  p.x += w * .28 * vUv.y;
  p.y *= p.y > 0. ? .52 : 1.15;
  float d = length(p * vec2(1.5, 1.)) + w * .09 * vUv.y;
  float body = smoothstep(.3, .13, d), core = smoothstep(.17, .03, d);
  vec3 c = mix(vec3(1.7, .3, .03), vec3(2.6, 1.15, .18), body) + vec3(1.2, 1.3, .9) * core;
  float a = smoothstep(.36, .16, d);
  c += vec3(.5, .16, .03) * smoothstep(.5, .05, length(vUv - vec2(.5, .36))) * (1. - a);
  float halo = smoothstep(.5, .1, length(vUv - vec2(.5, .36))) * .35;
  gl_FragColor = vec4(roomShade(c * max(a, halo), vWp), 1.);
}`;

export class Lights {
  readonly root = new THREE.Group();
  private pool: { l: THREE.PointLight; i: number; w: number }[] = [];
  private on: number[] = [];
  private target: number[] = [];
  /** độ thật của từng đèn: phần còn lại do vệt giả gánh */ private real: number[] = [];
  private score: number[] = [];
  private want: number[] = new Array(POOL).fill(-1);
  private glows: THREE.InstancedMesh | null = null;
  private flames: Flame[] = [];
  private info: THREE.InstancedBufferAttribute | null = null;
  private owned: { dispose(): void }[] = [];
  private floor: FloorData | null = null;
  /** đuốc tường: mắt nhìn của bản đồ bóng dời ra khỏi tường chừng này (x, z), kẻo mũ tường che hết */ private shade: ([number, number] | undefined)[] = [];
  /** độ sáng đèn lửa theo diện mạo của tầng */ private gain = 1;

  constructor() {
    for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.8); this.pool.push({ l, i: -1, w: 0 }); this.root.add(l); }
  }

  build(f: FloorData, extra: Flame[]): void {
    this.clear();
    this.floor = f;
    this.gain = LOOKS[f.look].lamps;
    f.lights.forEach((l, i) => { const lit = l.obj === undefined || f.objs[l.obj].kind !== 'brazier' || f.objs[l.obj].st === 1; this.on[i] = this.target[i] = lit ? 1 : 0; this.real[i] = 0; this.score[i] = 0; });
    this.on.length = this.target.length = this.real.length = this.score.length = f.lights.length;
    this.flames = [...extra];
    for (const p of f.props) this.flamesOf(p);
    this.shade = f.lights.map((l) => { const w = this.flames.find((fl) => fl.face !== undefined && Math.hypot(fl.x - l.x, fl.z - l.z) < 0.8); return w && [Math.sin(w.face!) * 0.7, Math.cos(w.face!) * 0.7]; });
    this.buildFlames();
    this.buildGlows(f);
  }
  private flamesOf(p: Placed): void {
    const list = FLAMES[p.m];
    if (!list) return;
    const a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = p.s ?? 1;
    for (const [x, y, z, size] of list) this.flames.push({ x: p.x + (x * c + z * s) * k, y: (p.y ?? 0) + y * k, z: p.z + (z * c - x * s) * k, s: size * k, wall: !!p.wall, face: p.wall && size > 0.4 ? a : undefined });
  }
  private quad(): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1.5, 1.7);
    g.index = p.index; g.setAttribute('position', p.getAttribute('position')); g.setAttribute('uv', p.getAttribute('uv'));
    return g;
  }
  private buildFlames(): void {
    const n = this.flames.length;
    if (!n) return;
    this.buildHalos();
    const pos = new Float32Array(n * 4), info = new Float32Array(n * 2);
    this.flames.forEach((fl, i) => { pos.set([fl.x, fl.y, fl.z, fl.s], i * 4); info.set([fl.wall ? 1 : 0, fl.obj === undefined ? 1 : 0], i * 2); });
    const g = this.quad();
    g.instanceCount = n;
    g.setAttribute('aFlame', new THREE.InstancedBufferAttribute(pos, 4));
    g.setAttribute('aInfo', (this.info = new THREE.InstancedBufferAttribute(info, 2)));
    const uniforms = { uTime: U.time, uMe: U.me, uHeroes: U.heroes, uCamDir: U.camDir, ...FIELD_UNI, uScale: { value: 1 } };
    const m = new THREE.ShaderMaterial({ uniforms, vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
    this.root.add(mesh);
    // tàn lửa: ba hạt mỗi ngọn lớn, bay lên theo thời gian ngay trong shader
    const big = this.flames.map((fl, i) => ({ fl, i })).filter(({ fl }) => fl.s > 0.4);
    const ep = new Float32Array(big.length * 12), es = new Float32Array(big.length * 4);
    big.forEach(({ fl }, k) => { for (let j = 0; j < 4; j++) { ep.set([fl.x, fl.y, fl.z], (k * 4 + j) * 3); es[k * 4 + j] = (k * 0.37 + j * 0.25) % 1; } });
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setAttribute('aSeed', new THREE.BufferAttribute(es, 1));
    const em = new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, ...FIELD_UNI }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uTime; varying float vA; varying vec3 vWp;
void main(){ float t = fract(uTime * .55 + aSeed * 3.7); vec3 p = position;
  p.x += sin(uTime * 3. + aSeed * 40.) * .22 * t; p.z += cos(uTime * 2.3 + aSeed * 31.) * .22 * t; p.y += t * 1.6 + .2;
  vA = (1. - t) * smoothstep(0., .1, t); vWp = position; vec4 mv = viewMatrix * vec4(p, 1.);
  gl_PointSize = 130. / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; varying vec3 vWp; ${FIELD_PARS}
void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(roomShade(vec3(2.6, 1.1, .3) * vA * smoothstep(.5, .1, d), vWp), 1.); }`,
    });
    const pts = new THREE.Points(eg, em); pts.frustumCulled = false;
    this.root.add(pts);
    this.owned.push(g, m, eg, em);
  }
  private buildHalos(): void {
    const wall = this.flames.filter((fl) => fl.face !== undefined);
    if (!wall.length) return;
    const data = new Float32Array(wall.length * 4);
    // mặt tường nằm sau ngọn lửa chừng 10 cm
    wall.forEach((fl, i) => data.set([fl.x - Math.sin(fl.face!) * 0.05, fl.y, fl.z - Math.cos(fl.face!) * 0.05, fl.face!], i * 4));
    const g = this.quad();
    g.instanceCount = wall.length;
    g.setAttribute('aHalo', new THREE.InstancedBufferAttribute(data, 4));
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uHeroes: U.heroes, uCamDir: U.camDir, ...FIELD_UNI }, vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3;
    this.root.add(mesh); this.owned.push(g, m);
  }
  /** Vệt sáng cộng màu trên sàn (và quầng trên tường sau đuốc). */
  private buildGlows(f: FloorData): void {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      uniforms: { ...FIELD_UNI }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
      vertexShader: `varying vec2 vUv; varying vec3 vC; varying vec3 vWp;
void main(){ vUv = uv; vC = instanceColor; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC; varying vec3 vWp; ${FIELD_PARS}
void main(){ float d = length(vUv - .5) * 2.; float a = max(0., 1. - d); gl_FragColor = vec4(roomShade(vC * a * a, vWp), 1.); }`,
    });
    const mesh = new THREE.InstancedMesh(g, m, Math.max(1, f.lights.length));
    const mat = new THREE.Matrix4();
    f.lights.forEach((l, i) => {
      mat.makeScale(l.range * 0.8, 1, l.range * 0.8).setPosition(l.x, 0.04 + (i % 7) * 0.002, l.z);
      mesh.setMatrixAt(i, mat); mesh.setColorAt(i, new THREE.Color(0));
    });
    mesh.count = f.lights.length; mesh.frustumCulled = false; mesh.renderOrder = 2;
    this.glows = mesh; this.root.add(mesh); this.owned.push(g, m, mesh);
  }

  /** Chậu than, lửa trại: bật tắt lửa và đèn theo món. */
  setObj(id: number, lit: boolean, snap: boolean): void {
    this.floor?.lights.forEach((l, i) => { if (l.obj === id) { this.target[i] = lit ? 1 : 0; if (snap) this.on[i] = this.target[i]; } });
    this.flames.forEach((fl, i) => { if (fl.obj === id && this.info) { this.info.setY(i, lit ? 1 : 0); this.info.needsUpdate = true; } });
  }
  /** Đèn đi theo một món (kiệu hoa): dời cả đèn lẫn vệt giả của nó. */
  move(id: number, x: number, z: number): void {
    this.floor?.lights.forEach((l, i) => {
      if (l.obj !== id) return;
      l.x = x; l.z = z;
      if (this.glows) { this.glows.getMatrixAt(i, AT); AT.setPosition(x, AT.elements[13], z); this.glows.setMatrixAt(i, AT); this.glows.instanceMatrix.needsUpdate = true; }
    });
  }
  update(dt: number, t: number, focus: THREE.Vector3): void {
    const f = this.floor;
    if (!f) return;
    const n = f.lights.length;
    for (let i = 0; i < n; i++) {
      const l = f.lights[i];
      this.on[i] += (this.target[i] - this.on[i]) * damp(6, dt);
      this.score[i] = this.target[i] ? Math.hypot(l.x - focus.x, l.z - focus.z) - l.power * 0.35 : 1e9;
    }
    // tầng có đèn rước: chỗ cuối của bể dành cho quầng ấm của nó
    const slots = LAMP.on ? POOL - 1 : POOL;
    if (LAMP.on) { const s = this.pool[slots]; s.i = -1; s.w = 0; s.l.position.set(LAMP.x, LAMP.y + 0.9, LAMP.z); s.l.color.set(0xffa54a); s.l.distance = Math.max(1, LAMP.r * 1.5); s.l.intensity = LAMP.r > 0 ? 17 * (0.93 + 0.07 * Math.sin(t * 9) * Math.sin(t * 14)) : 0; }
    // chọn 8 đèn gần nhất, đèn đang cầm chỗ được ưu tiên một chút để khỏi đổi qua đổi lại
    for (const s of this.pool) if (s.i >= 0 && this.score[s.i] < 1e9) this.score[s.i] -= 1.5;
    for (let k = 0; k < POOL; k++) {
      if (k >= slots) { this.want[k] = -1; continue; }
      let best = -1, v = 1e8;
      for (let i = 0; i < n; i++) if (this.score[i] < v) { v = this.score[i]; best = i; }
      this.want[k] = best;
      if (best >= 0) this.score[best] = 1e9;
    }
    for (let j = 0; j < slots; j++) {
      const s = this.pool[j];
      const keep = s.i >= 0 && this.want.includes(s.i);
      s.w += ((keep ? 1 : 0) - s.w) * damp(keep ? 5 : 9, dt);
      if (!keep && s.w < 0.04) {
        s.w = 0; s.i = -1;
        for (let k = 0; k < POOL; k++) { const c = this.want[k]; if (c >= 0 && !this.pool.some((o) => o.i === c)) { s.i = c; break; } }
      }
    }
    this.real.fill(0);
    for (let j = 0; j < slots; j++) {
      const s = this.pool[j];
      if (s.i < 0) { s.l.intensity = 0; continue; }
      const l = f.lights[s.i], fl = l.flicker ? flick(t, s.i * 7.3) : 1;
      this.real[s.i] = s.w;
      s.l.position.set(l.x, l.y, l.z); tone(s.l.color, l.color); s.l.userData.shade = this.shade[s.i]; s.l.distance = l.range * 0.72; s.l.intensity = l.power * 3.6 * this.gain * s.w * this.on[s.i] * fl * (cold(l.color) ? 0.75 : 1);
    }
    const g = this.glows;
    if (g?.instanceColor) {
      const a = g.instanceColor.array as Float32Array;
      for (let i = 0; i < n; i++) {
        const l = f.lights[i], k = this.on[i] * this.gain * (0.03 + 0.17 * (1 - this.real[i])) * flick(t, i * 7.3) * (cold(l.color) ? 0.6 : 1);
        tone(COL, l.color);
        a[i * 3] = COL.r * k; a[i * 3 + 1] = COL.g * k; a[i * 3 + 2] = COL.b * k;
      }
      g.instanceColor.needsUpdate = true;
    }
  }
  clear(): void {
    for (const o of this.owned) o.dispose();
    this.owned.length = 0; this.glows = null; this.info = null; this.floor = null; this.flames = [];
    for (const c of [...this.root.children]) if (!(c instanceof THREE.PointLight)) this.root.remove(c);
    for (const s of this.pool) { s.i = -1; s.w = 0; s.l.intensity = 0; }
  }
}
const COL = new THREE.Color(), AT = new THREE.Matrix4(), AMBER = new THREE.Color(0xffc88a);
/** đèn lạnh (tím, lam) là đèn phụ: dịu đi để lửa ấm làm chủ */
const cold = (hex: number): boolean => (hex & 255) > hex >> 16;
/** lửa ngả vàng cam, đá dưới đuốc gần màu đá thật */
const tone = (out: THREE.Color, hex: number): void => { out.set(hex); if (!cold(hex)) out.lerp(AMBER, 0.6); };
