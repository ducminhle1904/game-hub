// Phần đổi theo CampState ở trại: công trình (khung mờ, món còn thiếu, đã dựng), ổ cắm và đèn, khiên, luống cây, củ đèn, nấm nhún, trạm oxy, Tàu Nhảy.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, damp, rng, smooth } from '@hub/core/math.ts';
import { HOP, LAMP, LAUNCH, PUMP_R } from '../../../shared/config.ts';
import { ITEMS, itemIndex, N_ITEMS, SITES, siteIndex, TOOLS, type SiteId } from '../../../shared/data.ts';
import { CAMP_R, type MapData } from '../../../shared/map.ts';
import { open } from '../../../shared/state.ts';
import type { CampState, V3 } from '../../../shared/types.ts';
import type { CampApi, Sky } from '../contracts.ts';
import { bend } from './bend.ts';
import { Drape, patchGrid } from './drape.ts';
import { Batch, Ghost, library, mat4, shine, tone } from './ghost.ts';
import { block, patch, solid, U } from './materials.ts';
import { meshHeight, POWER } from './terrain.ts';

const WAVE = 7; // m/s
const RISE = 1.2, FLY = 0.45, DROP = 0.7, /** nhiều nhất chừng này hình quanh một khung mờ */ RING = 16;
/** model và khối thay thế [rộng, cao, màu] của từng công trình */
const MODEL: Record<SiteId, [string, number, number, number]> = {
  bench: ['bench', 1.9, 1.3, 0xb89060], dome: ['dome', 8, 4.5, 0xd8d0c8], garden: ['garden', 5, 3, 0xb8c8c0], shield: ['shield', 1.4, 2.6, 0x8ab0d0], radar: ['radar', 1.6, 3.6, 0xc8c0b8],
  pump1: ['pump', 1.1, 2.2, 0x90c0c8], pump2: ['pump', 1.1, 2.2, 0x90c0c8], pump3: ['pump', 1.1, 2.2, 0x90c0c8], frame: ['jsFrame', 4.8, 6, 0x9aa0b8], fuel: ['', 0, 0, 0],
};
const FRAME = siteIndex('frame'), FUEL = siteIndex('fuel'), GARDEN = siteIndex('garden'), SHIELD_AT = siteIndex('shield'), PUMP1 = siteIndex('pump1');
/** thứ tự phần của tàu theo LOADS k = 1, 2, 3 */
const PARTS = ['jsNose', 'jsEngine', 'jsCell'] as const;
/** đèn: cao, màu, cường độ, bán kính vệt sáng trên đất */
type Lamp = { x: number; z: number; y: number; d: number; color: number; power: number; pool: number; on: () => boolean; always?: boolean };
const LIGHT: Partial<Record<SiteId, [number, number, number, number]>> = {
  bench: [1.6, 0xffc890, 8, 3], dome: [2.2, 0xffb45a, 40, 9], garden: [2.4, 0xffd080, 24, 6.5], shield: [2.8, 0x80b0ff, 14, 4], radar: [3.4, 0xff8a50, 14, 4.5],
  pump1: [2.2, 0x70f0e0, 10, 4], pump2: [2.2, 0x70f0e0, 10, 4], pump3: [2.2, 0x70f0e0, 10, 4],
};
interface Site { x: number; y: number; z: number; yaw: number; h: number; rad: number; body: number; glow: number; done: boolean; open: boolean; rise: number; wait: number; ghost: number; got: number[]; shown: number[]; pend: number[]; first: number; n: number }
interface Item { site: number; kind: number; /** thay cho món thứ j0 tới j của loại này */ j0: number; j: number; a: number; y: number; r: number; /** đất dưới chỗ lơ lửng */ gy: number; body: number; glow: number; fly: number; from: THREE.Vector3; still: boolean }

/** cây chín lấp lánh 2,4 lần mỗi giây, khung hình nào cũng vậy; `r` là số ngẫu nhiên 0..1 */
export const twinkle = (dt: number, r: number): boolean => r < 2.4 * dt;
const V = new THREE.Vector3(), C = new THREE.Color();

