// Phần đứng yên của Rêu: đất, cỏ, cây, nước, đồ có sẵn (khoang, xác khoang, trại cũ, Rùa Núi), mốc xa, khói, bão.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { damp, rng, smooth } from '@hub/core/math.ts';
import { BEND } from '../../../shared/config.ts';
import { POND, SHELL, type MapData, type Placed } from '../../../shared/map.ts';
import type { V3 } from '../../../shared/types.ts';
import type { Sky, StageApi } from '../contracts.ts';
import { U, bake, block, patch, solid } from './materials.ts';
import { bend, seeThrough } from './bend.ts';
import { buildGrass, buildTerrain, meshHeight, type Grass } from './terrain.ts';
import { buildStones, buildPlates } from './litter.ts';
import { buildFlora, type Flora } from './flora.ts';
import { loadPlanets } from './sky.ts';
import { buildWater, type Water } from './water.ts';
import { buildWeather, type Weather } from './weather.ts';

/** rộng, cao, màu của khối thay thế khi chưa có model */
const BLOCK: Record<string, [number, number, number]> = { pod: [3.4, 3.2, 0xcfc8d8], wreck: [3.8, 3.2, 0x8a8498], crate: [1, 0.9, 0xd8903a], jar: [0.6, 0.6, 0xe0b040], store: [2.1, 1.2, 0xb89060], ruinDome: [7, 3.6, 0x8a9aa0], ruinPod: [3.4, 2.6, 0x7a8a9a], ruinMast: [1, 5, 0x6a7488] };
const WAKE = 3; // giây rùa ngẩng đầu

export class Stage implements StageApi {
  readonly root = new THREE.Group();
  private own: (() => void)[] = [];
  private grass: Grass | null = null;
  private flora: Flora | null = null;
  private water: Water | null = null;
  private weather: Weather | null = null;
  /** cụm đồ đứng yên: ẩn khi khuất chân trời */
  private groups: { o: THREE.Object3D; x: number; z: number; top: number }[] = [];
  private shell: THREE.Object3D | null = null;
  private head: THREE.Object3D | null = null;
  private eyes: THREE.Object3D | null = null;
  private awake = 0; private awakeTo = 0;
  private beacon: THREE.Color | null = null;

  async build(map: MapData, onProgress?: (k: number) => void): Promise<void> {
    this.dispose();
    const keep = <T extends { dispose(): void }>(x: T) => { this.own.push(() => x.dispose()); return x; };
    /** nhường một nhịp để thanh tải còn vẽ được */
    const step = async (k: number) => { onProgress?.(k); await new Promise((r) => setTimeout(r)); };
    const terrain = await buildTerrain(map);
    keep(terrain); keep(terrain.material as THREE.Material);
    this.root.add(terrain);
    await step(0.3);
    this.grass = await buildGrass(map);
    this.root.add(this.grass.mesh);
    await step(0.45);
    const stones = buildStones(map), plates = buildPlates(map);
    keep(stones); keep(stones.material as THREE.Material); keep(plates.geometry); keep(plates.material);
    this.root.add(stones, plates);
    if (map.water) { this.water = buildWater(map); this.root.add(this.water.root); }
    this.weather = buildWeather(map);
    this.root.add(this.weather.root);
    await step(0.55);
    this.flora = await buildFlora(map);
    this.root.add(this.flora.root);
    await step(0.75);
    await this.buildProps(map, keep);
    await this.buildTurtle(map, keep);
    this.buildLandmarks(map, keep);
    this.buildSmoke(map, keep);
    const planets = await loadPlanets();
    keep(planets.geometry); keep(planets.material);
    this.root.add(planets);
    onProgress?.(1);
  }

  private mesh(geos: THREE.BufferGeometry[], material: THREE.Material, keep: <T extends { dispose(): void }>(x: T) => T, shadow = true, parent: THREE.Object3D = this.root): THREE.Mesh {
    const g = keep(mergeGeometries(geos)!);
    for (const x of geos) x.dispose();
    const o = new THREE.Mesh(g, material);
    o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false;
    parent.add(o);
    return o;
  }

