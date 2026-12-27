// Bốn loài quái theo SnapFoe.k. Gai và quái bay: InstancedMesh, động tác bằng code; Nấm Con và Mẹ Gai: nạp sẵn, gộp còn một lưới có xương.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { clamp } from '@hub/core/math.ts';
import { BOSS, FLY, FOE, lungeHalf, lungeSpan } from '../../../shared/config.ts';
import type { SnapFoe, V3 } from '../../../shared/types.ts';
import { bend } from './bend.ts';
import { bake, block, solid } from './materials.ts';
import { glowing, weld, wrap } from './crew.ts';
import { Drape, patchGrid, type Height } from './drape.ts';

const GAI = 0, BAY = 1, TROM = 2, ME = 3;
/** số chỗ mỗi loài */
const MAX = [14, 8, 2, 1], BASE = [0, 14, 22, 24], ALL = 25, BITS = 160, BURST = 0.22;
const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const HOT = new THREE.Color(0xff1e12);

interface Slot {
  id: number; k: number; i: number; yaw: number; t: number; st: number; since: number; flash: number; hop: number; x: number; z: number; speed: number; seen: number; burst: boolean;
  /** Nấm Con đã bị bắn (rơi đồ); Mẹ Gai: giây còn lại của cú giậm, âm là đã chạm đất */ shot: boolean; slam: number;
  /** vừa trúng: độ sáng 1..0; `jolt` cú giật; `cool` giây còn lại mới được chớp thân tiếp */ hurt: number; jolt: number; cool: number;
  /** Mẹ Gai: 0 không giậm, 1 chờ snapshot (vẽ trễ) tới st 2, 2 đang giậm tới khi rời st 2 và 3 */ stomp: number;
}
/** Con có xương: mỗi clip một action, trộn theo trọng số. */
interface Puppet { root: THREE.Group; mixer: THREE.AnimationMixer; act: THREE.AnimationAction[]; w: number[]; glow: THREE.Color; /** sáng cả thân */ body: THREE.Color }
const CLIPS = [[], [], ['Idle', 'Walk', 'Run', 'HitRecieve', 'Death'], ['Idle', 'Walk', 'Bite_Front', 'HitRecieve', 'Death']];

/** Đóng băng dáng nghỉ của Gai thành một hình, kèm aSpike (hướng gai dựng) và aEye. */
function bakeFoe(scene: THREE.Object3D): THREE.BufferGeometry {
  scene.updateMatrixWorld(true);
  const meshes: THREE.SkinnedMesh[] = [];
  scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); });
  const eyes = meshes.reduce((a, b) => (a.geometry.attributes.position.count < b.geometry.attributes.position.count ? a : b));
  const pos: number[] = [], nor: number[] = [], col: number[] = [], spike: number[] = [], eye: number[] = [], idx: number[] = [];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const m of meshes) {
    const g = m.geometry, base = pos.length / 3, N = g.attributes.normal, c = g.attributes.color;
    nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < g.attributes.position.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      // gai là phần xám nhô khỏi thân; thân xanh lá
      const out = m !== eyes && c.getZ(i) > c.getY(i);
      S.copy(v).sub(P.set(0, 0.45, 0));
      const far = out ? clamp((S.length() - 0.4) * 3, 0, 1) : 0;
      S.normalize().multiplyScalar(far);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); spike.push(S.x, S.y, S.z); eye.push(m === eyes ? 1 : 0);
      // màu gốc tối quá, nhìn từ 12 m chìm vào đất
      const k = out ? 1.5 : m === eyes ? 2.4 : 2.1;
      col.push(c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
    }
    for (let i = 0; i < g.index!.count; i++) idx.push(base + g.index!.getX(i));
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aSpike', spike, 3], ['aEye', eye, 1]] as const) out.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
  out.setIndex(idx);
  return out;
}

