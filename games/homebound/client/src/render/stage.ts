// Cảnh của một ván: đất, cỏ, cây, trại, hành tinh trên trời, đèn khi có điện, khói ở khoang rơi.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { rng, smooth } from '@hub/core/math.ts';
import type { MapData, Placed } from '../../../shared/map.ts';
import type { V3 } from '../../../shared/types.ts';
import type { StageApi } from '../contracts.ts';
import { U, bake, block, patch, solid } from './materials.ts';
import { bend } from './bend.ts';
import { buildGrass, buildTerrain, meshHeight, POWER, type Grass } from './terrain.ts';
import { buildStones, buildPlates } from './litter.ts';
import { buildFlora, type Flora } from './flora.ts';
import { loadPlanets } from './sky.ts';

/** rộng, cao, màu của khối thay thế khi chưa có model */
const CAMP: Record<string, [number, number, number]> = { dome: [9, 4.6, 0xd8d0c8], pod: [3.4, 3.2, 0xcfc8d8], garden: [6, 3, 0xb8c8c0], solar: [2, 1.7, 0x3a4a8a], radar: [1.6, 3.6, 0xc8c0b8], rover: [2.8, 2, 0xd89050], crate: [1, 0.9, 0xd8903a], jar: [0.7, 0.6, 0xe0b040], wreck: [3.8, 3.2, 0x8a8498], dock: [1.8, 0.35, 0x8a90a8] };
/** thứ có đèn, theo thứ tự lên đèn: chỗ đặt PointLight (cao), màu, cường độ */
const LAMPS: readonly { m: string; up: number; color: number; power: number; pool: number }[] = [
  { m: 'dock', up: 0.9, color: 0xffc060, power: 8, pool: 5 }, { m: 'dome', up: 2.2, color: 0xffb45a, power: 40, pool: 9 },
  { m: 'pod', up: 2, color: 0xffb45a, power: 24, pool: 6.5 }, { m: 'garden', up: 2.4, color: 0xffd080, power: 24, pool: 6.5 },
  { m: 'radar', up: 3.4, color: 0xff8a50, power: 14, pool: 4.5 }, { m: 'wreck', up: 2, color: 0xff7a30, power: 16, pool: 0 },
];
const WAVE = 7; // m/s

export class Stage implements StageApi {
  readonly root = new THREE.Group();
  private own: (() => void)[] = [];
  private grass: Grass | null = null;
  private flora: Flora | null = null;
  private lights: THREE.PointLight[] = [];
  private glows: { m: string; dist: number; color: THREE.Color }[] = [];
  private radar: THREE.Object3D | null = null;
  private lampAt: { x: number; z: number; d: number }[] = [];
  private on = false; private since = 0;

