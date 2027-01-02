// Bốn khu trong hầm của cảnh trại: chọn phép, xuống cầu thang, thắng, thua. Mỗi khu một nhóm đặt cách xa nhau, chỉ hiện khu đang xem.
import type { Juice } from '@hub/core/juice.ts';
import type { MomentName } from '../feel.ts';
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import { BOONS, CLASSES } from '../../../shared/config.ts';
import type { ChapterId } from '../../../shared/chapters.ts';
import type { ClassId, Fate } from '../../../shared/types.ts';
import type { CampSeat, CampSky, CampView, RelicMark, SeatMark, ViewPlayer } from '../contracts.ts';
import { waitGem } from './assets.ts';
import { Actor, Actors } from './actors.ts';
import { ForestEnd, type EndScene } from './camp-forest.ts';
import { LakeEnd } from './camp-lake.ts';
import { Decals, DE } from './fx-decals.ts';
import { shiny } from './materials.ts';
import { SH, Sprites } from '@hub/core/render/particles.ts';
import { FOES, HEROES, ready, strideSpeed } from './rigs.ts';
import { CANDLES, PERIOD, RISE, WICKS, SLOPE, WALL_X, boneArm, relicHall, stairDoor, stairFlight, throneHall, treasury } from './camp-rooms-set.ts';

export type Room = Exclude<CampView, 'menu' | 'lobby'>;
export interface Pose { pos: THREE.Vector3; to: THREE.Vector3; fov: number; /** lệch khung theo tỉ lệ màn hình */ ox: number; oy: number }
export const isRoom = (v: CampView): v is Room => v !== 'menu' && v !== 'lobby';