/** Quái bay: gộp thân, bụng, hai cánh thành một hình, aPart = 0 thân, 1 cánh trái, 2 cánh phải, 3 bụng. */
function bakeFly(scene: THREE.Object3D): THREE.BufferGeometry {
  const names: string[] = [];
  scene.traverse((o) => { if (o instanceof THREE.Mesh) names.push(o.name); });
  const geos = bake(scene);
  for (const [i, g] of geos.entries()) {
    const part = names[i] === 'wingL' ? 1 : names[i] === 'wingR' ? 2 : names[i] === 'bellyGlow' ? 3 : 0, n = g.attributes.position.count;
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  }
  return mergeGeometries(geos)!;
}

/**
 * Hình báo lao: viền ngoài trùng đúng vùng trúng (viên thuốc nửa rộng `w` quanh quãng lao, xem lungeHalf),
 * bên trong là thân và đầu mũi tên để đọc ra hướng.
 */
function arrow(r: number, speed: number, sec: number): { xz: number[]; idx: number[] } {
  const w = lungeHalf(r), { from, to } = lungeSpan(speed, sec), len = to - from, half = Math.PI * w, round = 2 * (half + len);
  /** điểm trên viên thuốc bán kính q, đi theo chiều dài cung: cạnh phải, đầu trước, cạnh trái, đầu sau */
  const edge = (d: number, q: number): [number, number] => {
    if (d < len) return [q, from + d];
    if (d < len + half) { const a = (d - len) / w; return [q * Math.cos(a), to + q * Math.sin(a)]; }
    if (d < 2 * len + half) return [-q, to - (d - len - half)];
    const a = (d - 2 * len - half) / w;
    return [-q * Math.cos(a), from - q * Math.sin(a)];
  };
  // ô lưới cỡ 0,25 m để ôm được sườn dốc
  const shape = patchGrid(Math.ceil(round / 0.25), 1, (u, v) => edge(u * round, w - 0.16 * (1 - v)));
  patchGrid(2, 12, (u, v) => [(u - 0.5) * w * 0.3, from + (to - from) * v], shape.xz, shape.idx);
  patchGrid(6, 4, (u, v) => [(u - 0.5) * w * 1.3 * (1 - v), to + (w - 0.2) * v], shape.xz, shape.idx);
  return shape;
}
const disc = (n: number) => patchGrid(n, 2, (u, v) => [Math.cos(u * Math.PI * 2) * 0.6 * v, -Math.sin(u * Math.PI * 2) * 0.6 * v]);

