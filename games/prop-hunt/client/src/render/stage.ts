// Dựng cảnh tĩnh của map: gộp model bằng BatchedMesh, khối màu, đế diorama, cửa/đồ tương tác, đèn, vật chạy.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Block, Interactable, MapData } from '../../../shared/types.ts';
import { sizeOf } from '../../../shared/catalog.ts';
import { moverAt } from '../../../shared/world.ts';
import { loadModels, modelMesh, partsOf } from './assets.ts';
import { blockMaterial } from './materials.ts';
import { clamp } from '@hub/core/math.ts';

const RAD = Math.PI / 180;
interface Slot { mesh: THREE.BatchedMesh; id: number }
interface UseView { it: Interactable; root: THREE.Object3D; pivot: THREE.Object3D; st: number; k: number }
const LIGHTS = 8;

export class Stage {
  readonly root = new THREE.Group();
  readonly map: MapData;
  private slots: Slot[][] = [];
  private base: THREE.Matrix4[] = [];
  private uses = new Map<number, UseView>();
  private movers: THREE.Object3D[] = [];
  private pool: THREE.PointLight[] = [];
  private lamps: { i: number; on: number; target: number }[] = [];
  private wobble = new Map<number, { t: number; dx: number; dz: number; dur: number }>();
  private batches: THREE.BatchedMesh[] = [];
  private owned: THREE.BufferGeometry[] = [];
  constructor(map: MapData) { this.map = map; }

