// Hiệu ứng: khói khối low poly, tia sáng, mảnh vỡ, vòng sóng, vệt đạn, vật ném, bẫy, vật phẩm.
import * as THREE from 'three';
import type { LoopFx, Pickup, Trap, V3 } from '../../../shared/types.ts';
import { DT, FX, PICKUPS } from '../../../shared/config.ts';
import { advance, flight, stepThrown } from '../../../shared/flight.ts';
import type { Flight, Hit } from '../../../shared/flight.ts';
import { loadModels, modelMesh, partsOf } from './assets.ts';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s0: number; s1: number; g: number; drag: number; r: number; gr: number; b: number; rx: number; ry: number; spin: number; bounce: boolean }
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** Vòng ở tiến độ k (0..1): tới đúng bán kính sớm, giữ rõ ở mép rồi mới mờ. size, alpha là phần của bán kính và độ đục. */
export function ringAt(k: number): { size: number; alpha: number } {
  const g = Math.min(1, k / 0.4), f = Math.max(0, (k - 0.6) / 0.4);
  return { size: 0.12 + 0.88 * (1 - (1 - g) ** 3), alpha: 1 - f * f * (3 - 2 * f) };
}
/** Vòng báo lựu đạn: hiện khi quả đạn chậm hơn ngần này (m/s) hoặc sắp nổ (giây). */
const WARN = { speed: 5, left: 0.45 };
/** hạt vệt đồ ném mỗi giây */
const TRAIL = 60;

/** Bể hạt dùng InstancedMesh; hạt chết thu về 0. */
class Pool {
  readonly mesh: THREE.InstancedMesh; private list: P[] = []; private max: number;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, max: number, shadow: boolean) {
    this.max = max; this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.count = 0;
    this.mesh.setColorAt(0, _c.set(0xffffff)); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  add(p: Partial<P> & V3, color: THREE.ColorRepresentation): void {
    if (this.list.length >= this.max) this.list.shift();
    _c.set(color);
    this.list.push({ vx: 0, vy: 0, vz: 0, t: 0, life: 0.6, s0: 0.3, s1: 0, g: 0, drag: 2, rx: rand(0, 6), ry: rand(0, 6), spin: rand(-4, 4), bounce: false, ...p, r: _c.r, gr: _c.g, b: _c.b });
  }
  update(dt: number): void {
    let n = 0;
    for (const p of this.list) {
      p.t += dt; if (p.t >= p.life) continue;
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.spin * dt; p.ry += p.spin * dt * 0.7;
      if (p.bounce && p.y < 0.08 && p.vy < 0) { p.y = 0.08; p.vy *= -0.42; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5; }
      const k = p.t / p.life, s = p.bounce ? p.s0 * Math.min(1, (1 - k) * 4) : THREE.MathUtils.lerp(p.s0, p.s1, k) * Math.min(1, k * 8 + 0.35);
      _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.rx, p.ry, 0)), _s.setScalar(Math.max(1e-4, s)));
      this.mesh.setMatrixAt(n, _m); this.mesh.setColorAt(n, _c.setRGB(p.r, p.gr, p.b)); this.list[n++] = p;
    }
    this.list.length = n; this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear(): void { this.list.length = 0; }
}
/** Huỷ hình học và vật liệu riêng của vật vừa bỏ; keep = hình học còn dùng chung. */
function free(root: THREE.Object3D, ...keep: THREE.BufferGeometry[]): void {
  root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; if (!keep.includes(o.geometry)) o.geometry.dispose(); (o.material as THREE.Material).dispose(); });
}
/** vòng, đĩa nằm trên đất; một bản giữ lại để mồi shader lúc nạp */
const flatMat = (color: THREE.ColorRepresentation, op: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4), transparent: true, opacity: op, depthWrite: false, fog: false, toneMapped: false });
/** grow = false: đứng yên đúng cỡ, chỉ mờ đi */
interface Timed { o: THREE.Mesh; t: number; life: number; to: number; op: number; grow: boolean }
interface Proj { o: THREE.Object3D; kind: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; /** cầu phép bay vòng: đổi hướng sau s giây */ turn?: { s: number; vx: number; vy: number; vz: number }; /** lựu đạn, bom choáng */ fly?: Flight; /** hạt vệt còn nợ (hạt) */ trail: number; /** lựu đạn: vòng báo vùng nổ */ warn?: THREE.Mesh | null }

