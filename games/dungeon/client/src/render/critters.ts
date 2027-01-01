// Chuột, dơi, mạng nhện: chỉ để trang trí ở client, chỗ ở tất định theo seed của tầng, không va chạm, không gửi mạng.
import * as THREE from 'three';
import { damp, rng } from '@hub/core/math.ts';
import { angDiff } from '../../../shared/shapes.ts';
import type { FloorData, FloorRoom, V2 } from '../../../shared/types.ts';
import { MAT } from './materials.ts';

/** người đang đứng trong tầng, Actors ghi mỗi khung; chuột thấy lại gần thì chạy */
export const CROWD: V2[] = [];
/** quái đang hiện, Actors ghi mỗi khung; tán cây che chúng thì vẽ thưa */
export const HERD: V2[] = [];
const RATS = 10, BATS = 14, WEBS = 8, DRAPES = 6, SCARE = 3.5, TOP = 3.9;
/** đoạn tường của một phòng: (x,z) giữa đoạn, (nx,nz) quay vào phòng */
interface Wall { x: number; z: number; nx: number; nz: number; room: FloorRoom }
interface Rat { home: V2; end: [V2, V2]; to: V2; x: number; z: number; yaw: number; wait: number; fled: number; i: number }
interface Bat { at: THREE.Vector3; yaw: number; room: number; fly: number; wait: number; i: number }
interface Web { x: number; z: number; y: number; yaw: number; corner: boolean; i: number }

const M = new THREE.Matrix4(), L = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
const local = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => L.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(1));

/** cánh trái: lật gương hình cánh phải, đảo chiều tam giác để mặt vẫn quay ra */
function mirrored(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const m = g.clone().scale(-1, 1, 1), ix = m.index!.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  return m;
}
function batch(mat: THREE.Material, geos: (THREE.BufferGeometry | undefined)[], count: number): { mesh: THREE.BatchedMesh; add: (g: number) => number } | null {
  if (geos.some((g) => !g)) return null;
  let v = 0, ix = 0;
  for (const g of geos) { v += g!.attributes.position.count; ix += g!.index!.count; }
  const mesh = new THREE.BatchedMesh(count, v, ix, mat), ids = geos.map((g) => mesh.addGeometry(g!));
  mesh.receiveShadow = true; mesh.sortObjects = false;
  // hộp bao không theo kịp con đang chạy, còn loại từng món thì vẫn đúng
  mesh.frustumCulled = false;
  return { mesh, add: (g) => mesh.addInstance(ids[g]) };
}

export class Critters {
  readonly root = new THREE.Group();
  private rats: Rat[] = [];
  private bats: Bat[] = [];
  private webs: Web[] = [];
  private ratMesh: THREE.BatchedMesh | null = null;
  private batMesh: THREE.BatchedMesh | null = null;
  private webMesh: THREE.BatchedMesh | null = null;
  private shake = 0;
  private rand: () => number;

