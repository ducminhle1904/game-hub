// Điện Ngủ phía nhân vật: đồ đeo trên xương cho Mõ Canh, Bà Ru, Tướng Ngủ; vùng nhìn, vòng tiếng ồn, vòng ru, chữ "z ? !" trên đầu.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { SLEEP } from '../../../shared/config.ts';
import { coneRay } from '../../../shared/sleep.ts';
import { EF, ENEMY_KINDS } from '../../../shared/types.ts';
import type { FloorData, GameEvent, SnapEnemy } from '../../../shared/types.ts';
import type { World } from '../../../shared/world.ts';

// ── Đồ đeo ──
const rand = rng(53);
type V = [number, number, number];
const PART = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, emissive: 0x140c18 });
const LIT = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.4), vertexColors: true });
const UP = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);
function limb(a: V, b: V, r0: number, r1: number, hex: number, seg = 5): THREE.BufferGeometry {
  A.set(...a); B.set(...b).sub(A);
  const len = B.length(), g = new THREE.CylinderGeometry(r1, r0, len, seg, 1).translate(0, len / 2, 0);
  g.applyMatrix4(M.compose(A, Q.setFromUnitVectors(UP, B.normalize()), ONE));
  return paint(g, hex, 0.06, rand);
}
const ball = (r: number, hex: number, x: number, y: number, z: number, s: V = [1, 1, 1], w = 8, h = 5) => place(paint(new THREE.SphereGeometry(r, w, h), hex, 0.05, rand), x, y, z, 0, s);
const lathe = (profile: [number, number][], seg: number, hex: number, from = 0, len = Math.PI * 2) => paint(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg, from, len), hex, 0.07, rand);
const WOOD = 0x9a3b24, WOOD2 = 0x5a1f16, GOLD = 0xd9a441, CLOTH = 0x6a2a58, CLOTH2 = 0x3a1c4c, BONE = 0xd9cfb4, IRON = 0x4a4660, RED = 0x8a2038;