export class Foes {
  readonly root = new THREE.Group();
  private gai!: THREE.InstancedMesh;
  private fly!: THREE.InstancedMesh;
  private readonly puppets: Puppet[][] = [[], [], [], []];
  private readonly loot: THREE.InstancedMesh;
  /** Gai: độ báo đòn, chớp trắng */
  private readonly gaiFx = new THREE.InstancedBufferAttribute(new Float32Array(MAX[GAI] * 2), 2);
  /** quái bay: góc cánh, cỡ bụng, độ nạp, chớp trắng */
  private readonly flyFx = new THREE.InstancedBufferAttribute(new Float32Array(MAX[BAY] * 4), 4);
  private readonly warn = new Drape(arrow(FOE.r, FOE.lungeSpeed, FOE.lunge), MAX[GAI], { opacity: 0.82, toneMapped: false });
  private readonly bossWarn = new Drape(arrow(BOSS.r, BOSS.lungeSpeed, BOSS.lunge), 1, { opacity: 0.82, toneMapped: false });
  /** vòng giậm: viền đúng tầm và đĩa lớn dần */
  private readonly slamWarn = new Drape(patchGrid(72, 2, (u, v) => [Math.cos(u * Math.PI * 2) * (0.9 + 0.1 * v), Math.sin(u * Math.PI * 2) * (0.9 + 0.1 * v)]), 2, { opacity: 0.6, toneMapped: false });
  private readonly shade = new Drape(disc(12), ALL, { color: 0x160c28, opacity: 0.4 });
  private readonly bits: THREE.InstancedMesh;
  private readonly bit = Array.from({ length: BITS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, s: 1 }));
  private nextBit = 0; private stamp = 0; private dt = 0;
  private height: Height | null = null;
  private readonly slots: Slot[] = MAX.flatMap((n, k) => Array.from({ length: n }, (_, i) => ({ id: 0, k, i, yaw: 0, t: 0, st: 0, since: 0, flash: 0, hop: 0, x: 0, z: 0, speed: 0, seen: 0, burst: false, shot: false, slam: 0, stomp: 0, hurt: 0, jolt: 0, cool: 0 })));

  constructor() {
    this.bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.11), bend(new THREE.MeshBasicMaterial({ toneMapped: false })), BITS);
    this.bits.setColorAt(0, C.set(0x8dff6a)); this.bits.frustumCulled = false;
    // bọc đồ Nấm Con đội trên đầu
    const sack = new THREE.IcosahedronGeometry(0.28, 0).scale(1.15, 0.8, 1);
    this.loot = new THREE.InstancedMesh(sack, bend(new THREE.MeshStandardMaterial({ color: 0xf0b050, roughness: 0.7, flatShading: true })), MAX[TROM]);
    this.loot.frustumCulled = false; this.loot.castShadow = true;
    this.root.add(this.warn.mesh, this.bossWarn.mesh, this.slamWarn.mesh, this.shade.mesh, this.bits, this.loot);
  }

  ground(h: Height): void { this.height = this.warn.height = this.bossWarn.height = this.slamWarn.height = this.shade.height = h; }

  async load(): Promise<void> {
    const [gai, fly, thief, boss] = await Promise.all(['foe_spiky', 'foe_fly', 'foe_thief', 'foe_boss'].map((f) => loadGltf(`/models/homebound/${f}.glb`).catch(() => null)));
    this.gai = this.instanced(gai ? bakeFoe(gai.scene) : block(1, 1.1, 0x3a7a3a), MAX[GAI], this.gaiFx, 'spiky', { aSpike: 3, aEye: 1 },
      'attribute vec3 aSpike; attribute float aEye; attribute vec2 aFx; varying vec4 vFoe;', 'transformed += aSpike * aFx.x * .3;\nvFoe = vec4(aFx, aEye, position.y);',
      'varying vec4 vFoe;', `{ float band = 1. - smoothstep(.05, .13, abs(vFoe.w - .3));
  totalEmissiveRadiance += vec3(3.2, .55, .08) * vFoe.x * max(band, vFoe.z) + vec3(.5, .08, .02) * vFoe.x + vec3(2.2) * vFoe.y + vec3(.14, .1, .02) * vFoe.z; }`);
    this.fly = this.instanced(fly ? bakeFly(fly.scene) : block(0.6, 0.9, 0xe768c8), MAX[BAY], this.flyFx, 'fly', { aPart: 1 },
      'attribute float aPart; attribute vec4 aFx; varying vec3 vFly;', `if (aPart > .5 && aPart < 2.5) { float side = aPart < 1.5 ? 1. : -1.; vec2 o = vec2(.2 * side, .6), d = transformed.xy - o; float a = aFx.x * side;
  transformed.xy = o + vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a)); }
if (aPart > 2.5) transformed = vec3(0., .34, -.05) + (transformed - vec3(0., .34, -.05)) * aFx.y;
vFly = vec3(step(2.5, aPart), aFx.z, aFx.w);`,
      'varying vec3 vFly;', 'totalEmissiveRadiance += vec3(.75, .32, 1.) * vFly.x * (.7 + 2.6 * vFly.y) + vec3(2.2) * vFly.z + diffuseColor.rgb * .25;');
    for (const [k, gltf, color] of [[TROM, thief, 0xffffff], [ME, boss, 0xffa030]] as const) {
      const template = gltf?.scene ?? new THREE.Group().add(new THREE.Mesh(block(1, k === ME ? 2.8 : 1, 0x3a7a3a), solid()));
      template.traverse((o) => { if (o.name === 'eyeGlow') o.userData.lit = true; });
      weld(template, solid());
      for (let i = 0; i < MAX[k]; i++) {
        const model = clone(template), skin = glowing(color), root = new THREE.Group();
        (model.getObjectByName('welded') as THREE.SkinnedMesh).material = skin.mat;
        root.add(model); root.visible = false;
        const mixer = new THREE.AnimationMixer(model);
        const act = CLIPS[k].map((n) => { const clip = gltf?.animations.find((a) => a.name === n) ?? new THREE.AnimationClip(n, 1, []); const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); return a; });
        this.puppets[k].push({ root, mixer, act, w: act.map(() => 0), glow: skin.glow, body: skin.mat.emissive });
        this.root.add(root);
      }
    }
    this.clear();
  }
  private instanced(geo: THREE.BufferGeometry, n: number, fx: THREE.InstancedBufferAttribute, name: string, need: Record<string, number>, vertHead: string, vert: string, fragHead: string, frag: string): THREE.InstancedMesh {
    for (const [a, size] of Object.entries(need)) if (!geo.attributes[a]) geo.setAttribute(a, new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * size), size));
    geo.setAttribute('aFx', fx);
    fx.setUsage(THREE.DynamicDrawUsage);
    const mat = solid({ roughness: 0.6 }), inner = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.onBeforeCompile = (s, r) => {
      inner.call(mat, s, r);
      s.vertexShader = `${vertHead}\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)}`;
      s.fragmentShader = `${fragHead}\n${s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${frag}`)}`;
    };
    mat.customProgramCacheKey = () => `${key}|${name}`;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    this.root.add(mesh);
    return mesh;
  }

  clear(): void {
    this.popped = null;
    for (const s of this.slots) if (s.id) this.drop(s);
    for (const b of this.bit) b.t = 0;
    for (let i = 0; i < ALL; i++) this.shade.hide(i);
    for (let i = 0; i < MAX[GAI]; i++) { this.warn.hide(i); this.gai?.setMatrixAt(i, ZERO); }
    for (let i = 0; i < MAX[BAY]; i++) this.fly?.setMatrixAt(i, ZERO);
    for (let i = 0; i < MAX[TROM]; i++) this.loot.setMatrixAt(i, ZERO);
    for (let i = 0; i < BITS; i++) this.bits.setMatrixAt(i, ZERO);
    this.bossWarn.hide(0); this.slamWarn.hide(0); this.slamWarn.hide(1);
    this.show();
  }
  /** chỗ Mẹ Gai vừa vỡ xác, chờ phần sự kiện lấy */
  popped: V3 | null = null;
  hit(id: number): void {
    for (const s of this.slots) {
      if (s.id !== id) continue;
      s.flash = 1; s.shot = true; s.jolt = 1;
      // bắn liên tục 5 phát một giây: chớp thân tối đa 3 lần, Mẹ Gai to thì 2; phát ở giữa vẫn có tia
      if (s.cool <= 0) { s.hurt = 1; s.cool = s.k === ME ? 0.5 : 0.34; }
    }
  }
  /** Mẹ Gai sắp giậm: snapshot không nói đòn nào nên main báo qua đây */
  slam(id: number, sec: number): void { for (const s of this.slots) if (s.id === id) { s.slam = sec; s.stomp = 1; } }

  private spray(x: number, y: number, z: number, n: number, speed: number, up: number, size: number, a: number, b: number): void {
    for (let i = 0; i < n; i++) {
      const bit = this.bit[this.nextBit], t = Math.random() * Math.PI * 2, r = speed * (0.4 + Math.random() * 0.6);
      bit.p.set(x, y, z); bit.v.set(Math.cos(t) * r, up * (0.4 + Math.random()), Math.sin(t) * r); bit.t = 0.8; bit.s = size * (0.6 + Math.random());
      // hai phần ba màu thân, còn lại là hạt sáng
      this.bits.setColorAt(this.nextBit, i % 3 ? C.set(i % 2 ? a : b) : C.setRGB(3, 2.6, 1.2));
      this.nextBit = (this.nextBit + 1) % BITS;
    }
    this.bits.instanceColor!.needsUpdate = true;
  }
  private drop(s: Slot): void {
    s.id = 0;
    this.shade.hide(BASE[s.k] + s.i);
    if (s.k === GAI) { this.warn.hide(s.i); this.gai?.setMatrixAt(s.i, ZERO); }
    else if (s.k === BAY) this.fly?.setMatrixAt(s.i, ZERO);
    else {
      const p = this.puppets[s.k][s.i];
      if (p) p.root.visible = false;
      if (s.k === TROM) this.loot.setMatrixAt(s.i, ZERO);
      else { this.bossWarn.hide(0); this.slamWarn.hide(0); this.slamWarn.hide(1); }
    }
  }

  update(foes: readonly SnapFoe[], dt: number): void {
    if (!this.gai) return;
    const stamp = ++this.stamp;
    this.dt = dt;
    for (const f of foes) {
      let s: Slot | undefined, free: Slot | undefined;
      for (const x of this.slots) { if (x.id === f.id) s = x; else if (!x.id && x.k === f.k) free ??= x; }
      if (!s) {
        if (!(s = free)) continue;
        s.id = f.id; s.yaw = f.yaw; s.t = f.id * 0.37; s.st = f.st; s.since = 0; s.flash = 0; s.hop = f.id; s.x = f.x; s.z = f.z; s.speed = 0; s.burst = f.st === 5; s.shot = false; s.slam = 0; s.stomp = 0; s.hurt = s.jolt = s.cool = 0;
        const p = this.puppets[s.k][s.i];
        if (p) { p.w.fill(0); p.w[0] = 1; }
      }
      if (s.st !== f.st) { s.st = f.st; s.since = 0; if (f.st === 4) s.flash = 1; }
      s.seen = stamp; s.t += dt; s.since += dt; s.flash = Math.max(0, s.flash - dt * 6); s.slam -= dt;
      s.hurt = Math.max(0, s.hurt - dt / (s.k === ME ? 0.15 : 0.07)); s.jolt = Math.max(0, s.jolt - dt / 0.12); s.cool -= dt;
      s.yaw = wrap(s.yaw + wrap(f.yaw - s.yaw) * Math.min(1, 14 * dt));
      const moved = Math.hypot(f.x - s.x, f.z - s.z);
      s.speed += (Math.min(8, moved / Math.max(dt, 1e-3)) - s.speed) * Math.min(1, 8 * dt);
      s.x = f.x; s.z = f.z;
      if (s.k === GAI) this.spiky(s, f, moved);
      else if (s.k === BAY) this.flyer(s, f);
      else if (s.k === TROM) this.thief(s, f, moved);
      else this.boss(s, f, moved);
    }
    for (const s of this.slots) if (s.id && s.seen !== stamp) this.drop(s);
    for (let i = 0; i < BITS; i++) {
      const b = this.bit[i];
      if (b.t <= 0) continue;
      b.t -= dt; b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt);
      this.bits.setMatrixAt(i, b.t <= 0 ? ZERO : M.compose(b.p, Q.setFromEuler(E.set(b.t * 9, b.t * 7, 0)), S.setScalar(b.s * Math.min(1, b.t * 2.5))));
    }
    this.show();
  }
  /** chỉ vẽ tới chỗ cuối đang dùng */
  private show(): void {
    let gai = 0, fly = 0, thief = 0, boss = 0, shade = 0;
    for (const s of this.slots) {
      if (!s.id) continue;
      shade = Math.max(shade, BASE[s.k] + s.i + 1);
      if (s.k === GAI) gai = Math.max(gai, s.i + 1); else if (s.k === BAY) fly = Math.max(fly, s.i + 1); else if (s.k === TROM) thief++; else boss++;
    }
    this.warn.show(gai); this.bossWarn.show(boss); this.slamWarn.show(boss * 2); this.shade.show(shade);
    this.loot.visible = thief > 0; this.loot.instanceMatrix.needsUpdate = true;
    this.bits.visible = this.bit.some((b) => b.t > -0.1); this.bits.instanceMatrix.needsUpdate = true;
    for (const [mesh, n, fx] of [[this.gai, gai, this.gaiFx], [this.fly, fly, this.flyFx]] as const) {
      if (!mesh) continue;
      mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = fx.needsUpdate = true;
    }
  }

  private spiky(s: Slot, f: SnapFoe, moved: number): void {
    s.hop += moved * 1.9;
    let sx = 1, sy = 1, sz = 1, y = 0, tilt = 0, tele = 0, shake = 0;
    if (f.st === 0) { sy = 1 + Math.sin(s.t * 3) * 0.05; sx = sz = 1 - Math.sin(s.t * 3) * 0.03; }
    else if (f.st === 1) { const h = Math.abs(Math.sin(s.hop)); y = h * 0.3; sy = 0.82 + h * 0.3; sx = sz = 1.12 - h * 0.18; tilt = 0.12; }
    else if (f.st === 2) {
      const k = clamp(s.since / FOE.tele, 0, 1), e = Math.min(1, k * 2.2);
      sy = 1 - 0.38 * e; sx = sz = 1 + 0.3 * e; tele = 0.25 + 0.75 * k; shake = 0.04 * k; tilt = -0.08;
    } else if (f.st === 3) { sz = 1.55; sx = 0.82; sy = 0.82; y = 0.25 * Math.sin(Math.PI * clamp(s.since / FOE.lunge, 0, 1)); tilt = 0.25; tele = 0.7; }
    else if (f.st === 4) { tilt = -0.55 * (1 - clamp(s.since / FOE.stagger, 0, 1) * 0.6); sy = 0.9; }
    else {
      const k = clamp(s.since / BURST, 0, 1);
      sx = sy = sz = 1 + 0.55 * k; s.flash = k; s.hurt = k / 0.5;
      if (k >= 1 && !s.burst) { s.burst = true; this.spray(f.x, f.y + 0.6, f.z, 24, 4, 3.5, 1, 0x4fae3e, 0x8ed05a); }
      if (s.burst) sx = sy = sz = 0;
    }
    P.set(f.x + Math.sin(s.t * 70) * shake, f.y + y, f.z);
    this.gai.setMatrixAt(s.i, M.compose(P, Q.setFromEuler(E.set(tilt, s.yaw, 0, 'YXZ')), S.set(sx, sy, sz)));
    this.gaiFx.setXY(s.i, tele, 0.5 * s.hurt);
    if (f.st === 5 && s.burst) this.shade.hide(s.i); else this.shade.place(s.i, f.x, f.y, f.z, s.yaw, sx, sz);
    if (f.st === 2) this.telegraph(this.warn, s.i, f, clamp(s.since / FOE.tele, 0, 1));
    else this.warn.hide(s.i);
  }
  private telegraph(drape: Drape, slot: number, f: SnapFoe, k: number): void {
    // không phóng to dần: mép hình là mép vùng trúng ngay từ đầu
    const y = this.height ? this.height(f.x, f.z) : f.y;
    drape.place(slot, f.x, y, f.z, f.yaw, 1, 1);
    drape.tint(slot, C.set(0xffa12a).lerp(HOT, k));
  }

  private flyer(s: Slot, f: SnapFoe): void {
    let flap = Math.sin(s.t * 11) * 0.6, belly = 1, charge = 0, tilt = 0, roll = 0, y = Math.sin(s.t * 3.1) * 0.12, size = 1.15;
    if (f.st === 1) { tilt = 0.25; flap = Math.sin(s.t * 14) * 0.7; }
    else if (f.st === 2) {
      charge = clamp(s.since / FLY.tele, 0, 1); belly = 1 + charge * 1.1 + Math.sin(s.t * 40) * 0.08 * charge; tilt = -0.35 * charge; flap = Math.sin(s.t * 22) * 0.4;
    } else if (f.st === 3) { const k = clamp(s.since / 0.2, 0, 1); belly = 1 + 0.9 * (1 - k) - 0.25 * k; tilt = 0.45; }
    else if (f.st === 4) { tilt = -0.8 * (1 - clamp(s.since / 0.3, 0, 1)); flap = 0.9; }
    else if (f.st === 5) {
      const k = clamp(s.since / 0.45, 0, 1);
      roll = k * 5; flap = 0.9; y -= k * k * 1.3; s.flash = k;
      if (k >= 1 && !s.burst) { s.burst = true; this.spray(f.x, f.y + y + 0.5, f.z, 24, 4, 3, 1, 0xe768c8, 0xb45be8); }
      if (s.burst) size = 0;
    }
    this.fly.setMatrixAt(s.i, M.compose(P.set(f.x, f.y + y, f.z), Q.setFromEuler(E.set(tilt, s.yaw, roll, 'YXZ')), S.setScalar(size)));
    this.flyFx.setXYZW(s.i, flap, belly, charge, s.flash);
    // bóng dưới đất đúng chỗ, to để nhìn là biết nó ở trên đầu ai
    if (size) this.shade.place(BASE[BAY] + s.i, f.x, f.y - FLY.up, f.z, 0, 1.2, 1.2); else this.shade.hide(BASE[BAY] + s.i);
  }

  private mix(p: Puppet, want: number, times: (i: number, len: number) => number): void {
    let sum = 0;
    for (let i = 0; i < p.w.length; i++) { p.w[i] += clamp((i === want ? 1 : 0) - p.w[i], -this.dt / 0.12, this.dt / 0.12); sum += p.w[i]; }
    for (let i = 0; i < p.w.length; i++) {
      const a = p.act[i], len = a.getClip().duration;
      a.setEffectiveWeight(p.w[i] / (sum || 1));
      a.time = clamp(times(i, len), 0, len - 1e-3);
    }
    p.mixer.update(0);
  }
  private thief(s: Slot, f: SnapFoe, moved: number): void {
    const p = this.puppets[TROM][s.i];
    s.hop += moved * 3.6;
    // chạy nhanh mà chưa bị bắn nghĩa là đang ôm đồ về kho
    const flee = f.st === 1 && s.speed > 4, carrying = flee && !s.shot;
    this.mix(p, f.st === 5 ? 4 : f.st === 4 ? 3 : f.st === 1 ? (flee ? 2 : 1) : 0, (i, len) => (i === 4 || i === 3 ? s.since : (s.t * (i === 2 ? 1.4 : 1)) % len));
    const step = f.st === 1 ? Math.abs(Math.sin(s.hop)) : 0, k = f.st === 5 ? clamp((s.since - 0.3) / BURST, 0, 1) : 0;
    p.root.visible = !s.burst;
    p.root.position.set(f.x, f.y + step * (flee ? 0.22 : 0.1), f.z);
    p.root.rotation.set(flee ? 0.3 : 0, s.yaw + (flee ? Math.sin(s.t * 17) * 0.25 : 0), f.st === 1 ? Math.sin(s.hop) * (flee ? 0.22 : 0.12) : 0, 'YXZ');
    p.root.scale.set(1 + k * 0.4, (1 - step * 0.08) * (1 + k * 0.4), 1 + k * 0.4);
    p.glow.setScalar(s.flash * 2);
    if (k >= 1 && !s.burst) { s.burst = true; this.spray(f.x, f.y + 0.5, f.z, 24, 3.5, 3, 1, 0x3f7a94, 0xc9a070); }
    p.root.updateMatrixWorld(true);
    this.loot.setMatrixAt(s.i, carrying ? M.compose(P.set(0, 1.12, 0.05).applyMatrix4(p.root.matrixWorld), Q.setFromEuler(E.set(Math.sin(s.hop) * 0.3, s.t * 2, 0)), S.setScalar(1)) : ZERO);
    if (s.burst) this.shade.hide(BASE[TROM] + s.i); else this.shade.place(BASE[TROM] + s.i, f.x, f.y, f.z, s.yaw, 0.9, 0.9);
  }
  private boss(s: Slot, f: SnapFoe, moved: number): void {
    const p = this.puppets[ME][s.i], before = Math.floor(s.hop / Math.PI);
    s.hop += moved * 1.5;
    if (s.stomp === 1) s.stomp = f.st === 2 ? 2 : s.slam > 0 ? 1 : 0;
    else if (s.stomp === 2 && f.st !== 2 && f.st !== 3) s.stomp = 0;
    const stomp = s.stomp === 2, slam = stomp && s.slam > 0, gy = this.height ? this.height(f.x, f.z) : f.y;
    let y = 0, tilt = 0, sx = 1, sy = 1, sz = 1, shake = 0, clip = 0;
    p.glow.set(0xff9010).multiplyScalar(1.1);
    if (f.st === 1) {
      clip = 1;
      const h = Math.abs(Math.sin(s.hop)); y = h * 0.35; sy = 0.9 + h * 0.16; sx = sz = 1.08 - h * 0.1;
      // mỗi bước dậm đất văng bụi
      if (Math.floor(s.hop / Math.PI) !== before) this.spray(f.x, gy + 0.2, f.z, 14, 4.5, 1.2, 1.3, 0x8a7a8e, 0xb0a0a4);
    } else if (slam) {
      // giậm: nhún, bay vọt lên, đập xuống đúng lúc hết báo
      const k = 1 - s.slam / BOSS.slamTele;
      if (k < 0.3) { sy = 1 - k; sx = sz = 1 + k * 0.7; }
      else { const a = (k - 0.3) / 0.7; y = Math.sin(Math.PI * Math.pow(a, 0.8)) * 3.2; sy = 1.15; sx = sz = 0.93; tilt = a * 0.25; }
      p.glow.set(0xff2a12).multiplyScalar(1.1 + 0.4 * Math.sin(s.t * 30));
      this.slamWarn.place(0, f.x, gy, f.z, 0, BOSS.slam, BOSS.slam); this.slamWarn.tint(0, HOT);
      this.slamWarn.place(1, f.x, gy, f.z, 0, BOSS.slam * k, BOSS.slam * k); this.slamWarn.tint(1, C.set(0xffa12a));
    } else if (stomp) {
      // vừa đập đất: bẹp xuống rồi nảy lại
      const e = clamp(1 + s.slam / 0.2, 0, 1);
      sy = 1 - 0.3 * e; sx = sz = 1 + 0.2 * e;
    } else if (f.st === 2) {
      clip = 2;
      const k = clamp(s.since / BOSS.tele, 0, 1), e = Math.min(1, k * 2);
      // ngẩng người lùi lại rồi rung: nhìn từ 20 m thấy sừng dựng lên
      tilt = -0.5 * e; y = 0.25 * e; sy = 1 + 0.18 * e; sx = sz = 1 - 0.06 * e; shake = 0.1 * k;
      p.glow.set(0xff2a12).multiplyScalar(0.9 + k * 0.7);
    } else if (f.st === 3) { clip = 2; sz = 1.3; sx = 0.92; sy = 0.85; tilt = 0.4; y = 0.5 * Math.sin(Math.PI * clamp(s.since / BOSS.lunge, 0, 1)); }
    else if (f.st === 4) { clip = 3; tilt = -0.15; y = 0; p.root.userData.roll = Math.sin(s.t * 9) * 0.18; p.glow.setScalar(s.flash * 2 + 0.3); }
    else if (f.st === 5) {
      clip = 4;
      const k = clamp((s.since - 0.6) / 0.5, 0, 1);
      sx = sy = sz = 1 + 0.35 * k; shake = 0.15 * clamp(s.since / 0.6, 0, 1); p.glow.setScalar(k * 3);
      if (k >= 1 && !s.burst) { s.burst = true; this.popped = { x: f.x, y: gy, z: f.z }; for (const h of [0.5, 1.5, 2.5]) this.spray(f.x, f.y + h, f.z, 24, 7, 4, 1.5, 0x6a9a4e, 0xf2d24a); }
    }
    if (!slam) { this.slamWarn.hide(0); this.slamWarn.hide(1); }
    if (f.st === 2 && !stomp) this.telegraph(this.bossWarn, 0, f, clamp(s.since / BOSS.tele, 0, 1)); else this.bossWarn.hide(0);
    // trúng đạn: thân sáng lên (không đổi màu mắt báo đòn) và giật ngửa
    p.body.setRGB(0.32, 0.29, 0.22).multiplyScalar(s.hurt);
    tilt -= 0.09 * s.jolt; sy *= 1 - 0.05 * s.jolt;
    this.mix(p, clip, (i, len) => (i >= 2 ? s.since : s.t % len));
    p.root.visible = !s.burst;
    p.root.position.set(f.x + Math.sin(s.t * 60) * shake, f.y + y, f.z);
    p.root.rotation.set(tilt, s.yaw, f.st === 4 ? Math.sin(s.t * 9) * 0.18 : f.st === 1 ? Math.sin(s.hop) * 0.07 : 0, 'YXZ');
    p.root.scale.set(sx, sy, sz);
    if (s.burst) this.shade.hide(BASE[ME]); else this.shade.place(BASE[ME], f.x, gy, f.z, s.yaw, 2.8 - y * 0.3, 2.8 - y * 0.3);
  }
}