  async build(map: MapData, onProgress?: (k: number) => void): Promise<void> {
    this.dispose();
    const keep = <T extends { dispose(): void }>(x: T) => { this.own.push(() => x.dispose()); return x; };
    const terrain = buildTerrain(map);
    keep(terrain.geometry); keep(terrain.material);
    this.grass = buildGrass(map);
    this.root.add(terrain, this.grass.mesh);
    const stones = buildStones(map), plates = buildPlates(map);
    keep(stones.geometry); keep(stones.material); keep(stones); keep(plates.geometry); keep(plates.material);
    this.root.add(stones, plates);
    onProgress?.(0.35);
    this.flora = await buildFlora(map);
    this.root.add(this.flora.root);
    onProgress?.(0.65);
    const gltf = await loadGltf('/models/homebound/camp.glb').catch(() => null);
    const parts = (name: string): THREE.BufferGeometry[] => { const n = gltf?.scene.getObjectByName(name); return n ? bake(n) : []; };
    // đặt theo điểm thấp nhất của mặt lưới quanh chân, không để hở
    const seat = (p: Placed) => Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => meshHeight(map, p.x + x, p.z + z))) - 0.04;
    const matrixOf = (p: Placed) => new THREE.Matrix4().compose(new THREE.Vector3(p.x, seat(p), p.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (p.r * Math.PI) / 180), new THREE.Vector3(p.s, p.s, p.s));
    const mat = keep(solid({ roughness: 0.7 }));
    const mesh = (geos: THREE.BufferGeometry[], material: THREE.Material, shadow = true) => {
      const g = keep(mergeGeometries(geos)!);
      for (const x of geos) x.dispose();
      const o = new THREE.Mesh(g, material);
      o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false;
      this.root.add(o);
      return o;
    };
    // mọi thứ đứng yên gộp một mesh; radar quay nên đứng riêng; đèn gộp theo loại để sáng lần lượt
    const still: THREE.BufferGeometry[] = [], glow = new Map<string, THREE.BufferGeometry[]>();
    for (const p of map.camp) {
      const [w, h, color] = CAMP[p.m] ?? [1, 1, 0x888888], m = matrixOf(p);
      const body = parts(p.m);
      if (!body.length) body.push(block(w, h, color));
      const lit = parts(`${p.m}Glow`);
      if (!lit.length && !gltf && ['dome', 'pod', 'jar', 'dock'].includes(p.m)) lit.push(p.m === 'dock' ? block(w * 1.02, 0.05, 0xffffff, h) : block(w * 0.93, 0.35, 0xffffff, h * 0.35));
      for (const g of lit) g.applyMatrix4(m);
      if (lit.length) glow.set(p.m, [...(glow.get(p.m) ?? []), ...lit]);
      if (p.m === 'radar') {
        const o = mesh(body, mat);
        o.position.set(p.x, seat(p), p.z); o.rotation.y = (p.r * Math.PI) / 180; this.radar = o;
      } else for (const g of body) still.push(g.applyMatrix4(m));
    }
    mesh(still, mat);
    for (const [name, geos] of glow) {
      const p = map.camp.find((c) => c.m === name)!, m = keep(bend(new THREE.MeshBasicMaterial({ vertexColors: true })));
      mesh(geos, m, false);
      this.glows.push({ m: name, dist: Math.hypot(p.x - map.dock.x, p.z - map.dock.z), color: m.color });
    }
    LAMPS.forEach((l, i) => {
      const p = map.camp.find((c) => c.m === l.m)!;
      // lùi đèn từ tâm nhà về phía ổ cắm, không thì đèn nằm trong tường
      const d = Math.hypot(p.x, p.z), back = l.m === 'wreck' || !d ? 0 : ({ dome: 5.6, pod: 2.4, garden: 3.6, radar: 1.2 }[l.m] ?? 0);
      const x = p.x - (p.x / (d || 1)) * back, z = p.z - (p.z / (d || 1)) * back;
      const light = new THREE.PointLight(l.color, 0, 16, 1.7);
      light.position.set(x, map.height(x, z) + l.up, z);
      this.root.add(light); this.lights.push(light); this.lampAt.push({ x, z, d });
      POWER.pools.value[i].set(x, z, l.pool || 1, 0);
    });
    this.buildSmoke(map, keep);
    const planets = await loadPlanets();
    keep(planets.geometry); keep(planets.material);
    this.root.add(planets);
    this.power(false, true);
    onProgress?.(1);
  }

  /** khói và tàn lửa ở khoang rơi: chạy hẳn trong shader */
  private buildSmoke(map: MapData, keep: <T extends { dispose(): void }>(x: T) => T): void {
    const w = map.camp.find((c) => c.m === 'wreck')!, rand = rng(map.seed + 3), N = 70, seed = new Float32Array(N * 4), at = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seed.set([rand(), rand(), rand(), i < 34 ? 0 : 1], i * 4); at.set([w.x - 0.4, map.height(w.x, w.z) + 1.8, w.z + 0.4], i * 3); }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const mat = keep(bend(patch(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: U.t, uNight: U.night },
      vertexShader: `attribute vec4 seed; uniform float uT; varying float vA, vK, vE;
void main(){ vE = seed.w; float k = fract(seed.x + uT * mix(.11, .5, vE) * (.7 + seed.y * .6)); vK = k;
  vec3 transformed = position;
  if (vE < .5) transformed += vec3(k * 2.6 + sin(seed.z * 40. + k * 5.) * .4 * k + (seed.y - .5) * .5, k * 7., (seed.z - .5) * (.6 + k * 2.));
  else transformed += vec3((seed.y - .5) * 2.2 + sin(uT * 2. + seed.z * 20.) * .25, k * 3. - .8, (seed.z - .5) * 2.2);
  vA = smoothstep(0., .15, k) * (1. - smoothstep(.55, 1., k));
  #include <project_vertex>
  gl_PointSize = min(300., (vE < .5 ? .7 + k * 2.2 : .07) * projectionMatrix[1][1] * 450. / -mvPosition.z); }`,
      fragmentShader: `uniform float uNight; varying float vA, vK, vE;
void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
  if (vE > .5) gl_FragColor = vec4(3., 1.2, .25, vA);
  else gl_FragColor = vec4(mix(mix(vec3(.3, .2, .34), vec3(.72, .52, .66), vK), vec3(.14, .13, .28), uNight * .8), vA * .34 * (1. - d * d)); }`,
    }), 'homeSmoke', () => {})));
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    this.root.add(pts);
  }

  power(on: boolean, instant = false): void {
    this.on = on; this.since = instant ? 99 : 0;
  }

  update(t: number, dt: number, night: number, walkers: readonly V3[]): void {
    U.t.value = t; U.night.value = night;
    this.grass?.update(walkers);
    this.since = Math.min(99, this.since + dt);
    const r = this.on ? this.since * WAVE : -9;
    POWER.wave.value.set(r, this.on ? 1 - smooth(16, 26, r) : 0);
    const lit = (dist: number) => (this.on ? smooth(dist, dist + 3.5, r) : 0);
    for (const g of this.glows) {
      const k = lit(g.dist);
      if (g.m === 'jar') g.color.setRGB(2.2, 1.4, 0.3);
      else if (g.m === 'dock') g.color.setRGB(0.25 + k * 2.6 + 0.1 * Math.sin(t * 2.2), 0.3 + k * 1.6 + 0.1 * Math.sin(t * 2.2), 0.55 + k * 0.2);
      else g.color.setRGB(0.05 + k * 2.4, 0.07 + k * 1.35, 0.16 + k * 0.3);
    }
    for (let i = 0; i < this.lights.length; i++) {
      const l = LAMPS[i], wreck = l.m === 'wreck';
      const k = wreck ? 0.6 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3) : lit(this.lampAt[i].d);
      this.lights[i].intensity = l.power * k * (0.55 + 0.6 * night);
      POWER.pools.value[i].w = wreck ? 0 : k * (0.1 + 0.32 * night);
    }
    if (this.radar && this.on && r > 12) this.radar.rotation.y += dt * 0.7;
  }

  dispose(): void {
    this.grass?.dispose(); this.grass = null;
    this.flora?.dispose(); this.flora = null;
    for (const f of this.own) f();
    for (const l of this.lights) l.dispose();
    this.own = []; this.lights = []; this.glows = []; this.lampAt = []; this.radar = null;
    this.root.clear();
  }
}
