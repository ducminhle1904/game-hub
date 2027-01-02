// Dựng cảnh một tầng: gộp model tĩnh bằng BatchedMesh, món đồ cử động riêng, lưới câu đố, mảnh vỡ, đèn lửa và không khí.
import * as THREE from 'three';
import { cullShadow } from './shadow-cull.ts';
import { rng } from '@hub/core/math.ts';
import { crushZone, fellYaw, trunkLen } from '../../../shared/fell.ts';
import { yardOf } from '../../../shared/treant.ts';
import { hallOf } from '../../../shared/fox.ts';
import type { Fate, FloorData, GameEvent, ObjDef, ObjKind, ObjState, Placed, V2 } from '../../../shared/types.ts';
import type { World } from '../../../shared/world.ts';
import type { StageApi, TimberFx } from '../contracts.ts';
import { decoOf, loadSolids, loadModels, partsOf, pavingMat, warmParts } from './assets.ts';
import { pave } from './masonry.ts';
import { Critters } from './critters.ts';
import { U, setHeroes } from './cutaway.ts';
import { Debris } from './debris.ts';
import { Lights, type Flame } from './lights.ts';
import { LampStage } from './stage-lantern.ts';
import { ObjBatch } from './stage-batch.ts';
import { Env } from './stage-env.ts';
import { Forest } from './stage-forest.ts';
import { needsKit } from './cast.ts';
import { LANTERN, lend, loadWood } from './forest-shapes.ts';
import { LOOKS } from './looks.ts';
import { FellView, isTree, type TreeView } from './stage-fell.ts';
import { RaftView } from './stage-raft.ts';
import { loadRiver } from './river.ts';
import { curtains } from './stage-sleep.ts';
import { Field } from './stage-field.ts';
import { SeerGrid, VeilGrid } from './stage-grid.ts';
import { Carry } from './stage-carry.ts';
import { BallView, lendFair } from './stage-ball.ts';
import { HallView } from './stage-hall.ts';
import { KieuView, lendPass } from './stage-kieu.ts';
import { DenView } from './stage-den.ts';
import { BambooView } from './stage-bamboo.ts';
import { TideView } from './stage-tide.ts';
import { FloodView } from './stage-flood.ts';
import { TreantView } from './treant.ts';
import { createObj, gone, KNOCKS, loadObjs, OBJ_AT, type ObjView } from './stage-objs.ts';

const RAD = Math.PI / 180;

// vòng đánh dấu món đang nhắm: dùng chung, mỗi tầng một Stage mới
const RING = new THREE.RingGeometry(0.86, 1.06, 40).rotateX(-Math.PI / 2);
const RING_MAT = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.8), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });

export class Stage implements StageApi {
  readonly root = new THREE.Group();
  private lights = new Lights();
  private floor: THREE.Group | null = null;
  private field: Field | null = null;
  private env: Env | null = null;
  /** vỏ rừng */ private forest: Forest | null = null;
  private objBatch: ObjBatch | null = null;
  private grids = new Map<number, SeerGrid>();
  private veils = new Map<number, VeilGrid>();
  private objs = new Map<number, ObjView>();
  private batches: (THREE.BatchedMesh | THREE.InstancedMesh)[] = [];
  private moves = new Carry();
  private debris: Debris | null = null;
  private critters: Critters | null = null;
  /** Giếng Ngập: rãnh, nước */ tide: TideView | null = null;
  get flow(): -1 | 0 | 1 { return this.raft?.dir ?? 0; }
  /** Sông Bạch Hạc: nước, bè, hai bờ, các bến */ raft: RaftView | null = null;
  /** Làng Trong Luỹ Tre: vách tre, gốc gõ, hồn lạc */ bamboo: BambooView | null = null;
  /** Điện Chín Đuôi: kiệu, rèm, khói hát, nước tràn */ hall: HallView | null = null;
  /** Hang Cáo: lư hương, khói, lỗ chui, đồ trong hang */ den: DenView | null = null;
  /** Hội Cầu Đêm: quả cầu, hố, kiệu, cảnh cuối tầng */ ball: BallView | null = null; /** Đèo Rước Dâu: kiệu, dây, đá lăn, mâm đá, miệng hang */ kieu: KieuView | null = null; /** số phận con cọp, đặt trước khi dựng tầng */ fate: Fate | undefined;
  /** Gốc Chiên Đàn: thân Mộc Tinh và rễ của nó */ treant: TreantView | null = null; flood: FloodView | null = null;
  private lamp: LampStage | null = null;
  /** tầng có luật cây đổ */ private fellView: FellView | null = null;
  private data: FloorData | null = null;
  /** giờ server để vẽ cây đổ, cùng đồng hồ với vòng báo */ now: () => number = () => this.t;
  private timber: ((what: 'land' | 'grow', o: TimberFx) => void) | null = null;
  private marker: THREE.Mesh;
  private marked: number | null = null;
  private t = 0;
  private token = 0;