  private async buildProps(map: MapData, keep: <T extends { dispose(): void }>(x: T) => T): Promise<void> {
    const gltf = await loadGltf('/models/homebound/camp.glb').catch(() => null);
    const parts = (name: string): THREE.BufferGeometry[] => { const n = gltf?.scene.getObjectByName(name); return n ? bake(n) : []; };
    const mat = keep(solid({ roughness: 0.7 })), old = keep(solid({ roughness: 0.9, color: new THREE.Color(0.62, 0.78, 0.8) }));
    const lit = keep(bend(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.9, 1.2, 0.5) })));
    // gộp theo cụm gần nhau để ẩn được cả cụm
    const clusters: { at: Placed; body: THREE.BufferGeometry[]; ruin: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] }[] = [];
    for (const p of map.props) {
      if (p.m === 'turtle') continue;
      let c = clusters.find((k) => Math.hypot(k.at.x - p.x, k.at.z - p.z) < 30);
      if (!c) clusters.push((c = { at: p, body: [], ruin: [], glow: [] }));
      const y = Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => meshHeight(map, p.x + x, p.z + z))) - 0.04;
      const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (p.r * Math.PI) / 180), new THREE.Vector3(p.s, p.s, p.s));
      let body = parts(p.m);
      if (!body.length) body = [block(...(BLOCK[p.m] ?? [1, 1, 0x888888]))];
      (p.m.startsWith('ruin') ? c.ruin : c.body).push(...body.map((g) => g.applyMatrix4(m)));
      c.glow.push(...parts(`${p.m}Glow`).map((g) => g.applyMatrix4(m)));
    }
    for (const c of clusters) {
      const g = new THREE.Group();
      if (c.body.length) this.mesh(c.body, mat, keep, true, g);
      if (c.ruin.length) this.mesh(c.ruin, old, keep, true, g);
      if (c.glow.length) this.mesh(c.glow, lit, keep, false, g);
      this.root.add(g);
      this.groups.push({ o: g, x: c.at.x, z: c.at.z, top: map.height(c.at.x, c.at.z) + 6 });
    }
  }

  /** Rùa Núi: thân thở nhẹ, đầu xoay quanh cổ, mắt mở khi thức */
  private async buildTurtle(map: MapData, keep: <T extends { dispose(): void }>(x: T) => T): Promise<void> {
    const p = map.props.find((c) => c.m === 'turtle');
    if (!p) return;
    const gltf = await loadGltf('/models/homebound/turtle.glb').catch(() => null);
    const parts = (name: string): THREE.BufferGeometry[] => { const n = gltf?.scene.getObjectByName(name); return n ? bake(n) : []; };
    const NECK = new THREE.Vector3(0, 1.4, 6);
    let body = parts('turtle'), head = parts('turtleHead'), eyes = parts('turtleEye');
    if (!body.length) {
      body = SHELL.map(([r, h], i) => { const lo = i ? SHELL[i - 1][1] : 1.2, g = block(1, 1, i % 2 ? 0x7a8f62 : 0x66805a); g.scale(r * 2.05, h - lo, r * 2.05); g.translate(0, lo, 0); return g; });
      for (const [x, z] of [[-4.4, 3.6], [4.4, 3.6], [-4.4, -3.6], [4.4, -3.6]]) body.push(block(2.6, 1.8, 0x6a7a6a).translate(x, -0.2, z));
    }
    if (!head.length) head = [block(2.6, 1.6, 0x7f9a7a).translate(0, 0.5, 7.6)];
    if (!eyes.length) eyes = [-0.55, 0.55].map((x) => block(0.4, 0.4, 0xffd24a).translate(x, 1.7, 8.65));
    const g = new THREE.Group();
    g.position.set(p.x, map.height(p.x, p.z) - 0.05, p.z); g.rotation.y = (p.r * Math.PI) / 180;
    const mat = keep(solid({ roughness: 0.85 }));
    this.shell = this.mesh(body, mat, keep, true, g);
    const neck = new THREE.Group();
    neck.position.copy(NECK);
    this.mesh(head.map((x) => x.translate(-NECK.x, -NECK.y, -NECK.z)), mat, keep, true, neck);
    this.eyes = this.mesh(eyes.map((x) => x.translate(-NECK.x, -NECK.y, -NECK.z)), keep(bend(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.8, 1.6, 1) }))), keep, false, neck);
    g.add(neck); this.head = neck;
    this.root.add(g);
    this.groups.push({ o: g, x: p.x, z: p.z, top: g.position.y + 9 });
  }

  /** ba mốc cao 35-45 m: cột anten gãy ở trại cũ, cột bào tử bên đầm, cây lớn trên lưng rùa. Từ trại nhìn thấy dù đất cong. */
  private buildLandmarks(map: MapData, keep: <T extends { dispose(): void }>(x: T) => T): void {
    const rand = rng(map.seed + 51), body: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], up = new THREE.Vector3(0, 1, 0);
    const paint = (g: THREE.BufferGeometry, color: number) => {
      const f = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), a = new Float32Array(f.attributes.position.count * 3);
      if (f !== g) g.dispose();
      for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
      f.setAttribute('color', new THREE.BufferAttribute(a, 3)); f.deleteAttribute('uv');
      f.computeVertexNormals();
      f.setIndex([...Array(a.length / 3).keys()]);
      return f;
    };
    /** đoạn trụ từ a tới b */
    const rod = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, color: number, into = body) => {
      const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1, false).translate(0, d.length() / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate(a.x, a.y, a.z);
      into.push(paint(g, color));
    };
    const ball = (p: THREE.Vector3, r: number, sy: number, color: number, into = body) => into.push(paint(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(p.x, p.y, p.z), color));
    const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

    // cột anten: ba chân giằng nhau, đỉnh gãy gập, đèn đỏ còn chớp
    const mast = map.props.find((c) => c.m === 'ruinMast')!, mx = mast.x, mz = mast.z, my = map.height(mx, mz);
    const leg = (i: number, h: number) => { const a = (i / 3) * Math.PI * 2, r = 2.6 * (1 - h / 48); return V(mx + Math.cos(a) * r, my + h, mz + Math.sin(a) * r); };
    for (let h = 0; h < 36; h += 6) for (let i = 0; i < 3; i++) {
      rod(leg(i, h), leg(i, h + 6), 0.3, 0.26, 0x8f9ab8); rod(leg(i, h + 6), leg(i + 1, h + 6), 0.14, 0.14, 0x6a7294); rod(leg(i, h), leg(i + 1, h + 6), 0.11, 0.11, 0x6a7294);
    }
    rod(V(mx, my + 36, mz), V(mx + 5, my + 39, mz + 1), 0.35, 0.25, 0x8f9ab8);
    ball(V(mx + 5.4, my + 39.4, mz + 1), 1.9, 0.3, 0xc0c6da);
    ball(V(mx, my + 37.4, mz), 0.9, 1, 0xff4040, glow);

    // cột bào tử phía sau đầm
    const sw = map.spots.swamp, sx = sw.x - Math.sin(sw.dir) * (POND + 7), sz = sw.z - Math.cos(sw.dir) * (POND + 7), sy = map.height(sx, sz) - 0.4;
    let prev = V(sx, sy, sz);
    for (let i = 1; i <= 6; i++) {
      const next = V(sx + Math.sin(i * 1.3) * 1.6, sy + i * 6.4, sz + Math.cos(i * 1.7) * 1.4);
      rod(prev, next, 2.9 - i * 0.32, 2.58 - i * 0.32, 0x4a2a70);
      if (i > 1) {
        const a = i * 2.4, tip = V(next.x + Math.cos(a) * 4, next.y + 0.6, next.z + Math.sin(a) * 4);
        rod(next, tip, 0.45, 0.2, 0x4a2a70); ball(tip, 1.6, 0.7, 0x7a3f9a); ball(V(tip.x, tip.y - 0.7, tip.z), 0.9, 0.8, 0x6fffd8, glow);
      }
      prev = next;
    }
    ball(V(prev.x, prev.y + 1.5, prev.z), 4.8, 0.55, 0x8a3f8f);
    ball(V(prev.x, prev.y - 0.4, prev.z), 2.4, 0.6, 0x6fffd8, glow);

    // cây lớn mọc ở mép sau mai rùa
    const t = map.spots.turtle, tx = t.x - Math.sin(t.dir) * 4.4, tz = t.z - Math.cos(t.dir) * 4.4, ty = map.height(t.x, t.z) + SHELL[1][1] - 0.2;
    const fork = V(tx - Math.sin(t.dir) * 1.2, ty + 24, tz - Math.cos(t.dir) * 1.2);
    rod(V(tx, ty, tz), fork, 0.85, 0.5, 0x8a6a50);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = 3 + rand() * 4, tip = V(fork.x + Math.cos(a) * r, fork.y + 4 + rand() * 11, fork.z + Math.sin(a) * r);
      rod(fork, tip, 0.35, 0.12, 0x8a6a50);
      ball(tip, 3.6 + rand() * 2, 0.65, [0xe8c24a, 0xd89a3a, 0xf0d668][i % 3]);
    }
    for (let i = 0; i < 14; i++) ball(V(fork.x + (rand() - 0.5) * 9, fork.y + 3 + rand() * 11, fork.z + (rand() - 0.5) * 9), 0.3, 1, 0xfff0a0, glow);

    this.mesh(body, keep(seeThrough(solid({ roughness: 0.85, flatShading: true }))), keep, false);
    const gm = keep(seeThrough(bend(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))));
    this.mesh(glow, gm, keep, false);
    this.beacon = gm.color;
  }

  /** khói và tàn lửa ở khoang rơi: chạy hẳn trong shader */
  private buildSmoke(map: MapData, keep: <T extends { dispose(): void }>(x: T) => T): void {
    const w = map.props.find((c) => c.m === 'wreck')!, rand = rng(map.seed + 3), N = 70, seed = new Float32Array(N * 4), at = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { seed.set([rand(), rand(), rand(), i < 34 ? 0 : 1], i * 4); at.set([w.x - 0.4, map.height(w.x, w.z) + 1.8, w.z + 0.4], i * 3); }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const mat = keep(bend(patch(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: U.t, uNight: U.night, uStorm: U.storm },
      vertexShader: `attribute vec4 seed; uniform float uT, uStorm; varying float vA, vK, vE;
void main(){ vE = seed.w; float k = fract(seed.x + uT * mix(.11, .5, vE) * (.7 + seed.y * .6)); vK = k;
  vec3 transformed = position;
  if (vE < .5) transformed += vec3(k * (2.6 + 8. * uStorm) + sin(seed.z * 40. + k * 5.) * .4 * k + (seed.y - .5) * .5, k * (7. - 3. * uStorm), (seed.z - .5) * (.6 + k * 2.));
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

  turtle(awake: boolean): void { this.awakeTo = awake ? 1 : 0; }

  update(t: number, dt: number, sky: Sky, cam: V3, walkers: readonly V3[]): void {
    U.t.value = t; U.night.value = sky.night; U.storm.value = sky.storm;
    this.grass?.update(walkers);
    this.weather?.update(sky.storm);
    const own = Math.sqrt(Math.max(0, cam.y + 3) / BEND) + 12;
    for (const g of this.groups) g.o.visible = Math.hypot(g.x - cam.x, g.z - cam.z) < own + Math.sqrt(Math.max(0, g.top + 3) / BEND);
    this.awake = Math.min(1, Math.max(0, this.awake + (this.awakeTo ? dt : -dt) / WAKE));
    const a = smooth(0, 1, this.awake), breath = Math.sin(t * 0.9);
    if (this.shell) this.shell.scale.y = 1 + breath * 0.006;
    if (this.head) this.head.rotation.x += (0.2 - 0.5 * a + breath * 0.02 - this.head.rotation.x) * Math.min(1, damp(8, dt));
    if (this.eyes) this.eyes.visible = a > 0.35;
    this.beacon?.setScalar(1.1 + 1.6 * sky.night + 0.7 * Math.max(0, Math.sin(t * 2.4)));
  }

  dispose(): void {
    this.grass?.dispose(); this.flora?.dispose(); this.water?.dispose(); this.weather?.dispose();
    this.grass = this.flora = this.water = this.weather = null;
    for (const f of this.own) f();
    this.own = []; this.groups = []; this.shell = this.head = this.eyes = null; this.beacon = null; this.awake = this.awakeTo = 0;
    this.root.clear();
  }
}