export class Camp implements CampApi {
  readonly root = new THREE.Group();
  readonly ship = new THREE.Group();
  private own: (() => void)[] = [];
  private map: MapData | null = null;
  private s: CampState | null = null;
  private body!: Batch; private glow!: Batch; private items!: Batch; private itemGlow!: Batch;
  private ghost: Ghost | null = null;
  private hoops!: THREE.InstancedMesh;
  private sites: Site[] = [];
  private slots: Item[] = [];
  private plots: { body: number; glow: number; crop: number; cropGlow: number; y: number }[] = [];
  private lamps: { body: number; glow: number }[] = [];
  private hops: { body: number; x: number; y: number; z: number; t: number }[] = [];
  private laidLamps: { x: number; z: number }[] = [];
  private dock: { body: number; glow: number } = { body: 0, glow: 0 };
  /** phần quay của ra đa: càng, chảo, đầu thu; đế đứng yên */
  private dish: { body: number; glow: number } = { body: -1, glow: -1 };
  private radarYaw = 0;
  private sources: Lamp[] = [];
  private lights: THREE.PointLight[] = [];
  private slotSrc: (Lamp | null)[] = []; private slotK: number[] = [];
  private near: Lamp[] = [];
  private on = false; private since = 0; private synced = false;
  private parts: { o: THREE.Object3D; t: number; on: boolean }[] = [];
  private frame: THREE.Mesh | null = null; private fuelBar: THREE.Mesh | null = null; private blink: THREE.Mesh | null = null; private door: THREE.Mesh | null = null;
  private shield: THREE.Mesh | null = null;
  private readonly su = { uT: U.t, uK: { value: 0 }, uHp: { value: 1 }, uBreak: { value: 0 }, uHit: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, -99)) } };
  private hitAt = 0; private lastHit = -99; private broke = 0; private t = 0;
  private puffs!: THREE.InstancedMesh;
  private readonly puff = Array.from({ length: 96 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, life: 1, size: 0.1 }));
  private nextPuff = 0;
  private rings!: Drape;
  private rand = rng(9);

  async build(map: MapData, onProgress?: (k: number) => void): Promise<void> {
    this.dispose();
    this.map = map;
    const keep = <T extends { dispose(): void }>(x: T) => { this.own.push(() => x.dispose()); return x; };
    const [camp, items, nodes, jump] = await Promise.all(['camp', 'items', 'nodes', 'jumpship'].map(library));
    onProgress?.(0.5);
    const bodies = new Map<string, THREE.BufferGeometry>(), glows = new Map<string, THREE.BufferGeometry>();
    const take = (lib: typeof camp, name: string, w: number, h: number, c: number) => {
      if (bodies.has(name)) return;
      bodies.set(name, lib(name) ?? block(w, h, c));
      const g = lib(`${name}Glow`);
      if (g) glows.set(name, g);
    };
    for (const d of SITES) if (d.id !== 'fuel' && d.id !== 'frame') take(camp, MODEL[d.id][0], MODEL[d.id][1], MODEL[d.id][2], MODEL[d.id][3]);
    take(camp, 'radarDish', 1.6, 0.3, 0xc8c0b8);
    take(camp, 'dock', 1.8, 0.35, 0x8a90a8); take(camp, 'plot', 1.7, 0.25, 0x6a4a3a); take(jump, 'pad', 8.4, 0.12, 0x7a809c);
    take(nodes, 'sprout', 0.2, 0.3, 0x7cc46a);
    for (const id of TOOLS) take(nodes, `n_${id}`, 0.7, 0.8, new THREE.Color(ITEMS[itemIndex(id)].color).getHex());
    const itemGeo = new Map<string, THREE.BufferGeometry>(), itemLit = new Map<string, THREE.BufferGeometry>();
    for (const d of ITEMS) {
      itemGeo.set(d.id, items(d.id) ?? block(0.3, 0.3, new THREE.Color(d.color).getHex()));
      const g = items(`${d.id}Glow`);
      if (g) itemLit.set(d.id, g);
    }

    const lit = () => bend(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: true }));
    this.body = keep(new Batch(bodies, 48, solid({ roughness: 0.7 }), true));
    this.glow = keep(new Batch(glows.size ? glows : new Map([['dock', block(1, 0.1, 0xffffff)]]), 40, lit()));
    const costs = SITES.map((d) => Object.values(d.cost as Record<string, number>).reduce((a, b) => a + b, 0)), total = costs.reduce((a, b) => a + b, 0);
    this.items = keep(new Batch(itemGeo, total, solid({ roughness: 0.6 }, 1.35)));
    this.itemGlow = keep(new Batch(itemLit.size ? itemLit : new Map([['scrap', block(0.1, 0.1, 0xffffff)]]), total, bend(new THREE.MeshBasicMaterial({ vertexColors: true }))));
    this.root.add(this.body.mesh, this.glow.mesh, this.items.mesh, this.itemGlow.mesh);

    // đặt theo điểm thấp nhất quanh chân, không để hở
    const seat = (x: number, z: number) => Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => meshHeight(map, x + a, z + b))) - 0.04;
    const glowOf = (name: string) => (this.glow.has(name) ? this.glow.add(name) : -1);
    const ghostParts: (THREE.BufferGeometry | null)[] = [];
    this.sites = SITES.map((d) => {
      const p = map.sites[d.id], [name, w, h] = MODEL[d.id], y = seat(p.x, p.z), yaw = (p.r * Math.PI) / 180;
      const real = d.id !== 'fuel' && d.id !== 'frame';
      let shape: THREE.BufferGeometry | null = null;
      if (d.id === 'frame') shape = jump('jsFrame') ?? frameBlock();
      else if (d.id === 'radar') shape = joined([bodies.get(name)!.clone(), bodies.get('radarDish')!.clone()]);
      else if (real) shape = bodies.get(name)!.clone();
      // khung to hơn model thật một chút để không chớp lúc dựng
      ghostParts.push(shape && shape.applyMatrix4(mat4(p.x, y, p.z, yaw, 1.01)));
      return { x: p.x, y, z: p.z, yaw, h: d.id === 'fuel' ? 2 : h || w, rad: d.id === 'fuel' ? p.rad + 1.3 : p.rad, body: real ? this.body.add(name) : -1, glow: real ? glowOf(name) : -1, done: false, open: false, rise: 0, wait: 0, ghost: 0,
        got: Array<number>(N_ITEMS).fill(0), shown: Array<number>(N_ITEMS).fill(0), pend: Array<number>(N_ITEMS).fill(0), first: 0, n: 0 };
    });
    this.ghost = keep(await Ghost.make(ghostParts));
    this.root.add(this.ghost.root);

    // món của từng công trình: xếp vòng quanh khung, cùng loại đứng cạnh nhau; góp rồi thì nằm ngay dưới chỗ đó
    SITES.forEach((d, i) => {
      const s = this.sites[i];
      s.first = this.slots.length;
      // công trình đòi nhiều món thì mỗi hình thay cho vài món (từ j0 tới j), không thì vòng này chồng khít lên nhau
      const costs = Object.entries(d.cost as Record<string, number>), sum = costs.reduce((q, [, n]) => q + n, 0), per = Math.max(1, sum / RING);
      const list = costs.flatMap(([id, n]) => {
        const m = Math.max(1, Math.round(n / per));
        return Array.from({ length: m }, (_, q) => ({ kind: ITEMS.findIndex((x) => x.id === id), j0: Math.floor((q * n) / m), j: Math.floor(((q + 1) * n) / m) - 1 }));
      });
      s.n = list.length;
      const r = s.rad + 0.55, y = clamp(s.h * 0.55, 1.1, 1.2) + 0.3;
      list.forEach((it, k) => {
        const id = ITEMS[it.kind].id;
        this.slots.push({ site: i, ...it, a: (k / list.length) * Math.PI * 2 + i, y, r, body: this.items.add(id), glow: this.litItem(id), gy: 0, fly: -1, from: new THREE.Vector3(), still: false });
      });
    });

    // vòng mảnh màu khung mờ dưới mỗi món còn thiếu
    const hoop = keep(new THREE.RingGeometry(0.27, 0.33, 20).rotateX(-Math.PI / 2));
    const hm = keep(bend(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.8, 1.5), transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })));
    this.hoops = keep(new THREE.InstancedMesh(hoop, hm, total));
    this.hoops.frustumCulled = false;
    this.root.add(this.hoops);

    this.dish = { body: this.body.add('radarDish'), glow: glowOf('radarDish') };
    this.dock = { body: this.body.add('dock'), glow: glowOf('dock') };
    this.body.place(this.dock.body, mat4(map.dock.x, seat(map.dock.x, map.dock.z), map.dock.z));
    if (this.dock.glow >= 0) this.glow.place(this.dock.glow, mat4(map.dock.x, seat(map.dock.x, map.dock.z), map.dock.z));
    const pad = map.sites.frame, padY = Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [2, 4].map((r) => meshHeight(map, map.pad.x + Math.sin(i * 0.785) * r, map.pad.z + Math.cos(i * 0.785) * r)))) - 0.04, padBody = this.body.add('pad');
    this.body.place(padBody, mat4(map.pad.x, padY, map.pad.z, (pad.r * Math.PI) / 180));
    this.slots.forEach((o) => {
      const st = this.sites[o.site], x = st.x + Math.cos(o.a) * o.r, z = st.z + Math.sin(o.a) * o.r;
      o.gy = Math.max(meshHeight(map, x, z), o.site === FRAME || o.site === FUEL ? padY + 0.12 : -99) + 0.03;
    });

    this.plots = map.plots.map((p) => {
      const y = seat(p.x, p.z), body = this.body.add('plot');
      const crop = this.body.add('sprout');
      return { body, glow: -1, crop, cropGlow: glows.size ? this.glow.add([...glows.keys()][0]) : -1, y };
    });
    this.lamps = Array.from({ length: LAMP.max }, () => ({ body: this.body.add('n_lamp'), glow: glowOf('n_lamp') }));
    this.hops = Array.from({ length: HOP.max }, () => ({ body: this.body.add('n_hop'), x: 0, y: 0, z: 0, t: 9 }));

    this.buildShip(map, jump, padY, keep);
    this.buildLights(map, keep);
    this.buildShield(keep);
    const geo = keep(new THREE.IcosahedronGeometry(1, 1));
    const pm = keep(bend(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false })));
    this.puffs = keep(new THREE.InstancedMesh(geo, pm, this.puff.length));
    this.puffs.frustumCulled = false; this.puffs.setColorAt(0, C.set(0xffffff));
    for (let i = 0; i < this.puff.length; i++) { this.puffs.setMatrixAt(i, mat4(0, -99, 0, 0, 0)); this.puff[i].t = 0; }
    this.root.add(this.puffs);
    // vòng oxy mờ dưới đất
    const ring = patchGrid(40, 1, (u, v) => [Math.cos(u * Math.PI * 2) * (0.82 + v * 0.18), Math.sin(u * Math.PI * 2) * (0.82 + v * 0.18)]);
    this.rings = new Drape(ring, 3, { opacity: 0.3, color: 0x7ff0ff, blending: THREE.AdditiveBlending });
    this.rings.height = (x, z) => meshHeight(map, x, z);
    for (let i = 0; i < 3; i++) this.rings.hide(i);
    this.own.push(() => { this.rings.mesh.geometry.dispose(); (this.rings.mesh.material as THREE.Material).dispose(); });
    this.root.add(this.rings.mesh);
    this.on = false; this.since = 99; this.synced = false;
    for (const g of [...bodies.values(), ...glows.values(), ...itemGeo.values(), ...itemLit.values()]) g.dispose();
    onProgress?.(1);
  }

  private litItem(id: string): number {
    if (!this.itemGlow.has(id)) return -1;
    const i = this.itemGlow.add(id);
    this.itemGlow.mesh.setColorAt(i, tone(id, C));
    return i;
  }

  private buildShip(map: MapData, jump: (n: string) => THREE.BufferGeometry | null, padY: number, keep: <T extends { dispose(): void }>(x: T) => T): void {
    const mat = keep(solid({ roughness: 0.55 }));
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material = mat, shadow = true) => {
      const o = new THREE.Mesh(keep(g), m);
      o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false; o.visible = false;
      this.ship.add(o);
      return o;
    };
    const basic = () => keep(bend(new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.ship.position.set(map.pad.x, padY, map.pad.z); this.ship.rotation.set(0, (map.sites.frame.r * Math.PI) / 180, 0);
    this.frame = mesh(jump('jsFrame') ?? frameBlock());
    const fallback = [() => block(1.6, 1.5, 0x8fd3ff, 5), () => block(2.2, 1.6, 0xd89050, 0.5), () => block(1.8, 1.6, 0x9a7fe0, 2.6)];
    this.parts = PARTS.map((n, i) => ({ o: mesh(jump(n) ?? fallback[i]()), t: DROP, on: false }));
    this.fuelBar = mesh(jump('jsFuelGlow') ?? block(0.28, 2.4, 0xffffff, 2).translate(0, 0, 1.5), basic(), false);
    // đèn nháy quanh đỉnh và ô cửa sáng khi sẵn sàng
    const dots = [0, 1, 2].map((i) => block(0.24, 0.24, 0xffffff, 5.2).translate(Math.sin(i * 2.1) * 1.55, 0, Math.cos(i * 2.1) * 1.55));
    this.blink = mesh(joined(dots), basic(), false);
    const door = block(1.1, 1.7, 0xffffff, 1.6).scale(1, 1, 0.12).translate(0, 0, 1.55);
    this.door = mesh(door, basic(), false);
    this.root.add(this.ship);
  }

  private buildLights(map: MapData, keep: <T extends { dispose(): void }>(x: T) => T): void {
    const src = (x: number, z: number, up: number, color: number, power: number, pool: number, on: () => boolean, back = 0, always = false): Lamp => {
      const d = Math.hypot(x, z) || 1, lx = x - (x / d) * back, lz = z - (z / d) * back; // lùi về phía ổ, không thì đèn nằm trong tường
      return { x: lx, z: lz, y: map.height(lx, lz) + up, d: Math.hypot(x, z), color, power, pool, on, always };
    };
    this.sources = [src(map.dock.x, map.dock.z, 0.9, 0xffc060, 8, 5, () => true)];
    const pod = map.props.find((p) => p.m === 'pod'), wreck = map.props.find((p) => p.m === 'wreck');
    if (pod) this.sources.push(src(pod.x, pod.z, 2, 0xffb45a, 24, 6.5, () => true, 3.6));
    if (wreck) this.sources.push(src(wreck.x, wreck.z, 2, 0xff7a30, 16, 0, () => true, 0, true));
    SITES.forEach((d, i) => {
      const l = LIGHT[d.id];
      if (l) this.sources.push(src(map.sites[d.id].x, map.sites[d.id].z, ...l, () => this.sites[i].done, { bench: 1.1, dome: 5.6, garden: 3.6, radar: 1.2 }[d.id as 'dome'] ?? 0));
    });
    for (let i = 0; i < LAMP.max; i++) this.sources.push(src(0, 0, 0.9, 0xffd257, 10, 4, () => i < this.laidLamps.length, 0, true));
    this.lights = Array.from({ length: 6 }, () => keep(new THREE.PointLight(0xffffff, 0, 16, 1.7)));
    this.root.add(...this.lights);
    this.slotSrc = Array(6).fill(null); this.slotK = Array(6).fill(0); this.near = [];
  }

  private buildShield(keep: <T extends { dispose(): void }>(x: T) => T): void {
    // tách rời từng mặt để lúc vỡ bay thành mảnh
    const src = new THREE.IcosahedronGeometry(1, 6), p = src.attributes.position, pos: number[] = [], mid: number[] = [];
    for (let i = 0; i < p.count; i += 3) {
      const c = [(p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3];
      if (c[1] < -0.02) continue;
      for (let k = 0; k < 3; k++) { pos.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); mid.push(...c); }
    }
    src.dispose();
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('mid', new THREE.Float32BufferAttribute(mid, 3));
    const mat = keep(bend(patch(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.su,
      vertexShader: `attribute vec3 mid; uniform float uBreak; varying vec3 vD, vN, vV;
void main(){ vD = normalize(position);
  vec3 s = mix(position, mid, uBreak * .8) + mid * uBreak * .25;
  vec3 transformed = vec3(s.x, s.y * .55, s.z) * ${CAMP_R.toFixed(1)};
  transformed.y -= uBreak * uBreak * 7.;
  #include <project_vertex>
  vN = normalize(normalMatrix * vec3(vD.x, vD.y / .55, vD.z)); vV = -mvPosition.xyz; }`,
      fragmentShader: `uniform float uT, uK, uHp, uBreak; uniform vec4 uHit[4]; varying vec3 vD, vN, vV;
float hex(vec2 p){ vec2 r = vec2(1., 1.732), h = r * .5, a = mod(p, r) - h, b = mod(p - h, r) - h, g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); return max(dot(g, normalize(r)), g.x); }
void main(){ vec2 q = normalize(vD.xz + 1e-5) * acos(clamp(vD.y, -1., 1.)) * 12.;
  float line = smoothstep(.43, .49, hex(q)), rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.), hit = 0.;
  for (int i = 0; i < 4; i++) { float age = uT - uHit[i].w; if (age > 0. && age < .9) { float d = distance(vD, uHit[i].xyz); hit = max(hit, (1. - age / .9) * smoothstep(.2, 0., d)); } }
  float weak = 1. - uHp;
  vec3 col = mix(vec3(.3, .75, 1.), vec3(1., .2, .16), smoothstep(.2, .85, weak));
  float a = (.002 + .012 * line + .09 * rim + .1 * weak * line * (.6 + .4 * sin(uT * 7.))) + hit * (.15 + .7 * line) + uBreak * (.2 + .6 * line);
  gl_FragColor = vec4(col + hit * .6, a * uK * (1. - uBreak * uBreak)); }`,
    }), 'homeShield', () => {})));
    this.shield = new THREE.Mesh(g, mat);
    this.shield.frustumCulled = false; this.shield.visible = false; this.shield.renderOrder = 3;
    this.shield.position.y = this.map!.height(0, 0);
    this.root.add(this.shield);
  }

  /** khiên bị cắn ở p (main biết chỗ thì gọi, không thì sync tự đoán) */
  bite(p: V3): void {
    const y = this.shield?.position.y ?? 0, h = this.su.uHit.value[this.hitAt++ % 4];
    V.set(p.x / CAMP_R, Math.max(0.04, (p.y - y) / (CAMP_R * 0.55)), p.z / CAMP_R).normalize();
    h.set(V.x, V.y, V.z, this.t);
    this.lastHit = this.t;
  }

  sync(s: CampState, first: boolean): void {
    const map = this.map;
    if (!map) return;
    const was = this.s;
    this.s = s;
    this.synced = true;
    SITES.forEach((d, i) => {
      const st = this.sites[i], done = !!s.sites[i].done;
      st.open = open(s, i);
      for (let k = 0; k < N_ITEMS; k++) {
        const got = s.sites[i].got[k] ?? 0;
        // món đang chờ put() bay tới; quá 0,3 giây không thấy thì đặt luôn
        if (first || got < st.got[k]) { st.shown[k] = got; st.pend[k] = 0; } else if (got > st.shown[k] && got !== st.got[k]) st.pend[k] = this.t + 0.3;
        st.got[k] = got;
      }
      if (done && !st.done && !first) { st.rise = 0; st.wait = FLY; } else if (done && first) { st.rise = RISE; st.wait = 0; }
      if (!done) st.rise = st.wait = 0;
      st.done = done;
      if (first) for (let k = st.first; k < st.first + st.n; k++) this.slots[k].fly = -1;
    });
    if (s.shield > 0) this.su.uHp.value = s.shield / 100;
    if (was && !first) {
      if (s.shield < was.shield && s.shield > 0 && this.t - this.lastHit > 0.3) {
        const a = this.rand() * Math.PI * 2;
        this.bite({ x: Math.cos(a) * CAMP_R, z: Math.sin(a) * CAMP_R, y: (this.shield?.position.y ?? 0) + 1 + this.rand() * 2 });
      }
      if (was.shield > 0 && s.shield <= 0) this.broke = 0.001;
    }
    if (s.shield > 0) this.broke = 0;
    this.laidLamps = s.laid.filter((l) => l.k === 'lamp').slice(0, LAMP.max);
    const base = this.sources.length - LAMP.max;
    this.lamps.forEach((o, i) => {
      const l = this.laidLamps[i];
      if (!l) { this.body.hide(o.body); if (o.glow >= 0) this.glow.hide(o.glow); return; }
      const y = map.height(l.x, l.z), src = this.sources[base + i], m = mat4(l.x, y, l.z, i * 2.3);
      this.body.place(o.body, m);
      if (o.glow >= 0) { this.glow.place(o.glow, m); }
      src.x = l.x; src.z = l.z; src.y = y + 0.9; src.d = 0;
    });
    const hops = s.laid.filter((l) => l.k === 'hop');
    this.hops.forEach((o, i) => {
      const l = hops[i];
      if (!l) { this.body.hide(o.body); o.t = 9; return; }
      o.x = l.x; o.z = l.z; o.y = map.height(l.x, l.z);
      this.body.place(o.body, mat4(o.x, o.y, o.z, i * 1.7));
    });
  }

  power(on: boolean, instant: boolean): void { this.on = on; this.since = instant ? 99 : 0; }

  docked(k: number, on: boolean): void {
    const p = this.parts[k - 1];
    if (!p || p.on === on) return;
    p.on = on; p.t = on && this.synced && this.t > 0.5 ? 0 : DROP;
    p.o.visible = on; p.o.position.y = p.t ? 0 : 4;
  }

  put(site: number, item: number, from: V3): void {
    const st = this.sites[site];
    if (!st) return;
    const cost = (SITES[site].cost as Record<string, number>)[ITEMS[item].id] ?? 0, j = st.shown[item];
    if (j >= cost) return;
    st.shown[item] = j + 1;
    if (st.shown[item] >= st.got[item]) st.pend[item] = 0;
    for (let k = st.first; k < st.first + st.n; k++) {
      const o = this.slots[k];
      if (o.kind === item && j >= o.j0 && j <= o.j) { o.from.set(from.x, from.y + 1.1, from.z); o.fly = 0; }
    }
  }

  bounce(p: V3): void {
    let best: (typeof this.hops)[number] | null = null, d = 2;
    for (const h of this.hops) { const q = Math.hypot(h.x - p.x, h.z - p.z); if (q < d) { d = q; best = h; } }
    if (best) best.t = 0;
  }

  private spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, color: number, gain = 1): void {
    const i = this.nextPuff, p = this.puff[i];
    this.nextPuff = (i + 1) % this.puff.length;
    p.p.set(x, y, z); p.v.set(vx, vy, vz); p.size = size; p.t = p.life = life;
    this.puffs.setColorAt(i, C.set(color).multiplyScalar(gain));
    this.puffs.instanceColor!.needsUpdate = true;
  }

  private burst(x: number, y: number, z: number, r: number): void {
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; this.spawn(x + Math.cos(a) * r, y + 0.2, z + Math.sin(a) * r, Math.cos(a) * 2.2, 0.5 + this.rand(), Math.sin(a) * 2.2, 0.16 + this.rand() * 0.14, 0.9, 0xd8c8b0); }
    for (let i = 0; i < 14; i++) this.spawn(x, y + 1, z, (this.rand() - 0.5) * 6, 2 + this.rand() * 4, (this.rand() - 0.5) * 6, 0.09, 0.6, 0x9ffff0, 2.5);
  }

  update(t: number, dt: number, _now: number, sky: Sky, me: V3): void {
    const map = this.map, s = this.s;
    if (!map || !this.ghost) return;
    this.t = t; U.t.value = t;
    this.since = Math.min(99, this.since + dt);
    const r = this.on ? this.since * WAVE : -9, night = sky.night;
    const lit = (d: number) => (this.on ? smooth(d, d + 3.5, r) : 0);
    POWER.wave.value.set(r, this.on ? 1 - smooth(16, 26, r) : 0);

    for (let i = 0; i < this.sites.length; i++) {
      const st = this.sites[i];
      for (let k = 0; k < N_ITEMS; k++) if (st.pend[k] && t > st.pend[k]) { st.shown[k] = st.got[k]; st.pend[k] = 0; }
      let k = st.done ? 1 : 0;
      if (st.done && st.rise < RISE) {
        if (st.wait > 0) { st.wait -= dt; k = 0; } else {
          if (st.rise === 0) this.burst(st.x, st.y, st.z, st.rad + 0.3);
          st.rise = Math.min(RISE, st.rise + dt); k = st.rise / RISE;
        }
      }
      st.ghost += ((st.open && !st.done ? 1 : st.done ? 1 - k : 0) - st.ghost) * Math.min(1, damp(10, dt));
      this.ghost.set(i, st.ghost < 0.01 ? 0 : st.ghost);
      if (i === FRAME) this.animShip(t, dt, st, k);
      if (st.body < 0) continue;
      const dish = SITES[i].id === 'radar' ? this.dish : null;
      if (!st.done || k <= 0) {
        for (const p of [st, dish]) if (p) { this.body.hide(p.body); if (p.glow >= 0) this.glow.hide(p.glow); }
        continue;
      }
      // lớn dần từ đất, vượt đà một chút
      const grow = k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2, wide = 0.6 + 0.4 * smooth(0, 0.6, k);
      const on = lit(Math.hypot(st.x, st.z)), flash = k < 1 ? (1 - k) * 3 : 0, g = on * (0.45 + 0.55 * night);
      C.setRGB(0.05 + g * 2.4 + flash, 0.07 + g * 1.35 + flash, 0.16 + g * 0.3 + flash);
      const put = (p: { body: number; glow: number }, yaw: number) => {
        const m = mat4(st.x, st.y, st.z, yaw, wide, Math.max(0.02, grow), wide);
        this.body.place(p.body, m);
        if (p.glow >= 0) { this.glow.place(p.glow, m); this.glow.mesh.setColorAt(p.glow, C); }
      };
      put(st, st.yaw);
      if (dish) {
        if (this.on && r > 12) this.radarYaw += dt * 0.7; // mất điện thì đứng lại tại chỗ
        put(dish, st.yaw + this.radarYaw);
      }
    }

    (this.itemGlow.mesh.material as THREE.MeshBasicMaterial).color.setScalar(shine(night));
    let hoops = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const o = this.slots[i], st = this.sites[o.site], placed = o.j < st.shown[o.kind];
      if (o.fly >= 0) o.fly += dt / FLY;
      if (o.fly >= 1) { o.fly = -1; o.still = false; const q = this.ringAt(st, o, 0.25); this.spawn(q.x, q.y, q.z, 0, 0.6, 0, 0.16, 0.4, 0x9fe8ff, 1.6); }
      const flying = o.fly >= 0;
      const show = flying || (!st.done && st.open && st.ghost > 0.02);
      const lack = show && !placed && !flying;
      if (lack) this.hoops.setMatrixAt(hoops++, mat4(st.x + Math.cos(o.a) * o.r, o.gy, st.z + Math.sin(o.a) * o.r));
      if (!show) { this.items.hide(o.body); if (o.glow >= 0) this.itemGlow.hide(o.glow); o.still = false; continue; }
      if (placed && !flying) {
        if (o.still) continue;
        o.still = true;
      } else o.still = false;
      let x: number, y: number, z: number, s2 = 1.5, yaw = o.a * 3;
      if (flying) {
        const q = this.ringAt(st, o, 0.25), k = o.fly;
        x = o.from.x + (q.x - o.from.x) * k; y = o.from.y + (q.y - o.from.y) * k + Math.sin(k * Math.PI) * 2; z = o.from.z + (q.z - o.from.z) * k; yaw += k * 8;
      } else if (placed) {
        const q = this.ringAt(st, o, 0.25);
        x = q.x; y = q.y; z = q.z; s2 = 1.35;
      } else {
        // đứng yên một chỗ, xoay chậm tại chỗ trên vòng của nó
        x = st.x + Math.cos(o.a) * o.r; z = st.z + Math.sin(o.a) * o.r; y = st.y + o.y + Math.sin(t * 1.8 + o.a * 5) * 0.12; yaw = t * 0.5 + o.a; s2 = 1.7;
      }
      const m = mat4(x, y, z, yaw, s2);
      this.items.place(o.body, m);
      if (o.glow >= 0) this.itemGlow.place(o.glow, m);
    }
    this.hoops.count = hoops; this.hoops.instanceMatrix.needsUpdate = true;
    this.ghost.update();

    this.animPlots(t, dt, s, night);
    for (let i = 0; i < this.laidLamps.length; i++) if (this.lamps[i].glow >= 0) this.glow.mesh.setColorAt(this.lamps[i].glow, tone('lamp', C).multiplyScalar(shine(night)));
    for (const h of this.hops) if (h.t < 0.6) {
      h.t += dt;
      const k = h.t < 0.6 ? Math.sin(h.t * 22) * Math.exp(-h.t * 6) : 0;
      this.body.mesh.setMatrixAt(h.body, mat4(h.x, h.y, h.z, 0, 1 + 0.5 * k, 1 - 0.65 * k, 1 + 0.5 * k));
    }
    // ổ cắm: thở xanh khi chờ, ấm khi có điện
    if (this.dock.glow >= 0) {
      const k = lit(0), w = 0.1 * Math.sin(t * 2.2);
      this.glow.mesh.setColorAt(this.dock.glow, C.setRGB(0.25 + k * 2.6 + w, 0.3 + k * 1.6 + w, 0.55 + k * 0.2));
    }
    this.animShield(dt, s);
    this.animPumps(t, dt);
    this.animLights(t, dt, night, me, lit);
    this.animPuffs(dt);
  }

  private ringAt(st: Site, o: Item, out: number): THREE.Vector3 {
    const x = st.x + Math.cos(o.a) * (st.rad + out), z = st.z + Math.sin(o.a) * (st.rad + out);
    return V.set(x, meshHeight(this.map!, x, z) + (o.site === FRAME || o.site === FUEL ? 0.12 : 0.02), z);
  }

  private animShip(t: number, dt: number, st: Site, k: number): void {
    const s = this.s, frame = this.frame!, map = this.map!;
    frame.visible = st.done && k > 0;
    frame.scale.y = k >= 1 ? 1 : Math.max(0.02, smooth(0, 1, k));
    for (const p of this.parts) {
      if (p.t >= DROP) { p.o.position.y = 0; continue; }
      p.t += dt;
      const u = Math.min(1, p.t / DROP);
      p.o.position.y = 4 * (1 - u * u);
      if (u >= 1) this.burst(map.pad.x, this.ship.position.y + 0.3, map.pad.z, 1.6);
    }
    if (!s) return;
    const cost = SITES[FUEL].cost as Record<string, number>, need = Object.values(cost).reduce((a, b) => a + b, 0);
    const fuel = this.sites[FUEL].done ? 1 : this.sites[FUEL].shown.reduce((a, b) => a + b, 0) / need;
    this.fuelBar!.visible = frame.visible && k >= 1 && fuel > 0;
    // vạch mọc từ chân lên
    this.fuelBar!.scale.y = fuel; this.fuelBar!.position.y = 2 * (1 - fuel);
    (this.fuelBar!.material as THREE.MeshBasicMaterial).color.setRGB(0.5, 2.4, 2.2);
    const warm = s.launch === 1 ? 1 - s.left / LAUNCH.warm : 0, ready = s.launch === 2;
    this.blink!.visible = st.done;
    const hz = s.launch === 1 ? 2 + warm * 10 : 0.6, on = ready ? 1 : +(Math.sin(t * hz * Math.PI) > 0);
    (this.blink!.material as THREE.MeshBasicMaterial).color.setRGB(ready ? 0.6 : 0.2 + on * 3, ready ? 2.8 : 0.1 + on * 0.6, ready ? 1 : 0.1);
    this.door!.visible = st.done && ready;
    (this.door!.material as THREE.MeshBasicMaterial).color.setRGB(2.6, 2.2, 1.4);
    const shake = s.launch === 1 ? 0.01 + 0.04 * warm : ready ? 0.006 : 0;
    if (s.launch < 3) { this.ship.position.x = map.pad.x + Math.sin(t * 47) * shake; this.ship.position.z = map.pad.z + Math.cos(t * 53) * shake; }
    if (s.launch === 1 || ready) {
      for (let i = 0; i < 2; i++) if (this.rand() < dt * (8 + 30 * warm)) {
        const a = this.rand() * Math.PI * 2;
        this.spawn(map.pad.x + Math.cos(a) * 1.2, this.ship.position.y + 0.4, map.pad.z + Math.sin(a) * 1.2, Math.cos(a) * 2.5, 0.6, Math.sin(a) * 2.5, 0.26, 1.2, 0xe8eef8);
      }
    }
  }

  private animPlots(t: number, dt: number, s: CampState | null, night: number): void {
    const map = this.map!, shown = this.sites[GARDEN].done;
    for (let i = 0; i < this.plots.length; i++) {
      const o = this.plots[i], p = map.plots[i], plot = s?.plots[i];
      if (o.cropGlow >= 0) this.glow.hide(o.cropGlow);
      if (!shown) { this.body.hide(o.body); this.body.hide(o.crop); continue; }
      this.body.place(o.body, mat4(p.x, o.y, p.z));
      if (!plot || plot.k < 0) { this.body.hide(o.crop); continue; }
      const g = plot.g, id = ITEMS[plot.k].id, young = g < 0.35, name = young || !this.body.has(`n_${id}`) ? 'sprout' : `n_${id}`, ripe = g >= 1;
      this.body.shape(o.crop, name);
      const size = young ? 1 + g * 4 : 0.45 + 0.65 * g, sway = ripe ? Math.sin(t * 2.6 + i) * 0.09 : 0;
      const m = mat4(p.x, o.y + 0.22, p.z, i, size, size, size, sway, sway * 0.6);
      this.body.place(o.crop, m);
      if (o.cropGlow >= 0 && this.glow.has(name)) { this.glow.shape(o.cropGlow, name); this.glow.place(o.cropGlow, m); this.glow.mesh.setColorAt(o.cropGlow, tone(id, C).multiplyScalar(shine(night))); }
      if (ripe && twinkle(dt, this.rand())) this.spawn(p.x + (this.rand() - 0.5), o.y + 0.5 + this.rand() * 0.6, p.z + (this.rand() - 0.5), 0, 0.3, 0, 0.05, 0.7, 0xfff0a0, 3);
    }
  }

  private animShield(dt: number, s: CampState | null): void {
    const mesh = this.shield!, up = !!s && s.shield > 0 && this.sites[SHIELD_AT].done;
    if (this.broke > 0) this.broke = Math.min(1, this.broke + dt / 0.9);
    const breaking = this.broke > 0 && this.broke < 1;
    this.su.uK.value += ((up || breaking ? 1 : 0) - this.su.uK.value) * Math.min(1, damp(6, dt));
    this.su.uBreak.value = breaking ? this.broke : 0;
    mesh.visible = up || breaking;
  }

  private animPumps(t: number, dt: number): void {
    let top = 0;
    for (let i = 0; i < 3; i++) {
      const st = this.sites[PUMP1 + i];
      if (!st.done) { this.rings.hide(i); continue; }
      top = i + 1;
      this.rings.place(i, st.x, st.y, st.z, t * 0.2, PUMP_R, PUMP_R);
      if (this.rand() < dt * 5) this.spawn(st.x + (this.rand() - 0.5) * 0.7, st.y + 1.6, st.z + (this.rand() - 0.5) * 0.7, 0, 0.8, 0, 0.05 + this.rand() * 0.07, 1.6, 0xbff8ff, 1.4);
    }
    this.rings.show(top);
  }

  /** 6 đèn cố định cho nguồn gần nhất: tắt dần rồi mới đổi chỗ */
  private animLights(t: number, dt: number, night: number, me: V3, lit: (d: number) => number): void {
    const near = this.near;
    near.length = 0;
    for (const l of this.sources) {
      if (!l.on() || (!l.always && lit(l.d) <= 0)) continue;
      const d = (l.x - me.x) ** 2 + (l.z - me.z) ** 2;
      let i = near.length;
      while (i > 0 && (near[i - 1].x - me.x) ** 2 + (near[i - 1].z - me.z) ** 2 > d) { near[i] = near[i - 1]; i--; }
      near[i] = l;
    }
    if (near.length > 6) near.length = 6;
    for (let i = 0; i < 6; i++) {
      let src = this.slotSrc[i];
      const stay = src && near.includes(src);
      this.slotK[i] = clamp(this.slotK[i] + (stay ? dt : -dt) * 4, 0, 1);
      if (!stay && this.slotK[i] === 0) { src = null; for (const l of near) if (!this.slotSrc.includes(l)) { src = l; break; } this.slotSrc[i] = src; }
      const light = this.lights[i], pool = POWER.pools.value[i];
      if (!src) { light.intensity = 0; pool.w = 0; continue; }
      const flicker = src.color === 0xff7a30 ? 0.6 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3) : 1;
      const k = this.slotK[i] * (src.always ? flicker : lit(src.d));
      light.color.set(src.color); light.position.set(src.x, src.y, src.z);
      light.intensity = src.power * k * (0.15 + night);
      pool.set(src.x, src.z, src.pool || 1, src.pool ? k * (0.04 + 0.38 * night) : 0);
    }
  }

  private animPuffs(dt: number): void {
    let live = false;
    for (let i = 0; i < this.puff.length; i++) {
      const p = this.puff[i];
      if (p.t <= 0) continue;
      p.t -= dt;
      p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 1.4);
      const k = 1 - p.t / p.life, size = p.t > 0 ? p.size * (0.5 + k) * (1 - k * k * k) : 0;
      this.puffs.setMatrixAt(i, mat4(p.p.x, p.p.y, p.p.z, 0, size));
      this.puffs.instanceMatrix.needsUpdate = true;
      live = true;
    }
    this.puffs.visible = live;
  }

  dispose(): void {
    for (const f of this.own) f();
    this.own = []; this.sites = []; this.slots = []; this.plots = []; this.lamps = []; this.hops = []; this.laidLamps = []; this.sources = []; this.lights = [];
    this.ghost = null; this.s = null; this.map = null; this.broke = 0; this.radarYaw = 0;
    POWER.wave.value.set(-9, 0);
    for (const p of POWER.pools.value) p.w = 0;
    this.ship.clear(); this.root.clear();
  }
}

function joined(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(geos)!;
  for (const x of geos) x.dispose();
  return g;
}
/** khung thay thế khi chưa có jumpship.glb: ba chân và hai vành */
function frameBlock(): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) out.push(block(0.55, 6, 0x9aa0b8).translate(Math.sin(i * 2.1 + 1) * 2.1, 0, Math.cos(i * 2.1 + 1) * 2.1));
  for (const y of [2.2, 5]) for (let i = 0; i < 12; i++) out.push(block(0.5, 0.25, 0xc0c6da, y).translate(Math.sin((i / 12) * Math.PI * 2) * 1.8, 0, Math.cos((i / 12) * Math.PI * 2) * 1.8));
  return joined(out);
}