  constructor() {
    this.root.add(this.lights.root);
    this.marker = new THREE.Mesh(RING, RING_MAT);
    this.marker.visible = false; this.marker.renderOrder = 3;
    this.root.add(this.marker);
  }

  async build(f: FloorData, _w: World, onProgress?: (p: number) => void): Promise<void> {
    this.dispose();
    const token = ++this.token;
    const props = f.wild ? f.props.filter((p) => p.m !== LANTERN) : f.props, kit = needsKit(f);
    const [, , solids, , village, wood, river, , fair, pass, denSet] = await Promise.all([kit ? loadModels(onProgress) : onProgress?.(1), loadObjs(), Debris.load(), f.wild && loadWood(), f.bamboo && loadSolids('village'), f.bamboo?.treant && loadSolids('treant'), f.bamboo?.treant && loadSolids('river'), f.raft && loadRiver(), f.ball && loadSolids('fair'), (f.ball || f.kieu || f.smoke) && loadSolids('pass'), f.smoke && loadSolids('den')]);
    await warmParts(props.map((p) => p.m));
    if (token !== this.token) return;
    this.data = f;
    const g = (this.floor = new THREE.Group());
    this.root.add(g);
    // vực của câu đố khăn: bỏ mọi ô sàn trong lưới, Env tự dựng vách quanh mép
    const pits = f.rooms.flatMap((r) => (r.puzzle?.kind === 'veil' ? [r.puzzle] : []));
    const floor = pits.length ? f.floor.filter((p) => !pits.some((z) => p.x > z.x0 && p.x < z.x0 + z.nx * z.size && p.z > z.z0 && p.z < z.z0 + z.nz * z.size)) : f.floor;
    this.field = new Field(f);
    if (!f.raft) { this.env = new Env(floor === f.floor ? f : { ...f, floor }); g.add(this.env.root); }
    if (village) for (const n of ['bamboo_tall_a', 'bamboo_tall_b', 'roof', 'post']) lend(`hall_${n}`.replace('hall_bamboo', 'bamboo'), village.get(n)!);
    if (fair && pass) lendFair(fair, pass);
    if (f.kieu && pass) lendPass(pass);
    const den = f.wild?.sets.find((o) => o.kind === 'den'); U.solid.value.set(den?.x ?? 0, den?.z ?? 0, den ? 3.7 : 0);
    if (f.wild && !f.raft) { this.forest = new Forest(f); g.add(this.forest.root); }
    this.batch(floor, false);
    this.batch(props, true);
    this.objBatch = new ObjBatch(g, f.wild && LOOKS[f.look].wild, kit);
    if (f.raft) { this.raft = new RaftView(f, (o) => this.objBatch!.add(o)); this.raft.onCamp = (id, lit) => this.lights.setObj(id, lit, false); g.add(this.raft.root); }
    this.debris = new Debris(solids);
    g.add(this.debris.mesh);
    this.critters = new Critters(f, solids);
    g.add(this.critters.root);
    for (const o of f.objs) this.addObj(o);
    if (f.fell) { this.fellView = new FellView(f, () => this.objs.values()); g.add(this.fellView.root); }
    if (fair && pass) { this.ball = new BallView(f, fair, pass, this.fate); g.add(this.ball.root); }
    if (f.kieu && pass) { this.kieu = new KieuView(f, pass, this.fate); g.add(this.kieu.root); }
    if (denSet && pass) { this.den = new DenView(f, denSet, pass); g.add(this.den.root); }
    if (fair && pass && hallOf(f)) { this.hall = new HallView(f, pass, fair, this.fate); this.hall.pots = this.hall.hall.pots.map((id) => f.objs[id]); g.add(this.hall.root); }
    if (f.tide) { this.tide = new TideView(f); g.add(this.tide.root); }
    if (village) { this.bamboo = new BambooView(f, village); g.add(this.bamboo.root); }
    if (village && wood && river && this.forest) { this.flood = new FloodView(f, yardOf(f)!, this.forest, river); this.treant = new TreantView(f, wood, village, this.flood); g.add(this.treant.root, this.flood.root); }
    if (f.look === 'sleep') { const c = curtains(f); this.batches.push(c); g.add(c); }
    if (f.objs.some((o) => o.kind === 'lantern')) { this.lamp = new LampStage(f); g.add(this.lamp.root); }
    for (const r of f.rooms) if (r.puzzle?.kind === 'seer') { const s = new SeerGrid(r.puzzle); this.grids.set(r.id, s); g.add(s.root); }
    for (const r of f.rooms) if (r.puzzle?.kind === 'veil') { const s = new VeilGrid(r.puzzle); this.veils.set(r.id, s); g.add(s.root); }
    const flames: Flame[] = [];
    for (const o of f.objs) {
      if (o.kind === 'brazier') for (const [x, z, s] of [[0, 0, 1.7], [0.24, 0.1, 1.1], [-0.2, -0.14, 1.0]]) flames.push({ x: o.x + x, y: 1.55, z: o.z + z, s, wall: false, obj: o.id });
      if (o.kind === 'camp') for (const [x, z, s] of [[0, 0, 0.9], [0.2, 0.12, 0.6], [-0.2, -0.08, 0.55]]) flames.push({ x: o.x + x, y: 0.3, z: o.z + z, s, wall: false, obj: o.id });
    }
    this.lights.build(f, flames);
    for (const o of f.objs) if (o.kind === 'brazier') this.lights.setObj(o.id, o.st === 1, true);
  }

