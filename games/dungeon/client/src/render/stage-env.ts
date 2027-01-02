// Không khí quanh tầng: chân móng rơi xuống vực, sương dưới vực, luồng sáng từ khe trần và bụi bay trong đó.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import type { FloorData } from '../../../shared/types.ts';
import { U } from './cutaway.ts';
import { FIELD_PARS, FIELD_UNI } from './materials.ts';
import { BASE, LOOKS } from './looks.ts';
import { PAST } from '@hub/core/render/mirror.ts';
import { addMoon, dropMoon, type MoonFloor, type Shaft } from './moon.ts';

export const VOID = 0x0c1026;
const DEPTH = 7;
/** độ cao đầu luồng */ const SHAFT_H = 11;

/** Vách đá ở mọi mép sàn giáp vực. */
function skirt(f: FloorData): THREE.BufferGeometry {
  const have = new Set<string>();
  const key = (x: number, z: number) => `${Math.floor(x / 2)},${Math.floor(z / 2)}`;
  for (const p of f.floor) {
    const half = p.m.includes('large') ? 1 : 0;
    for (const x of half ? [-1, 1] : [0]) for (const z of half ? [-1, 1] : [0]) have.add(key(p.x + x, p.z + z));
  }
  // ô cầu thang không lát sàn nhưng cũng không phải vực
  for (const o of f.objs) if (o.kind === 'stairs') for (const x of [-1, 1]) for (const z of [-1, 1]) have.add(key(o.x + x, o.z + z));
  const pos: number[] = [], col: number[] = [], top = new THREE.Color(0x3a3652), bot = new THREE.Color(VOID), rand = rng(7);
  for (const k of have) {
    const [i, j] = k.split(',').map(Number);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (have.has(`${i + dx},${j + dz}`)) continue;
      const cx = i * 2 + 1 + dx, cz = j * 2 + 1 + dz, ax = cx + dz, az = cz - dx, bx = cx - dz, bz = cz + dx;
      const t = top.clone().multiplyScalar(0.8 + rand() * 0.4), y = -0.14, lip = -0.55;
      const quad = (y0: number, y1: number, c0: THREE.Color, c1: THREE.Color, out: number) => {
        const ox = dx * out, oz = dz * out;
        pos.push(ax + ox, y0, az + oz, bx + ox, y1, bz + oz, bx + ox, y0, bz + oz, ax + ox, y0, az + oz, ax + ox, y1, az + oz, bx + ox, y1, bz + oz);
        for (const c of [c0, c1, c0, c0, c1, c1]) col.push(c.r, c.g, c.b);
      };
      quad(y, lip, t.clone().multiplyScalar(1.5), t.clone().multiplyScalar(1.2), 0.08);
      const out = -0.1 - rand() * 0.25, mid = bot.clone().lerp(t, 0.34), low = bot.clone().lerp(t, 0.08);
      quad(lip, -1.8, t, mid, out); quad(-1.8, -3.6, mid, low, out); quad(-3.6, -DEPTH, low, bot, out);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const NOISE = `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }`;

export class Env {
  readonly root = new THREE.Group();
  /** không có ở vỏ rừng: đất chạy ra ngoài thay cho vực */ private abyss: THREE.Mesh | null = null;
  private owned: { dispose(): void }[] = [];
  private moon: MoonFloor;
  constructor(f: FloorData) {
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); this.root.add(o); this.owned.push(g, m); return o; };
    if (!f.wild) {
      add(skirt(f), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));

      const plane = new THREE.PlaneGeometry(130, 130); plane.rotateX(-Math.PI / 2);
      this.abyss = add(plane, new THREE.ShaderMaterial({
        uniforms: { uTime: U.time, base: { value: new THREE.Color(VOID) }, mist: { value: new THREE.Color(LOOKS[f.look].abyss) } },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec3 base, mist; ${NOISE}
// hai lớp sương ở hai độ sâu giả: rọi dọc tia nhìn nên camera đi thì hai lớp lệch nhau (thị sai)
float layer(vec2 p){ return n(p) * .6 + n(p * 2.17 + 3.1) * .28 + n(p * 4.6 - 1.7) * .12; }
void main(){ vec3 ray = vW - cameraPosition; ray /= max(-ray.y, 1e-3);
  vec2 hi = vW.xz * .09, lo = (vW.xz + ray.xz * 9.) * .045;
  float deep = smoothstep(.25, .9, layer(lo + vec2(-uTime * .012, uTime * .007)));
  float near = smoothstep(.3, .95, layer(hi + vec2(uTime * .026, uTime * .012) + deep * .5));
  gl_FragColor = vec4(base * .7 + mist * (.03 + deep * .1 + near * .13), 1.); }`,
      }));
      this.abyss.position.y = -DEPTH + 1.5;
    }

    // luồng sáng: mỗi luồng một tấm tự xoay quanh trục của nó về phía camera, nghiêng theo hướng trăng
    const look = LOOKS[f.look], sun = look.sun ?? BASE.sun, lx = (sun[0] / sun[1]) * 6, lz = (sun[2] / sun[1]) * 6;
    const rand = rng(f.seed * 31 + f.n), list: Shaft[] = [], shafts: number[] = [], uvs: number[] = [], kinds: number[] = [], base: number[] = [], dust: number[] = [], seeds: number[] = [], home: number[] = [];
    for (const r of f.rooms) {
      const count = r.kind === 'boss' ? 4 : r.x1 - r.x0 > 14 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const x = r.x0 + (r.x1 - r.x0) * (0.2 + 0.6 * rand()), z = r.z0 + (r.z1 - r.z0) * (0.2 + 0.6 * rand()), w = 0.5 + rand() * 0.5;
        list.push({ x, z, w });
        for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { shafts.push(x, 0, z); uvs.push(u, v); kinds.push(0); base.push(x, z, w); }
        // lấp lánh bụi trên sàn ở chân luồng, chung mesh với luồng (uv -1..1)
        const L = Math.hypot(lx, lz), ax = lx / L, az = lz / L, a = w * 2.3 + 0.6, b = w * 1.5 + 0.4;
        for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { shafts.push(x + ax * s * a - az * t * b, 0.05, z + az * s * a + ax * t * b); uvs.push(s, t); kinds.push(1); base.push(x, z, w); }
        for (let d = 0; d < 26; d++) { const v = rand(); dust.push(x + (rand() - 0.5) * w * 3 + v * 2, v * 4.5 + 0.2, z + (rand() - 0.5) * w * 3 + v); seeds.push(rand()); home.push(x, z, w); }
      }
    }
    // rừng giữ nguyên trăng nền, luồng chỉ rọi thêm; diện mạo không có luồng thì thôi hẳn
    const lit = !f.wild || !!look.shaft?.ray.some((v) => v > 0);
    this.moon = { shafts: list, lx, lz, base: f.wild ? 1 : 0.55, pool: !lit ? 0 : f.wild ? 0.45 : 3.4, bars: (look.shaft ?? BASE.shaft).bars };
    addMoon(this.moon);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(shafts, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); sg.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1)); sg.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 3));
    const lean = { value: new THREE.Vector3(lx, SHAFT_H, lz) };
    const uni = { uRev: U.rev, uTime: U.time, ...FIELD_UNI, uRay: U.ray, uSpark: U.spark, uDust: U.dust, uLean: lean, tPastZ: PAST.tPastZ, uPastOn: PAST.uPastOn };
    const shaft = add(sg, new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute float aKind; attribute vec3 aBase; uniform vec3 uLean; varying float vKind, vZ, vSeed; varying vec2 vUv; varying vec3 vWp;
void main(){ vKind = aKind; vUv = uv; vec3 p = position; vSeed = fract(aBase.x * .173 + aBase.y * .311);
  if (aKind < .5) { p = vec3(aBase.x, 0., aBase.y) + uLean * uv.y;
    p += normalize(cross(uLean, cameraPosition - p)) * uv.x * aBase.z * mix(2.9, 1.25, uv.y); }
  vWp = p; vec4 mv = viewMatrix * vec4(p, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vKind, vZ, vSeed; varying vec2 vUv; varying vec3 vWp; uniform float uTime, uPastOn; uniform vec3 uRay, uSpark; uniform highp sampler2D tPastZ; ${NOISE} ${FIELD_PARS}
void main(){
  if (vKind > .5) { vec2 g = vWp.xz * 7., c = floor(g); float r = h(c), tw = pow(max(sin(uTime * (1.2 + r) + r * 40.), 0.), 8.);
    float spark = step(.93, r) * tw * smoothstep(.3, .05, length(fract(g) - .5)) * smoothstep(1., .4, length(vUv));
    gl_FragColor = vec4(roomShade(uSpark * spark * .8, vWp), 1.); return; }
  // chùm tia mềm: mỗi tia đậm nhạt, dài ngắn một khác nên không ra hình tấm ván; khói trôi chậm dọc theo tia
  float x = vUv.x, y = vUv.y, t = uTime * .05, wide = n(vec2(x * 1.6 + vSeed * 19. + t, 3.5)), thin = n(vec2(x * 4.2 + vSeed * 7. - t * 1.7, 9.5));
  float rays = mix(.3, 1., smoothstep(.2, .8, wide)) * mix(.65, 1.2, thin), smoke = .6 + .8 * n(vec2(x * 1.8 + vSeed * 5., y * 3.4 - uTime * .1));
  float bell = exp(-x * x * 4.6) * (1. - smoothstep(.55, 1., abs(x))), fall = smoothstep(.02, .3 + .45 * wide, y) * (1. - smoothstep(.45, .98, y));
  float k = bell * fall * rays * smoke;
  // mờ khi sát vật phía sau (độ sâu khung trước, mét)
  if (uPastOn > .5) k *= smoothstep(0., 1.6, textureLod(tPastZ, gl_FragCoord.xy / (vec2(textureSize(tPastZ, 0)) * 2.), 0.).r - vZ);
  gl_FragColor = vec4(roomShade(uRay * k * .42, vWp), 1.); }`,
    }));
    shaft.renderOrder = 6; shaft.frustumCulled = false;
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3)); dg.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1)); dg.setAttribute('aBase', new THREE.Float32BufferAttribute(home, 3));
    const dm = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; attribute vec3 aBase; uniform float uTime, uRev; uniform vec3 uLean; varying vec3 vWp; varying float vA;