type Bone = (name: string) => THREE.Object3D | undefined;
type Piece = [bone: string, solid: THREE.BufferGeometry[], lit?: THREE.BufferGeometry[]];
const cache = new Map<string, [string, THREE.BufferGeometry, THREE.BufferGeometry | null][]>();
function dress(key: string, bone: Bone, make: () => Piece[]): void {
  let list = cache.get(key);
  if (!list) cache.set(key, (list = make().map(([b, s, l]) => [b, smoothByAngle(merge(s), 45), l ? merge(l) : null])));
  for (const [name, s, l] of list) {
    const at = bone(name);
    if (!at) continue;
    for (const [g, m] of [[s, PART], [l, LIT]] as const) {
      if (!g) continue;
      const mesh = new THREE.Mesh(g, m);
      mesh.name = 'dress'; mesh.castShadow = false;
      at.add(mesh);
    }
  }
}
/** Mõ Canh: mõ gỗ to đeo trước bụng, sào đèn lồng cắm sau lưng */
export const dressWatch = (bone: Bone): void => dress('watch', bone, () => [['chest', [
  // mõ chìa hẳn sang một bên để đầu to không che
  ball(0.44, WOOD, -0.82, 0.05, 0.3, [1.15, 0.95, 0.95], 10, 7), ball(0.12, GOLD, -0.82, 0.5, 0.3, [1, 0.6, 1]),
  limb([-1.05, 0.02, 0.7], [-0.6, 0.02, 0.73], 0.05, 0.05, 0x1c0a08), limb([0.3, 0.2, 0.4], [-0.75, 0.45, 0.3], 0.04, 0.04, GOLD, 4),
  limb([0.15, -0.3, -0.4], [0.15, 1.75, -0.5], 0.05, 0.04, WOOD2), limb([0.15, 1.75, -0.5], [0.15, 1.9, -0.05], 0.035, 0.03, WOOD2),
  place(lathe([[0.02, 0.22], [0.24, 0.15], [0.26, 0.19], [0.03, 0.3]], 8, IRON), 0.15, 1.48, -0.02), place(lathe([[0.02, -0.26], [0.2, -0.2], [0.02, -0.16]], 8, IRON), 0.15, 1.48, -0.02),
], [place(lathe([[0.14, -0.18], [0.24, -0.02], [0.22, 0.1], [0.14, 0.18]], 8, 0xffa838), 0.15, 1.48, -0.02)]]]);
/** Bà Ru: khăn trùm, áo choàng vai và chuỗi hạt sáng */
export const dressLull = (bone: Bone): void => dress('lull', bone, () => [
  ['head', [
    place(lathe([[0.7, 0.05], [0.72, 0.5], [0.58, 0.95], [0.3, 1.15], [0.02, 1.2]], 12, CLOTH, 0.8, Math.PI * 2 - 1.6), 0, -0.05, -0.04),
    place(paint(new THREE.TorusGeometry(0.6, 0.05, 5, 16, Math.PI * 1.3), GOLD, 0.04, rand), 0, 0.52, 0.4, 0, 1, 0, -0.45),
    limb([0, 0.9, -0.45], [0, -0.35, -0.85], 0.34, 0.05, CLOTH2, 6),
  ]],
  ['chest', [lathe([[0.66, -0.3], [0.5, 0.05], [0.28, 0.28]], 12, CLOTH2)],
    Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * 2.2; return ball(0.06, 0xc890ff, Math.sin(a) * 0.56, -0.18 - Math.cos(a) * 0.14, Math.cos(a) * 0.56, [1, 1, 1], 6, 4); })],
]);
/** Tướng Ngủ: mũ trụ có ngù, giáp vai to, đai lưng treo chùm chìa */
export const dressGeneral = (bone: Bone): void => dress('general', bone, () => [
  ['head', [
    lathe([[0.66, 0.5], [0.68, 0.68], [0.55, 0.98], [0.28, 1.14], [0.02, 1.18]], 12, IRON), place(paint(new THREE.TorusGeometry(0.66, 0.06, 5, 16), GOLD, 0.04, rand), 0, 0.54, 0, 0, 1, Math.PI / 2),
    limb([0, 1.12, 0], [0, 1.5, -0.1], 0.09, 0.06, GOLD), limb([0, 1.45, -0.08], [0, 1.2, -0.75], 0.17, 0.01, RED, 6),
    limb([-0.55, 0.85, 0.1], [-1.0, 1.3, 0.05], 0.12, 0.01, BONE), limb([0.55, 0.85, 0.1], [1.0, 1.3, 0.05], 0.12, 0.01, BONE),
  ]],
  ['chest', [-1, 1].flatMap((s) => [ball(0.36, IRON, s * 0.66, 0.2, 0, [1.15, 0.8, 1.1], 10, 6), place(paint(new THREE.TorusGeometry(0.34, 0.05, 5, 12), GOLD, 0.04, rand), s * 0.68, 0.14, 0, 0, 1, Math.PI / 2), limb([s * 0.78, 0.4, 0], [s * 1.05, 0.72, 0], 0.09, 0.01, BONE)])],
  ['hips', [lathe([[0.5, -0.1], [0.52, 0.12]], 12, RED), limb([0, 0, 0.5], [0, -0.55, 0.62], 0.2, 0.12, CLOTH2)], [ball(0.09, 0xffc640, 0.48, -0.08, 0.3), limb([0.5, -0.1, 0.32], [0.56, -0.42, 0.36], 0.035, 0.035, 0xffc640, 4)]],
]);

