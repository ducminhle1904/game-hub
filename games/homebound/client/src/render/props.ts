// Mạch tài nguyên, đá chắn, kho giấu, đồ rơi, vũng nhựa. Mạch trong một BatchedMesh: xa đổi bản ~far, hết đổi ~dry, khuất thì bỏ.
import * as THREE from 'three';
import { rng, smooth } from '@hub/core/math.ts';
import { ITEMS, NODES } from '../../../shared/data.ts';
import type { MapData } from '../../../shared/map.ts';
import type { CampState, V2, V3 } from '../../../shared/types.ts';
import type { PropsApi, Sky } from '../contracts.ts';
import { bend } from './bend.ts';
import { Drape, patchGrid } from './drape.ts';
import { Batch, library, mat4, shine, tone } from './ghost.ts';
import { block, Culler, patch, solid, U, type CullItem } from './materials.ts';
import { meshHeight } from './terrain.ts';

const DROPS = 40, POOLS = 8, SHARDS = 72;
/** khối thay thế [rộng, cao] */
const SIZE: Record<string, [number, number]> = { scrap: [1, 0.8], ore: [1.1, 0.8], fiber: [0.8, 1], crystal: [0.9, 1.4], hop: [0.6, 0.7], lamp: [0.5, 0.6], boom: [0.6, 0.6], berry: [0.9, 0.8] };
/** y: chân; r, h: cỡ để rọi viền; item, glow: chỗ trong hai batch */
interface Node { x: number; y: number; z: number; yaw: number; s: number; k: string; units: number; left: number; body: number; glow: number; shake: number; cull: CullItem | null; shape: string }
const C = new THREE.Color();