  constructor(f: FloorData, geos: Map<string, THREE.BufferGeometry>) {
    const rand = (this.rand = rng(f.seed * 131 + f.n));
    const rooms = f.rooms.filter((r) => r.kind !== 'boss' && r.puzzle?.kind !== 'veil');
    const stone = f.props.filter((p) => p.m.startsWith('dun/wall') && !p.s);
    const walls: Wall[] = [];
    for (const room of rooms) for (const p of stone) {
      const a = (p.r * Math.PI) / 180, sn = Math.abs(Math.sin(a)) < 0.5 ? 0 : 1, nx = sn, nz = 1 - sn;
      if (p.x < room.x0 - 0.6 || p.x > room.x1 + 0.6 || p.z < room.z0 - 0.6 || p.z > room.z1 + 0.6) continue;
      const side = Math.sign((room.x0 + room.x1) / 2 - p.x) * nx + Math.sign((room.z0 + room.z1) / 2 - p.z) * nz;
      walls.push({ x: p.x, z: p.z, nx: nx * side, nz: nz * side, room });
    }
    if (!walls.length) return;
    const pick = () => walls[Math.floor(rand() * walls.length)];

    const rat = batch(MAT.solid, [geos.get('rat_body'), geos.get('rat_tail')], RATS * 2);
    if (rat) {
      this.ratMesh = rat.mesh;
      for (let k = 0; k < RATS; k++) {
        const w = pick(), r = w.room, tx = w.nz ? 1 : 0, tz = 1 - tx, t = (rand() - 0.5) * 2;
        const x = w.x + w.nx * 0.95 + tx * t, z = w.z + w.nz * 0.95 + tz * t;
        // hai góc ở hai đầu bức tường này
        const end: [V2, V2] = tx ? [{ x: r.x0 + 0.7, z }, { x: r.x1 - 0.7, z }] : [{ x, z: r.z0 + 0.7 }, { x, z: r.z1 - 0.7 }];
        const i = rat.add(0); rat.add(1);
        this.rats.push({ home: { x, z }, end, to: { x, z }, x, z, yaw: rand() * 6, wait: rand() * 3, fled: 0, i });
      }
      this.root.add(rat.mesh);
    }
    const wing = geos.get('bat_wing'), bat = batch(MAT.wall, [geos.get('bat_body'), wing, wing && mirrored(wing)], BATS * 3);
    if (bat) {
      this.batMesh = bat.mesh;
      for (let k = 0; k < BATS;) {
        // đậu thành cụm vài con trên cao, bám mặt tường
        const w = pick(), n = Math.min(BATS - k, 2 + Math.floor(rand() * 3));
        for (let j = 0; j < n; j++, k++) {
          const t = (j - (n - 1) / 2) * 0.55, i = bat.add(0); bat.add(1); bat.add(2);
          this.bats.push({ at: new THREE.Vector3(w.x + (w.nz ? t : 0) + w.nx * 0.66, TOP - 0.55 - rand() * 0.3, w.z + (w.nx ? t : 0) + w.nz * 0.66), yaw: Math.atan2(w.nx, w.nz) + (rand() - 0.5), room: w.room.id, fly: 0, wait: 0, i });
        }
      }
      this.root.add(bat.mesh);
    }
    const web = batch(MAT.wall, [geos.get('web_corner'), geos.get('web_wall')], WEBS + DRAPES);
    if (web) {
      this.webMesh = web.mesh;
      const has = (x: number, z: number) => stone.some((p) => Math.abs(p.x - x) < 1.6 && Math.abs(p.z - z) < 0.3 || Math.abs(p.z - z) < 1.6 && Math.abs(p.x - x) < 0.3);
      const corners: Web[] = [];
      for (const r of rooms) for (const [x, z, sx, sz, yaw] of [[r.x0, r.z0, 1, 1, 0], [r.x1, r.z0, -1, 1, -Math.PI / 2], [r.x1, r.z1, -1, -1, Math.PI], [r.x0, r.z1, 1, -1, Math.PI / 2]]) {
        if (has(x + sx * 1.5, z - sz * 0.5) && has(x - sx * 0.5, z + sz * 1.5)) corners.push({ x: x + sx * 0.2, z: z + sz * 0.2, y: TOP, yaw, corner: true, i: 0 });
      }
      while (this.webs.length < WEBS && corners.length) this.webs.push(...corners.splice(Math.floor(rand() * corners.length), 1));
      for (let k = 0; k < DRAPES; k++) {
        const w = pick();
        this.webs.push({ x: w.x + w.nx * 0.55, z: w.z + w.nz * 0.55, y: TOP, yaw: Math.atan2(w.nx, w.nz), corner: false, i: 0 });
      }
      for (const w of this.webs) { w.i = web.add(w.corner ? 0 : 1); this.hang(w, 0); }
      this.root.add(web.mesh);
    }
  }
  private hang(w: Web, sway: number): void {
    this.webMesh!.setMatrixAt(w.i, M.compose(P.set(w.x, w.y, w.z), Q.setFromEuler(E.set(sway * 0.3, w.yaw + sway, sway * 0.3)), S.setScalar(1)));
  }
  /** phòng vừa mở: dơi trong phòng bay túa lên */
  open(room: number): void { for (const b of this.bats) if (b.room === room && !b.fly) this.startle(b); }
  /** có tiếng nổ gần đó */
  boom(x: number, z: number): void {
    this.shake = 1;
    for (const b of this.bats) if (!b.fly && Math.hypot(b.at.x - x, b.at.z - z) < 16) this.startle(b);
  }
  private startle(b: Bat): void { b.wait = this.rand() * 0.35; b.fly = 1e-3; }

