// Perseus, Odysseus, Circe và táo vàng: cờ trong snapshot, đồ chiêu (bẫy, ngựa, táo, gương) và đàn thú. Chạy từ `Actors`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CIRCE, CLASSES, ENEMIES, GUARD, ODYSSEUS, PERSEUS } from '../../../shared/config.ts';
import { EF, ENEMY_KINDS, PF, type SnapEnemy } from '../../../shared/types.ts';
import type { ViewPlayer } from '../contracts.ts';
import { SH, type Sprites } from '@hub/core/render/particles.ts';
import { loadSolids } from './assets.ts';
import { Beasts, type BeastView } from './beasts3.ts';
import { Decals, DE } from './fx-decals.ts';
import type { Glyphs } from './heroes2.ts';
import { surface } from './materials.ts';
import { paint } from './paint.ts';
import type { Actor } from './actors.ts';

export type Moment3 = 'cloak' | 'ambush' | 'land' | 'parry' | 'pig' | 'unpig' | 'pet';
export type PropKind = 'snare' | 'horse' | 'apple';
/** thú từ snapshot và thùng hoá lợn, đã nội suy */
export interface PetView extends BeastView { kind: 'pig' | 'wolf' | 'lion' }

const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s3 = new THREE.Vector3(), e = new THREE.Euler(), col = new THREE.Color();
/** lô instanced đếm lại mỗi khung */
class Lot {
  readonly mesh: THREE.InstancedMesh; private n = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, cap: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cap; i++) this.mesh.setColorAt(i, col.setRGB(1, 1, 1));
  }
  begin(): void { this.n = 0; }
  add(x: number, y: number, z: number, yaw: number, sx: number, sy = sx, sz = sx, tint = 0xffffff, k = 1, tilt = 0): void {
    if (this.n >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(this.n, m.compose(p.set(x, y, z), q.setFromEuler(e.set(tilt, yaw, 0, 'YXZ')), s3.set(sx, sy, sz)));
    this.mesh.setColorAt(this.n++, col.setHex(tint).multiplyScalar(k));
  }
  end(): void { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
}

const apple = () => mergeGeometries([
  paint(new THREE.SphereGeometry(0.26, 12, 10).scale(1, 0.92, 1), 0xffc62a),
  paint(new THREE.CylinderGeometry(0.02, 0.03, 0.14, 5).translate(0, 0.28, 0), 0x7a4a2c),
  paint(new THREE.SphereGeometry(0.1, 6, 4).scale(1.4, 0.25, 0.7).translate(0.12, 0.3, 0), 0x58c048),
]);

export class Heroes3 {
  readonly root = new THREE.Group();
  private floor = new Decals(64, true, 5);
  readonly beasts = new Beasts();
  private lots: Lot[] = [];
  private snare: Lot | null = null; private horse: Lot | null = null; private eyes: Lot | null = null;
  private apple: Lot; private mirror: Lot; private binds: Lot;
  private loading: Promise<void> | null = null;
  private views: PetView[] = []; private pets: readonly PetView[] = [];
  private known = new Set<number>(); private seenPets = new Set<number>();
  private mirrors: { x: number; z: number; yaw: number }[] = [];
  private t = 0; private dt = 0;
  onMoment: ((what: Moment3, x: number, z: number, y: number) => void) | null = null;
  private fire(what: Moment3, x: number, z: number, y = 0): void { this.onMoment?.(what, x, z, y); }

  constructor() {
    const basic = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.apple = this.lot(apple(), basic, 4);
    const arc = new THREE.CylinderGeometry(0.95, 0.95, 1.5, 24, 1, true, -GUARD.arc / 2, GUARD.arc);
    this.mirror = this.lot(arc, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 4);
    const rope = mergeGeometries([new THREE.TorusGeometry(1, 0.11, 5, 18).rotateX(Math.PI / 2), new THREE.TorusGeometry(0.92, 0.09, 5, 18).rotateX(Math.PI / 2 + 0.22).translate(0, 0.2, 0)]);
    this.binds = this.lot(rope, new THREE.MeshBasicMaterial({ toneMapped: false }), 32);
    this.root.add(this.floor.mesh, this.beasts.root);
  }
  private lot(g: THREE.BufferGeometry, mat: THREE.Material, cap: number): Lot {
    const l = new Lot(g, mat, cap); this.lots.push(l); this.root.add(l.mesh);
    return l;
  }
  /** model theo tướng: ngựa và bẫy của Odysseus, thú của Circe; phải có trước khi mồi shader */
  async load(cls: string): Promise<void> {
    if (cls === 'circe') return this.beasts.load();
    if (cls !== 'odysseus') return;
    return (this.loading ??= loadSolids('odysseus_props').then((parts) => {
      const mat = surface({ vertexColors: true, roughness: 0.7 }), glow = new THREE.MeshBasicMaterial({ toneMapped: false });
      const s = parts.get('snare'), h = parts.get('horse'), g = parts.get('horse_glow');
      if (s) this.snare = this.lot(s, mat, 8);
      if (h) this.horse = this.lot(h, mat, 4);
      if (g) this.eyes = this.lot(g, glow, 4);
    }));
  }

  begin(t: number, dt: number): void {
    this.t = t; this.dt = dt;
    this.floor.time.value = t; this.floor.begin();
    for (const l of this.lots) l.begin();
    this.views.length = 0; this.mirrors.length = 0;
  }
  setPets(list: readonly PetView[]): void { this.pets = list; }
  end(): void {
    this.seenPets.clear();
    for (const v of this.pets) {
      this.seenPets.add(v.id); this.views.push(v);
      if (!this.known.has(v.id)) { this.known.add(v.id); this.fire('pet', v.x, v.z); }
    }
    for (const id of this.known) if (!this.seenPets.has(id)) this.known.delete(id);
    for (let i = 0; i < this.queued; i++) { const o = this.queue[i]; this.draw(o.kind, o.x, o.z, o.r, o.age, o.left, o.dying, o.fx, o.fz); }
    this.queued = 0;
    this.beasts.update(this.views, this.dt);
    for (const l of this.lots) l.end();
    this.floor.end();
  }

  private queue = Array.from({ length: 16 }, () => ({ kind: 'snare' as PropKind, x: 0, z: 0, r: 0, age: 0, left: 0, dying: 0, fx: 0, fz: 0 }));
  private queued = 0;
  /** đồ của vùng trên sàn, `fx.ts` gọi mỗi khung: age giây đã qua, left giây còn lại, dying > 0 là đang tắt. `fx` chạy sau `actors` nên vẽ ở khung kế */
  prop(kind: PropKind, x: number, z: number, r: number, age: number, left: number, dying: number, fx: number, fz: number): void {
    const o = this.queue[this.queued];
    if (!o) return;
    this.queued++;
    o.kind = kind; o.x = x; o.z = z; o.r = r; o.age = age; o.left = left; o.dying = dying; o.fx = fx; o.fz = fz;
  }
  private draw(kind: PropKind, x: number, z: number, r: number, age: number, left: number, dying: number, fx: number, fz: number): void {
    if (kind === 'snare') {
      const armed = age >= ODYSSEUS.arm, k = r / 1.15;
      // sập (tắt trước hạn): vòng thừng giật lên và thu lại
      const u = dying ? Math.min(1, dying / 0.3) : 0;
      if (dying && left <= 0.1) return;
      this.snare?.add(x, 0.02 + u * 1.1, z, 0, k * (1 - u * 0.65), k * (1 + u * 2), k * (1 - u * 0.65), armed ? 0xffffff : 0x808080, armed ? 2.2 : 1);
      if (armed && !dying) this.floor.push(x, 0.06, z, r * 1.15, DE.AIM, 0x60fff0, 0.85 + 0.15 * Math.sin(this.t * 3), 0, this.t * 0.4);
    } else if (kind === 'horse') {
      if (dying) return;
      const drop = Math.max(0, 1 - age / 0.35), hot = Math.min(1, age / Math.max(0.1, age + left)), shake = hot * hot * 0.09;
      const sx = x + Math.sin(this.t * 53) * shake, sz = z + Math.cos(this.t * 47) * shake, y = drop * drop * 5, sc = 1.4;
      const yaw = Math.sin(this.t * 31) * shake * 0.6;
      this.horse?.add(sx, y, sz, yaw, sc, sc, sc, 0xffffff, 1.35);
      this.eyes?.add(sx, y, sz, yaw, sc, sc, sc, 0xffa020, 0.25 + hot * (1.6 + 0.3 * Math.sin(this.t * (6 + hot * 20))));
      const blast = (CLASSES.odysseus.skills.r.shape as { r: number }).r;
      if (left <= 0.5) { this.floor.push(x, 0.07, z, blast, DE.RING, 0xff9020, 0.95); this.floor.push(x, 0.065, z, blast * (1 - left / 0.5), DE.SHOCK, 0xffb040, 0.5); }
      else this.floor.push(x, 0.05, z, 1.4 + hot * 0.4, DE.RING, 0xffa830, 0.25 + hot * 0.4);
    } else {
      const u = Math.min(1, age / 0.35), ax = fx + (x - fx) * u, az = fz + (z - fz) * u, y = 0.25 + Math.sin(u * Math.PI) * 2.2;
      if (dying) return;
      this.apple.add(ax, y + (u >= 1 ? Math.abs(Math.sin(this.t * 3)) * 0.08 : 0), az, this.t * (u < 1 ? 9 : 0.8), 1.25);
      if (u >= 1) { this.floor.push(x, 0.05, z, r, DE.AIM, 0xffc030, 0.28, 0, -this.t * 0.3); this.floor.push(x, 0.055, z, 0.8, DE.RAYS, 0xffd040, 0.55, 0, this.t); }
    }
  }

  player(a: Actor, s: ViewPlayer, glow: Sprites, aegis: boolean): void {
    const st = s.st;
    if (st & PF.HIDDEN) {
      if (this.t - a.hidT > 0.25) this.fire('cloak', a.x, a.z);
      a.hidT = this.t;
      for (let i = 0; i < 3; i++) { const u = (this.t * 0.8 + i / 3) % 1, an = i * 2.1 + this.t * 2; glow.push(a.x + Math.cos(an) * 0.5, 0.2 + u * 1.2, a.z + Math.sin(an) * 0.5, SH.SMOKE, 0.5, 0.5, 0.35, 0.12, 0.55, 0.6 * Math.sin(u * Math.PI), i); }
    }
    if (st & PF.MIRROR) {
      this.mirrors.push({ x: a.x, z: a.z, yaw: a.yaw });
      const tint = aegis ? 0xffd860 : 0xbfe8ff;
      this.mirror.add(a.x, a.root.position.y + 1, a.z, a.yaw, 1, 1, 1, tint, 1 + 0.15 * Math.sin(this.t * 9));
      this.floor.push(a.x, 0.07, a.z, 1.2, DE.CONE, tint, 0.8, 0, -a.yaw, GUARD.arc / 2);
    }
  }
  /** Bổ từ trời: độ cao thân trong lúc bay (nhún, vút, cắm xuống); vừa chạm đất thì báo */
  height(a: Actor, st: number): number {
    if (!(st & PF.SKY)) {
      if (a.sky > 0) { this.fire('land', a.x, a.z); a.sky = 0; a.body.scale.setScalar(1); }
      return 0;
    }
    a.sky += this.dt;
    const dur = CLASSES.perseus.skills.r.dur!, u = Math.min(1, a.sky / dur), crouch = Math.max(0, 1 - a.sky / 0.12);
    a.body.scale.set(1 + crouch * 0.12, 1 - crouch * 0.22, 1 + crouch * 0.12);
    // đỉnh ở 60% đường bay, đoạn cắm xuống nhanh hơn đoạn lên
    const v = Math.max(0, (u - 0.1) / 0.9);
    return 4.6 * (v < 0.6 ? Math.sin((v / 0.6) * Math.PI / 2) : 1 - ((v - 0.6) / 0.4) ** 2);
  }

  foe(a: Actor, s: SnapEnemy, glow: Sprites, glyphs: Glyphs): void {
    const st = s[6], head = a.def.head;
    const pig = !!(st & EF.PIG) && this.beasts.ready('pig');
    if (pig !== a.pig > 0) { this.fire(pig ? 'pig' : 'unpig', a.x, a.z); a.body.visible = !pig; }
    a.pig = pig ? a.pig + this.dt : 0;
    if (pig) {
      const kind = ENEMIES[ENEMY_KINDS[s[1]]], size = Math.min(1.8, Math.max(0.9, a.def.blob * 1.5));
      // gần hết giờ thì lắc; server không gửi giờ còn lại nên tính theo thời gian của loại quái
      const dur = kind.mass >= 2 ? CIRCE.elite : CLASSES.circe.skills.q.dur!, wob = a.pig > dur - 0.8 ? Math.sin(this.t * 24) * 0.25 : 0;
      this.views.push({ id: a.id, kind: 'pig', x: a.x, z: a.z, yaw: a.yaw + wob, bite: false, size });
    }
    if (st & EF.SNARE) this.binds.add(a.x, 0.18, a.z, a.id, a.def.blob * 0.85, 1, a.def.blob * 0.85, 0xf0cc86);
    if (st & EF.LURED) {
      const y = head + 0.6 + Math.sin(this.t * 5 + a.id) * 0.08;
      glow.push(a.x, y, a.z, SH.GLOW, 0.9, 0.9, 1, 0.45, 0.1, 0.6); glow.push(a.x, y, a.z, SH.STAR, 0.75, 0.75, 1, 0.75, 0.3, 1, this.t * 3);
    }
    if (a.puzzled > 0) { a.puzzled -= this.dt; glyphs.add('q', a.x, head + 0.65, a.z, 0.9 * Math.min(1, a.puzzled * 4)); }
    // gương đỡ đòn gần: quái đứng trước mặt gương vừa choáng
    const stun = !!(st & EF.STUN);
    if (stun && !a.wasStun) for (const g of this.mirrors) {
      const dx = a.x - g.x, dz = a.z - g.z, d = Math.hypot(dx, dz) || 1;
      if (d <= PERSEUS.reach + 0.5 && (dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw)) / d > Math.cos(GUARD.arc / 2)) { this.fire('parry', g.x + (dx / d) * 0.95, g.z + (dz / d) * 0.95); break; }
    }
    a.wasStun = stun;
  }
}
