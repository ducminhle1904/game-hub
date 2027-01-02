// Trại trước cổng hầm: cảnh nền của menu và sảnh. Các khu trong hầm ở camp-rooms.ts.
import { MIST } from './gfx.ts';
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import { CLASSES, HELIOS, HERCULES, ORPHEUS } from '../../../shared/config.ts';
import { PF } from '../../../shared/types.ts';
import type { ClassId, Elem, Fate, GameEvent, Shape, Slot, ZoneKind } from '../../../shared/types.ts';
import type { CampApi, CampSeat, CampSky, CampView, FxApi, FxCtx, RelicMark, SeatMark, StageApi, ViewPlayer } from '../contracts.ts';
import type { ChapterId } from '../../../shared/chapters.ts';
import type { Juice } from '@hub/core/juice.ts';
import type { MomentName } from '../feel.ts';
import { Actor, Actors } from './actors.ts';
import { U } from './cutaway.ts';
import { Decals, DE } from './fx-decals.ts';
import { surface } from './materials.ts';
import { SH, Sprites } from '@hub/core/render/particles.ts';
import { FOES, HEROES, loadRigs, ready } from './rigs.ts';
import { HOME, menuCast } from './cast.ts';
import { loadSolids, waitGem } from './assets.ts';
import { buildSitting, buildStatic } from './camp-set.ts';
import { CampRooms, isRoom, type Pose } from './camp-rooms.ts';