const AT: Record<Room, number> = { relics: 100, descend: 200, win: 300, lose: 400 };
const rand = (i: number) => { const v = Math.sin(i * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const ease = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** bệ di vật; bệ thứ tư là lời thì thầm, nằm lệch trong tối */
const SPOTS = [[-3.6, 0, -1.3], [0, 0, -2.1], [3.6, 0, -1.3], [6.9, 0, -2.9]];
const FLOAT_Y = 1.95, DOOR_Z = -17;
/** bệ lời thì thầm luôn toả tím, đèn nhạt để còn thấy màu xương và giấy */
const WHISPER = [0x8a40d8, 0x8a40d8];
/** chỗ đứng theo khu, người đầu là mình */
const SLOTS: Record<Room, number[][]> = {
  relics: [[-1.8, 0.3], [1.8, 0.3], [-5.5, 0.4], [5.4, 0.5]],
  descend: [[0, -1.7], [-1.75, -0.2], [1.75, 0.1], [-2.1, 1.6]],
  win: [[-1.25, 0.2], [1.35, 0.2], [-3.4, 0.9], [3.5, 0.9]],
  lose: [[-1.7, 0.2], [1.6, 0.8], [-3.9, 1.3], [3.9, 0]],
};
/** thắng: mỗi class mừng một kiểu */
const PARTY: Record<ClassId, { clip: string; hop: number }> = {
  warrior: { clip: 'Cheer', hop: 0.55 }, mage: { clip: 'Spellcast_Raise', hop: 0 }, healer: { clip: 'Cheer', hop: 0.3 }, archer: { clip: 'Cheer', hop: 0.45 },
  heracles: { clip: 'Cheer', hop: 0.35 }, orpheus: { clip: 'Spellcast_Raise', hop: 0 }, medusa: { clip: 'Spellcast_Long', hop: 0 },
  perseus: { clip: 'Cheer', hop: 0.6 }, odysseus: { clip: 'Cheer', hop: 0.3 }, circe: { clip: 'Spellcast_Raise', hop: 0 },
};
const HUES: Record<string, number> = {
  might: 0xff7a4a, vigor: 0x7dff8a, swift: 0xffe2a0, haste: 0xffb040, leech: 0xc060ff, breaker: 0xff4a3a, ember: 0xff6a20, deepfreeze: 0x80d8ff,
  wall: 0x6fb8ff, twin: 0xb89bff, bloom: 0x5affd0, pierce: 0xb0ff60, pact: 0xff2a5a,
};
/** phép đôi mang màu của hai class */
function hues(id: string): [number, number] {
  const b = BOONS[id];
  if (b?.duo && b.cls) return [CLASSES[b.cls].color, CLASSES[b.duo].color];
  const c = HUES[id] ?? 0xffe2a0;
  return [c, c];
}

interface Seat { p: ViewPlayer; x: number; z: number; yaw: number; ready: boolean; next: number }
interface Slot { g: THREE.Group; body: THREE.Mesh; glow: THREE.Mesh; mat: THREE.MeshBasicMaterial; plinth: THREE.Mesh; on: boolean; hue: [number, number]; up: number }

export class CampRooms {
  readonly root = new THREE.Group();
  private actors: Actors;
  private lights: THREE.PointLight[];
  private juice: Juice<MomentName>;
  private zones = { relics: new THREE.Group(), descend: new THREE.Group(), win: new THREE.Group(), lose: new THREE.Group() };
  private kind: Room = 'relics';
  private seats: Seat[] = [];
  private t = 0; private age = 0;
  private boons: Map<string, THREE.BufferGeometry> = new Map();
  private slots: Slot[] = [];
  private offers: readonly string[] = []; private whisper: string | null = null;
  private spots: RelicMark[] = []; private hovered: number | null = null;
  private taken = -1; private takeT = 0; private dim = 0;
  private arm: THREE.Mesh | null = null;
  private stairs: THREE.Mesh | null = null; private torch: THREE.Mesh | null = null;
  private walk = 0; private pace = 2; private progress = 0; private deep = 0;
  private king: Actor | null = null; private kingAct = 0; private kingNext = 0;
  private confetti: THREE.InstancedMesh | null = null; private coins: THREE.InstancedMesh | null = null;
  /** màn kết ngoài trời: bìa rừng của chương 3, hồ và cửa hang cáo của chương 4 */ private outs = { 3: new ForestEnd(), 4: new LakeEnd() }; private ends: EndScene = this.outs[3]; /** thắng, thua diễn ra ngoài trời */ private wild = false;
  private v = new THREE.Vector3(); private w = new THREE.Vector3();
  private col = new THREE.Color(); private col2 = new THREE.Color();
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private sc = new THREE.Vector3();

  constructor(actors: Actors, lights: THREE.PointLight[], juice: Juice<MomentName>) {
    this.actors = actors; this.lights = lights; this.juice = juice;
    for (const k of Object.keys(AT) as Room[]) { const g = this.zones[k]; g.position.x = AT[k]; g.visible = false; this.root.add(g); }
    for (const o of Object.values(this.outs)) for (const k of ['win', 'lose'] as const) { const g = o[k]; g.position.x = AT[k]; g.visible = false; this.root.add(g); }
    this.root.visible = false;
  }

  load(parts: Map<string, THREE.BufferGeometry>, boons: Map<string, THREE.BufferGeometry>, solid: THREE.Material): void {
    this.boons = boons;
    const add = (zone: Room, g: THREE.BufferGeometry, cast = false, mat: THREE.Material = solid) => { const mesh = new THREE.Mesh(g, mat); mesh.castShadow = cast; mesh.receiveShadow = true; this.zones[zone].add(mesh); return mesh; };
    // sàn đá mài soi người, di vật, cột sáng; lưới gộp cả đồ nên chỉ lấy mặt sát đất
    const polished = shiny(solid, { amount: 0.3, rim: 0.85, blur: 0.4, far: 7, under: 0.45 });
    add('relics', relicHall(parts, SPOTS), false, polished);
    const plinth = parts.get('relicPlinth') ?? new THREE.CylinderGeometry(0.5, 0.55, 1.05);
    const stub = new THREE.OctahedronGeometry(0.5);
    stub.setAttribute('color', new THREE.BufferAttribute(new Float32Array(stub.attributes.position.count * 3).fill(1), 3));
    for (const [x, , z] of SPOTS) {
      const p = add('relics', plinth, true); p.position.set(x, 0.18, z);
      const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ vertexColors: true });
      this.zones.relics.add(g);
      const body = new THREE.Mesh(stub, solid), glow = new THREE.Mesh(stub, mat);
      body.castShadow = true; glow.visible = false; g.add(body, glow);
      this.slots.push({ g, body, glow, mat, plinth: p, on: false, hue: [0, 0], up: 0 });
    }
    this.arm = add('relics', boneArm(), true); this.arm.position.set(SPOTS[3][0], 1.1, SPOTS[3][2]);

    this.stairs = add('descend', stairFlight(parts));
    this.stairs.frustumCulled = false;
    add('descend', stairDoor(DOOR_Z));
    add('descend', new THREE.PlaneGeometry(30, 30), false, new THREE.MeshBasicMaterial({ color: 0x07050f, fog: false })).position.set(0, DOOR_Z * SLOPE, DOOR_Z - 5);
    this.torch = add('descend', parts.get('dun_torch_lit') ?? stub, true);
    const hero = Object.values(HEROES).find(ready)!;
    this.pace = strideSpeed(hero.file, 'Walking_A') * hero.scale;

    add('win', treasury(parts), false, polished);
    const bit = new THREE.PlaneGeometry(0.16, 0.24);
    this.confetti = new THREE.InstancedMesh(bit, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 220);
    for (let i = 0; i < 220; i++) this.confetti.setColorAt(i, this.col.setHex([0xff5a6a, 0xffd23a, 0x5ad8ff, 0x8dff6a, 0xd47bff][i % 5]));
    this.coins = new THREE.InstancedMesh(parts.get('dun_coin') ?? stub, solid, 40);
    this.confetti.frustumCulled = this.coins.frustumCulled = false;
    this.zones.win.add(this.confetti, this.coins);

    add('lose', throneHall(parts), false, polished);
    const k = new Actor(FOES.king, false);
    k.reset(0, 0, 0); k.root.scale.setScalar(1.6); k.root.position.set(0, 0.8, -4.7); k.both('Idle_Combat', 0.01); k.mesh.castShadow = true;
    this.king = k; this.zones.lose.add(k.root);
    this.dress();
  }

  show(kind: Room | null): void {
    this.root.visible = !!kind;
    for (const k of Object.keys(AT) as Room[]) this.zones[k].visible = k === kind && !this.outside(k);
    for (const o of Object.values(this.outs)) for (const k of ['win', 'lose'] as const) o[k].visible = k === kind && this.wild && o === this.ends;
    if (kind && this.outside(kind)) this.ends.start?.();
    if (kind) { if (kind !== this.kind) this.age = 0; this.kind = kind; }
  }
  /** màn kết sắp tới ở ngoài trời, kèm số phận con cọp; null = trong hầm */
  outdoors(e: { chapter: ChapterId; fate?: Fate; floor: number } | null): void { this.wild = !!e; if (!e) return; this.ends = this.endsOf(e.chapter); this.ends.fate = e.fate; void this.ends.load(e.floor); }
  private endsOf(ch: ChapterId): EndScene { return this.outs[ch === 4 ? 4 : 3]; }
  loadEnds(floor: number, ch: ChapterId): Promise<void> { return this.endsOf(ch).load(floor); }
  /** bầu trời của khu này */ sky(k: CampView): CampSky { return !this.outside(k) ? 'camp' : this.ends === this.outs[4] ? (k === 'win' ? 'lake' : 'cave') : k; }
  outside(k: CampView): k is 'win' | 'lose' { return this.wild && (k === 'win' || k === 'lose'); }
  /** màn kết ngoài rừng: màn hình dọc thì camera lùi xa thêm chừng này (m), sương phải lùi theo */ far = 0;
  /** đang xem cảnh mà model chưa về */ get waiting(): boolean { return this.outside(this.kind) && !this.ends.ready; }
  /** xếp người vào chỗ của khu đang xem, mình đứng chỗ đầu; trả về danh sách cho Actors */
  sit(list: CampSeat[]): ViewPlayer[] {
    const old = this.seats, x0 = AT[this.kind];
    this.seats = [...list].sort((a, b) => +b.me - +a.me).slice(0, 4).map((c, i) => {
      let [x, z] = SLOTS[this.kind][i];
      if (list.length === 1 && (this.kind === 'win' || this.kind === 'lose')) x = 0;
      const yaw = this.kind === 'relics' ? Math.atan2(-x * 0.7, -2 - z) : this.kind === 'descend' ? Math.PI : this.kind === 'win' ? -x * 0.05 : [2.2, -1.9, 0.7, -0.9][i];
      const was = old.find((s) => s.p.id === c.id);
      const s: Seat = { p: { id: c.id, cls: c.cls, x: x0 + x, y: 0, z, yaw, hp: 1, mhp: 1, sh: 0, st: 0, dim: c.away }, x, z, yaw, ready: c.ready, next: c.ready && !was?.ready ? this.t : was?.next ?? this.t + i * 0.4 };
      if (this.kind === 'descend') this.actors.poses.set(c.id, 'Walking_A');
      if (this.kind === 'win') this.actors.poses.set(c.id, PARTY[c.cls].clip);
      if (this.kind === 'lose') this.actors.poses.set(c.id, 'Lie_Idle');
      return s;
    });
    return this.seats.map((s) => s.p);
  }
  /** gọi sau khi Actors đã có người: trong hầm đội vòng sát đầu, ra trại trả lại hình cũ */
  crown(views: ViewPlayer[], inside: boolean): void {
  }
  leave(): void { this.actors.stowed.clear(); this.show(null); }

  /** di vật về muộn: bày lại bệ */
  relics(boons: Map<string, THREE.BufferGeometry>): void { this.boons = boons; this.dress(); }
  private gem = waitGem(0.3);

  offer(list: readonly string[], whisper: string | null): void {
    this.offers = list; this.whisper = whisper;
    this.hovered = null; this.taken = -1; this.takeT = 0; this.age = 0;
    this.spots = (whisper ? [...list, whisper] : [...list]).map((_, i) => ({ i: i < list.length ? i : 3, x: 0, y: 0, tx: 0, ty: 0, w: 0 }));
    this.dress();
  }
  /** đặt di vật của các phép được mời lên bệ: canh về tâm, cỡ đều nhau */
  private dress(): void {
    this.slots.forEach((s, i) => {
      const id = i === 3 ? this.whisper : this.offers[i] ?? null;
      s.on = !!id; s.up = 0;
      s.g.visible = s.plinth.visible = !!id;
      if (!id) return;
      s.hue = hues(id);
      const body = this.boons.get(`boon_${id}`) ?? this.gem, glow = this.boons.size ? this.boons.get(`boon_${id}Glow`) : this.gem;
      body.computeBoundingBox();
      const box = body.boundingBox!, c = box.getCenter(this.v), k = 1.3 / Math.max(...box.getSize(this.w).toArray());
      for (const [mesh, g] of [[s.body, body], [s.glow, glow]] as const) {
        mesh.visible = !!g;
        if (!g) continue;
        mesh.geometry = g; mesh.scale.setScalar(k); mesh.position.copy(c).multiplyScalar(-k);
      }
    });
    if (this.arm) this.arm.visible = !!this.whisper;
  }
  hover(i: number | null): void { this.hovered = i; }
  take(i: number): void { if (this.taken < 0 && this.slots[i]?.on) { this.taken = i; this.takeT = 0; } }
  depth(p: number): void { this.progress = p; if (p === 0) this.deep = 0; }
  relicMarks(): readonly RelicMark[] { return this.spots; }

  frame(g: Pose, aspect: number, sway: number, entering: number): void {
    const x = AT[this.kind], drift = Math.sin(this.t * 0.25) * 0.25 * sway, t = (f: number) => Math.tan((f * Math.PI) / 360);
    /** lùi đủ xa để nửa bề ngang hw lọt khung */
    const back = (min: number, hw: number) => Math.max(min, hw / (t(g.fov) * aspect));
    g.ox = 0;
    if (this.kind === 'relics') {
      g.fov = 30; g.oy = 0.11;
      const d = back(16, this.whisper ? 8.3 : 6.6), mid = this.whisper ? 0.9 : 0;
      g.to.set(x + mid, 1.5, -1.3); g.pos.set(x + mid + drift, 1.5 + d * 0.27, -1.3 + d * 0.963);
    } else if (this.kind === 'descend') {
      g.fov = 40; g.oy = 0.06;
      const k = Math.max(1, 1.5 / aspect), dive = entering >= 0 ? ease(0, 0.6, entering) : 0;
      g.to.set(x, -1.4 - dive * 2.4, -4 - dive * 5); g.pos.set(x + drift, -1.4 + 7.4 * k - dive * 1.6, -4 + 12.2 * k - dive * 4);
    } else {
      const win = this.kind === 'win', wild = this.outside(this.kind);
      g.fov = 32; g.oy = win ? 0.13 : 0.11;
      // vào khung: camera trôi nhẹ tới
      const d = back(win ? 17 : 17.5, 6.2) * (1 + (1 - ease(0, 1.6, this.age)) * 0.12 * sway);
      const y = win ? 1.7 : 2.5, up = wild ? 0.15 : 0.26;
      this.far = wild ? Math.max(0, d - 20) : 0; if (wild) this.ends.fit(d * t(g.fov) * aspect);
      g.to.set(x, y, -1.8); g.pos.set(x + drift, y + d * up, -1.8 + d * 0.966);
    }
  }

  private lamp(i: number, x: number, y: number, z: number, color: number, power: number, dist = 10): THREE.PointLight {
    const l = this.lights[i];
    l.position.set(AT[this.kind] + x, y, z); l.color.setHex(color); l.intensity = power; l.distance = dist;
    return l;
  }

  update(dt: number, t: number, entering: number, P: Sprites, rings: Decals): void {
    if (!this.king) return; // chưa nạp xong
    this.t = t; this.age += dt;
    if (this.kind === 'relics') this.updateRelics(dt, t, P, rings);
    else if (this.kind === 'descend') this.updateStairs(dt, t, entering, P);
    else if (this.kind === 'win') this.updateWin(dt, t, P);
    else this.updateLose(dt, t, P);
  }

  /** lửa nến đứng thẳng trên bấc: hạt nguyên thì tấm không bị xoay */
  private candles(P: Sprites, x0: number, list: number[][], r: number, g: number, b: number): void {
    list.forEach(([x, y, z, k], i) => WICKS.forEach(([wx, wy, wz], n) => {
      const h = 0.28 * (1 + Math.sin(this.t * 11 + i * 3 + n * 2) * 0.1);
      P.push(x0 + x + wx * k, y + wy * k + h * 0.3, z + wz * k + 0.03, SH.FLAME, 0.15, h, r, g, b, 0.95, i + n);
    }));
  }

  private updateRelics(dt: number, t: number, P: Sprites, rings: Decals): void {
    const x0 = AT.relics, me = this.seats[0], k = damp(10, dt);
    this.dim += ((this.hovered === null ? 0 : 1) - this.dim) * k;
    for (const s of this.seats) {
      if (!s.ready || (s === me && this.taken >= 0) || t < s.next) continue;
      this.actors.gesture(s.p.id, 'Cheer', 1.3);
      s.next = t + 3.2;
    }
    const taking = this.taken >= 0 && !!me, was = this.takeT;
    if (taking) {
      this.takeT += dt;
      const at = SPOTS[this.taken], walk = ease(0, 0.65, this.takeT);
      me.p.x = x0 + mix(me.x, at[0], walk); me.p.z = mix(me.z, at[2] + 1.15, walk);
      me.p.yaw = this.takeT < 1.3 ? (walk < 1 ? Math.atan2(at[0] - me.x, at[2] + 1.15 - me.z) : Math.PI) : 0;
      if (was < 0.66 && this.takeT >= 0.66) this.actors.gesture(me.p.id, 'Interact', 0.6);
      if (this.takeT > 1.3) this.actors.gesture(me.p.id, 'Cheer', 1.3);
    }
    const T = this.takeT;
    this.slots.forEach((s, i) => {
      if (!s.on) return;
      const [x, , z] = SPOTS[i], whisper = i === 3, mine = taking && i === this.taken;
      s.up += ((this.hovered === i && !taking ? 1 : 0) - s.up) * k;
      const sink = taking && !mine ? ease(1.1, 1.9, T) : 0, rise = whisper ? ease(0.3, 1.5, this.age) : 1;
      const fade = (1 - sink) * (1 - (1 - s.up) * this.dim * 0.55);
      let gx = x, gy = (whisper ? 2.9 : FLOAT_Y) + Math.sin(t * 1.6 + i * 2) * 0.09 + s.up * 0.35, gz = z, size = (whisper ? 0.85 : 1) * rise * (1 + s.up * 0.28) * (1 - sink * 0.6);
      // đung đưa quanh mặt trước, quay về phía camera: xoay hết vòng thì có lúc chỉ thấy lưng, cạnh
      let spin = Math.atan2(-x, 17) + Math.sin(t * (1.1 + s.up) + i * 2) * 0.6;
      if (mine) {
        // bay vào tay rồi giơ cao quá đầu
        const hand = this.actors.hand(me.p.id, this.v), fly = ease(0.85, 1.25, T), lift = ease(1.3, 1.65, T);
        gx = mix(mix(gx, hand.x - x0, fly), me.p.x - x0, lift); gy = mix(mix(gy, hand.y, fly), 3.15, lift); gz = mix(mix(gz, hand.z, fly), me.p.z + 0.2, lift);
        size = mix(mix(size, 0.7, fly), 1.05, lift); spin *= 1 - lift;
      }
      s.g.position.set(gx, gy - sink * 2.2, gz); s.g.rotation.y = spin; s.g.scale.setScalar(Math.max(0.001, size));
      s.mat.color.setScalar((whisper ? 1 : 1.5) + s.up * (whisper ? 0.4 : 1.6) + (mine ? ease(1.3, 1.6, T) : 0));
      const [a, b] = whisper ? WHISPER : s.hue, ca = this.col.setHex(a), cb = this.col2.setHex(b), px = x0 + gx;
      // cột sáng, quầng và hạt bay
      if (!mine) {
        P.push(x0 + x, 2.6, z - 0.5, SH.GLOW, 1.7 + s.up * 0.6, 4.6, ca.r, ca.g, ca.b, 0.17 * fade * rise * (1 + s.up));
        rings.push(x0 + x, 0.23, z, 1.25 + s.up * 0.2, DE.RING, a, 0.7 * fade, 0, t * 0.5);
      }
      P.push(px, gy - sink * 2.2, gz - 0.35, SH.GLOW, 2 + s.up, 2 + s.up, cb.r, cb.g, cb.b, (whisper ? 0.1 : 0.2 + s.up * 0.2) * fade * rise);
      for (let n = 0; n < 12; n++) {
        const u = (t * (0.3 + s.up * 0.25) + n / 12) % 1, an = n * 2.4 + t * 0.8, c = n % 2 ? cb : ca;
        P.push(x0 + x + Math.cos(an) * (0.75 - u * 0.25), 1.2 + u * 2.1, z + Math.sin(an) * (0.75 - u * 0.25), SH.STAR, 0.15 + s.up * 0.08, 0.15 + s.up * 0.08, c.r, c.g, c.b, (1 - u) * fade * rise);
      }
      this.lamp(i, x, 3, z + (whisper ? 2 : 0.9), whisper ? 0xe8e4ff : a, (whisper ? 3.5 : 10) * fade * rise * (1 + s.up * (whisper ? 0.5 : 1.4)), 7);
      if (mine) {
        const held = ease(1.3, 1.7, T), burst = Math.max(0, T - 1.6);
        P.push(px, gy, gz - 0.2, SH.GLOW, 3.2, 3.2, ca.r, ca.g, ca.b, 0.35 * held);
        if (burst > 0 && burst < 0.9) {
          const left = 1 - burst / 0.9;
          P.push(px, gy, gz + 0.3, SH.GLOW, 3 + burst * 5, 3 + burst * 5, 1, 0.95, 0.85, left * left * 0.7);
          P.push(px, gy, gz + 0.3, SH.RING, 1 + burst * 6, 1 + burst * 6, ca.r, ca.g, ca.b, left);
          for (let n = 0; n < 24; n++) { const an = n * 0.262, r = 0.7 + burst * 3; P.push(px + Math.cos(an) * r, gy + Math.sin(an) * r, gz + 0.3, SH.STAR, 0.55, 0.55, cb.r, cb.g, cb.b, left); }
        }
        if (was < 1.6 && T >= 1.6) { this.juice.fire('castL', { at: { x: px, y: gy - 1.1, z: gz + 0.6 }, color: a }); }
      }
    });
    for (let i = 0; i < 4; i++) if (!this.slots[i].on) this.lamp(i, SPOTS[i][0], 3, 0, 0x6a60a0, 0);
    if (this.arm && this.whisper) {
      const up = ease(0, 1.1, this.age), [x, , z] = SPOTS[3], x1 = x0 + x;
      this.arm.scale.set(1.1, 0.68 * Math.max(0.01, up), 1.1);
      this.arm.position.y = 1.1 - (1 - up) * 0.4;
      for (let n = 0; n < 14; n++) {
        const u = (t * 0.22 + n / 14) % 1;
        P.push(x1 + Math.sin(n * 2.4 + t * 0.6) * (0.4 + u * 0.8), 0.3 + u * 2.6, z + 0.4 + Math.cos(n * 3.1) * 0.5, SH.SMOKE, 1 + u, 1 + u, 0.34, 0.1, 0.55, (1 - u) * 0.3, n);
      }
      // đôi mắt trong tối, thỉnh thoảng loé lên
      const eye = ease(0.8, 1.4, this.age) * (0.65 + Math.max(0, Math.sin(t * 2.3)) ** 8 * 1.2);
      for (const s of [-0.34, 0.34]) { P.push(x1 + s, 4.2, z - 1.6, SH.GLOW, 0.55, 0.34, 0.8, 0.25, 1, Math.min(1, eye)); P.push(x1 + s, 4.2, z - 1.6, SH.STAR, 0.3, 0.3, 1, 0.8, 1, eye * 0.6); }
    }
    this.lamp(4, 0, 5.5, 3, 0x8a98ff, 16 - this.dim * 6, 16);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      this.lamp(5 + i, s * 6, 1.8, -3.6, 0xff9040, 9 + Math.sin(t * 9 + i * 3), 9);
    }
    this.candles(P, x0, CANDLES.relics, 1, 0.6, 0.15);
    this.lamp(7, 0, 3, 4, 0xdfe4ff, 7 - this.dim * 2, 14);
  }

  private updateStairs(dt: number, t: number, entering: number, P: Sprites): void {
    const x0 = AT.descend, dive = entering >= 0 ? ease(0, 0.6, entering) : 0;
    this.deep += (this.progress - this.deep) * damp(5, dt);
    const d = this.deep;
    this.walk += dt * this.pace;
    const o = this.walk % PERIOD;
    this.stairs!.position.set(0, o * SLOPE, o);
    this.seats.forEach((s) => { s.p.z = s.z - dive * 13; s.p.y = s.p.z * SLOPE + RISE * 0.6; });
    const lead = this.seats[0];
    this.torch!.visible = !!lead;
    if (lead) {
      this.actors.stowed.add(lead.p.id);
      this.actors.gesture(lead.p.id, '1H_Ranged_Aiming', 1);
      const h = this.actors.grip(lead.p.id, this.v);
      this.torch!.position.set(h.x - x0, h.y - 0.35, h.z);
      const fy = h.y + 0.95;
      for (let i = 0; i < 4; i++) { const u = (t * 2 + i / 4) % 1; P.push(h.x, fy + u * 0.35, h.z, SH.FLAME, 0.55 * (1 - u * 0.5), 0.75 * (1 - u * 0.5), 1, 0.5, 0.08, 1 - u, i); }
      P.push(h.x, fy, h.z, SH.GLOW, 2.6, 2.6, 1, 0.5, 0.12, 0.3);
      this.lamp(0, h.x - x0, fy + 0.4, h.z, 0xffa050, 14 + Math.sin(t * 11) * 1.5, 9);
    }
    // đuốc trên tường: trôi theo tường, càng sâu lửa càng ngả xanh
    const fire = this.col.setHex(0xff9030).lerp(this.col2.setHex(0x50b8ff), d);
    for (let k = -5; k <= 2; k++) {
      const z = k * PERIOD + o, y = z * SLOPE + 3.2;
      for (const s of [-1, 1]) {
        const x = x0 + s * (WALL_X - 0.55), flick = 1 + Math.sin(t * 9 + k * 2 + s) * 0.1;
        P.push(x, y + 0.1, z, SH.FLAME, 0.5 * flick, 0.8 * flick, fire.r, fire.g, fire.b, 0.95, k + s);
        P.push(x, y + 0.1, z, SH.GLOW, 2.6 * flick, 2.6 * flick, fire.r, fire.g, fire.b, 0.28);
      }
    }
    for (let i = 0; i < 4; i++) {
      const z = o - (i >> 1) * PERIOD * 2, s = i % 2 ? 1 : -1;
      this.lamp(1 + i, s * (WALL_X - 1), z * SLOPE + 3.6, z + 0.4, 0xff8830, 13, 10).color.copy(fire);
    }
    const dz = DOOR_Z - 0.8, dy = DOOR_Z * SLOPE + 3.2, size = 1 + d * 0.9 + dive * 3;
    P.push(x0, dy, dz, SH.GLOW, 4.6 * size, 6 * size, 0.25, 0.65, 1, 0.55 + d * 0.3);
    P.push(x0, dy - 0.6, dz + 0.1, SH.GLOW, 2.4 * size, 3.4 * size, 0.8, 0.95, 1, 0.6 + dive * 0.4);
    for (let n = 0; n < 40; n++) {
      const u = (t * (0.05 + rand(n) * 0.08) + rand(n + 9)) % 1, z = DOOR_Z + u * 20;
      P.push(x0 + (rand(n + 3) - 0.5) * 6, z * SLOPE + 0.5 + rand(n + 5) * 3, z, SH.GLOW, 0.11, 0.11, 0.4, 0.8, 1, (1 - u) * (0.3 + d * 0.6));
    }
    this.lamp(5, 0, DOOR_Z * SLOPE + 3, DOOR_Z + 2.5, 0x50a8ff, 25 + d * 40 + dive * 60, 18);
    this.lamp(6, 0, 4.5, -5, 0xb0a0ff, 12, 14).color.lerp(this.col2.setHex(0x60c0ff), d);
    this.lamp(7, 0, 5, 4, 0xffd8b0, 14, 14).color.lerp(this.col2.setHex(0x90b8ff), d);
  }

  private updateWin(dt: number, t: number, P: Sprites): void {
    const x0 = AT.win;
    this.seats.forEach((s, i) => { s.p.y = Math.abs(Math.sin(t * 4.2 + i * 1.9)) * PARTY[s.p.cls].hop; });
    for (const s of this.seats) {
      const c = this.col.setHex(CLASSES[s.p.cls].color);
      P.push(s.p.x, 0.15, s.p.z, SH.GLOW, 3, 1.2, c.r, c.g, c.b, 0.3);
      if (s.p.cls === 'mage') for (let n = 0; n < 8; n++) { const u = (t * 0.7 + n / 8) % 1, a = n * 2.4 + t * 2; P.push(s.p.x + Math.cos(a) * u, 2.6 + Math.sin(u * Math.PI) * 0.8, s.p.z + Math.sin(a) * u, SH.STAR, 0.24, 0.24, c.r, c.g, c.b, 1 - u); }
    }
    if (this.wild) { this.dawn(dt, t, P); return; }
    const C = this.confetti!, G = this.coins!;
    for (let i = 0; i < C.count; i++) {
      const u = (t * (0.1 + rand(i) * 0.09) + rand(i + 7)) % 1;
      this.v.set((rand(i + 1) - 0.5) * 18 + Math.sin(t * 1.5 + i) * 0.4, 8.5 - u * 8.6, -5 + rand(i + 2) * 8);
      this.q.setFromEuler(this.e.set(t * 3 + i, t * 2 + i * 2, i));
      C.setMatrixAt(i, this.m.compose(this.v, this.q, this.sc.setScalar(1)));
    }
    for (let i = 0; i < G.count; i++) {
      const u = (t * (0.3 + rand(i) * 0.2) + rand(i + 50)) % 1;
      this.v.set((rand(i + 60) - 0.5) * 13, 8 - u * u * 8.2, -4 + rand(i + 70) * 5);
      this.q.setFromEuler(this.e.set(t * 5 + i, i, t * 3));
      G.setMatrixAt(i, this.m.compose(this.v, this.q, this.sc.setScalar(1.3)));
    }
    C.instanceMatrix.needsUpdate = G.instanceMatrix.needsUpdate = true;
    // lấp lánh trên núi vàng và lửa đuốc
    for (let i = 0; i < 44; i++) {
      const s = i % 2 ? 1 : -1, flash = Math.max(0, Math.sin(t * (2 + rand(i) * 3) + i * 4)) ** 6;
      P.push(x0 + s * (3 + rand(i + 4) * 6), 0.4 + rand(i + 8) * 2, -4 + rand(i + 12) * 3, SH.STAR, 0.5 * flash, 0.5 * flash, 1, 0.9, 0.5, flash);
    }
    for (const s of [-1, 1]) {
      P.push(x0 + s * 2.6, 4.9, -7, SH.FLAME, 0.7, 1.1, 1, 0.55, 0.1, 1, s);
      P.push(x0 + s * 2.6, 4.9, -7, SH.GLOW, 4, 4, 1, 0.55, 0.15, 0.35);
      P.push(x0 + s * 5.4, 1.4, -3, SH.GLOW, 6, 3.4, 1, 0.7, 0.2, 0.16);
    }
    P.push(x0, 3.4, -6, SH.GLOW, 9, 8, 1, 0.75, 0.35, 0.18);
    this.lamp(0, -5, 3.6, -1.8, 0xffc870, 14, 10);
    this.lamp(1, 5, 3.6, -1.8, 0xffc870, 14, 10);
    this.lamp(2, 0, 5.5, -3, 0xffe0a0, 26 + Math.sin(t * 2) * 3, 10);
    this.lamp(3, -4.2, 2.6, -0.9, 0xffb030, 8, 6);
    this.lamp(4, 0, 3, -6.5, 0xff8a3a, 14, 9);
    this.lamp(5, -8, 4, 1, 0xff70a0, 12, 12);
    this.lamp(6, 8, 4, 1, 0x70a0ff, 12, 12);
    this.lamp(7, 0, 4, 4.5, 0xffe8d0, 18, 15);
  }

  private updateLose(dt: number, t: number, P: Sprites): void {
    if (this.wild) { this.night(dt, t, P); return; }
    const x0 = AT.lose, k = this.king!;
    if (t >= this.kingNext) {
      const clip = ['Taunt', 'Taunt_Longer', 'Idle_Combat'][this.kingAct++ % 3];
      k.both(clip, 0.25, 1, clip !== 'Idle_Combat', true);
      this.kingNext = t + (clip === 'Taunt_Longer' ? 3 : 2.2);
    }
    k.animate(dt);
    const pulse = 1 + Math.sin(t * 3) * 0.12;
    P.push(x0, 3.6, -6.2, SH.GLOW, 8 * pulse, 7.5 * pulse, 0.45, 0.15, 0.85, 0.2);
    // tàn lửa hồn bay lên
    for (let i = 0; i < 70; i++) {
      const u = (t * (0.08 + rand(i) * 0.12) + rand(i + 20)) % 1, soul = i % 4 === 0;
      P.push(x0 + (rand(i + 40) - 0.5) * 17 + Math.sin(t + i) * 0.4, u * 6.5, -6 + rand(i + 80) * 10, SH.GLOW, soul ? 0.28 : 0.11, soul ? 0.4 : 0.11, soul ? 0.3 : 0.7, soul ? 0.9 : 0.35, 1, (1 - u) * 0.85);
    }
    for (let i = 0; i < 26; i++) {
      const x = ((rand(i + 400) * 22 + t * 0.2) % 22) - 11;
      P.push(x0 + x, 0.3, -4 + rand(i + 500) * 8, SH.SMOKE, 4, 1.3, 0.12, 0.16, 0.4, 0.16, i);
    }
    this.candles(P, x0, CANDLES.lose, 0.45, 0.6, 1);
    // đèn trước mặt vua nhạt để còn thấy xương trắng; tím chủ yếu hắt từ sau lưng
    this.lamp(0, 0, 4.5, -2, 0xd8dcff, 7, 10);
    this.lamp(1, 0, 6, -5.8, 0x8030e0, 22 * pulse, 9);
    this.lamp(2, -6, 5, -3, 0x4060d0, 20, 12);
    this.lamp(3, 6, 5, -3, 0x4060d0, 20, 12);
    this.lamp(4, -3.4, 2, -3, 0x6090ff, 6, 6);
    this.lamp(5, 3.4, 2, -3, 0x6090ff, 6, 6);
    this.lamp(6, 0, 1.5, 2.4, 0x50e8c8, 5, 7);
    this.lamp(7, 0, 5, 4, 0x9ab0ff, 16, 14);
  }

  // ── ngoài rừng: nắng và trời do gfx lo, đèn điểm chỉ soi thêm mặt người; đèn không có thân đèn nên chỉ dùng hai đèn không quầng (1 và 7)
  private dark(): void { for (let i = 0; i < 8; i++) this.lights[i].intensity = 0; }
  private dawn(dt: number, t: number, P: Sprites): void {
    this.dark();
    if (!this.ends.ready) return;
    this.ends.updateWin(dt, t, AT.win, P);
    this.outLamps(true, t);
  }
  private night(dt: number, t: number, P: Sprites): void {
    this.dark();
    if (!this.ends.ready) return;
    this.ends.updateLose(dt, t, AT.lose, P);
    this.outLamps(false, t);
  }
  private outLamps(win: boolean, t: number): void { this.ends.lamps(win, t).forEach(([color, power, dist, x, y, z], i) => this.lamp(i ? 1 : 7, x, y, z, color, power, dist)); }

  private project(x: number, y: number, z: number, cam: THREE.Camera): THREE.Vector3 {
    this.v.set(AT[this.kind] + x, y, z).project(cam);
    return this.v.set((this.v.x * 0.5 + 0.5) * window.innerWidth, (0.5 - this.v.y * 0.5) * window.innerHeight, 0);
  }
  /** chỗ đặt thẻ phép và biển tên theo camera */
  mark(cam: THREE.Camera, out: SeatMark[], pool: SeatMark[]): void {
    if (this.kind === 'relics') {
      const w = this.project(SPOTS[1][0], 0, SPOTS[0][2], cam).x - this.project(SPOTS[0][0], 0, SPOTS[0][2], cam).x;
      for (const m of this.spots) {
        const [x, , z] = SPOTS[m.i];
        let p = this.project(x, 0, z + 0.8, cam);
        m.x = p.x; m.y = p.y; m.w = w;
        p = this.project(x, m.i === 3 ? 3.5 : 2.7, z, cam);
        m.tx = p.x; m.ty = p.y;
      }
    } else if (this.kind !== 'descend') {
      this.seats.forEach((s, i) => {
        const m = pool[i];
        let p = this.project(s.x, 0, s.z + 0.8, cam);
        m.id = s.p.id; m.x = p.x; m.y = p.y;
        p = this.project(s.x, this.kind === 'win' ? 2.7 : 1.1, s.z, cam);
        m.hx = p.x; m.hy = p.y;
        out.push(m);
      });
    }
  }
}