  static modelIds(map: MapData): Set<string> {
    const s = new Set<string>();
    for (const p of map.placed) s.add(p.m);
    for (const i of map.interact) if (i.m) s.add(i.m);
    for (const m of map.movers) s.add(m.m);
    return s;
  }
  async build(onProgress?: (p: number) => void): Promise<void> {
    const ids = Stage.modelIds(this.map);
    const packs = new Set([...ids].map((i) => i.split('/')[0])).size;
    let n = 0;
    await loadModels(ids, () => onProgress?.(++n / packs));
    this.buildPlaced(); this.buildBlocks(); this.buildBase(); this.buildUses(); this.buildLights();
    for (const mv of this.map.movers) {
      const g = modelMesh(mv.m); g.scale.setScalar(mv.s); this.root.add(g); this.movers.push(g);
    }
  }
  private buildPlaced(): void {
    const { placed } = this.map;
    // Nhóm theo vật liệu; mỗi nhóm một BatchedMesh = 1 draw call
    const groups = new Map<THREE.Material, { geos: Map<THREE.BufferGeometry, number>; items: { i: number; geo: THREE.BufferGeometry }[] }>();
    placed.forEach((p, i) => {
      const e = new THREE.Euler(0, p.r * RAD, 0);
      this.base[i] = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(p.s, p.s, p.s));
      this.slots[i] = [];
      for (const part of partsOf(p.m)) {
        const mat = p.occlude ? part.cut : part.mat;
        let g = groups.get(mat);
        if (!g) groups.set(mat, (g = { geos: new Map(), items: [] }));
        g.geos.set(part.geo, 0); g.items.push({ i, geo: part.geo });
      }
    });
    const col = new THREE.Color();
    for (const [mat, g] of groups) {
      let v = 0, ix = 0;
      for (const geo of g.geos.keys()) { v += geo.attributes.position.count; ix += geo.index!.count; }
      const bm = new THREE.BatchedMesh(g.items.length, v, ix, mat);
      bm.castShadow = bm.receiveShadow = true;
      bm.sortObjects = false;
      for (const geo of g.geos.keys()) g.geos.set(geo, bm.addGeometry(geo));
      for (const { i, geo } of g.items) {
        const id = bm.addInstance(g.geos.get(geo)!);
        bm.setMatrixAt(id, this.base[i]);
        // Lệch sáng rất nhẹ để các món giống nhau không phẳng lì; tất định theo vị trí.
        bm.setColorAt(id, col.set(placed[i].tint ?? 0xffffff));
        this.slots[i].push({ mesh: bm, id });
      }
      bm.computeBoundingSphere();
      this.batches.push(bm); this.root.add(bm);
    }
  }
  private blockGeo(b: Block): THREE.BufferGeometry {
    let g: THREE.BufferGeometry;
    if (b.shape === 'cyl') { g = new THREE.CylinderGeometry(0.5, 0.5, 1, Math.max(b.w, b.d) > 6 ? 32 : 18); g.scale(b.w, b.h, b.d); }
    else if (b.shape === 'ramp') {
      const s = new THREE.Shape([new THREE.Vector2(-b.d / 2, 0), new THREE.Vector2(b.d / 2, 0), new THREE.Vector2(b.d / 2, b.h)]);
      g = new THREE.ExtrudeGeometry(s, { depth: b.w, bevelEnabled: false }); g.translate(0, -b.h / 2, -b.w / 2); g.rotateY(-Math.PI / 2);
    } else {
      const r = Math.min(0.08, b.w / 5, b.h / 5, b.d / 5);
      g = r > 0.015 ? new RoundedBoxGeometry(b.w, b.h, b.d, 1, r) : new THREE.BoxGeometry(b.w, b.h, b.d);
    }
    if (g.index) g = g.toNonIndexed();
    g.rotateY(b.r * RAD); g.translate(b.x, b.y + b.h / 2, b.z);
    const c = new THREE.Color(b.color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    return g;
  }
  private addMerged(list: Block[], mat: string, cut: boolean): void {
    if (!list.length) return;
    const g = mergeGeometries(list.map((b) => this.blockGeo(b)));
    this.owned.push(g);
    const m = new THREE.Mesh(g, blockMaterial(mat, cut));
    m.receiveShadow = true; m.castShadow = !['water', 'glass', 'lava', 'slime'].includes(mat);
    this.root.add(m);
  }
  private buildBlocks(): void {
    const by = new Map<string, Block[]>();
    for (const b of this.map.blocks) { const k = `${b.mat ?? 'matte'}|${b.occlude ? 1 : 0}`; by.set(k, [...(by.get(k) ?? []), b]); }
    for (const [k, l] of by) this.addMerged(l, k.split('|')[0], k.endsWith('1'));
  }
  /** Đế mô hình: tấm mặt đất + các lớp bên hông thụt dần, như mô hình để bàn. */
  private buildBase(): void {
    const { bounds: b, env } = this.map;
    const w = b.x1 - b.x0 + 3, d = b.z1 - b.z0 + 3, x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
    const side = new THREE.Color(env.base.side);
    const lay = (dy: number, h: number, grow: number, color: number): Block => ({ shape: 'box', x, z, y: dy, r: 0, w: w + grow, h, d: d + grow, color, solid: false });
    this.addMerged([lay(-1.02, 1, 0, env.base.top)], env.base.mat, false);
    this.addMerged([
      lay(-2.0, 1.0, -0.5, side.getHex()),
      lay(-3.4, 1.42, -1.1, side.clone().multiplyScalar(0.72).getHex()),
      lay(-4.4, 1.02, 1.4, side.clone().lerp(new THREE.Color(0xffffff), 0.25).multiplyScalar(0.8).getHex()),
    ], 'matte', false);
  }
  private buildUses(): void {
    for (const it of this.map.interact) {
      if (!it.m) continue;
      const root = new THREE.Group(), pivot = new THREE.Group(), g = modelMesh(it.m, sizeOf(it.m)[1] * it.s > 2.3);
      root.position.set(it.x, it.y, it.z); root.rotation.y = it.r * RAD; root.scale.setScalar(it.s);
      if (it.motion === 'swing') { const hw = sizeOf(it.m)[0] / 2; pivot.position.x = -hw; g.position.x = hw; }
      pivot.add(g); root.add(pivot); this.root.add(root);
      this.uses.set(it.id, { it, root, pivot, st: it.init, k: it.init });
    }
  }
  private buildLights(): void {
    for (let i = 0; i < LIGHTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.6); this.pool.push(l); this.root.add(l); }
    this.map.lights.forEach((_, i) => this.lamps.push({ i, on: 1, target: 1 }));
    // Đèn thuộc nhóm có công tắc init = 0 thì tắt sẵn
    for (const it of this.map.interact) if (it.kind === 'light' && it.group && it.init === 0) this.lightGroup(it.group, 0, true);
  }
  private lightGroup(group: string, on: number, instant = false): void {
    this.map.lights.forEach((l, i) => { if (l.group === group) { this.lamps[i].target = on; if (instant) this.lamps[i].on = on; } });
  }
  setUse(id: number, st: 0 | 1, instant: boolean): void {
    const it = this.map.interact.find((i) => i.id === id);
    if (it?.kind === 'light' && it.group) this.lightGroup(it.group, st, instant);
    const u = this.uses.get(id);
    if (!u) return;
    u.st = st; if (instant) u.k = st;
  }
  breakProp(i: number): void { for (const s of this.slots[i] ?? []) s.mesh.setVisibleAt(s.id, false); }
  /** Rung món đồ: trúng đạn một nhịp, bị hồn ma ám thì dur dài hơn, lặp vài nhịp. */
  shake(i: number, dx: number, dz: number, dur = 0.45): void { if (this.slots[i]) this.wobble.set(i, { t: 0, dx, dz, dur }); }

  update(dt: number, now: number, focus: THREE.Vector3): void {
    const q = new THREE.Quaternion(), ax = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const [i, w] of this.wobble) {
      w.t += dt;
      const done = w.t > w.dur, a = done ? 0 : Math.sin(w.t * 34) * 0.13 * (1 - (w.t % 0.45) / 0.45);
      m.makeRotationFromQuaternion(q.setFromAxisAngle(ax.set(w.dz, 0, -w.dx).normalize(), a));
      const b = this.base[i], px = b.elements[12], py = b.elements[13], pz = b.elements[14];
      m.setPosition(0, 0, 0); m.multiply(b.clone().setPosition(0, 0, 0)); m.setPosition(px, py, pz);
      for (const s of this.slots[i]) s.mesh.setMatrixAt(s.id, done ? b : m);
      if (done) this.wobble.delete(i);
    }
    for (const u of this.uses.values()) {
      u.k += (u.st - u.k) * Math.min(1, dt * 9);
      if (u.it.kind === 'door') {
        if (u.it.motion === 'slide') u.pivot.position.y = -u.k * (sizeOf(u.it.m!)[1] + 0.05);
        else u.pivot.rotation.y = -u.k * 1.75;
      } else if (u.it.kind === 'lever') u.pivot.rotation.z = (u.k - 0.5) * 0.5;
      if (u.it.anim && u.k > 0.02) {
        if (u.it.anim === 'spin') u.pivot.rotation.y += dt * 5 * u.k;
        else if (u.it.anim === 'shake') { u.pivot.rotation.z = Math.sin(now * 38) * 0.03 * u.k; u.pivot.position.y = Math.abs(Math.sin(now * 19)) * 0.04 * u.k; }
        else { const s = 1 + Math.sin(now * 9) * 0.05 * u.k; u.pivot.scale.set(1 / s, s, 1 / s); }
      }
    }
    this.map.movers.forEach((mv, i) => {
      const p = moverAt(mv, now), g = this.movers[i];
      g.position.set(p.x, mv.y + Math.abs(Math.sin(now * 11)) * 0.03, p.z);
      const to = p.yaw + mv.rot * RAD; let d = (to - g.rotation.y) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
      g.rotation.y += d * Math.min(1, dt * 8);
    });
    // 8 đèn điểm gần tiêu điểm nhất; số đèn cố định nên shader không phải biên dịch lại
    const near = this.lamps.map((l) => { const d = this.map.lights[l.i]; l.on += (l.target - l.on) * Math.min(1, dt * 10); return { l, d, r: Math.hypot(d.x - focus.x, d.z - focus.z) }; }).sort((a, b) => a.r - b.r);
    const cutoff = near[LIGHTS]?.r ?? 60;
    this.pool.forEach((p, i) => {
      const n = near[i];
      if (!n) { p.intensity = 0; return; }
      const fade = clamp((cutoff - n.r) / 3 + (near.length <= LIGHTS ? 1 : 0), 0, 1);
      const fl = n.d.flicker ? 0.86 + 0.14 * Math.sin(now * 11 + n.l.i * 7) * Math.sin(now * 17.3 + n.l.i) : 1;
      p.position.set(n.d.x, n.d.y, n.d.z); p.color.set(n.d.color); p.distance = n.d.range; p.intensity = n.d.power * 3 * n.l.on * fade * fl;
    });
  }
  usePos(id: number, out: THREE.Vector3): THREE.Vector3 { const it = this.map.interact[id]; return out.set(it.x, it.y + (it.m ? sizeOf(it.m)[1] * it.s * 0.6 : 0.8), it.z); }
  dispose(): void {
    for (const b of this.batches) b.dispose();
    for (const g of this.owned) g.dispose();
    for (const p of this.pool) p.dispose();
    this.root.removeFromParent();
  }
}
