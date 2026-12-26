// Dựng cảnh một tầng: gộp model tĩnh bằng BatchedMesh, món đồ cử động riêng, lưới câu đố, mảnh vỡ, đèn lửa và không khí.
import * as THREE from 'three';
import { damp, rng } from '@hub/core/math.ts';
import type { FloorData, ObjDef, ObjState, Placed, V2 } from '../../../shared/types.ts';
import type { World } from '../../../shared/world.ts';
import type { StageApi } from '../contracts.ts';
import { loadModels, partsOf } from './assets.ts';
import { U } from './cutaway.ts';
import { Lights, type Flame } from './lights.ts';
import { ObjBatch } from './stage-batch.ts';
import { Env } from './stage-env.ts';
import { Field } from './stage-field.ts';
import { SeerGrid, VeilGrid } from './stage-grid.ts';
import { createObj, gone, KNOCKS, OBJ_AT, type ObjView } from './stage-objs.ts';

const RAD = Math.PI / 180, SHARDS = 72;
/** model mà món đồ tự vẽ cần nạp */
const OBJ_MODELS = ['dun/box_small', 'dun/wall_cracked'];
interface Fly { v: ObjView; from: V2; to: V2; t: number; dur: number }
interface Shard { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; t: number; s: number }

export class Stage implements StageApi {
  readonly root = new THREE.Group();
  private lights = new Lights();
  private floor: THREE.Group | null = null;
  private field: Field | null = null;
  private env: Env | null = null;
  private objBatch: ObjBatch | null = null;
  private grids = new Map<number, SeerGrid>();
  private veils = new Map<number, VeilGrid>();
  private objs = new Map<number, ObjView>();
  private batches: THREE.BatchedMesh[] = [];
  private carried = new Map<number, THREE.Vector3>();
  private flights: Fly[] = [];
  private shards: Shard[] = [];
  private shardMesh: THREE.InstancedMesh;
  private shardNext = 0;
  private marker: THREE.Mesh;
  private marked: number | null = null;
  private t = 0;
  private token = 0;