// ── Dấu trên sàn và trên đầu ──
const SEG = 24, CONES = 6, RINGS = 10, LULLS = 6, MARKS = 64;
const flat = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
/** ba chữ z, ?, ! vẽ sẵn trên một tấm */
function glyphs(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 192; c.height = 64;
  const x = c.getContext('2d')!;
  x.font = 'bold 54px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = '#1a0f28';
  [['z', '#bfd0ff'], ['?', '#ffe08a'], ['!', '#ff6a4a']].forEach(([t, col], i) => { x.strokeText(t, 32 + i * 64, 34); x.fillStyle = col; x.fillText(t, 32 + i * 64, 34); });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
interface Ring { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; dur: number; r: number; alarm: number }

export class SleepFx {
  readonly root = new THREE.Group();
  private world: World | null = null;
  private cones: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; key: string }[] = [];
  private rings: Ring[] = [];
  private lulls: THREE.Group[] = [];
  private marks: THREE.InstancedMesh;
  private data = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
  private kind = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 2), 2);
  private woke = new Map<number, number>();
  private t = 0; private warm = 3; private n = 0;

  constructor() {
    for (let i = 0; i < CONES; i++) {
      const g = new THREE.BufferGeometry(), idx: number[] = [], col = new Float32Array((SEG + 2) * 3);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 2) * 3), 3));
      // đậm ở chân lính, nhạt dần ra xa, viền cuối sáng lại để thấy rõ tầm
      for (let k = 0; k <= SEG + 1; k++) col.fill(k ? 0.55 : 1, k * 3, k * 3 + 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      for (let k = 1; k <= SEG; k++) idx.push(0, k, k + 1);
      g.setIndex(idx);
      const m = flat(0xffc060, 0.3); m.vertexColors = true;
      const mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false; mesh.renderOrder = 2;
      this.cones.push({ mesh, key: '' }); this.root.add(mesh);
    }
    const ring = new THREE.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2);
    for (let i = 0; i < RINGS; i++) {
      const mesh = new THREE.Mesh(ring, flat(0xbfd8ff, 0.8));
      mesh.renderOrder = 3; this.rings.push({ mesh, t: 0, dur: 0, r: 1, alarm: 0 }); this.root.add(mesh);
    }
    const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), edge = new THREE.RingGeometry(0.96, 1, 64).rotateX(-Math.PI / 2);
    const soft = flat(0x8a50d0, 0.07), rim = flat(0xb080ff, 0.3);
    for (let i = 0; i < LULLS; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(disc, soft), new THREE.Mesh(edge, rim));
      g.scale.setScalar(SLEEP.lull.deep);
      this.lulls.push(g); this.root.add(g);
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.setAttribute('iP', this.data); quad.setAttribute('iK', this.kind);
    this.data.setUsage(THREE.DynamicDrawUsage); this.kind.setUsage(THREE.DynamicDrawUsage);
    this.marks = new THREE.InstancedMesh(quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { map: { value: glyphs() } },
      vertexShader: 'attribute vec4 iP; attribute vec2 iK; varying vec2 vUv; varying float a; void main(){ vUv = vec2((uv.x + iK.x) / 3., uv.y); a = iK.y; vec4 mv = viewMatrix * vec4(iP.xyz, 1.); mv.xy += position.xy * iP.w; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vUv; varying float a; void main(){ vec4 c = texture2D(map, vUv); if (c.a * a < .02) discard; gl_FragColor = vec4(c.rgb, c.a * a);\n#include <colorspace_fragment>\n}',
    }), MARKS);
    this.marks.frustumCulled = false; this.marks.renderOrder = 20;
    this.root.add(this.marks);
    this.clear();
  }
  floor(f: FloorData, w: World): void { this.world = f.rooms.some((r) => r.sleep) ? w : null; this.clear(); }
  clear(): void {
    for (const c of this.cones) { c.mesh.visible = false; c.key = ''; }
    for (const r of this.rings) { r.dur = 0; r.mesh.visible = false; }
    for (const l of this.lulls) l.visible = false;
    this.woke.clear(); this.marks.count = 0; this.warm = 3;
  }
  private ring(x: number, z: number, r: number, dur: number, color: number, alarm = 0): void {
    const it = this.rings.find((q) => !q.dur) ?? this.rings[0];
    it.t = 0; it.dur = dur; it.r = r; it.alarm = alarm;
    it.mesh.position.set(x, 0.06, z); it.mesh.material.color.setHex(color); it.mesh.visible = true;
  }
  event(e: GameEvent): void {
    if (e.k === 'noise') this.ring(e.x, e.z, e.r, 0.5, 0xbfd8ff);
    else if (e.k === 'wake') this.woke.set(e.id, 0.9);
    else if (e.k === 'alarm') {
      for (const r of this.rings) if (r.alarm === e.id) { r.dur = 0; r.mesh.visible = false; }
      if (e.dur > 0) this.ring(e.x, e.z, e.r, e.dur, 0xff8a30, e.id);
      else if (e.ok) this.ring(e.x, e.z, e.r, 0.4, 0xff5030);
    }
  }
  private mark(x: number, y: number, z: number, size: number, glyph: number, a: number): void {
    if (this.n >= MARKS) return;
    const i = this.n++;
    this.data.array[i * 4] = x; this.data.array[i * 4 + 1] = y; this.data.array[i * 4 + 2] = z; this.data.array[i * 4 + 3] = size;
    this.kind.array[i * 2] = glyph; this.kind.array[i * 2 + 1] = a;
  }
  private cone(i: number, x: number, z: number, yaw: number, seeing: boolean): void {
    const c = this.cones[i], w = this.world!;
    if (!c) return;
    c.mesh.visible = true;
    c.mesh.material.color.setHex(seeing ? 0xff3a20 : 0xffc060);
    const key = `${Math.round(x * 20)},${Math.round(z * 20)},${Math.round(yaw * 40)}`;
    if (key === c.key) return;
    c.key = key;
    const p = c.mesh.geometry.attributes.position;
    p.setXYZ(0, x, 0.05, z);
    for (let k = 0; k <= SEG; k++) {
      const a = yaw + (k / SEG - 0.5) * SLEEP.view.a, d = coneRay(w, x, z, a);
      p.setXYZ(k + 1, x + Math.sin(a) * d, 0.05, z + Math.cos(a) * d);
    }
    p.needsUpdate = true;
  }
  update(dt: number, foes: readonly SnapEnemy[]): void {
    this.t = (this.t + dt) % 600;
    // vài khung đầu vẽ thử dưới sàn để shader lên GPU trước trận
    if (this.warm > 0) {
      const on = --this.warm > 0;
      this.root.position.y = on ? -30 : 0;
      for (const c of this.cones) c.mesh.visible = on;
      for (const r of this.rings) r.mesh.visible = on;
      for (const l of this.lulls) l.visible = on;
      return;
    }
    if (!this.world) return;
    this.n = 0;
    let cones = 0, lulls = 0;
    for (const e of foes) {
      const [id, k, x, z, yaw, , st] = e, kind = ENEMY_KINDS[k];
      if (st & EF.CONE) this.cone(cones++, x, z, yaw, !!(st & EF.SEEING));
      if (kind === 'lull' && this.lulls[lulls]) { const l = this.lulls[lulls++]; l.visible = true; l.position.set(x, 0.035, z); }
      if (st & EF.ALARM) this.mark(x, 3.3 + Math.abs(Math.sin(this.t * 12)) * 0.2, z, 1.1, 2, 1);
      else if (st & EF.STIR) this.mark(x, 2.1 + Math.sin(this.t * 6) * 0.08, z, 0.9, 1, 1);
      else if (st & EF.SLEEP) for (let i = 0; i < 2; i++) {
        const u = (this.t * 0.45 + id * 0.37 + i * 0.5) % 1;
        this.mark(x + 0.35 + u * 0.5 + Math.sin(u * 7) * 0.1, 1.1 + u * 1.3, z, 0.3 + u * 0.35, 0, Math.sin(u * Math.PI) * 0.9);
      }
      const w = this.woke.get(id);
      if (w) this.mark(x, 2.6 + (0.9 - w) * 0.3, z, 1, 2, Math.min(1, w * 3));
    }
    for (let i = cones; i < CONES; i++) this.cones[i].mesh.visible = false;
    for (let i = lulls; i < LULLS; i++) this.lulls[i].visible = false;
    for (const [id, w] of this.woke) if (w <= dt) this.woke.delete(id); else this.woke.set(id, w - dt);
    for (const r of this.rings) {
      if (!r.dur) continue;
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.dur = 0; r.mesh.visible = false; continue; }
      // vòng nở tới đúng r rồi mờ đi; vòng gõ mõ nở đều theo thời gian gõ
      r.mesh.visible = true;
      r.mesh.scale.setScalar(Math.max(0.01, r.r * (r.alarm ? k : Math.min(1, k / 0.6))));
      r.mesh.material.opacity = r.alarm ? 0.9 * Math.min(1, (1 - k) / 0.3) : 0.75 * Math.min(1, (1 - k) / 0.4);
    }
    this.marks.count = this.n;
    this.data.needsUpdate = this.kind.needsUpdate = true;
  }
}