  update(dt: number, t: number): void {
    for (const r of this.rats) {
      let near: V2 | null = null;
      for (const p of CROWD) if (Math.hypot(p.x - r.x, p.z - r.z) < SCARE) { near = p; break; }
      r.fled = Math.max(0, r.fled - dt);
      if (near) {
        // chạy men tường về góc xa người hơn
        const [a, b] = r.end;
        if (!r.fled) r.to = Math.hypot(a.x - near.x, a.z - near.z) > Math.hypot(b.x - near.x, b.z - near.z) ? a : b;
        r.fled = 3; r.wait = 0;
      }
      const dx = r.to.x - r.x, dz = r.to.z - r.z, d = Math.hypot(dx, dz), speed = r.fled ? 6 : 1.4;
      let running = false;
      if (r.wait > 0) r.wait -= dt;
      else if (d > 0.05) {
        const step = Math.min(d, speed * dt);
        r.x += (dx / d) * step; r.z += (dz / d) * step; running = true;
        r.yaw += angDiff(Math.atan2(dx, dz), r.yaw) * damp(14, dt);
      } else if (!r.fled) {
        // loanh quanh chỗ ở, nghỉ một lúc rồi đi tiếp
        const along = r.end[0].z === r.end[1].z, s = (Math.random() - 0.5) * 3;
        r.to = { x: r.home.x + (along ? s : 0), z: r.home.z + (along ? 0 : s) };
        r.wait = 0.5 + Math.random() * 2.5;
      }
      M.makeRotationY(r.yaw).setPosition(r.x, running ? Math.abs(Math.sin(t * speed * 6 + r.i)) * 0.05 : 0, r.z);
      this.ratMesh!.setMatrixAt(r.i, M);
      this.ratMesh!.setMatrixAt(r.i + 1, M.multiply(local(0, 0.13, -0.24, 0, Math.sin(t * (running ? 18 : 3) + r.i) * 0.4, 0)));
    }
    for (const b of this.bats) {
      if (b.fly) { if (b.wait > 0) b.wait -= dt; else b.fly += dt; }
      // bay lượn 4 giây: toả lên cao rồi vòng về chỗ cũ
      if (b.fly > 4) b.fly = 0;
      const up = b.fly ? Math.sin((b.fly / 4) * Math.PI) : 0, a = b.fly * 2.6 + b.i, r = up * 2.2;
      const air = b.fly > 0.01, flap = air ? Math.sin(t * 22 + b.i) * 0.8 : -1.25;
      M.makeRotationY(air ? -a : b.yaw).setPosition(b.at.x + Math.cos(a) * r, b.at.y + up * 1.6 + (air ? Math.sin(t * 7 + b.i) * 0.12 : 0), b.at.z + Math.sin(a) * r);
      this.batMesh!.setMatrixAt(b.i, M);
      for (const side of [1, -1]) this.batMesh!.setMatrixAt(b.i + (side > 0 ? 1 : 2), W.copy(M).multiply(local(side * 0.1, 0.03, 0, 0, 0, side * flap)));
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.2);
      for (const w of this.webs) this.hang(w, Math.sin(t * 24 + w.i) * this.shake * this.shake * 0.12);
    }
  }
  dispose(): void { for (const m of [this.ratMesh, this.batMesh, this.webMesh]) m?.dispose(); this.root.removeFromParent(); }
}