  constructor() {
    this.root.add(this.lights.root);
    this.shardMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.28), new THREE.MeshStandardMaterial({ roughness: 0.8 }), SHARDS);
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < SHARDS; i++) {
      this.shardMesh.setMatrixAt(i, none); this.shardMesh.setColorAt(i, new THREE.Color(1, 1, 1));
      this.shards.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), t: 0, s: 1 });
    }
    this.shardMesh.frustumCulled = false;
    const ring = new THREE.RingGeometry(0.86, 1.06, 40); ring.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.8), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.marker.visible = false; this.marker.renderOrder = 3;
    this.root.add(this.shardMesh, this.marker);
  }

  async build(f: FloorData, _w: World, onProgress?: (p: number) => void): Promise<void> {
    this.dispose();
    const token = ++this.token;
    await loadModels([...f.floor.map((p) => p.m), ...f.props.map((p) => p.m), ...OBJ_MODELS], onProgress);
    if (token !== this.token) return;
    const g = (this.floor = new THREE.Group());
    this.root.add(g);
    // vực của câu đố khăn: bỏ mọi ô sàn trong lưới, Env tự dựng vách quanh mép
    const pits = f.rooms.flatMap((r) => (r.puzzle?.kind === 'veil' ? [r.puzzle] : []));
    const floor = pits.length ? f.floor.filter((p) => !pits.some((z) => p.x > z.x0 && p.x < z.x0 + z.nx * z.size && p.z > z.z0 && p.z < z.z0 + z.nz * z.size)) : f.floor;
    this.field = new Field(f);
    this.env = new Env(floor === f.floor ? f : { ...f, floor });
    g.add(this.env.root);
    this.batch(floor, false);
    this.batch(f.props, true);
    this.objBatch = new ObjBatch(g);
    for (const o of f.objs) this.addObj(o);
    for (const r of f.rooms) if (r.puzzle?.kind === 'seer') { const s = new SeerGrid(r.puzzle); this.grids.set(r.id, s); g.add(s.root); }
    for (const r of f.rooms) if (r.puzzle?.kind === 'veil') { const s = new VeilGrid(r.puzzle); this.veils.set(r.id, s); g.add(s.root); }
    const flames: Flame[] = [];
    for (const o of f.objs) {
      if (o.kind === 'brazier') for (const [x, z, s] of [[0, 0, 1.7], [0.24, 0.1, 1.1], [-0.2, -0.14, 1.0]]) flames.push({ x: o.x + x, y: 1.55, z: o.z + z, s, wall: false, obj: o.id });
      if (o.kind === 'camp') for (const [x, z, s] of [[0, 0, 1.8], [0.25, 0.15, 1.2], [-0.25, -0.1, 1.1]]) flames.push({ x: o.x + x, y: 0.45, z: o.z + z, s, wall: false, obj: o.id });
    }
    this.lights.build(f, flames);
    for (const o of f.objs) if (o.kind === 'brazier') this.lights.setObj(o.id, o.st === 1, true);
  }

  /** Gộp theo vật liệu: mỗi nhóm một BatchedMesh, vẫn loại từng món ngoài khung. */
  private batch(list: Placed[], shadows: boolean): void {
    type Item = { p: Placed; geo: THREE.BufferGeometry };
    const groups = new Map<THREE.Material, Item[]>();
    for (const p of list) for (const part of partsOf(p.m)) {
      const mat = p.wall ? part.wall : part.mat;
      let g = groups.get(mat);
      if (!g) groups.set(mat, (g = []));
      g.push({ p, geo: part.geo });
    }
    const rand = rng(list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    for (const [mat, items] of groups) {
      const ids = new Map<THREE.BufferGeometry, number>();
      let v = 0, ix = 0;
      for (const { geo } of items) if (!ids.has(geo)) { ids.set(geo, -1); v += geo.attributes.position.count; ix += geo.index!.count; }
      const bm = new THREE.BatchedMesh(items.length, v, ix, mat);
      bm.castShadow = shadows; bm.receiveShadow = true; bm.sortObjects = false;
      for (const geo of ids.keys()) ids.set(geo, bm.addGeometry(geo));
      for (const { p, geo } of items) {
        const id = bm.addInstance(ids.get(geo)!), s = p.s ?? 1;
        m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q.setFromAxisAngle(up, p.r * RAD), new THREE.Vector3(s, s, s));
        bm.setMatrixAt(id, m);
        // chênh sáng và nóng lạnh nhẹ để sàn và tường không lặp
        const k = 0.82 + rand() * 0.3, warm = (rand() - 0.5) * 0.1;
        bm.setColorAt(id, shadows ? col.setRGB(0.95 + (k - 0.97) * 0.4, 0.95 + (k - 0.97) * 0.4, 0.97 + (k - 0.97) * 0.4) : col.setRGB(k * (0.86 + warm), k * 0.86, k * (0.98 - warm)));
      }
      this.batches.push(bm);
      this.floor!.add(bm);
    }
  }

  addObj(o: ObjDef): void {
    if (this.objs.has(o.id) || !this.floor) return;
    const v = createObj({ ...o });
    this.objs.set(o.id, v);
    this.floor.add(v.root);
    this.objBatch?.add(v.root);
  }
  setObj([id, st, val, x, z]: ObjState, snap = false): void {
    const v = this.objs.get(id);
    if (!v) return;
    const kind = v.def.kind, was = v.st;
    v.set(st, val, snap);
    if (!v.held) v.root.position.set(x, 0, z);
    if (!snap && was !== st && gone(kind, st) && v.shards !== undefined) this.burst(x, kind === 'crack' ? 1.8 : 0.6, z, v.shards, kind === 'crack' ? 30 : 12);
    if (kind === 'brazier') this.lights.setObj(id, st === 1, snap);
    if (kind === 'camp') this.lights.setObj(id, true, snap);
  }
  carry(obj: number, at: THREE.Vector3 | null): void {
    const v = this.objs.get(obj);
    if (!v) return;
    if (at) { v.held = true; this.carried.set(obj, (this.carried.get(obj) ?? new THREE.Vector3()).copy(at)); }
    else if (this.carried.delete(obj)) { v.held = false; v.root.position.y = 0; }
  }
  fly(obj: number, from: V2, to: V2, dur: number): void {
    const v = this.objs.get(obj);
    if (!v) return;
    this.carried.delete(obj);
    v.held = true; v.root.visible = true;
    this.flights.push({ v, from, to, t: 0, dur: Math.max(0.05, dur) });
  }
  safe(room: number, tiles: number[] | null): void { this.grids.get(room)?.safe(tiles); this.veils.get(room)?.safe(tiles); }
  spike(i: number): void { for (const g of this.grids.values()) g.spike(i); }
  reveal(room: number, snap = false): void { this.field?.reveal(room, snap); }
  flash(x: number, y: number, z: number, color: number, power: number, dur: number): void { this.lights.flash(x, y, z, color, power, dur); }
  highlight(obj: number | null): void { this.marked = obj; }

  private burst(x: number, y: number, z: number, color: number, n: number): void {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.shardNext++ % SHARDS, s = this.shards[i], a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 4;
      s.p.set(x + Math.cos(a) * 0.4, y + Math.random() * 0.8, z + Math.sin(a) * 0.4);
      s.v.set(Math.cos(a) * sp, 2 + Math.random() * 4, Math.sin(a) * sp);
      s.r.set(Math.random() * 6, Math.random() * 6, 0);
      s.t = 1.4 + Math.random() * 0.6; s.s = 0.5 + Math.random() * 0.9;
      this.shardMesh.setColorAt(i, c);
    }
    this.shardMesh.instanceColor!.needsUpdate = true;
  }
  private updateShards(dt: number): void {
    let any = false;
    for (let i = 0; i < SHARDS; i++) {
      const s = this.shards[i];
      if (s.t <= 0) continue;
      any = true;
      s.t -= dt;
      s.v.y -= 16 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.08) { s.p.y = 0.08; const k = 1 - damp(14, dt); s.v.y = Math.abs(s.v.y) * 0.3; s.v.x *= k; s.v.z *= k; }
      else { s.r.x += dt * 7; s.r.y += dt * 5; }
      const size = s.t <= 0 ? 0 : s.s * Math.min(1, s.t * 2);
      this.shardMesh.setMatrixAt(i, M.compose(s.p, Q.setFromEuler(s.r), S.setScalar(size)));
    }
    if (any) this.shardMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, t: number, me: V2, cam: THREE.Camera): void {
    this.t = t;
    U.time.value = t % 3600;
    U.me.value.set(me.x, 1, me.z);
    U.meView.value.copy(U.me.value).applyMatrix4(cam.matrixWorldInverse);
    cam.getWorldDirection(DIR);
    const l = Math.hypot(DIR.x, DIR.z) || 1;
    U.camDir.value.set(-DIR.x / l, -DIR.z / l);
    this.field?.update(dt);
    this.env?.update(me);
    this.lights.update(dt, t, FOCUS.set(me.x, 0, me.z));
    for (const v of this.objs.values()) v.update?.(dt, this.t);
    for (const [id, at] of this.carried) this.objs.get(id)?.root.position.copy(at);
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i];
      f.t += dt;
      const k = Math.min(1, f.t / f.dur);
      f.v.root.position.set(f.from.x + (f.to.x - f.from.x) * k, 1.2 * (1 - k) + Math.sin(k * Math.PI) * 2.2, f.from.z + (f.to.z - f.from.z) * k);
      f.v.root.rotation.x = k * Math.PI * 2;
      if (k >= 1) { f.v.held = false; f.v.root.position.y = 0; f.v.root.rotation.x = 0; this.flights.splice(i, 1); }
    }
    for (const g of this.grids.values()) g.update(dt, t);
    for (const g of this.veils.values()) g.update(dt, t);
    this.objBatch?.sync();
    this.updateShards(dt);
    const m = this.marked === null ? undefined : this.objs.get(this.marked);
    this.marker.visible = !!m && m.root.visible;
    if (m) { this.marker.position.set(m.root.position.x, 0.09, m.root.position.z); this.marker.scale.setScalar(m.mark * (1 + 0.07 * Math.sin(t * 6))); }
  }

  /** Trả mọi thứ tạo riêng cho tầng; hình và vật liệu dùng chung giữ lại. */
  dispose(): void {
    this.token++;
    for (const b of this.batches) b.dispose();
    this.batches.length = 0;
    for (const g of this.grids.values()) g.dispose();
    this.grids.clear(); for (const g of this.veils.values()) g.dispose(); this.veils.clear(); OBJ_AT.clear(); KNOCKS.clear(); this.objs.clear(); this.carried.clear(); this.flights.length = 0;
    this.objBatch?.dispose(); this.objBatch = null;
    this.env?.dispose(); this.field?.dispose(); this.lights.clear();
    this.env = null; this.field = null; this.marked = null; this.marker.visible = false;
    this.floor?.removeFromParent(); this.floor = null;
    const none = M.makeScale(0, 0, 0);
    for (let i = 0; i < SHARDS; i++) { this.shards[i].t = 0; this.shardMesh.setMatrixAt(i, none); }
    this.shardMesh.instanceMatrix.needsUpdate = true;
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), DIR = new THREE.Vector3(), FOCUS = new THREE.Vector3();