export class Props implements PropsApi {
  readonly root = new THREE.Group();
  private own: (() => void)[] = [];
  private map: MapData | null = null;
  private s: CampState | null = null;
  private body!: Batch; private glow!: Batch; private items!: Batch; private itemGlow!: Batch;
  private nodes: Node[] = [];
  private rocks: number[] = []; private broken = 0;
  private chests: { base: number; lid: number; y: number; open: number; want: number }[] = [];
  private drops: { body: number; glow: number; x: number; y: number; z: number; on: boolean }[] = [];
  private beams!: THREE.InstancedMesh;
  private pools!: Drape; private boil!: THREE.InstancedMesh;
  private shards!: THREE.InstancedMesh;
  private readonly shard = Array.from({ length: SHARDS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, size: 0.3, floor: 0 }));
  private nextShard = 0;
  private outline!: THREE.Mesh;
  /** hình giữ lại cho viền sáng */ private shapes = new Map<string, THREE.BufferGeometry>();
  private aim: { x: number; z: number } | null = null;
  private rand = rng(23);

  async build(map: MapData, onProgress?: (k: number) => void): Promise<void> {
    this.dispose();
    this.map = map;
    const keep = <T extends { dispose(): void }>(x: T) => { this.own.push(() => x.dispose()); return x; };
    const [lib, items] = await Promise.all(['nodes', 'items'].map(library));
    onProgress?.(0.6);
    const bodies = new Map<string, THREE.BufferGeometry>(), glows = new Map<string, THREE.BufferGeometry>();
    const color = (id: string) => new THREE.Color(ITEMS.find((i) => i.id === id)!.color).getHex();
    for (const k of NODES) {
      const id = `n_${k.id}`, [w, h] = SIZE[k.id];
      bodies.set(id, lib(id) ?? block(w, h, color(k.id)));
      for (const suffix of ['~far', '~dry']) { const g = lib(id + suffix); if (g) bodies.set(id + suffix, g); }
      for (const suffix of ['', '~far']) { const g = lib(`${id}Glow${suffix}`); if (g) glows.set(id + suffix, g); }
    }
    bodies.set('boulder', lib('boulder') ?? block(3.5, 3.4, 0x6a69a2));
    const chest = lib('chest') ?? block(1, 0.8, 0xb07840);
    const [base, lid, hinge] = splitLid(chest);
    bodies.set('chest', base); bodies.set('lid', lid);
    const itemGeo = new Map<string, THREE.BufferGeometry>(), itemLit = new Map<string, THREE.BufferGeometry>();
    for (const d of ITEMS) {
      itemGeo.set(d.id, items(d.id) ?? block(0.3, 0.3, color(d.id)));
      const g = items(`${d.id}Glow`);
      if (g) itemLit.set(d.id, g);
    }
    const lit = () => bend(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const spare = () => new Map([['x', block(0.1, 0.1, 0xffffff)]]);
    this.body = keep(new Batch(bodies, map.nodes.length + map.rocks.length + map.caches.length * 2, solid({ roughness: 0.75 }), true));
    this.glow = keep(new Batch(glows.size ? glows : spare(), map.nodes.length, lit()));
    this.items = keep(new Batch(itemGeo, DROPS, solid({ roughness: 0.6 }, 1.35)));
    this.itemGlow = keep(new Batch(itemLit.size ? itemLit : spare(), DROPS, lit()));
    this.root.add(this.body.mesh, this.glow.mesh, this.items.mesh, this.itemGlow.mesh);
    const seat = (x: number, z: number, d = 0.5) => Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => meshHeight(map, x + a * d, z + b * d))) - 0.03;

    const culler = new Culler();
    culler.attach(this.body.mesh); culler.attach(this.glow.mesh);
    this.nodes = map.nodes.map((n) => {
      const def = NODES.find((k) => k.id === n.k)!, name = `n_${n.k}`, y = seat(n.x, n.z), yaw = (n.r * Math.PI) / 180;
      const body = this.body.add(name), glow = this.glow.has(name) ? this.glow.add(name) : -1;
      const m = mat4(n.x, y, n.z, yaw, n.s);
      this.body.place(body, m);
      const parts = [{ mesh: this.body.mesh, id: body, near: this.body.id(name), far: this.body.id(this.body.has(`${name}~far`) ? `${name}~far` : name) }];
      if (glow >= 0) { this.glow.place(glow, m);
        this.glow.mesh.setColorAt(glow, tone(n.k, C));
        parts.push({ mesh: this.glow.mesh, id: glow, near: this.glow.id(name), far: this.glow.id(this.glow.has(`${name}~far`) ? `${name}~far` : name) }); }
      const cull: CullItem = { x: n.x, y: y + 0.6, z: n.z, rad: 1.2 * n.s, hide: 999, lod: 24, parts };
      culler.add(cull);
      return { x: n.x, y, z: n.z, yaw, s: n.s, k: n.k, units: def.units, left: def.units, body, glow, shake: 0, cull, shape: name };
    });
    this.rocks = map.rocks.map((r, i) => {
      const id = this.body.add('boulder');
      this.body.place(id, mat4(r.x, seat(r.x, r.z, 1.2) - 0.1, r.z, i * 2.2, r.r / 1.75));
      return id;
    });
    this.broken = 0;
    this.hinge = hinge;
    this.chests = map.caches.map((c, i) => {
      const o = { base: this.body.add('chest'), lid: this.body.add('lid'), y: seat(c.x, c.z), open: 0, want: 0 };
      this.body.place(o.base, mat4(c.x, o.y, c.z, i * 2));
      this.body.place(o.lid, mat4(c.x, o.y, c.z, i * 2));
      return o;
    });
    this.drops = Array.from({ length: DROPS }, () => ({ body: this.items.add('scrap'), glow: this.itemGlow.add(itemLit.size ? [...itemLit.keys()][0] : 'x'), x: 0, y: 0, z: 0, on: false }));

    // vệt sáng dọc để thấy đồ rơi từ xa
    const beam = keep(new THREE.CylinderGeometry(0.05, 0.12, 3.2, 6, 1, true).translate(0, 1.6, 0));
    const fade = new Float32Array(beam.attributes.position.count * 3);
    for (let i = 0; i < beam.attributes.position.count; i++) fade.fill(beam.attributes.position.getY(i) < 1 ? 1 : 0, i * 3, i * 3 + 3);
    beam.setAttribute('color', new THREE.BufferAttribute(fade, 3));
    const add = () => bend(new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
      const m = keep(new THREE.InstancedMesh(geo, keep(mat), n));
      m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set(0xffffff));
      this.root.add(m);
      return m;
    };
    const bm = add(); bm.vertexColors = true; bm.opacity = 0.75;
    this.beams = inst(beam, bm, DROPS);
    const shardGeo = keep(new THREE.DodecahedronGeometry(1, 0));
    this.shards = inst(shardGeo, bend(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true })), SHARDS);
    for (const p of this.shard) p.t = 0;

    // vũng nhựa: đĩa loang ôm đất, bọt sôi
    this.pools = new Drape(patchGrid(20, 3, (u, v) => [Math.cos(u * Math.PI * 2) * v * (1 + 0.12 * Math.sin(u * 31)), Math.sin(u * Math.PI * 2) * v * (1 + 0.12 * Math.sin(u * 19))]), POOLS, { opacity: 0.75, color: 0x8a3fd0 });
    this.pools.height = (x, z) => meshHeight(map, x, z);
    for (let i = 0; i < POOLS; i++) this.pools.hide(i);
    this.own.push(() => { this.pools.mesh.geometry.dispose(); (this.pools.mesh.material as THREE.Material).dispose(); });
    this.root.add(this.pools.mesh);
    const bubble = keep(new THREE.IcosahedronGeometry(1, 1));
    this.boil = inst(bubble, bend(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.8, 2.2), transparent: true, opacity: 0.8 })), POOLS * 6);

    // viền sáng: vỏ phồng theo pháp tuyến đã làm mượt, chỉ vẽ mặt sau
    for (const [name, g] of bodies) if (!name.includes('~far') && name !== 'lid') this.shapes.set(name, keep(smoothed(g)));
    const om = keep(bend(patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 1.1), side: THREE.BackSide }), 'homeOutline', (s) => {
      s.vertexShader = `attribute vec3 smoothN;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += smoothN * .055;')}`;
    })));
    this.outline = new THREE.Mesh(this.shapes.get('boulder'), om);
    this.outline.visible = false; this.outline.frustumCulled = false; this.outline.matrixAutoUpdate = false;
    this.root.add(this.outline);
    for (const g of [...bodies.values(), ...glows.values(), ...itemGeo.values(), ...itemLit.values()]) g.dispose();
    onProgress?.(1);
  }
  private hinge = new THREE.Vector3();

  sync(s: CampState, first: boolean): void {
    const map = this.map;
    if (!map) return;
    this.s = s;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i], left = +(s.nodes[i] ?? n.units);
      if (left === n.left && !first) continue;
      if (left < n.left && !first) { n.shake = 0.35; this.burst(n.x, n.y + 0.5, n.z, ITEMS.find((d) => d.id === n.k)!.color, 7, 0.07, 3); }
      n.left = left;
      this.shapeNode(n);
    }
    for (let i = 0; i < this.rocks.length; i++) {
      if (!(s.rocks & (1 << i))) { if (this.broken & (1 << i)) this.body.mesh.setVisibleAt(this.rocks[i], true); continue; }
      if (this.broken & (1 << i)) continue;
      this.body.hide(this.rocks[i]);
      const r = map.rocks[i];
      if (!first) this.burst(r.x, map.height(r.x, r.z) + 1.6, r.z, '#6a69a2', 34, 0.28, 5);
    }
    this.broken = s.rocks;
    this.chests.forEach((c, i) => {
      c.want = s.caches & (1 << i) ? 1 : 0;
      if (first) { c.open = c.want; this.placeLid(i); }
      else if (c.want && !c.open) this.burst(map.caches[i].x, c.y + 0.8, map.caches[i].z, '#ffd257', 14, 0.07, 3.5);
    });
    let n = 0;
    for (const d of s.drops) {
      if (n >= DROPS) break;
      const o = this.drops[n], id = ITEMS[d.k].id;
      o.x = d.x; o.z = d.z; o.y = map.height(d.x, d.z); o.on = true;
      this.items.shape(o.body, id);
      if (this.itemGlow.has(id)) { this.itemGlow.shape(o.glow, id); this.itemGlow.mesh.setColorAt(o.glow, tone(id, C)); }
      this.beams.setColorAt(n++, C.set(ITEMS[d.k].color).multiplyScalar(1.4));
    }
    for (let i = n; i < DROPS; i++) { const o = this.drops[i]; o.on = false; this.items.hide(o.body); this.itemGlow.hide(o.glow); }
    this.beams.count = n; this.beams.instanceColor!.needsUpdate = true;
    for (let i = 0; i < n; i++) { const o = this.drops[i]; this.beams.setMatrixAt(i, mat4(o.x, o.y, o.z)); }
    this.beams.instanceMatrix.needsUpdate = true;
  }

  /** hình theo số lần còn lại: hết thì ~dry, không có ~dry thì biến mất */
  private shapeNode(n: Node): void {
    const name = `n_${n.k}`, dry = n.left <= 0, far = !dry && this.body.has(`${name}~far`);
    n.shape = dry ? `${name}~dry` : name;
    const [body, glow] = n.cull!.parts;
    if (dry && this.body.has(n.shape)) body.near = body.far = this.body.id(n.shape);
    else { body.near = this.body.id(name); body.far = this.body.id(far ? `${name}~far` : name); }
    this.body.mesh.setGeometryIdAt(n.body, body.near);
    // lưới đổi bản do Culler giữ: ghi lại đúng bản đang cần ngay lần sau qua khoảng cách
    n.cull!.lod = dry ? 1e9 : 24;
    if (glow) this.glow.mesh.setMatrixAt(n.glow, this.nodeMatrix(n, dry ? 0 : 1));
    this.body.mesh.setMatrixAt(n.body, this.nodeMatrix(n, dry && !this.body.has(n.shape) ? 0 : 1));
  }
  /** còn ít thì nhỏ lại */
  private nodeMatrix(n: Node, on: number, shake = 0): THREE.Matrix4 {
    const k = n.left <= 0 ? 1 : 0.68 + 0.32 * (n.left / n.units), s = n.s * k * on;
    return mat4(n.x, n.y - shake * 0.25, n.z, n.yaw, s, s, s, Math.sin(shake * 70) * shake * 0.45, Math.cos(shake * 55) * shake * 0.3);
  }

  dig(at: V2): void {
    let best: Node | null = null, d = 2.5;
    for (const n of this.nodes) { const q = Math.hypot(n.x - at.x, n.z - at.z); if (q < d) { d = q; best = n; } }
    if (!best) return;
    best.shake = 0.35;
    this.burst(best.x, best.y + 1.05 * best.s, best.z, ITEMS.find((i) => i.id === best!.k)!.color, 9, 0.11, 3);
  }

  focus(at: V3 | null): void { this.aim = at; }

  private outlineAt(): void {
    const o = this.outline, at = this.aim, map = this.map!;
    o.visible = false;
    if (!at) return;
    let best = 2.2, node: Node | null = null, rock = -1, chest = -1;
    for (const n of this.nodes) { const q = Math.hypot(n.x - at.x, n.z - at.z); if (q < best && n.left > 0) { best = q; node = n; } }
    for (let i = 0; i < map.rocks.length; i++) { const q = Math.hypot(map.rocks[i].x - at.x, map.rocks[i].z - at.z) - 1; if (q < best && !(this.broken & (1 << i))) { best = q; rock = i; node = null; } }
    for (let i = 0; i < map.caches.length; i++) { const q = Math.hypot(map.caches[i].x - at.x, map.caches[i].z - at.z); if (q < best) { best = q; chest = i; rock = -1; node = null; } }
    let name: string, id: number;
    if (node) { name = node.shape; id = node.body; } else if (rock >= 0) { name = 'boulder'; id = this.rocks[rock]; } else if (chest >= 0) { name = 'chest'; id = this.chests[chest].base; } else return;
    const g = this.shapes.get(name);
    if (!g) return;
    o.geometry = g; this.body.mesh.getMatrixAt(id, o.matrix); o.matrixWorldNeedsUpdate = true; o.visible = true;
  }

  private burst(x: number, y: number, z: number, color: string, count: number, size: number, speed: number): void {
    const floor = this.map!.height(x, z);
    for (let i = 0; i < count; i++) {
      const k = this.nextShard, p = this.shard[k], a = this.rand() * Math.PI * 2;
      this.nextShard = (k + 1) % SHARDS;
      p.p.set(x + Math.cos(a) * size * 2, y + (this.rand() - 0.5) * size * 4, z + Math.sin(a) * size * 2);
      p.v.set(Math.cos(a) * speed * this.rand(), speed * (0.4 + this.rand() * 0.7), Math.sin(a) * speed * this.rand());
      p.size = size * (0.6 + this.rand() * 0.8); p.t = 0.8 + this.rand() * 0.6; p.floor = floor;
      this.shards.setColorAt(k, C.set(color));
    }
    this.shards.instanceColor!.needsUpdate = true;
    this.shards.count = SHARDS;
  }

  private placeLid(i: number): void {
    const c = this.chests[i], at = this.map!.caches[i], a = 1.15 * (1 - smooth(0, 1, c.open)) - 0.2 * smooth(0, 1, c.open), h = this.hinge;
    const m = mat4(at.x, c.y, at.z, i * 2);
    this.body.mesh.setMatrixAt(c.lid, m.multiply(T.makeTranslation(h.x, h.y, h.z)).multiply(R.makeRotationX(a)).multiply(T.makeTranslation(-h.x, -h.y, -h.z)));
  }

  update(t: number, dt: number, _now: number, sky: Sky): void {
    const map = this.map, s = this.s;
    if (!map) return;
    U.t.value = t;
    const night = sky.night;
    // tinh thể, củ đèn, hạt nổ: đêm mới bật rõ
    (this.glow.mesh.material as THREE.MeshBasicMaterial).color.setScalar(shine(night) * (1 + 0.08 * night * Math.sin(t * 1.7)));
    (this.itemGlow.mesh.material as THREE.MeshBasicMaterial).color.setScalar(shine(night));
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.shake <= 0) continue;
      n.shake = Math.max(0, n.shake - dt);
      const gone = n.left <= 0 && !this.body.has(n.shape) ? 0 : 1, m = this.nodeMatrix(n, gone, n.shake);
      this.body.mesh.setMatrixAt(n.body, m);
      if (n.glow >= 0) this.glow.mesh.setMatrixAt(n.glow, n.left > 0 ? m : ZERO);
    }
    for (let i = 0; i < this.chests.length; i++) {
      const c = this.chests[i];
      if (c.open === c.want) continue;
      c.open = c.want > c.open ? Math.min(c.want, c.open + dt * 2) : c.want;
      this.placeLid(i);
    }
    for (let i = 0; i < this.drops.length; i++) {
      const o = this.drops[i];
      if (!o.on) continue;
      const m = mat4(o.x, o.y + 0.25 + Math.sin(t * 2.4 + i) * 0.07, o.z, t * 1.4 + i, 1.5);
      this.items.place(o.body, m);
      const id = s?.drops[i];
      if (id && this.itemGlow.has(ITEMS[id.k].id)) this.itemGlow.place(o.glow, m); else this.itemGlow.hide(o.glow);
    }

    let pools = 0, bubbles = 0;
    if (s) for (const l of s.laid) {
      if (l.k !== 'pool' || pools >= POOLS) continue;
      const size = 1.6 * smooth(0, 0.6, l.until - _now);
      this.pools.place(pools++, l.x, map.height(l.x, l.z), l.z, l.id, size, size);
      for (let i = 0; i < 6; i++) {
        const u = (t * (0.9 + i * 0.13) + i * 0.37 + l.id) % 1, a = i * 2.4 + Math.floor(t * (0.9 + i * 0.13) + i * 0.37) * 1.7, r = size * (0.2 + 0.11 * i);
        const x = l.x + Math.cos(a) * r, z = l.z + Math.sin(a) * r;
        this.boil.setMatrixAt(bubbles++, mat4(x, meshHeight(map, x, z) + 0.05 + u * 0.12, z, 0, u < 0.9 ? 0.04 + u * 0.14 : 0));
      }
    }
    for (let i = pools; i < POOLS; i++) this.pools.hide(i);
    this.pools.show(pools);
    this.boil.count = bubbles; this.boil.instanceMatrix.needsUpdate = true;

    // không còn mảnh nào thì khỏi tính
    if (this.shards.count) {
      let live = 0;
      for (let i = 0; i < SHARDS; i++) {
        const p = this.shard[i];
        if (p.t > 0) {
          p.t -= dt;
          p.v.y -= 12 * dt; p.p.addScaledVector(p.v, dt);
          if (p.p.y < p.floor + p.size * 0.5) { p.p.y = p.floor + p.size * 0.5; p.v.multiplyScalar(0.55); p.v.y = Math.abs(p.v.y) * 0.5; }
        }
        const size = p.t > 0 ? p.size * Math.min(1, p.t * 3) : 0;
        if (p.t > 0) live = i + 1;
        this.shards.setMatrixAt(i, mat4(p.p.x, p.p.y, p.p.z, i, size, size * 0.6, size * 1.25, p.p.y * 3, p.p.x * 3));
      }
      this.shards.count = live; this.shards.instanceMatrix.needsUpdate = true;
    }
    this.outlineAt();
  }

  dispose(): void {
    for (const f of this.own) f();
    this.own = []; this.nodes = []; this.rocks = []; this.chests = []; this.drops = []; this.shapes.clear(); this.s = null; this.map = null; this.aim = null; this.broken = 0;
    this.root.clear();
  }
}
const T = new THREE.Matrix4(), R = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** tách nắp kho (mũ nấm và các chấm): các khối rời vươn cao hơn đồ bên trong; model dựng ở dáng đang mở */
function splitLid(g: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry, THREE.Vector3] {
  g.computeBoundingBox();
  const box = g.boundingBox!, tall = box.min.y + (box.max.y - box.min.y) * 0.72, p = g.attributes.position, idx = g.index!;
  const key = (i: number) => `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`, up = new Map<string, string>(), top = new Map<string, number>();
  const find = (a: string): string => { let b = up.get(a) ?? a; while (b !== a) { a = b; b = up.get(a) ?? a; } return a; };
  for (let i = 0; i < idx.count; i += 3) for (let k = 1; k < 3; k++) { const a = find(key(idx.getX(i))), b = find(key(idx.getX(i + k))); if (a !== b) up.set(a, b); }
  for (let i = 0; i < p.count; i++) { const r = find(key(i)); top.set(r, Math.max(top.get(r) ?? -9, p.getY(i))); }
  const low: number[] = [], high: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const tri = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
    (top.get(find(key(tri[0])))! > tall ? high : low).push(...tri);
  }
  if (!high.length) high.push(0, 0, 0);
  const part = (list: number[]) => { const out = g.clone(); out.setIndex(list); return out; };
  const out: [THREE.BufferGeometry, THREE.BufferGeometry, THREE.Vector3] = [part(low), part(high), new THREE.Vector3(0, box.min.y + (box.max.y - box.min.y) * 0.39, -0.42)];
  g.dispose();
  return out;
}
/** bản sao chỉ có vị trí và pháp tuyến trung bình theo đỉnh trùng nhau */
function smoothed(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = src.attributes.position, n = src.attributes.normal, sum = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i); let v = sum.get(k); if (!v) sum.set(k, (v = new THREE.Vector3())); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) sum.get(key(i))!.clone().normalize().toArray(out, i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', p.clone()); g.setAttribute('smoothN', new THREE.BufferAttribute(out, 3)); g.setIndex(src.index!.clone());
  return g;
}
