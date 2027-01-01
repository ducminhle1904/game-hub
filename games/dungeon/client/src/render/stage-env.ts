// Không khí quanh tầng: chân móng rơi xuống vực, sương dưới vực, luồng sáng từ khe trần và bụi bay trong đó.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import type { FloorData } from '../../../shared/types.ts';
import { U } from './cutaway.ts';
import { FIELD_PARS, FIELD_UNI } from './materials.ts';
import { LOOKS } from './looks.ts';

export const VOID = 0x0c1026;
const DEPTH = 7;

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
      quad(lip, -DEPTH, t, bot, -0.1 - rand() * 0.25);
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
  constructor(f: FloorData) {
    const add = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); this.root.add(o); this.owned.push(g, m); return o; };
    if (!f.wild) {
      add(skirt(f), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));

      const plane = new THREE.PlaneGeometry(130, 130); plane.rotateX(-Math.PI / 2);
      this.abyss = add(plane, new THREE.ShaderMaterial({
        uniforms: { uTime: U.time, base: { value: new THREE.Color(VOID) }, mist: { value: new THREE.Color(LOOKS[f.look].abyss) } },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `varying vec3 vW; uniform float uTime; uniform vec3 base, mist; ${NOISE}
void main(){ vec2 p = vW.xz * .09; float a = n(p + uTime * .05), b = n(p * 2.3 - uTime * .08 + a);
  gl_FragColor = vec4(mix(base, mist, smoothstep(.35, 1., a * .55 + b * .55)), 1.); }`,
      }));
      this.abyss.position.y = -DEPTH + 1.5;
    }

    // luồng sáng: hai tấm chéo nhau, mép mềm, nghiêng theo hướng trăng
    const sun = f.wild && LOOKS[f.look].sun, lx = sun ? (sun[0] / sun[1]) * 6 : 2.6, lz = sun ? (sun[2] / sun[1]) * 6 : 1.4;
    const rand = rng(f.seed * 31 + f.n), shafts: number[] = [], uvs: number[] = [], kinds: number[] = [], dust: number[] = [], seeds: number[] = [];
    for (const r of f.rooms) {
      const count = r.kind === 'boss' ? 4 : r.x1 - r.x0 > 14 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const x = r.x0 + (r.x1 - r.x0) * (0.2 + 0.6 * rand()), z = r.z0 + (r.z1 - r.z0) * (0.2 + 0.6 * rand()), w = 0.5 + rand() * 0.5, H = 11;
        for (const [ux, uz] of [[1, 0], [0, 1]]) {
          const q = (side: number, v: number) => { const k = v ? 0.55 : 1.25; shafts.push(x + ux * side * w * k + v * lx, v * H, z + uz * side * w * k + v * lz); uvs.push(side * 0.5 + 0.5, v); };
          q(-1, 0); q(1, 0); q(1, 1); q(-1, 0); q(1, 1); q(-1, 1);
          for (let v = 0; v < 6; v++) kinds.push(0);
        }
        // vệt trăng trên sàn ở chân luồng: elip kéo dài theo hướng nghiêng, chung mesh với luồng (uv -1..1)
        const L = Math.hypot(lx, lz), ax = lx / L, az = lz / L, a = w * 2.3 + 0.6, b = w * 1.5 + 0.4;
        for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { shafts.push(x + ax * (s * a + a * 0.2) - az * t * b, 0.05, z + az * (s * a + a * 0.2) + ax * t * b); uvs.push(s, t); kinds.push(1); }
        for (let d = 0; d < 26; d++) { const v = rand(); dust.push(x + (rand() - 0.5) * w * 3 + v * 2, v * 4.5 + 0.2, z + (rand() - 0.5) * w * 3 + v); seeds.push(rand()); }
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(shafts, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); sg.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
    const uni = { uRev: U.rev, uTime: U.time, ...FIELD_UNI, uRay: U.ray, uPool: U.pool, uSpark: U.spark, uDust: U.dust, uBars: U.bars };
    const shaft = add(sg, new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'attribute float aKind; varying float vKind; varying vec2 vUv; varying vec3 vWp; void main(){ vKind = aKind; vUv = uv; vWp = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vKind; varying vec2 vUv; varying vec3 vWp; uniform float uTime, uBars; uniform vec3 uRay, uPool, uSpark; ${NOISE} ${FIELD_PARS}
/** vệt trăng: elip mép mềm, loang lổ, hai vạch bóng chấn song, bụi lấp lánh */
vec3 pool(){ vec2 p = vWp.xz; float d = length(vUv) + (n(p * 1.7 + uTime * .04) - .5) * .45;
  float k = smoothstep(1., .25, d) * (.65 + .55 * n(p * 3.1 - uTime * .07));
  k *= 1. - uBars * (.55 * (1. - smoothstep(.05, .16, abs(fract(vUv.y * 1.35 + .5) - .5))) + .35 * (1. - smoothstep(.04, .12, abs(vUv.x + .1))));
  vec2 g = p * 7., c = floor(g); float r = h(c), tw = pow(max(sin(uTime * (1.2 + r) + r * 40.), 0.), 8.);
  float spark = step(.93, r) * tw * smoothstep(.3, .05, length(fract(g) - .5)) * smoothstep(1., .5, d);
  return uPool * k * .5 + uSpark * spark * .8; }
void main(){ if (vKind > .5) { gl_FragColor = vec4(roomShade(pool(), vWp), 1.); return; }
  float edge = pow(sin(vUv.x * 3.14159), 2.); float fall = smoothstep(0., .2, vUv.y) * (1. - smoothstep(.45, 1., vUv.y));
  float k = edge * fall * (.6 + .4 * n(vec2(vUv.x * 5., vUv.y * 1.5 - uTime * .12) + vWp.xz * .1));
  gl_FragColor = vec4(roomShade(uRay * k * .13, vWp), 1.); }`,
    }));
    shaft.renderOrder = 6;
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3)); dg.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    const dm = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSeed; uniform float uTime, uRev; varying vec3 vWp; varying float vA;
void main(){ float t = uTime * .18 + aSeed * 20.; vec3 p = position + vec3(sin(t + aSeed * 9.), sin(t * .7) * .6, cos(t * 1.3 + aSeed * 5.)) * .55;
  p.y = mix(p.y, mod(p.y + uTime * (.7 + aSeed), 5.) , uRev);
  vWp = p; vA = .35 + .65 * abs(sin(uTime * .9 + aSeed * 30.)); vec4 mv = viewMatrix * vec4(p, 1.); gl_PointSize = (70. + 80. * aSeed) / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vWp; varying float vA; uniform vec3 uDust; ${FIELD_PARS}
void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(roomShade(uDust * vA * smoothstep(.5, .05, d) * .75, vWp), 1.); }`,
    });
    const pts = new THREE.Points(dg, dm);
    this.root.add(pts); this.owned.push(dg, dm);
  }
  update(me: { x: number; z: number }): void { this.abyss?.position.set(me.x, this.abyss.position.y, me.z); }
  dispose(): void { for (const o of this.owned) o.dispose(); this.root.removeFromParent(); }
}