export class Fx {
  readonly root = new THREE.Group();
  /** Tia vào vật đứng yên của cảnh đang chơi; main.ts gắn vào. Mặc định chỉ có sàn. */
  cast: (o: V3, d: V3, len: number) => Hit = (o, d, len) => ({ t: d.y < 0 ? Math.min(len, -o.y / d.y) : len, solid: null });
  private puffs = new Pool(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial(), 420, true);
  private sparks = new Pool(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), 520, false);
  private bits = new Pool(new THREE.BoxGeometry(1, 0.6, 0.8), new THREE.MeshLambertMaterial(), 320, true);
  private rings: Timed[] = []; private beams: { o: THREE.Mesh; t: number; life: number; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  private projs = new Map<number, Proj>(); private traps = new Map<number, THREE.Object3D>(); private picks = new Map<number, { o: THREE.Group; p: Pickup; t: number }>();
  private loops = new Map<number, { kind: LoopFx; p: V3; acc: number }>(); private notes: { s: THREE.Sprite; t: number; vx: number }[] = [];
  /** Máy bật giảm chuyển động thì chớp nổ dịu đi; main.ts gắn vào. */
  calm = false;
  private swipeGeo = new THREE.RingGeometry(0.9, 1, 32, 1, -Math.PI / 2 - FX.hammer.arc / 2, FX.hammer.arc).rotateX(-Math.PI / 2);
  private ringGeo = new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2); private diskGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  private beamGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5); private noteTex = new Map<string, THREE.Texture>();
  private colors = new Map<string, THREE.Color[]>();
  // vật liệu và hình của cầu phép, bẫy, vật phẩm: tạo một lần, không huỷ, mồi lúc nạp cảnh (warmGroup). Không đổi màu hay độ mờ lúc chạy
  private flatWarm = flatMat(0xffffff, 0.5);
  private orbGeo = new THREE.IcosahedronGeometry(0.26, 1); private orbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb78bff).multiplyScalar(2.4), toneMapped: false });
  private trapGeo = { base: new THREE.TorusGeometry(FX.trap.r - 0.05, 0.05, 6, 24).rotateX(Math.PI / 2), spike: new THREE.ConeGeometry(0.08, 0.26, 4), plate: new THREE.CylinderGeometry(0.28, 0.28, 0.06, 10) };
  private trapMats = [false, true].map((mine) => ({ metal: new THREE.MeshStandardMaterial({ color: mine ? 0x8d95a8 : 0x6c6472, roughness: 0.5 }), plate: new THREE.MeshStandardMaterial({ color: 0xff6a52, emissive: 0xff3a20, emissiveIntensity: mine ? 0.8 : 0.15 }) }));
  private gemGeo = new THREE.OctahedronGeometry(0.36, 0); private cageGeo = new THREE.IcosahedronGeometry(0.62, 0);
  private pickMats = new Map(Object.entries(PICKUPS).map(([k, { color: c }]) => [k, {
    gem: new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.75, roughness: 0.3, flatShading: true }),
    cage: new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: 0.5 }),
    halo: new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.7, depthWrite: false }),
  }]));
  constructor() { this.root.add(this.puffs.mesh, this.sparks.mesh, this.bits.mesh); void loadModels(['gear/smokebomb']); }

  smoke(p: V3, n: number, color: THREE.ColorRepresentation = 0xffffff, size = 1, speed = 3, life = 0.7, lift = 1): void {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(0.3, 1) * speed; this.puffs.add({ x: p.x + Math.cos(a) * 0.15 * size, y: p.y + rand(0, 0.5) * size, z: p.z + Math.sin(a) * 0.15 * size, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(0.4, 1.4) * speed * 0.5 * lift, life: life * rand(0.7, 1.3), s0: size * rand(0.5, 1), s1: 0, drag: 3.2 }, _c.set(color).offsetHSL(0, 0, rand(-0.05, 0.05)).getHex()); }
  }
  spark(p: V3, n: number, color: THREE.ColorRepresentation, speed = 6, size = 0.16, life = 0.45, g = 8): void {
    const c = new THREE.Color(color).multiplyScalar(1.9);
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), u = rand(-0.2, 1), v = rand(0.3, 1) * speed, h = Math.sqrt(Math.max(0, 1 - u * u)); this.sparks.add({ ...{ x: p.x, y: p.y, z: p.z }, vx: Math.cos(a) * h * v, vy: u * v, vz: Math.sin(a) * h * v, life: life * rand(0.6, 1.3), s0: size, s1: 0, g, drag: 1.5 }, c); }
  }
  /** Lấy vài màu đặc trưng từ texture của model để mảnh vỡ cùng tông. */
  private paletteOf(m: string): THREE.Color[] {
    let l = this.colors.get(m); if (l) return l; l = [];
    try {
      const part = partsOf(m)[0], img = part.mat.map?.image as CanvasImageSource & { width: number; height: number }, uv = part.geo.attributes.uv;
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0, 128, 128);
      const px = g.getImageData(0, 0, 128, 128).data;
      for (let i = 0; i < 8; i++) { const k = Math.floor((i / 8) * uv.count), x = Math.floor((((uv.getX(k) % 1) + 1) % 1) * 127), y = Math.floor((((uv.getY(k) % 1) + 1) % 1) * 127), o = (y * 128 + x) * 4; l.push(new THREE.Color().setRGB(px[o] / 255, px[o + 1] / 255, px[o + 2] / 255, THREE.SRGBColorSpace)); }
    } catch { /* model chưa nạp */ }
    if (!l.length) l.push(new THREE.Color(0xc99767));
    this.colors.set(m, l); return l;
  }
  debris(m: string, p: V3, size: [number, number, number], n = 16): void {
    const pal = this.paletteOf(m), v = Math.cbrt(size[0] * size[1] * size[2]);
    for (let i = 0; i < n; i++) this.bits.add({ x: p.x + rand(-0.5, 0.5) * size[0], y: p.y + rand(0.1, 1) * size[1], z: p.z + rand(-0.5, 0.5) * size[2], vx: rand(-4, 4), vy: rand(2, 7), vz: rand(-4, 4), g: 20, drag: 0.4, life: rand(0.9, 1.7), s0: v * rand(0.14, 0.34), spin: rand(-14, 14), bounce: true }, pal[i % pal.length]);
    this.smoke({ x: p.x, y: p.y + size[1] * 0.3, z: p.z }, 6, 0xf3e6d2, v * 0.6, 2.4, 0.55);
  }
  private flat(geo: THREE.BufferGeometry, p: V3, r: number, color: THREE.ColorRepresentation, op: number): THREE.Mesh {
    const o = new THREE.Mesh(geo, flatMat(color, op));
    o.position.set(p.x, p.y + 0.09, p.z); o.scale.setScalar(r); o.renderOrder = 4; this.root.add(o); return o;
  }
  ring(p: V3, r: number, color: THREE.ColorRepresentation, life = 0.6, disk = false, op = 0.9): void {
    const a = disk ? op * 0.35 : op;
    this.rings.push({ o: this.flat(disk ? this.diskGeo : this.ringGeo, p, r * ringAt(0).size, color, a), t: 0, life, to: r, op: a, grow: true });
  }
  /** Vệt rìu: cung đúng tầm và góc của luật, quay theo hướng người bổ. */
  swipe(p: V3, yaw: number): void {
    const o = this.flat(this.swipeGeo, { x: p.x, y: p.y + 0.9, z: p.z }, FX.hammer.range, 0xfff1d0, 0.7); o.rotation.y = yaw;
    this.rings.push({ o, t: 0, life: 0.2, to: FX.hammer.range, op: 0.7, grow: false });
  }
  /** Mặt đất ngay dưới p; cao quá 2,5 m thì không có. */
  private ground(p: V3): V3 | null {
    const t = this.cast({ x: p.x, y: p.y + 0.3, z: p.z }, { x: 0, y: -1, z: 0 }, 2.8).t;
    return t < 2.8 ? { x: p.x, y: p.y + 0.3 - t, z: p.z } : null;
  }
  tracer(a: V3, b: V3, color: THREE.ColorRepresentation, width = 0.05, speed = 120): void {
    const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z);
    const o = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, toneMapped: false, fog: false })); o.scale.set(width, width, 0.01); this.root.add(o);
    this.beams.push({ o, t: 0, life: Math.max(0.05, A.distanceTo(B) / speed), a: A, b: B });
  }
  private note(text: string, color: string): THREE.Texture {
    const k = text + color; let t = this.noteTex.get(k);
    if (!t) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d')!; g.font = '800 72px "Baloo 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#2A1F3D'; g.strokeText(text, 48, 52); g.fillStyle = color; g.fillText(text, 48, 52); t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.noteTex.set(k, t); }
    return t;
  }
  symbol(p: V3, text: string, color = '#FFC53D', size = 1.1): void {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.note(text, color), depthTest: false, transparent: true, fog: false })); s.position.set(p.x + rand(-0.3, 0.3), p.y, p.z + rand(-0.3, 0.3)); s.scale.setScalar(size); s.renderOrder = 21; this.root.add(s); this.notes.push({ s, t: 0, vx: rand(-0.6, 0.6) });
  }
  private aimMark: THREE.Sprite | null = null;
  /** Dấu điểm đạn sẽ chạm thật khi đường bắn bị chắn; null = tắt. */
  mark(p: V3 | null): void {
    if (!p) { if (this.aimMark) this.aimMark.visible = false; return; }
    if (!this.aimMark) { this.aimMark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.note('✕', '#FF6A52'), depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false })); this.aimMark.scale.setScalar(0.7); this.aimMark.renderOrder = 22; this.root.add(this.aimMark); }
    this.aimMark.visible = true; this.aimMark.position.set(p.x, p.y, p.z);
  }
  /** Vòng nổ nằm trên đất ngay dưới tâm nổ. */
  blastRing(p: V3, r: number, color: THREE.ColorRepresentation, life: number): void {
    const g = this.ground(p); if (g) { this.ring(g, r, color, life); // nền sáng hiện đủ cỡ ngay khung đầu, vành mới lan ra
      this.rings.push({ o: this.flat(this.diskGeo, g, r * 0.9, color, 0.35), t: 0, life: life * 0.65, to: r * 0.9, op: 0.35, grow: false }); }
  }
  /** Chớp vài khung đầu của cú nổ. */
  flash(p: V3, size: number): void {
    const s = this.calm ? size * 0.5 : size;
    this.sparks.add({ x: p.x, y: p.y + 0.5, z: p.z, life: 0.05, s0: s, s1: s }, _c.set(0xfff2c8).multiplyScalar(this.calm ? 1 : 1.8));
  }
  explosion(p: V3, r: number, color: THREE.ColorRepresentation): void {
    this.blastRing(p, r, color, 0.45); this.flash(p, r * 0.7); this.smoke(p, 12, color, r * 0.3, r * 2.4, 0.45, 0.4); this.smoke(p, 6, 0x4a4058, r * 0.24, r * 1.6, 0.6, 0.4); this.spark(p, 26, 0xffd27a, r * 3.4, 0.2, 0.6);
  }
  proj(pid: number, kind: 'orb' | 'grenade' | 'flash', p: V3, v: V3, turn?: Proj['turn']): void {
    let o: THREE.Object3D;
    if (kind === 'orb') o = new THREE.Mesh(this.orbGeo, this.orbMat);
    else { try { o = modelMesh('gear/smokebomb'); } catch { o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshLambertMaterial({ color: 0x333344 })); } o.scale.setScalar(kind === 'flash' ? 1 : 1.25); }
    this.root.add(o); this.projs.set(pid, { o, kind, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, t: 0, trail: 0, turn, fly: kind === 'orb' ? undefined : flight({ kind, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z }) });
    o.position.set(p.x, p.y, p.z);
  }
  projEnd(pid: number): void {
    const p = this.projs.get(pid); if (!p) return;
    // vòng báo mờ đi chứ không tắt phụt
    if (p.warn) this.rings.push({ o: p.warn, t: 0, life: 0.2, to: FX.grenade.r, op: 0.55, grow: false });
    p.o.removeFromParent(); this.projs.delete(pid);
  }
  /** Lựu đạn đã chậm hoặc sắp nổ: chạy nốt đường bay (chỉ dựa vào thứ ai cũng thấy) rồi đặt vòng đứng yên ở chỗ nổ. */
  private warnAt(p: Proj): void {
    const f = p.fly!;
    if (Math.hypot(f.q.vx, f.q.vy, f.q.vz) > WARN.speed && f.steps * DT < FX.grenade.fuse - WARN.left) return;
    const q = { ...f.q };
    for (let n = f.steps; !f.done && !stepThrown(q, n * DT, this.cast).boom; n++);
    const g = this.ground(q);
    p.warn = g ? this.flat(this.ringGeo, g, FX.grenade.r, 0xff9a4a, 0.55) : null;
  }
  private trapMesh(mine: boolean): THREE.Group {
    const g = new THREE.Group(), geo = this.trapGeo, { metal, plate } = this.trapMats[+mine];
    g.add(new THREE.Mesh(geo.base, metal));
    for (let i = 0; i < 12; i++) { const c = new THREE.Mesh(geo.spike, metal), a = (i / 12) * 6.283; c.position.set(Math.cos(a) * (FX.trap.r - 0.07), 0.13, Math.sin(a) * (FX.trap.r - 0.07)); c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * -0.5); g.add(c); }
    g.add(new THREE.Mesh(geo.plate, plate));
    g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    return g;
  }
  addTrap(t: Trap, mine: boolean): void { const g = this.trapMesh(mine); g.position.set(t.x, t.y + 0.05, t.z); this.root.add(g); this.traps.set(t.id, g); }
  removeTrap(id: number): void { this.traps.get(id)?.removeFromParent(); this.traps.delete(id); }
  private pickMesh(kind: Pickup['kind']): THREE.Group {
    const g = new THREE.Group(), m = this.pickMats.get(kind)!;
    const gem = new THREE.Mesh(this.gemGeo, m.gem), cage = new THREE.Mesh(this.cageGeo, m.cage);
    const halo = new THREE.Mesh(this.ringGeo, m.halo); halo.scale.setScalar(0.75); halo.position.y = 0.06;
    gem.castShadow = true; gem.position.y = cage.position.y = 0.95; g.add(gem, cage, halo);
    return g;
  }
  addPickup(p: Pickup): void {
    const g = this.pickMesh(p.kind); g.position.set(p.x, p.y, p.z); this.root.add(g); this.picks.set(p.id, { o: g, p, t: 0 });
    this.ring(p, 1.6, PICKUPS[p.kind].color, 0.6);
  }
  removePickup(id: number): void { const k = this.picks.get(id); if (!k) return; const c = PICKUPS[k.p.kind].color; this.spark({ x: k.p.x, y: k.p.y + 0.9, z: k.p.z }, 18, c, 5, 0.16, 0.5); this.ring(k.p, 1.8, c, 0.4); k.o.removeFromParent(); this.picks.delete(id); }
  /** Mỗi thứ dùng vật liệu chung một bản, để mồi shader lúc nạp cảnh. Gọi sau khi model lựu đạn đã nạp. */
  warmGroup(): THREE.Group {
    return new THREE.Group().add(new THREE.Mesh(this.ringGeo, this.flatWarm), new THREE.Mesh(this.orbGeo, this.orbMat), this.trapMesh(false), this.trapMesh(true), ...[...this.pickMats.keys()].map((k) => this.pickMesh(k as Pickup['kind'])), modelMesh('gear/smokebomb'));
  }
  setLoop(id: number, kind: LoopFx | null, p?: V3): void { if (kind && p) this.loops.set(id, { kind, p, acc: 0 }); else this.loops.delete(id); }

  private emit(k: LoopFx, p: V3): void {
    const j = (r: number) => rand(-r, r);
    switch (k) {
      case 'fire': this.sparks.add({ x: p.x + j(0.25), y: p.y, z: p.z + j(0.25), vy: rand(1.2, 2.4), life: 0.5, s0: rand(0.14, 0.3), s1: 0, drag: 0.5 }, _c.set(Math.random() < 0.5 ? 0xff8a2a : 0xffc94a).multiplyScalar(1.7).clone()); break;
      case 'water': this.puffs.add({ x: p.x + j(0.06), y: p.y, z: p.z + j(0.06), vx: j(0.3), vz: j(0.3), g: 9, life: 0.4, s0: 0.12, s1: 0.05, drag: 0 }, 0x9fdcff); break;
      case 'steam': case 'smoke': this.puffs.add({ x: p.x + j(0.15), y: p.y, z: p.z + j(0.15), vy: rand(0.8, 1.6), vx: j(0.3), life: 1.1, s0: 0.22, s1: 0.55, drag: 0.8 }, k === 'steam' ? 0xf5f7ff : 0x8b8494); break;
      case 'music': this.symbol({ x: p.x, y: p.y + 0.4, z: p.z }, Math.random() < 0.5 ? '♪' : '♫', ['#FFC53D', '#6EC6FF', '#FF8FB1'][Math.floor(Math.random() * 3)], 0.9); break;
      case 'spark': this.spark(p, 3, 0xffe27a, 4, 0.1, 0.3); break;
      case 'bubble': this.sparks.add({ x: p.x + j(0.4), y: p.y, z: p.z + j(0.4), vy: rand(0.6, 1.3), life: 1, s0: 0.1, s1: 0.2, drag: 0.3 }, _c.set(0x7af0d0).clone()); break;
      case 'confetti': this.bits.add({ x: p.x, y: p.y, z: p.z, vx: j(3), vy: rand(4, 7), vz: j(3), g: 9, drag: 1.2, life: 1.6, s0: 0.12, bounce: true }, [0xff6a52, 0xffc53d, 0x1fbfa2, 0x6ec6ff][Math.floor(Math.random() * 4)]); break;
      case 'glow': this.sparks.add({ x: p.x + j(0.5), y: p.y + j(0.4), z: p.z + j(0.5), vy: 0.6, life: 0.9, s0: 0.12, s1: 0, drag: 0.5 }, _c.set(0xfff0a0).multiplyScalar(1.6).clone()); break;
    }
  }
  update(dt: number, now: number): void {
    const RATE: Record<LoopFx, number> = { fire: 26, water: 34, steam: 9, smoke: 8, music: 2.2, spark: 7, bubble: 10, confetti: 16, glow: 14 };
    for (const l of this.loops.values()) { l.acc += dt * RATE[l.kind]; while (l.acc > 1) { l.acc--; this.emit(l.kind, l.p); } }
    for (const p of this.projs.values()) {
      const lx = p.x, ly = p.y, lz = p.z;
      p.t += dt; if (p.turn && p.t >= p.turn.s) { p.vx = p.turn.vx; p.vy = p.turn.vy; p.vz = p.turn.vz; p.turn = undefined; }
      if (p.fly) advance(p.fly, dt, this.cast, p);
      if (p.kind === 'grenade' && p.warn === undefined) this.warnAt(p);
      else { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      p.o.position.set(p.x, p.y, p.z); p.o.rotation.x += dt * 9;
      // vệt 60 hạt một giây dù máy vẽ mấy khung; khung dài thì rải dọc đoạn vừa bay
      for (p.trail += dt * TRAIL; p.trail > 0.999; ) {
        p.trail--; const age = Math.max(0, p.trail / TRAIL), k = age / dt;
        this.sparks.add({ x: p.x + (lx - p.x) * k, y: p.y + (ly - p.y) * k, z: p.z + (lz - p.z) * k, t: age - dt + 1 / TRAIL, life: 0.3, s0: p.kind === 'orb' ? 0.24 : 0.1, s1: 0, vx: rand(-0.5, 0.5), vz: rand(-0.5, 0.5) }, _c.set(p.kind === 'orb' ? 0xb78bff : 0xffd27a).multiplyScalar(1.6));
      }
    }
    for (const k of this.picks.values()) { k.t += dt; const s = Math.min(1, k.t * 4); k.o.scale.setScalar(s); k.o.children[0].rotation.y = now * 2; k.o.children[1].rotation.set(now, now * 0.7, 0); k.o.children[0].position.y = 0.95 + Math.sin(now * 3) * 0.12; k.o.children[1].position.y = k.o.children[0].position.y; }
    this.rings = this.rings.filter((r) => { r.t += dt; const k = r.t / r.life, m = r.o.material as THREE.MeshBasicMaterial; if (k >= 1) { m.dispose(); r.o.removeFromParent(); return false; } const a = ringAt(k); if (r.grow) r.o.scale.setScalar(r.to * a.size); m.opacity = r.op * (r.grow ? a.alpha : 1 - k * k); return true; });
    this.beams = this.beams.filter((b) => { b.t += dt; const L = b.a.distanceTo(b.b), k = b.t / b.life, m = b.o.material as THREE.MeshBasicMaterial; if (k >= 1.25) { m.dispose(); b.o.removeFromParent(); return false; } const len = Math.min(3.2, L * 0.5), h = Math.min(L, k * L), t = Math.max(0, h - len); b.o.position.lerpVectors(b.a, b.b, L ? t / L : 0); b.o.lookAt(b.b); b.o.scale.z = Math.max(0.01, h - t); m.opacity = k > 1 ? 1 - (k - 1) * 4 : 1; return true; });
    this.notes = this.notes.filter((n) => { n.t += dt; if (n.t > 1.3) { n.s.material.dispose(); n.s.removeFromParent(); return false; } n.s.position.y += dt * 1.3; n.s.position.x += Math.sin(n.t * 6) * n.vx * dt; n.s.material.opacity = Math.min(1, (1.3 - n.t) * 2); return true; });
    this.puffs.update(dt); this.sparks.update(dt); this.bits.update(dt);
  }
  clear(): void {
    this.puffs.clear(); this.sparks.clear(); this.bits.clear(); this.loops.clear();
    for (const p of [...this.projs.keys()]) this.projEnd(p); for (const t of [...this.traps.keys()]) this.removeTrap(t);
    for (const k of this.picks.values()) k.o.removeFromParent(); this.picks.clear();
    for (const r of this.rings) free(r.o, this.ringGeo, this.diskGeo, this.swipeGeo); for (const b of this.beams) free(b.o, this.beamGeo); for (const n of this.notes) n.s.material.dispose();
    for (const r of this.rings) r.o.removeFromParent(); for (const b of this.beams) b.o.removeFromParent(); for (const n of this.notes) n.s.removeFromParent(); this.rings = []; this.beams = []; this.notes = [];
  }
}