const FOV = 28, PLINTH = 0.43, FIRE_Z = 3, GATE_Z = -8, ENTER = 1.15, DUMMY_DOWN = -2.4;
/** giây lao vào vầng sáng cuối cầu thang; giây màn đen che khi rời hầm về trại */
const DIVE = 0.6, COVER = 0.25;
const rand = (i: number) => { const v = Math.sin(i * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const ease = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** menu: bốn chỗ quanh lửa theo thứ tự HOME, mỗi chỗ một dáng, một nhịp */
const MENU: { x: number; z: number; yaw: number; pose: string; acts: [string, number][]; every: number }[] = [
  { x: 1.55, z: 0.2, yaw: -0.2, pose: 'Idle', acts: [['Block', 1.2], ['Cheer', 1.3]], every: 7.3 },
  { x: -2.55, z: 2.7, yaw: 1.35, pose: 'Sit_Chair_Idle', acts: [['Use_Item', 1.4], ['Spellcast_Raise', 1.5]], every: 6.1 },
  { x: -1.3, z: 0.7, yaw: 0.45, pose: 'Sit_Floor_Idle', acts: [['Interact', 1.3], ['Use_Item', 1.4]], every: 8.7 },
  { x: 2.6, z: 3.3, yaw: -0.75, pose: 'Sit_Floor_Idle', acts: [['Interact', 1.3], ['2H_Ranged_Reload', 1.5]], every: 5.4 },
];
/** tướng chọn lần trước (main.ts ghi) */
const lastCls = (): string | null => { try { return localStorage.getItem('dungeon.cls'); } catch { return null; } };
/** sảnh chơi nhóm: 4 bệ vòng cung; mình ở bệ giữa trái */
const ARC = [[-4.35, -2.9], [-1.5, -3.5], [1.5, -3.5], [4.35, -2.9]];
const MINE = 1, FILL = [2, 0, 3];
const LAMPS = [[-2.2, 2.55, -6.85], [2.2, 2.55, -6.85], [0, 3.35, -6.9]];
const BRAZIERS = [[-3, 3.75, -7.4], [3, 3.75, -7.4]];
const RELICS: [string, number, number, number][] = [['boon_swift', 6.7, -4.7, 0xffe2a0], ['boon_haste', 8.2, -5.2, 0xffb040], ['boon_deepfreeze', 9.7, -4.7, 0x80d8ff]];

interface Seat { p: ViewPlayer; at: number; x: number; z: number; ready: boolean; born: number; next: number; act: number }
const pose = (): Pose => ({ pos: new THREE.Vector3(), to: new THREE.Vector3(), fov: FOV, ox: 0, oy: 0 });

export class Camp implements CampApi {
  readonly root = new THREE.Group();
  readonly focus = new THREE.Vector3(0, 1, 0);
  dist = 18;
  private fx: FxApi;
  private actors = new Actors();
  private list: SeatMark[] = [];
  private pool: SeatMark[] = Array.from({ length: 4 }, () => ({ id: 0, x: 0, y: 0, hx: 0, hy: 0 }));
  private seatsBy = new Map<number, Seat>();
  private menu: Seat[] = [];
  private views: ViewPlayer[] = [];
  private lobbyList: CampSeat[] = [];
  private solo = false;
  private kind: CampView = 'menu';
  private cur = pose(); private goal = pose(); private from = pose(); private snap = true;
  private t = 0; private myId = 1;
  private v = new THREE.Vector3();
  private lights: THREE.PointLight[];
  private sprites = new Sprites(700, true, 13);
  private mist = new Sprites(48, false, 9);
  private rings = new Decals(8, true, 4, true);
  private mat = surface({ vertexColors: true });
  private grille: THREE.Mesh | null = null;
  private sitting: THREE.Mesh | null = null;
  private dummy: THREE.Mesh | null = null;
  private king: Actor | null = null; private kingEye = { value: new THREE.Color() };
  private plinths: THREE.InstancedMesh | null = null; private trims: THREE.InstancedMesh | null = null;
  private relics: THREE.Object3D[] = [];
  private black: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private field = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  private entering = -1; private done: (() => void) | null = null;
  private slot: Slot | null = null; private demoT = 0; private combo = 0; private el: Elem = 'fire'; private rise = 0; private hurt = 0; private hold = 0; private zid = 1;
  private later: { t: number; fn: () => void }[] = [];
  private dummyAt = new THREE.Vector3(0.2, DUMMY_DOWN, -1.2);
  private ctx: FxCtx;
  private ui: Element | null = null;
  private col = new THREE.Color();
  /** đồ ngoài trời, ẩn khi đang ở trong hầm */ private out = new THREE.Group();
  private rooms: CampRooms;
  private outLights: { pos: THREE.Vector3; color: number; power: number; dist: number }[];
  /** bầu trời hợp với cảnh đang xem, main.ts nối sang gfx */ sky: (k: CampSky) => void = () => {}; private air: CampSky = 'camp';
  /** giây trong cú che màn đen, âm = không che; pending: góc sẽ chuyển tới giữa cú che */ private cover = -1; private pending: CampView | null = null;

  constructor(fx: FxApi, juice: Juice<MomentName>) {
    this.fx = fx;
    this.root.visible = false;
    this.field.needsUpdate = true;
    const lamp = (color: number, i: number, dist: number, x: number, y: number, z: number) => { const l = new THREE.PointLight(color, i, dist, 1.5); l.position.set(x, y, z); return l; };
    // đúng 8 đèn: lửa 2, chậu than 2, đèn hồn, trong cổng, di vật, mặt trước bệ
    this.lights = [
      lamp(0xff9a48, 22, 15, 0, 1.3, FIRE_Z), lamp(0xffb870, 4, 10, 0, 3.4, FIRE_Z + 0.6),
      lamp(0xff7a28, 9, 9, -3, 4.4, -6.8), lamp(0xff7a28, 9, 9, 3, 4.4, -6.8),
      lamp(0x50e8c8, 8, 8, 0, 4.4, -6.2), lamp(0x8a3ad8, 6, 7, 0, 2, -9.4),
      lamp(0xffd890, 10, 8, 8.2, 2.6, -3.6), lamp(0xdfe4ff, 0, 16, 0, 4.2, 1.6),
    ];
    // quầng của đống lửa phủ lên cả lòng cổng phía sau: bớt lại; đèn phụ không có thân đèn thì không có quầng
    this.lights[0].userData.halo = 0.3; this.lights[1].userData.halo = this.lights[7].userData.halo = 0;
    this.actors.floorMarks = false;
    this.black = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float k; void main(){ gl_FragColor = vec4(0., 0., 0., k); }',
    }));
    this.black.frustumCulled = false; this.black.renderOrder = 1000; this.black.visible = false;
    this.outLights = this.lights.map((l) => ({ pos: l.position.clone(), color: l.color.getHex(), power: l.intensity, dist: l.distance }));
    const stage = { boom: () => {} } as unknown as StageApi;
    this.rooms = new CampRooms(this.actors, this.lights, juice);
    this.root.add(...this.lights, this.out, this.rooms.root, this.actors.root, this.sprites.mesh, this.mist.mesh, this.rings.mesh, this.black);
    const self = this;
    this.ctx = { actors: this.actors, stage, juice, get me() { return self.myId; }, people: () => [], clsOf: (id) => self.seatsBy.get(id)?.p.cls ?? HOME[id - 1] ?? 'warrior', now: () => performance.now() / 1000, play: () => {} };
  }

  private boons = new Map<string, THREE.BufferGeometry>();
  /** nạp di vật (bệ ở menu và màn chọn phép); gọi lại bao nhiêu lần cũng được */
  wantRelics(): Promise<void> {
    void this.actors.wantRelics();
    return loadSolids('relics').then((b) => { if (this.boons !== b) { this.boons = b; this.dressRelics(); } });
  }
  private dressRelics(): void {
    for (const g of this.relics) for (const o of g.children as THREE.Mesh[]) { const geo = this.boons.get(o.name); if (geo) o.geometry = geo; }
    this.rooms.relics(this.boons);
  }

  async load(onProgress?: (p: number) => void): Promise<void> {
    const [parts] = await Promise.all([loadSolids('camp'), loadRigs([...menuCast(lastCls()).map((c) => HEROES[c]), FOES.king], (p) => onProgress?.(p * 0.9))]);
    await this.actors.load([]);
    const add = (g: THREE.BufferGeometry, mat: THREE.Material = this.mat, x = 0, y = 0, z = 0, parent: THREE.Object3D = this.out) => {
      const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
    };
    const part = (name: string, mat?: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) => { const g = parts.get(name); return g ? add(g, mat, x, y, z, parent) : null; };
    const lit = (color: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) });
    add(buildStatic(parts));
    const sitting = buildSitting(parts);
    if (sitting) this.sitting = add(sitting);
    part('campGate', this.mat, 0, 0, GATE_Z);
    this.grille = part('campGrille', this.mat, 0, 0, GATE_Z + 0.25);
    this.dummy = part('dummy', this.mat, 0, DUMMY_DOWN, 0);
    // trong cổng tối hẳn
    add(new THREE.PlaneGeometry(5.6, 6.4), new THREE.MeshBasicMaterial({ color: 0x020104, fog: false }), 0, 3, -11.6).castShadow = false;
    const pg = parts.get('heroPlinth'), tg = parts.get('heroPlinthGlow');
    if (pg) { this.plinths = new THREE.InstancedMesh(pg, this.mat, 4); this.plinths.castShadow = this.plinths.receiveShadow = true; this.plinths.frustumCulled = false; this.out.add(this.plinths); }
    if (tg) { this.trims = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial(), 4); this.trims.frustumCulled = false; for (let i = 0; i < 4; i++) this.trims.setColorAt(i, this.col.set(0)); this.out.add(this.trims); }
    const lg = parts.get('soulLamp'), lf = parts.get('soulLampGlow');
    for (const [x, y, z] of LAMPS) { if (lg) add(lg, this.mat, x, y, z); if (lf) add(lf, lit(0x70ffd8, 2), x, y + 0.14, z).castShadow = false; }
    for (const [name, x, z, color] of RELICS) {
      part('relicPlinth', this.mat, x, 0, z);
      const g = new THREE.Group(); g.position.set(x, 1.3, z); this.out.add(g); this.relics.push(g);
      // di vật tải sau: viên ngọc giữ chỗ, đổi hình khi về
      const gem = waitGem();
      add(gem, this.mat, 0, 0, 0, g).name = name;
      const f = add(gem, lit(color, 1.7), 0, 0, 0, g);
      f.name = `${name}Glow`; f.castShadow = false;
    }
    // trăng lớn sau cổng
    const moon = new THREE.Mesh(new THREE.CircleGeometry(2.7, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xcfdcff).multiplyScalar(1.25), fog: false }));
    moon.position.set(7.5, 10, -34); this.out.add(moon);
    // quầng trăng và đất hắt sáng ấm quanh lửa: hai tấm cộng màu mờ dần từ tâm
    const soft = (color: number, k: number, size: number) => new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(color).multiplyScalar(k) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 c; varying vec2 vUv; void main(){ float a = max(0., 1. - length(vUv - .5) * 2.); gl_FragColor = vec4(c * a * a * a, 1.); }',
    }));
    const halo = soft(0x7f9cff, 0.7, 17); halo.position.set(7.5, 10, -34.1); this.out.add(halo);
    const warm = soft(0xff8a36, 0.22, 9); warm.rotation.x = -Math.PI / 2; warm.position.set(0, 0.06, FIRE_Z); this.out.add(warm);
    this.buildKing();
    this.rooms.load(parts, this.boons, this.mat);
    this.dressRelics();
    this.sit();
    this.apply();
    onProgress?.(1);
  }
  /** Vua Xương trong bóng tối: chỉ mắt và viền vương miện bắt sáng */
  private buildKing(): void {
    const a = new Actor(FOES.king, false);
    a.reset(0, 0, 0); a.both('Idle_Combat', 0.01);
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    m.onBeforeCompile = (s) => {
      s.uniforms.uEye = this.kingEye;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vBind;').replace('#include <project_vertex>', '#include <project_vertex>\nvBind = position;\nvN = normalize(transformedNormal);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uEye; varying vec3 vN, vBind;')
        .replace('#include <opaque_fragment>', `float edge = pow(1. - abs(normalize(vN).z), 2.);
// hai hốc mắt sáng rực, đá trên vương miện chỉ le lói, phần phát sáng còn lại tắt
float eyes = step(0., vBind.y) * step(vBind.y, .27) * step(.1, vBind.z), gems = .04 * step(.33, vBind.y) * step(abs(vBind.x - .25), .4);
outgoingLight = vec3(.004, .002, .008) + vec3(.22, .07, .42) * edge * smoothstep(.3, .42, vBind.y) + vColor.a * (eyes + gems) * uEye;
#include <opaque_fragment>`);
    };
    a.mesh.material = m; a.mesh.castShadow = false;
    a.root.position.set(0, -0.7, -10.4);
    this.king = a; this.out.add(a.root);
  }

  show(on: boolean): void {
    this.root.visible = on;
    this.demo(null);
    this.settle();
    if (!on) return;
    this.air = 'camp';
    U.field.value = this.field; U.fieldBox.value.set(0, 0, 1, 1); U.me.value.set(1e4, 0, 1e4); for (const h of U.heroes.value) h.set(1e4, 0, 1e4); for (const h of U.heroView.value) h.set(0, 0, 1e6); U.rev.value = 0;
    this.ui ??= document.querySelector('#ui');
  }
  /** bỏ dở hoặc xong cú lao vào cổng: về trạng thái ban đầu */
  private settle(): void {
    this.entering = -1; this.done?.(); this.done = null;
    this.black.visible = false; this.cover = -1;
    if (this.pending) this.go(this.pending);
    if (this.grille) this.grille.position.y = 0;
    this.snap = true;
  }
  view(v: CampView, snap?: boolean): void {
    if (this.entering >= 0) this.settle();
    else this.snap = !!snap;
    this.pending = null; this.cover = -1; this.black.visible = false;
    if (!this.snap && v !== this.kind && (isRoom(v) || isRoom(this.kind))) {
      // rời hầm về trại: che đen rồi mới nhảy; sang khu khác trong hầm: nhảy luôn, hiện dần từ đen
      if (!isRoom(v)) { this.pending = v; this.cover = 0; return; }
      this.snap = true; this.cover = COVER / 2;
    }
    this.go(v);
  }
  private go(v: CampView): void {
    if (v !== this.kind) this.demo(null);
    this.pending = null;
    this.kind = v;
    this.out.visible = !isRoom(v);
    const air = this.rooms.sky(v);
    if (air !== this.air) { this.air = air; this.sky(air); }
    if (isRoom(v)) this.rooms.show(v);
    else {
      this.rooms.leave();
      this.outLights.forEach((o, i) => { const l = this.lights[i]; l.position.copy(o.pos); l.color.setHex(o.color); l.intensity = o.power; l.distance = o.dist; });
    }
    this.sit();
  }
  enter(): Promise<void> {
    this.demo(null);
    if (this.pending) { this.go(this.pending); this.snap = true; }
    this.cover = -1;
    this.done?.();
    this.entering = 0; this.copy(this.from, this.cur);
    return new Promise((ok) => {
      // tab ẩn thì update() không chạy: vẫn phải trả lời
      const timer = setTimeout(() => this.done?.(), 1500);
      this.done = () => { clearTimeout(timer); this.done = null; ok(); };
    });
  }

  seats(list: CampSeat[], solo: boolean): void {
    this.lobbyList = list; this.solo = solo;
    this.sit();
  }
  /** xếp người vào chỗ theo góc đang xem */
  private sit(): void {
    const old = this.seatsBy, next = new Map<number, Seat>();
    const make = (id: number, cls: ClassId, x: number, y: number, z: number, yaw: number, at: number): Seat => {
      const was = old.get(id);
      const same = was && was.p.cls === cls;
      const s: Seat = same ? was : { p: { id, cls, x, y, z, yaw, hp: 1, mhp: 1, sh: 0, st: 0 }, at, x, z, ready: false, born: -9, next: this.t + 2 + rand(id) * 4, act: 0 };
      s.p.x = x; s.p.y = y; s.p.z = z; s.p.yaw = yaw; s.x = x; s.z = z; s.at = at;
      next.set(id, s);
      return s;
    };
    this.actors.poses.clear(); this.menu.length = 0;
    if (isRoom(this.kind)) {
      this.views.length = 0; this.views.push(...this.rooms.sit(this.lobbyList));
      this.seatsBy = new Map();
      if (this.king) { this.actors.players(this.views, -1); this.rooms.crown(this.views, true); }
      return;
    }
    if (this.kind !== 'lobby') {
      this.myId = 1;
      menuCast(lastCls()).forEach((c, i) => { const m = MENU[i], s = make(i + 1, c, m.x, 0, m.z, m.yaw, i); this.menu.push(s); this.actors.poses.set(i + 1, m.pose); });
    } else {
      let n = 0;
      for (const p of this.lobbyList) {
        const at = this.solo ? MINE : p.me ? MINE : FILL[n++] ?? 3, x = this.solo ? 0 : ARC[at][0], z = this.solo ? -3.3 : ARC[at][1];
        const fresh = old.get(p.id)?.p.cls !== p.cls;
        const s = make(p.id, p.cls, x, this.plinths ? PLINTH : 0, z, -x * 0.04, at);
        if (p.me) this.myId = p.id;
        if (fresh && old.size) s.born = this.t;
        // model về trễ thì hiệu ứng hiện ra diễn lại đúng lúc người đó xuất hiện
        if (fresh && !ready(HEROES[p.cls])) void this.actors.want([p.cls]).then(() => { if (this.seatsBy.get(p.id) === s) s.born = this.t; });
        if (p.ready && !s.ready) s.next = this.t;
        s.ready = p.ready; s.p.dim = p.away;
      }
    }
    this.seatsBy = next;
    if (this.sitting) this.sitting.visible = this.kind !== 'lobby';
    this.views.length = 0; for (const s of next.values()) this.views.push(s.p);
    if (this.king) { this.actors.players(this.views, -1); this.rooms.crown(this.views, false); }
  }
  /** đặt bệ theo góc xem; bệ trống mờ đèn */
  private apply(): void {
    const m = new THREE.Matrix4();
    for (let i = 0; i < 4; i++) {
      const alone = this.solo && this.kind === 'lobby';
      if (alone) m.makeTranslation(0, i === MINE ? 0 : -20, -3.3); else m.makeTranslation(ARC[i][0], 0, ARC[i][1]);
      this.plinths?.setMatrixAt(i, m);
      this.trims?.setMatrixAt(i, m);
    }
    if (this.plinths) this.plinths.instanceMatrix.needsUpdate = true;
    if (this.trims) this.trims.instanceMatrix.needsUpdate = true;
  }

  // ── chọn phép, chuyển tầng, màn kết ──
  outdoors(e: { chapter: ChapterId; fate?: Fate; floor: number } | null): void { this.rooms.outdoors(e); }
  loadEnds(floor: number, ch: ChapterId): Promise<void> { return this.rooms.loadEnds(floor, ch); }
  get far(): number { return this.air === 'camp' ? 0 : this.rooms.far; }
  depth(p: number): void { this.rooms.depth(p); }
  offer(list: readonly string[], whisper: string | null): void { this.rooms.offer(list, whisper); }
  hover(i: number | null): void { this.rooms.hover(i); }
  take(i: number): void { this.rooms.take(i); }
  relicMarks(): readonly RelicMark[] { return this.rooms.relicMarks(); }

  // ── thử chiêu ──
  demo(s: Slot | null): void {
    if (s === this.slot) return;
    const was = this.slot;
    this.slot = s; this.later.length = 0; this.hold = 0;
    if (was) { this.fx.clear(); this.actors.pets([]); const me = this.seatsBy.get(this.myId); if (me) { me.p.st = 0; me.p.yaw = this.kind === 'lobby' ? -me.x * 0.04 : MENU[me.at].yaw; } }
    if (!s) return;
    const me = this.seatsBy.get(this.myId);
    if (!me) { this.slot = null; return; }
    const solo = this.solo && this.kind === 'lobby';
    this.dummyAt.x = me.x + (solo ? 2.3 : 1.6); this.dummyAt.z = me.z + (solo ? 1.7 : 2.1);
    me.p.yaw = Math.atan2(this.dummyAt.x - me.x, this.dummyAt.z - me.z);
    this.demoT = was ? 0.15 : 0.35;
  }
  private emit(e: GameEvent): void { this.actors.event(e); this.fx.event(e, this.ctx); }
  private after(sec: number, fn: () => void): void { this.later.push({ t: this.t + sec, fn }); }
  private strike(heavy = false, el?: Elem): void {
    const d = this.dummyAt;
    this.hurt = heavy ? 0.6 : 0.4;
    this.fx.event({ k: 'hit', id: -1, by: this.myId, x: d.x, z: d.z, dmg: 1, heavy, crit: false, el, blocked: false }, this.ctx);
  }
  private zone(kind: ZoneKind, r: number, sec: number): void {
    const zid = this.zid++;
    this.emit({ k: 'zone', zid, kind, x: this.dummyAt.x, z: this.dummyAt.z, r, until: 1e12 });
    this.after(sec, () => this.emit({ k: 'zoneEnd', zid }));
  }
  private telegraph(shape: Shape, x: number, z: number, yaw: number, dur: number, el: Elem): void {
    const tid = this.zid++, t0 = this.ctx.now();
    this.emit({ k: 'tele', tid, kind: 'ally', shape, x, z, yaw, t0, t1: t0 + dur, el });
    this.after(dur, () => this.emit({ k: 'teleEnd', tid, hit: true }));
  }
  private cast(s: Slot, me: Seat): number {
    const cls = me.p.cls, d = this.dummyAt, def = CLASSES[cls].skills[s], far = Math.hypot(d.x - me.x, d.z - me.z), id = this.myId;
    const c = CLASSES[cls];
    if (s === 'b' && (c.beat || c.gaze)) { this.hold = 2; me.p.st = c.beat ? PF.BEAT : PF.GAZE; return 2.5; }
    if (s === 'b' && (c.guard || c.tie)) { this.hold = 1.5; if (c.guard) me.p.st = PF.BLOCK; return 1.9; }
    if (s === 'b' && c.elem) this.el = this.el === 'fire' ? 'ice' : this.el === 'ice' ? 'shock' : 'fire';
    const el = c.elem ? this.el : undefined;
    me.p.el = el;
    this.emit({ k: 'skill', id, s, n: this.combo, q: 0, x: me.x, z: me.z, ax: d.x, az: d.z, el });
    if (cls === 'heracles' || cls === 'orpheus' || cls === 'medusa') return this.castNew(s, me, cls);
    if (cls === 'perseus' || cls === 'odysseus' || cls === 'circe') return this.cast3(s, me, cls);
    if (s === 'a') {
      if (c.combo) { this.combo = (this.combo + 1) % 3; this.after(0.16, () => this.strike(this.combo === 0)); return 0.75; }
      const pid = -(this.zid++), speed = def.speed!, look = c.shot === 'elem' ? this.el : c.shot!;
      this.emit({ k: 'proj', pid, by: id, q: 0, look, x: me.x, z: me.z, yaw: me.p.yaw, speed, range: far });
      this.after(far / speed, () => { this.emit({ k: 'projEnd', pid, x: d.x, z: d.z, hit: true }); this.strike(false, el); });
      return 0.75;
    }
    if (cls === 'warrior') {
      if (s === 'q') { this.actors.lunge(id, far - 1); this.after(0.15, () => this.strike(true)); } else this.after(0.2, () => this.strike(true));
    } else if (cls === 'mage') {
      if (s === 'r') {
        // đường xe vừa qua hình nộm; mũi xe tới nó sau khi vệt nắng đầy
        this.telegraph({ k: 'line', l: far + 2.5, w: 2.4 }, me.x, me.z, me.p.yaw, def.delay!, 'fire');
        this.after(def.delay! + far / HELIOS.speed, () => this.strike(true, 'fire'));
      } else if (s === 'q') this.after(def.delay!, () => this.strike(true, this.el));
    } else if (cls === 'healer') {
      if (s === 'q') this.zone('spring', 2, 1.3);
      else { this.telegraph({ k: 'circle', r: 2.2 }, d.x, d.z, 0, def.delay!, 'shock'); this.after(def.delay!, () => this.strike(true, 'shock')); }
    } else if (s === 'b') this.after(0.4, () => this.zone('oil', 1.8, 1.1));
    else if (s === 'q') this.after(0.15, () => this.strike());
    else { this.zone('rain', 2.2, 1.8); for (const t of [0.35, 0.8, 1.25]) this.after(t, () => this.strike()); }
    return s === 'r' ? 2.4 : 1.6;
  }
  private castNew(s: Slot, me: Seat, cls: 'heracles' | 'orpheus' | 'medusa'): number {
    const d = this.dummyAt, id = this.myId, skills = CLASSES[cls].skills, far = Math.hypot(d.x - me.x, d.z - me.z);
    if (cls === 'heracles') {
      if (s === 'a') { this.combo = (this.combo + 1) % 2; this.after(0.16, () => this.strike(this.combo === 0)); return 0.9; }
      const far9 = { x: me.x, z: me.z, yaw: me.p.yaw };
      if (s === 'r') {
        const r = (skills.r.shape as { r: number }).r, dur = skills.r.dur!;
        me.p.st = PF.DOME; this.hold = dur;
        this.emit({ k: 'dome', id, x: me.x, z: me.z, r, until: this.ctx.now() + dur });
        this.after(dur, () => { this.emit({ k: 'skyfall', id, x: me.x, z: me.z, r }); this.strike(true); });
        return 2.6;
      }
      if (s === 'q') { this.emit({ k: 'quake', id, ...far9, l: 9, w: 2.4, speed: HERCULES.quake }); this.after(far / HERCULES.quake, () => this.strike(true)); return 2; }
      // Vật: hình nộm không nhấc được nên diễn cú đấm
      this.after(0.2, () => this.strike(true));
    } else if (cls === 'orpheus') {
      if (s === 'a') {
        const pid = -(this.zid++), speed = skills.a.speed!;
        this.emit({ k: 'proj', pid, by: id, q: 0, look: 'note', x: me.x, z: me.z, yaw: me.p.yaw, speed, range: far });
        this.after(far / speed, () => { this.emit({ k: 'projEnd', pid, x: d.x, z: d.z, hit: true }); this.strike(); });
        return 0.75;
      }
      if (s === 'q') this.emit({ k: 'river', id, x: me.x, z: me.z, yaw: me.p.yaw, l: 9, w: 2.4, until: this.ctx.now() + 4 });
      if (s === 'r') this.emit({ k: 'train', id, t0: this.ctx.now() + ORPHEUS.train.delay, until: this.ctx.now() + 3 });
    } else {
      if (s === 'a') { this.after(0.1, () => this.strike()); return 0.75; }
      if (s === 'q') { this.emit({ k: 'asps', id, x: me.x, z: me.z, at: [{ id: 0, x: d.x, z: d.z }], dur: skills.q.delay! }); this.after(skills.q.delay!, () => this.strike()); }
      else this.after(0.2, () => this.strike(true));
    }
    return s === 'r' ? 2.4 : 2;
  }
  private cast3(s: Slot, me: Seat, cls: 'perseus' | 'odysseus' | 'circe'): number {
    const d = this.dummyAt, id = this.myId, c = CLASSES[cls], far = Math.hypot(d.x - me.x, d.z - me.z);
    if (s === 'a') {
      if (c.combo) { this.combo = (this.combo + 1) % c.combo; this.after(0.16, () => this.strike()); return 0.6; }
      const pid = -(this.zid++), speed = c.skills.a.speed!;
      this.emit({ k: 'proj', pid, by: id, q: 0, look: c.shot as Exclude<typeof c.shot, 'elem' | undefined>, x: me.x, z: me.z, yaw: me.p.yaw, speed, range: far });
      this.after(far / speed, () => { this.emit({ k: 'projEnd', pid, x: d.x, z: d.z, hit: true }); this.strike(); });
      return 0.9;
    }
    if (cls === 'perseus') {
      if (s === 'r') { me.p.st = PF.SKY; this.hold = c.skills.r.dur!; return 2; }
      me.p.st = s === 'b' ? PF.HIDDEN : PF.MIRROR; this.hold = 1.6;
    } else if (cls === 'odysseus') {
      if (s === 'b') this.after(0.4, () => this.zone('oil', 1.8, 1.1));
      else if (s === 'q') { this.zone('snare', 1.15, 2); }
      else { const zid = this.zid++, t0 = this.ctx.now(); this.emit({ k: 'zone', zid, kind: 'horse', x: d.x, z: d.z, r: 1, until: t0 + 1.8 }); this.after(1.8, () => { this.emit({ k: 'zoneEnd', zid }); this.strike(true, 'fire'); }); return 2.8; }
    } else if (s === 'b') this.after(0.3, () => this.zone('wine', 1.8, 1.4));
    else if (s === 'r') {
      this.actors.pets([-1, 0, 1].map((k) => ({ id: -100 - k, kind: k ? 'wolf' as const : 'lion' as const, x: me.x + k * 1.3, z: me.z + 1.2, yaw: me.p.yaw, bite: false })));
      this.after(2.2, () => this.actors.pets([]));
      return 2.8;
    }
    return 2.2;
  }
  private updateDemo(dt: number): void {
    const me = this.seatsBy.get(this.myId);
    this.rise += ((this.slot ? 1 : 0) - this.rise) * damp(this.slot ? 14 : 9, dt);
    for (let i = this.later.length - 1; i >= 0; i--) if (this.later[i]?.t <= this.t) this.later.splice(i, 1)[0].fn();
    if (this.slot && me && (this.demoT -= dt) <= 0) this.demoT = this.cast(this.slot, me);
    if (this.hold > 0 && me) {
      this.hold -= dt;
      if (me.p.cls === 'healer') {
        this.fx.tether(1, this.actors.hand(this.myId, this.v), this.tip.set(this.dummyAt.x, 1.2, this.dummyAt.z));
        if (this.hold % 0.5 < dt) this.hurt = 0.25;
      } else if (this.hold <= 0) me.p.st = 0;
    }
    const d = this.dummy;
    if (!d) return;
    this.hurt = Math.max(0, this.hurt - dt);
    d.visible = this.rise > 0.01;
    d.position.set(this.dummyAt.x, DUMMY_DOWN * (1 - this.rise), this.dummyAt.z);
    d.rotation.set(Math.sin(this.hurt * 34) * this.hurt * 0.5, 0, Math.cos(this.hurt * 27) * this.hurt * 0.35);
  }
  private tip = new THREE.Vector3();

  // ── camera ──
  private copy(a: Pose, b: Pose): void { a.pos.copy(b.pos); a.to.copy(b.to); a.fov = b.fov; a.ox = b.ox; a.oy = b.oy; }
  private frame(aspect: number, still: boolean): void {
    const g = this.goal, sway = still ? 0 : 1, tan = (f: number) => Math.tan((f * Math.PI) / 360);
    if (this.kind === 'menu') {
      // chừa cột trái cho bảng nút: đẩy khung cảnh sang phải
      const back = Math.max(1, 1.55 / aspect);
      g.fov = 36; g.ox = -0.14; g.oy = 0;
      g.to.set(0, 2.3, -2); g.pos.set(Math.sin(this.t * 0.17) * 0.45 * sway, 2.3 + 2.2 * back + Math.sin(this.t * 0.23) * 0.12 * sway, -2 + 15.6 * back);
    } else if (this.kind === 'lobby') {
      // dải chọn class che 34% dưới: đẩy cảnh lên
      const d = this.solo ? 11.5 : Math.max(14.8, 7.35 / (tan(30) * aspect));
      g.fov = 30; g.ox = 0; g.oy = 0.14;
      g.to.set(0, 1.35, -3.2); g.pos.set(Math.sin(this.t * 0.2) * 0.2 * sway, 1.35 + d * 0.19, -3.2 + d * 0.982);
    } else this.rooms.frame(g, aspect, sway, this.entering);
  }
  private camera(dt: number, cam: THREE.PerspectiveCamera, calm: boolean): void {
    const w = window.innerWidth, h = window.innerHeight, c = this.cur, g = this.goal;
    this.frame(w / h, calm);
    if (this.entering >= 0 && !isRoom(this.kind)) {
      const k = Math.min(1, this.entering / ENTER) ** 2.4, f = this.from;
      c.pos.set(f.pos.x * (1 - k), f.pos.y + (2.6 - f.pos.y) * k, f.pos.z + (-8.2 - f.pos.z) * k);
      c.to.set(f.to.x * (1 - k), f.to.y + (2.7 - f.to.y) * k, f.to.z + (-12 - f.to.z) * k);
      c.fov = f.fov; c.ox = f.ox * (1 - k); c.oy = f.oy * (1 - k);
    } else {
      const k = this.snap || calm || this.entering >= 0 ? 1 : damp(4, dt);
      c.pos.lerp(g.pos, k); c.to.lerp(g.to, k); c.fov += (g.fov - c.fov) * k; c.ox += (g.ox - c.ox) * k; c.oy += (g.oy - c.oy) * k;
      this.snap = false;
    }
    cam.position.copy(c.pos);
    cam.fov = c.fov;
    cam.setViewOffset(w, h, c.ox * w, c.oy * h, w, h);
    cam.lookAt(c.to);
    cam.updateMatrixWorld();
    this.focus.set(c.to.x, isRoom(this.kind) ? c.to.y : 0.8, c.to.z + 1);
    this.dist = 20;
  }

  marks(): readonly SeatMark[] { return this.list; }
  private mark(cam: THREE.Camera): void {
    this.list.length = 0;
    if (isRoom(this.kind)) this.rooms.mark(cam, this.list, this.pool);
    if (this.kind !== 'lobby') return;
    const w = window.innerWidth, h = window.innerHeight, n = this.solo ? 1 : 4;
    for (let i = 0; i < n; i++) {
      const at = this.solo ? MINE : i, m = this.pool[i];
      let s: Seat | undefined;
      for (const q of this.seatsBy.values()) if (q.at === at) s = q;
      const x = this.solo ? 0 : ARC[at][0], z = this.solo ? -3.3 : ARC[at][1];
      this.v.set(x, 0, z + 1.3).project(cam);
      m.wait = !!s && !ready(HEROES[s.p.cls]);
      m.id = s?.p.id ?? 0; m.x = (this.v.x * 0.5 + 0.5) * w; m.y = (0.5 - this.v.y * 0.5) * h;
      this.v.set(x, PLINTH + 2.6, z).project(cam);
      m.hx = (this.v.x * 0.5 + 0.5) * w; m.hy = (0.5 - this.v.y * 0.5) * h;
      this.list.push(m);
    }
  }

  /** sảnh: trỏ hay chạm vào thẻ thì tải trước */
  preload(c: ClassId): void { void this.actors.want([c]); }

  update(dt: number, _t: number, cam: THREE.PerspectiveCamera): void {
    // sương chỉ ở ngoài trời: trong các khu hầm nó làm bạc cửa xa và bậc thang
    MIST.density = this.out.visible ? 0.9 : this.air === 'camp' ? 0 : 0.4;
    if (!this.root.visible) return;
    this.t += dt;
    const t = this.t, calm = !!this.ui?.classList.contains('calm');
    U.time.value = t % 1000;
    if (this.entering >= 0) {
      const stairs = this.kind === 'descend', end = stairs ? DIVE : ENTER;
      this.entering += dt;
      if (this.grille && !stairs) this.grille.position.y = 4.3 * ease(0, 0.45, this.entering);
      const k = stairs ? ease(0.15, DIVE - 0.03, this.entering) : ease(0.65, ENTER - 0.03, this.entering);
      this.black.visible = k > 0; this.black.material.uniforms.k.value = k;
      if (this.entering >= end) { this.entering = end; this.done?.(); }
    } else if (this.cover >= 0) {
      this.cover += dt;
      if (this.pending && this.cover >= COVER / 2) { this.go(this.pending); this.snap = true; this.cover = COVER / 2; }
      const k = 1 - Math.abs(this.cover / (COVER / 2) - 1);
      this.black.visible = k > 0; this.black.material.uniforms.k.value = k;
      if (this.cover >= COVER) this.cover = -1;
    }
    if (this.rooms.waiting) { this.cover = COVER / 2; this.black.visible = true; this.black.material.uniforms.k.value = 1; }
    this.camera(dt, cam, calm);
    this.relayout();
    this.updateDemo(dt);
    this.updateSeats();
    this.actors.update(dt, t, cam);
    this.effects(dt, t);
    this.mark(cam);
  }
  /** bệ chỉ xếp lại khi đổi kiểu chơi */
  private relayout(): void {
    const key = this.kind === 'lobby' && this.solo ? 1 : 0;
    if (key !== this.layout) { this.layout = key; this.apply(); }
  }
  private layout = 0;
  private warmth = 1;
  private updateSeats(): void {
    const t = this.t;
    for (const s of this.menu) {
      if (this.slot || t < s.next) continue;
      const m = MENU[s.at], [clip, dur] = m.acts[s.act++ % m.acts.length];
      this.actors.gesture(s.p.id, clip, dur);
      s.next = t + m.every;
    }
    if (this.kind === 'lobby') for (const s of this.seatsBy.values()) {
      if (!s.ready || this.slot || t < s.next) continue;
      this.actors.gesture(s.p.id, 'Cheer', 1.3);
      s.next = t + 3.2;
    }
    if (this.king) this.actors.players(this.views, -1);
  }
  private effects(dt: number, t: number): void {
    const P = this.sprites, M = this.mist, L = this.lights;
    P.begin(); M.begin(); this.rings.begin(); this.rings.time.value = t % 1000;
    if (isRoom(this.kind)) {
      this.rooms.update(dt, t, this.entering, P, this.rings);
      P.end(); M.end(); this.rings.end();
      return;
    }
    const flick = 1 + Math.sin(t * 13) * 0.07 + Math.sin(t * 7.3) * 0.08;
    // ở sảnh người đứng trên bệ: lửa dịu lại, thêm sáng trắng phía trước cho mặt và áo còn đọc được màu
    const lobby = this.kind === 'lobby', k = damp(4, dt);
    this.warmth += ((lobby ? 0.4 : 1) - this.warmth) * k;
    L[0].intensity = 22 * this.warmth * flick; L[1].intensity = 4 * this.warmth * flick;
    L[2].intensity = 9 * (2 - flick); L[3].intensity = 9 * flick;
    L[4].intensity = 8 + Math.sin(t * 2.1) * 2;
    L[7].intensity += ((lobby ? 24 : 9) - L[7].intensity) * k;
    // lửa trại: lưỡi lửa, quầng, tàn bay
    for (let i = 0; i < 11; i++) {
      const u = (t * (0.9 + rand(i) * 0.5) + rand(i + 3)) % 1, r = 0.45 * rand(i + 5) * (1 - u), a = i * 2.4, s = (1.15 - u * 0.75) * (i < 3 ? 1.35 : 0.85);
      P.push(Math.cos(a) * r, 0.45 + u * 0.9, FIRE_Z + Math.sin(a) * r, SH.FLAME, s * 0.8, s * 1.25, 1, 0.45 - u * 0.25, 0.04, 0.8 * (1 - u * u), i);
    }
    P.push(0, 0.8, FIRE_Z, SH.GLOW, 4.2 * flick, 3.4 * flick, 1, 0.42, 0.08, 0.28);
    for (let i = 0; i < 26; i++) {
      const u = (t * (0.22 + rand(i) * 0.2) + rand(i + 30)) % 1;
      P.push(Math.sin(t * 1.3 + i) * 0.5 * u + (rand(i + 60) - 0.5) * 0.9, 0.6 + u * (2.5 + rand(i + 2) * 2), FIRE_Z + Math.cos(t + i * 2) * 0.4 * u, SH.GLOW, 0.11, 0.11, 1, 0.6, 0.15, (1 - u) * 0.95);
    }
    for (const [x, y, z] of BRAZIERS) {
      for (let i = 0; i < 4; i++) { const u = (t * 1.2 + i / 4 + x) % 1, s = 0.75 * (1 - u * 0.6); P.push(x + Math.sin(i * 3) * 0.12, y + 0.2 + u * 0.55, z, SH.FLAME, s, s * 1.4, 1, 0.45, 0.05, 1 - u, i + x); }
      P.push(x, y + 0.4, z, SH.GLOW, 2.2 * flick, 2.2 * flick, 1, 0.4, 0.08, 0.3);
    }
    for (const [x, y, z] of LAMPS) {
      const s = 1 + Math.sin(t * 5 + x * 3) * 0.14;
      P.push(x, y + 0.34, z + 0.12, SH.FLAME, 0.3 * s, 0.5 * s, 0.15, 0.9, 0.7, 0.85, x);
      P.push(x, y + 0.34, z + 0.1, SH.GLOW, 1.5 * s, 1.5 * s, 0.2, 0.85, 0.7, 0.3);
    }
    // đom đóm
    for (let i = 0; i < 34; i++) {
      const x = (rand(i + 100) - 0.5) * 22 + Math.sin(t * 0.3 + i) * 0.9, y = 0.5 + rand(i + 200) * 3 + Math.sin(t * 0.7 + i * 2) * 0.3, z = -9 + rand(i + 300) * 15 + Math.cos(t * 0.25 + i) * 0.8;
      P.push(x, y, z, SH.GLOW, 0.14, 0.14, 0.65, 1, 0.45, 0.35 + 0.6 * Math.max(0, Math.sin(t * 1.7 + i * 5)));
    }
    // quầng trăng
    P.push(7.5, 10, -34.2, SH.GLOW, 17, 17, 0.45, 0.6, 1, 0.34);
    P.push(7.5, 10, -34.1, SH.GLOW, 8.5, 8.5, 0.7, 0.8, 1, 0.4);
    // sương thấp trôi
    for (let i = 0; i < 40; i++) {
      const x = ((rand(i + 400) * 40 + t * (0.12 + rand(i) * 0.18)) % 40) - 20, z = -15 + rand(i + 500) * 17, fade = Math.min(1, (20 - Math.abs(x)) / 5);
      M.push(x, 0.35, z, SH.SMOKE, 5.5, 1.7, 0.2, 0.27, 0.48, (z < -7 ? 0.2 : 0.09) * fade, i);
    }
    // di vật xoay nổi, hạt sáng bay lên
    this.relics.forEach((g, i) => {
      g.rotation.y = t * 0.8 + i; g.position.y = 1.3 + Math.sin(t * 1.6 + i * 2) * 0.1;
      const c = this.col.setHex(RELICS[i][3]);
      P.push(g.position.x, 1.75, g.position.z - 0.4, SH.GLOW, 1.8, 1.8, c.r, c.g, c.b, 0.22);
      for (let k = 0; k < 7; k++) { const u = (t * 0.4 + k / 7) % 1, a = k * 2.4 + t; P.push(g.position.x + Math.cos(a) * 0.5, 1.1 + u * 1.3, g.position.z + Math.sin(a) * 0.5, SH.STAR, 0.16, 0.16, c.r, c.g, c.b, 1 - u); }
    });
    this.kingFx(dt, t);
    this.seatFx(t);
    P.end(); M.end(); this.rings.end();
  }
  private kingFx(dt: number, t: number): void {
    const k = this.king;
    if (!k) return;
    // chu kỳ 9 giây: mắt sáng dần, chớp hai cái; thỉnh thoảng cúi nhìn ra
    const c = t % 9, open = ease(0.4, 1.4, c) * (1 - ease(8.2, 8.8, c)), blink = (c > 3.6 && c < 3.75) || (c > 3.95 && c < 4.08) ? 0 : 1;
    const flare = this.entering >= 0 ? ease(0.1, 0.35, this.entering) : 0;
    this.kingEye.value.setRGB(0.55, 0.12, 1).multiplyScalar(Math.max(open * blink * 3.2, flare * 9));
    const peek = t % 23, lean = ease(11, 12.5, peek) * (1 - ease(15, 16.5, peek));
    k.root.position.z = -10.4 + lean * 0.7; k.root.rotation.x = lean * 0.16;
    k.animate(dt * 0.6);
    const head = Math.max(open * blink, flare);
    if (head > 0.02) this.sprites.push(0, 2.7 - lean * 0.25, -8.9, SH.GLOW, 2.4 + flare * 2, 1.2 + flare, 0.5, 0.1, 0.9, head * 0.16 + flare * 0.4);
  }
  /** chơi chung: màu ghế thay màu class */
  tint: ((id: number) => string | undefined) | null = null;
  private hue(s: Seat): number { const c = this.tint?.(s.p.id); return c ? parseInt(c.slice(1), 16) : CLASSES[s.p.cls].color; }
  private seatFx(t: number): void {
    const P = this.sprites, T = this.trims;
    if (!T) return;
    for (let i = 0; i < 4; i++) {
      let s: Seat | undefined;
      if (this.kind === 'lobby') for (const q of this.seatsBy.values()) if (q.at === i) s = q;
      if (s) T.setColorAt(i, this.col.setHex(this.hue(s)).multiplyScalar(s.p.dim ? 0.3 : s.ready ? 2.2 + Math.sin(t * 4) * 0.35 : 0.75));
      else T.setColorAt(i, this.col.setRGB(0.07, 0.08, 0.13));
      if (!s) continue;
      const c = this.col.setHex(this.hue(s));
      if (s.ready && !s.p.dim) {
        P.push(s.x, PLINTH + 0.2, s.z, SH.GLOW, 3.4, 1.4, c.r, c.g, c.b, 0.4);
        for (let k = 0; k < 8; k++) { const u = (t * 0.5 + k / 8) % 1, a = k * 2.4; P.push(s.x + Math.cos(a) * 1.05, PLINTH + u * 2.4, s.z + Math.sin(a) * 1.05, SH.STAR, 0.18, 0.18, c.r, c.g, c.b, 1 - u); }
      }
      const age = t - s.born;
      if (age < 0.8) {
        const u = age / 0.8;
        for (let k = 0; k < 14; k++) { const a = k * 0.449 + i, r = 0.3 + u * 1.1; P.push(s.x + Math.cos(a) * r, PLINTH + 0.3 + rand(k) * 1.8 + u * 0.5, s.z + Math.sin(a) * r, SH.SMOKE, 0.7 + u, 0.7 + u, 0.35 + c.r * 0.4, 0.35 + c.g * 0.4, 0.4 + c.b * 0.4, (1 - u) * 0.55, k); }
        this.rings.push(s.x, PLINTH + 0.06, s.z, 0.4 + u * 1.5, DE.SHOCK, this.hue(s), 1 - u, 0, 0, u);
      }
    }
    if (T.instanceColor) T.instanceColor.needsUpdate = true;
  }
}