  /** Gộp theo vật liệu: mỗi nhóm một BatchedMesh, vẫn loại từng món ngoài khung. Sàn (`shadows` = false) lát phiến đá, chỉ giữ phần nhô của model. */
  private batch(list: Placed[], shadows: boolean): void {
    type Item = { p: Placed; geo: THREE.BufferGeometry };
    const groups = new Map<THREE.Material, Item[]>(), flat = new Set<THREE.Material>();
    if (!shadows && list.length) for (const geo of pave(list, list.length)) {
      // mỗi mảng 12 m một BatchedMesh một món: dispose() chung với các nhóm khác
      const bm = new THREE.BatchedMesh(1, geo.attributes.position.count, geo.index!.count, pavingMat());
      bm.receiveShadow = true;
      bm.addInstance(bm.addGeometry(geo));
      geo.dispose();
      this.batches.push(bm);
      this.floor!.add(bm);
    }
    for (const p of list) for (const part of shadows ? partsOf(p.m) : decoOf(p.m)) {
      const mat = p.wall ? part.wall : part.mat;
      let g = groups.get(mat);
      if (!g) groups.set(mat, (g = []));
      if (part.flat) flat.add(mat);
      const alt = part.alt, pick = alt ? Math.abs(Math.round(p.x * 7 + p.z * 13)) % alt.length : 0;
      g.push({ p, geo: alt ? alt[pick] : part.geo });
    }
    const rand = rng(list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    for (const [mat, items] of groups) {
      const ids = new Map<THREE.BufferGeometry, number>();
      let v = 0, ix = 0;
      for (const { geo } of items) if (!ids.has(geo)) { ids.set(geo, -1); v += geo.attributes.position.count; ix += geo.index!.count; }
      const bm = new THREE.BatchedMesh(items.length, v, ix, mat);
      bm.castShadow = shadows && !flat.has(mat); cullShadow(bm); bm.receiveShadow = true; bm.sortObjects = false;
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
    const f = this.data!, v = createObj({ ...o }, this.forest || this.raft ? LOOKS[f.look].wild : undefined, (!!f.fell && (o.kind === 'camp' || f.fell.hide.includes(o.id))) || (!!f.kieu && o.kind === 'stairs'), !!f.smoke);
    if (isTree(v)) this.plant(v, f);
    this.objs.set(o.id, v);
    (this.raft?.home(o.z) ?? this.floor).add(v.root);
    this.objBatch?.add(v.root);
  }
  private plant(v: TreeView, f: FloorData): void {
    const links = f.rooms.flatMap((r) => (r.puzzle?.kind === 'ford' ? r.puzzle.links : [])), leaf = new THREE.Color(LOOKS[f.look].wild!.leaf[2]).multiplyScalar(0.62).getHex();
    v.now = () => this.now();
    v.span = (dir) => trunkLen(f, v.def, dir);
    v.bridge = (dir) => links.some((l) => l.tree === v.def.id && l.v === dir);
    v.on = (what, dir, broken) => {
      const yaw = fellYaw(dir), { x, z } = v.def, zone = crushZone(f, v.def, dir), len = zone.k === 'line' ? zone.l : 0;
      if (broken) for (const d of [1, 3, 5]) if (d < len) this.debris?.burst('tree', x + Math.sin(yaw) * d, z + Math.cos(yaw) * d);
      this.timber?.(what, { x, z, yaw, len, broken, leaf });
    };
  }
  fell(e: Extract<GameEvent, { k: 'fell' }>): void { const v = this.objs.get(e.obj); if (v && isTree(v)) v.fell(e); }
  onTimber(f: (what: 'land' | 'grow', o: TimberFx) => void): void { this.timber = f; }
  setObj([id, st, val, x, z]: ObjState, snap = false): void {
    const v = this.objs.get(id);
    if (!v) return;
    const kind = v.def.kind, was = v.st;
    if (st !== 1) this.tide?.stop(id);
    v.set(st, val, snap);
    if (this.raft) (st === 1 && (kind === 'crate' || kind === 'oil' || kind === 'barrel') ? this.floor! : this.raft.home(z)).add(v.root);
    if (!this.moves.set(v, st, x, z, snap, gone(kind, st))) v.root.position.set(x, 0, z);
    if (!snap && was !== st && gone(kind, st)) this.debris?.burst(kind, x, z);
    this.bamboo?.setObj(id, st, val, x, z, snap); this.ball?.setObj(id, st, val, x, z, snap); this.den?.setObj(id, st, val, snap);
    if (this.flood && id === this.data!.bamboo!.treant!.brink) this.flood.miss = val;
    this.kieu?.setObj(id, st, val, snap);
    if (kind === 'brazier') this.lights.setObj(id, st === 1, snap);
    if (kind === 'camp') this.lights.setObj(id, true, snap);
  }
  /** chỗ và trạng thái đang vẽ của một món, cho lớp đèn */
  private at = (id: number) => { const v = this.objs.get(id); return v ? { x: v.root.position.x, z: v.root.position.z, st: v.st, v: v.v } : null; };
  onLand(f: (kind: ObjKind, x: number, z: number, hard: boolean) => void): void { this.moves.onLand = f; }
  /** thùng đang hoá lợn thì ẩn đi, lợn do `actors` vẽ */ hide(obj: number, on: boolean): void { const v = this.objs.get(obj); if (v) v.root.visible = !on; }
  held(obj: number): boolean { return this.moves.free(obj); }
  carry(obj: number, at: THREE.Vector3, yaw: number): void { const v = this.objs.get(obj); if (v) this.moves.hold(v, at, yaw); }
  fly(obj: number, from: V2, to: V2, dur: number, wait: number): void { const v = this.objs.get(obj); if (v) this.moves.fly(v, from, to, dur, wait); }
  safe(room: number, tiles: number[] | null): void { this.grids.get(room)?.safe(tiles); this.veils.get(room)?.safe(tiles); }
  spike(i: number): void { for (const g of this.grids.values()) g.spike(i); }
  reveal(room: number, snap = false): void { this.field?.reveal(room, snap); if (!snap) this.critters?.open(room); }
  drift(obj: number, path: V2[], dur: number): void { const v = this.objs.get(obj); if (v) this.tide?.drift(v.root, obj, path, dur); }
  boom(x: number, z: number): void { this.critters?.boom(x, z); }
  reed(x: number, z: number): boolean { return !!this.bamboo?.starts(x, z); }
  highlight(obj: number | null): void { this.marked = obj; }

  update(dt: number, t: number, me: V2, cam: THREE.Camera): void {
    this.t = t;
    U.time.value = t % 3600;
    U.me.value.set(me.x, 1, me.z);
    cam.getWorldDirection(DIR);
    const l = Math.hypot(DIR.x, DIR.z) || 1;
    U.camDir.value.set(-DIR.x / l, -DIR.z / l);
    setHeroes([me], cam);
    this.field?.update(dt);
    this.env?.update(me); this.forest?.update(dt, me); this.raft?.update(dt, t, me);
    if (this.kieu) this.lights.move(this.data!.kieu!.kieu, this.kieu.at.x, this.kieu.at.z);
    this.lights.update(dt, t, FOCUS.set(me.x, 0, me.z));
    for (const v of this.objs.values()) v.update?.(dt, this.t);
    this.moves.update(dt); this.moves.centres(me, U.hold.value);
    this.fellView?.update(dt, t, cam.position);
    this.lamp?.update(dt, t, this.at);
    for (const g of this.grids.values()) g.update(dt, t);
    for (const g of this.veils.values()) g.update(dt, t);
    this.tide?.update(dt, t, (id) => this.objs.get(id)?.root.position);
    // cửa phòng trùm, gốc cụt sát thân cây: chìm theo cánh rừng
    if (this.flood && this.treant) for (const id of this.treant.sinks) { const v = this.objs.get(id); if (v) v.root.position.y = this.flood.drop; }
    this.bamboo?.souls(dt, t, cam);
    this.objBatch?.sync();
    this.debris?.update(dt);
    this.critters?.update(dt, t);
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
    this.grids.clear(); for (const g of this.veils.values()) g.dispose(); this.veils.clear(); OBJ_AT.clear(); KNOCKS.clear(); this.objs.clear(); this.moves.clear();
    this.tide?.dispose(); this.tide = null; this.bamboo?.dispose(); this.bamboo = null; this.ball?.dispose(); this.ball = null; this.kieu?.dispose(); this.kieu = null; this.den?.dispose(); this.den = null; this.hall?.dispose(); this.hall = null; this.treant?.dispose(); this.treant = null; this.flood?.dispose(); this.flood = null;
    this.objBatch?.dispose(); this.objBatch = null;
    this.debris?.dispose(); this.debris = null;
    this.critters?.dispose(); this.critters = null;
    this.lamp?.dispose(); this.lamp = null;
    this.fellView?.dispose(); this.fellView = null;
    this.env?.dispose(); this.field?.dispose(); this.lights.clear();
    this.forest?.dispose(); this.forest = null; this.raft?.dispose(); this.raft = null;
    this.env = null; this.field = null; this.marked = null; this.marker.visible = false;
    this.floor?.removeFromParent(); this.floor = null;
  }
}
const DIR = new THREE.Vector3(), FOCUS = new THREE.Vector3();