void main(){ float t = uTime * .18 + aSeed * 20.; vec3 p = position + vec3(sin(t + aSeed * 9.), sin(t * .7) * .6, cos(t * 1.3 + aSeed * 5.)) * .55;
  p.y = mix(p.y, mod(p.y + uTime * (.7 + aSeed), 5.) , uRev);
  float inside = smoothstep(aBase.z * 1.7, aBase.z * .4, length(p.xz - aBase.xy - uLean.xz * p.y / uLean.y));
  vWp = p; vA = inside * (.35 + .65 * abs(sin(uTime * .9 + aSeed * 30.))); vec4 mv = viewMatrix * vec4(p, 1.); gl_PointSize = (45. + 60. * aSeed) / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vWp; varying float vA; uniform vec3 uDust; ${FIELD_PARS}
void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = max(0., 1. - d); gl_FragColor = vec4(roomShade(uDust * vA * k * k * .9, vWp), 1.); }`,
    });
    const pts = new THREE.Points(dg, dm);
    this.root.add(pts); this.owned.push(dg, dm);
  }
  update(me: { x: number; z: number }): void { this.abyss?.position.set(me.x, this.abyss.position.y, me.z); }
  dispose(): void { dropMoon(this.moon); for (const o of this.owned) o.dispose(); this.root.removeFromParent(); }
}
