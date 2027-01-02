// Sông Bạch Hạc: bè đứng yên, cả thế giới quanh nó trôi. Mỗi bến (mảnh đất giữa hai bè) là một nhóm hình dời được, bờ sông nối đuôi nhau, mặt nước là một tấm.
// Vị trí mọi thứ suy từ ba số server gửi (shared/raft.ts), nên máy nào cũng vẽ ra cùng một quãng sông. Trục s: dọc hướng trôi, 0 ở tâm bè, dương là phía mũi.
import * as THREE from 'three';
import { clamp, damp, rng } from '@hub/core/math.ts';
import { box, cyl, merge, place } from '@hub/core/render/geometry.ts';
import { RAFT } from '../../../shared/config.ts';
import { aimOf, course, forkAt, GATES, laneAt, middle, rushLeft, type Course, type GoodsKind } from '../../../shared/raft.ts';
import type { FloorData, FloorRoom, V2 } from '../../../shared/types.ts';
import { U } from './cutaway.ts';
import { OVER, TREES, wood } from './forest-shapes.ts';
import { LOOKS } from './looks.ts';
import type { Scout } from './raft-cam.ts';
import { RaftTrack } from './raft-track.ts';
import { river } from './river.ts';
import { MAT, surface } from './materials.ts';
import { WATER_GLSL, waterUniforms } from './water.ts';
import { Env } from './stage-env.ts';
import { Forest } from './stage-forest.ts';
import { createObj, type ObjView } from './stage-objs.ts';
import { BARS } from './tele.ts';

const HALF = RAFT.d / 2, /** mép đất tính từ tâm bè */ EDGE = 8, WATER = -0.4;
/** mép nước của hai bờ tính từ giữa dòng: ở chặng đánh và ở Ngã Ba Hạc */
const WIDE = RAFT.w / 2 + RAFT.half + 0.9, FORK_WIDE = RAFT.fork.gate + RAFT.w / 2 + 2.2;
/** bờ: mỗi đoạn dài 8 m, chừng này đoạn mỗi bên; xa hơn `FAR` m thì camera không thấy */
const PIECE = 8, SLOTS = 9, FAR = 44;
const RIM = surface({ vertexColors: true, roughness: 0.9 }, 'rim');
const WHITE = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); WHITE.needsUpdate = true;
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
const at = (x: number, y: number, z: number, ry = 0, s: number | readonly [number, number, number] = 1, rx = 0, rz = 0) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? S.setScalar(s) : S.set(...s));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** lưới gộp nhiều loại hình, mỗi món một ma trận */
class Heap {
  readonly mesh: THREE.BatchedMesh;
  private ids = new Map<THREE.BufferGeometry, number>();
  constructor(mat: THREE.Material, geos: THREE.BufferGeometry[], max: number, cast: boolean, name: string) {
    this.mesh = new THREE.BatchedMesh(max, geos.reduce((n, g) => n + g.attributes.position.count, 0), 1, mat);
    this.mesh.castShadow = cast; this.mesh.receiveShadow = true; this.mesh.sortObjects = false; this.mesh.frustumCulled = false; this.mesh.name = name;
    for (const g of geos) this.ids.set(g, this.mesh.addGeometry(g));
  }
  add(g: THREE.BufferGeometry, m: THREE.Matrix4, color: THREE.Color = PLAIN): number { const id = this.mesh.addInstance(this.ids.get(g)!); this.mesh.setMatrixAt(id, m); this.mesh.setColorAt(id, color); return id; }
  move(id: number, m: THREE.Matrix4): void { this.mesh.setMatrixAt(id, m); }
  show(id: number, on: boolean): void { if (this.mesh.getVisibleAt(id) !== on) this.mesh.setVisibleAt(id, on); }
}
const PLAIN = new THREE.Color(0xffffff);

// ── Mặt nước ──
const WATER_VERT = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const WATER_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform float uTime, uSpeed, uSide; uniform vec2 uFlow; uniform vec4 uRaft, uRaft2; uniform vec4 uBank; uniform vec3 uReef[6];
varying vec3 vW;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float lace(vec2 p){ vec2 q = mat2(.8, .6, -.6, .8) * p; return n(q * 2.1 - uTime * .35) * .55 + n(q.yx * 4.6 + uTime * .5) * .45; }
float rect(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
${WATER_GLSL}
void main(){
  // p trôi cùng bờ: vệt nước kéo dài theo dòng
  vec2 p = vW.xz + uFlow, q = vec2(p.x * .55, p.y * .16);
  float a = n(q + vec2(0., uTime * .05)), b = n(vec2(p.x * 1.3, p.y * .42 - uTime * .25) + a * 1.7);
  float streak = smoothstep(.62, .86, b) * smoothstep(.25, .7, a);
  float bank = min(min(abs(vW.x - uBank.x), abs(vW.x - uBank.y)), min(abs(vW.z - uBank.z), abs(vW.z - uBank.w)));
  vec3 c = nuoc(vW, uTime, -uFlow, .27, min(bank, max(rect(vW.xz - uRaft.xy, vec2(10.15, 8.1)), 0.)), vec3(.014, .13, .125), vec3(.002, .038, .052));
  c += vec3(.07, .15, .12) * streak * .55;
  float lines = bo(bank - .25, p, uTime);
  // bóng bè đổ xuống nước
  vec2 r = vW.xz - uRaft.xy; float lead = clamp(uSide * r.x / 9., 0., 1.5);
  c *= 1. - .5 * smoothstep(1.6, .2, rect(r + vec2(.9, .3), vec2(10.1, 8.2)));
  // bọt: mạn bè (dày ở bên đang lấn tới), sóng mũi, vệt đuôi
  float wob = n(p * 1.9 + uTime * .7) * .55, d = rect(r, vec2(10.15, 8.1));
  float foam = smoothstep(.55 + lead * 1.5, .0, d + wob - .1) * (.45 + .55 * smoothstep(.32, .68, lace(p)));
  float s = r.y * uRaft.z; // dọc hướng trôi
  float wake = smoothstep(-26., -8., s) * step(s, -7.5) * smoothstep(11.5, 8., abs(r.x));
  foam = max(foam, wake * uSpeed * smoothstep(.5, .75, n(vec2(p.x * 1.5, p.y * .3))) * .75);
  foam = max(foam, smoothstep(.9, .0, abs(abs(r.x) - 10.3 - max(0., 8.5 - s) * .22) + wob * .8) * uSpeed * smoothstep(-14., 6., s) * step(s, 8.5) * .5);
  foam = max(foam, smoothstep(.5, .0, rect(vW.xz - uRaft2.xy, vec2(10.15, 8.1)) + wob - .1) * .55 * uRaft2.w);
  // bọt ở mép đất và quanh đá
  foam = max(foam, lines);
  for (int i = 0; i < 6; i++) { vec2 e = vW.xz - uReef[i].xy; float k = length(e), tail = smoothstep(7., 1., -e.y * uRaft.z) * step(0., -e.y * uRaft.z) * smoothstep(1.4 + k * .12, .5, abs(e.x));
    foam = max(foam, step(.01, uReef[i].z) * max(smoothstep(.75, .1, abs(k - uReef[i].z) + wob - .2), tail * smoothstep(.45, .7, n(p * vec2(1.7, .5))) * uSpeed * .8)); }
  c = mix(c, vec3(.62, .78, .76), clamp(foam, 0., 1.) * .85);
  gl_FragColor = vec4(c, 1.);
  #include <fog_fragment>
}`;

// ── Vệt nước báo đá: trượt trên ván theo bè cho tới lúc chốt ──
const WAKE_FRAG = /* glsl */ `
uniform float uTime, uK, uDir, uLeft, uRight; varying vec2 vUv; varying vec3 vW; ${BARS}
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  if (uK <= 0. || vW.x < uLeft || vW.x > uRight) discard;
  float x = abs(vUv.x - .5) * 2., y = vUv.y * 15.;
  float edge = smoothstep(.14, .02, abs(x - .93)), run = n(vec2(vUv.x * 9., y * .55 - uTime * 7.));
  // mũi tên dồn từ mũi bè về đuôi
  float v = bars(.55, (y - x * 1.6) * .32 - uTime * 1.5) * smoothstep(.95, .6, x);
  float body = smoothstep(.52, .8, run) * smoothstep(1., .7, x);
  float reach = smoothstep(0., .25, uK * 1.25 - vUv.y);
  float a = (edge * .95 + body * .6 + v * .38) * reach * (.45 + .55 * uK);
  if (a < .01) discard;
  gl_FragColor = vec4(mix(vec3(.62, .9, 1.), vec3(1.), edge), min(a, 1.));
  #include <colorspace_fragment>
}`;

/** đống hàng cao 1,8 m: hai tầng thùng gỗ chằng dây và một vò sành */
function cargo(): THREE.BufferGeometry {
  const W = 0x8a7a68, D = 0x5c5048, R = 0xb9b09a, crate = (w: number, h2: number, x: number, y: number, z: number, ry: number) => {
    const out = [place(box(w, h2, w, W), x, y + h2 / 2, z, ry)];
    for (const k of [-1, 1]) for (const a of [0, Math.PI / 2]) out.push(place(box(w + 0.05, 0.1, 0.1, D).translate(0, 0, k * w * 0.48), x, y + 0.08, z, ry + a), place(box(w + 0.05, 0.1, 0.1, D).translate(0, 0, k * w * 0.48), x, y + h2 - 0.06, z, ry + a));
    return out;
  };
  return merge([...crate(1.45, 1, 0, 0, 0, 0), ...crate(0.95, 0.75, -0.16, 1, 0.1, 0.35), place(cyl(0.2, 0.28, 0.55, 8, 0x9a5a40), 0.5, 1.28, -0.45), place(box(1.5, 0.05, 0.07, R), 0, 0.5, 0.74), place(box(0.07, 0.05, 1.5, R), 0.74, 0.5, 0)]);
}
/** phao của hàng trôi: ba khúc tre bó lại */
const float = () => merge([-0.42, 0, 0.42].map((x) => place(cyl(0.2, 0.2, 1.9, 7, 0xa39a6a), x, 0, 0, 0, 1, Math.PI / 2)).concat([-0.55, 0.55].map((z) => place(box(1.35, 0.08, 0.12, 0x6f6241), 0, 0.2, z))));
/** mảng đất phẳng sau đoạn bờ, để không lộ nước phía sau */
const slab = (w: number, d: number, hex: number) => place(box(w, 0.5, d, hex, 0.05), 0, 0.42, -3.6 - d / 2);

/** một mạn đang do ai giữ: 0 không, 1 người, -1 địch */
export type Hold = -1 | 0 | 1;
const GOODS_COLOR: Record<GoodsKind, number> = { heart: 0xff7a9a, oil: 0xffc14a, barrel: 0xff6a3a };

interface Goods { view: ObjView; raft: THREE.Object3D; g: Course['goods'][number]; gone: boolean }
/** mép nước của bờ bên `side` (-1, 1) ở quãng `d`, so với giữa dòng lúc xuất phát */
export function shoreAt(c: Course, side: number, d: number): number {
  if (!c.forks.length) return side * WIDE;
  let out = -Infinity;
  for (let i = 0; i <= c.forks.length; i++) {
    // mũi bè ở quãng `dist`, đuôi ở `dist - RAFT.d`
    const from = i ? c.forks[i - 1].at - RAFT.d - 1 : -Infinity, to = c.forks[i]?.at ?? Infinity, mid = c.forks[i]?.mid ?? c.end;
    out = Math.max(out, side * mid - Math.max(0, from - d, d - to - 1) * 1.7);
  }
  return side * (out + FORK_WIDE);
}

/** Một chặng: mặt bè, hai bờ, và mọi thứ trôi trên sông của chặng đó. */
class Leg {
  readonly root = new THREE.Group();
  readonly c: V2; readonly plan: Course; readonly fork: boolean;
  /** quãng đã vẽ, lệch ngang; bờ trôi riêng vì có thể chậm lại khi giảm chuyển động */ dist = 0; off = 0; scroll = 0;
  readonly goods: Goods[] = [];
  private shore = new THREE.Group(); private stream = new THREE.Group();
  private banks: Heap; private trees: Heap; private things: Heap;
  private slots: { side: number; i: number; k: number; bank: number[]; trees: number[]; low: { id: number; x: number; z: number; r: number; s: number }[]; wood: { dx: number; dz: number; kind: number; s: number; r: number }[] }[] = [];
  private reefs: { id: number; g: THREE.BufferGeometry; x: number; at: number; r: number; ry: number; s: number }[] = [];
  /** cồn hai bên mỗi cửa sông, cùng cọc và hạc đậu trên đó; under: 0..1 đã lún bao nhiêu */ readonly bars: { x: number; at: number; under: number; parts: { id: number; m: THREE.Matrix4; bird: boolean }[] }[] = [];
  private prow: THREE.Mesh; private glow: THREE.Mesh[]; private ring: THREE.Mesh;
  private heat = [0, 0];
  constructor(readonly room: FloorRoom, f: FloorData, readonly dir: 1 | -1, geos: { bank: THREE.BufferGeometry[]; deck: THREE.BufferGeometry; prow: THREE.BufferGeometry; float: THREE.BufferGeometry; ring: THREE.BufferGeometry }, owned: { dispose(): void }[], batch: (o: THREE.Object3D) => void) {
    this.c = middle(room); this.plan = course(f, room.id); this.fork = this.plan.forks.length > 0;
    const { c, plan } = this, rand = rng(f.seed * 31 + room.id), look = LOOKS[f.look].wild!;
    // mặt bè
    const deck = new THREE.Group(); deck.position.set(c.x, 0, c.z); deck.rotation.y = dir === 1 ? Math.PI : 0;
    const body = new THREE.Mesh(geos.deck, MAT.solid); body.castShadow = body.receiveShadow = true; body.name = 'bè';
    this.prow = new THREE.Mesh(geos.prow, MAT.solid); this.prow.castShadow = true; this.prow.name = 'cọc mũi';
    this.glow = ['raft_glowL', 'raft_glowR'].map((name) => { const m = new THREE.MeshBasicMaterial({ color: 0x9fe8ff }); owned.push(m); const o = new THREE.Mesh(river(name), m); o.position.y = 0.012; return o; });
    deck.add(body, this.prow, ...this.glow);
    // hai bờ
    this.banks = new Heap(MAT.solid, geos.bank, SLOTS * 2, false, 'bờ sông');
    const names = TREES.slice(0, 3).flatMap((t) => [wood(t.trunk), wood(`${t.trunk}_over`), wood(t.crown)]), lows = ['shrub', 'fern'].map(wood);
    this.trees = new Heap(RIM, [...names, ...lows], SLOTS * 2 * (3 * 3 + 4), true, 'cây bờ');
    const tint = (hex: number, k = 0.14) => new THREE.Color(hex).multiplyScalar(1 + (rand() - 0.5) * 2 * k);
    for (const side of [-1, 1]) for (let i = 0; i < SLOTS; i++) {
      const s: (typeof this.slots)[number] = { side, i, k: NaN, bank: [this.banks.add(geos.bank[Math.floor(rand() * 2)], at(0, -50, 0))], trees: [], low: [], wood: [] };
      for (let t = 0; t < 3; t++) {
        const kind = Math.floor(rand() * 3), T = TREES[kind], bark = tint(look.bark), w = { dx: 4.6 + t * 2.6 + rand() * 1.4, dz: -3 + t * 2.7 + rand() * 1.2, kind, s: 0.8 + rand() * 0.35, r: rand() * 0.8 - 0.4 };
        s.wood.push(w); s.trees.push(this.trees.add(wood(T.trunk), M, bark), this.trees.add(wood(`${T.trunk}_over`), M, bark), this.trees.add(wood(T.crown), M, tint(look.leaf[Math.floor(rand() * 3)])));
      }
      for (let t = 0; t < 4; t++) s.low.push({ id: this.trees.add(lows[t % 2], M, tint(t % 2 ? look.low : look.leaf[Math.floor(rand() * 3)])), x: 1.8 + rand() * 2.6, z: -3.6 + t * 2 + rand(), r: rand() * 6.283, s: 0.8 + rand() * 0.6 });
      this.slots.push(s);
    }
    this.shore.add(this.banks.mesh, this.trees.mesh);
    // đá, cồn giữa các cửa sông, phao chở hàng, cọc
    const reef = ['reef_a', 'reef_b', 'reef_c'].map(river), stuff = [...reef, river('sandbar'), river('stake'), river('crane_stand'), geos.float, river('drift_log')];
    this.things = new Heap(MAT.solid, stuff, plan.rocks.length + plan.goods.length + plan.forks.length * 32 + 4, true, 'vật trên sông');
    plan.rocks.forEach((k, i) => this.reefs.push({ g: reef[i % 3], x: k.x, at: k.at, ry: rand() * 6.283, r: i % 3 === 1 ? 2.1 : 1.7, s: 1, id: this.things.add(reef[i % 3], at(k.x, WATER, dir * k.at)) }));
    for (const k of plan.forks) for (const e of [-3, -1, 1, 3]) {
      // cửa nào cũng có cồn cát dài ở hai bên: bè lọt qua khe còn lại, hai đầu cồn cắm cọc và có hạc đậu
      const x = k.mid + (e * RAFT.fork.gate) / 2, z = (d: number) => dir * (k.at + d);
      const bar: (typeof this.bars)[number] = { x, at: k.at + 7, under: 0, parts: [] }, put = (g: string, m: THREE.Matrix4, bird = false) => bar.parts.push({ id: this.things.add(river(g), m), m: m.clone(), bird });
      this.bars.push(bar);
      put('sandbar', at(x, WATER, z(7), Math.PI / 2, [1.15, 1.25, 0.56]));
      for (const [d, j] of [[1.2, 0], [13, 1]]) this.reefs.push({ g: reef[(j + (e > 0 ? 1 : 0)) % 3], x, at: k.at + d, ry: rand() * 6, r: 1.35, s: 0.72, id: this.things.add(reef[(j + (e > 0 ? 1 : 0)) % 3], at(x, WATER, z(d), 1, 0.72)) });
      for (let j = 0; j < 3; j++) put('stake', at(x + (rand() - 0.5) * 1.2, WATER - 0.1, z(3.4 + j * 3.2), rand() * 6));
      const open = Math.abs(x - (k.mid + GATES[k.gate])) < RAFT.fork.gate * 0.6;
      if (open) put('crane_stand', at(x - Math.sign(e) * 0.2, WATER + 0.75, z(6), dir === 1 ? 0 : Math.PI, 1.25), true);
    }
    for (const g of plan.goods) {
      const view = createObj({ id: -1, kind: g.kind, x: 0, z: 0, r: 0, st: 0, v: 0, room: room.id }, look), raft = new THREE.Group();
      view.root.position.set(0, 0.22, 0); raft.add(view.root); this.stream.add(raft); batch(view.root);
      this.goods.push({ view, raft, g, gone: false });
    }
    this.floats = plan.goods.map(() => this.things.add(geos.float, at(0, -50, 0)));
    this.stream.add(this.things.mesh);
    const rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); owned.push(rm);
    this.ring = new THREE.Mesh(geos.ring, rm); this.ring.renderOrder = 3; this.ring.position.y = -50;
    this.root.add(deck, this.shore, this.stream, this.ring);
    owned.push(this.banks.mesh, this.trees.mesh, this.things.mesh);
  }
  private floats: number[] = [];
  /** Mép nước của một bờ ở quãng `d` (toạ độ sông). Ở ngã ba, bờ nở ra trước khi bè tới đoạn mới và chỉ khép sau khi đuôi bè đã qua, nên bè lái sớm hay muộn cũng không đè lên bờ. */
  private bankAt(side: number, d: number): number { return shoreAt(this.plan, side, d); }
  /** back, front: đất ở hai đầu, tính theo s; ngoài khoảng đó không có bờ */
  place(back: number, front: number, calm: boolean): void {
    const { c, dir, dist, off, scroll } = this;
    this.shore.position.set(c.x - off, 0, c.z - dir * scroll);
    this.stream.position.set(c.x - off, 0, c.z + dir * (HALF - dist));
    // lịch đá dài hơn đoạn sông đi thật: thứ nằm trước bến thì bỏ, không thì nó đè lên bến và bè sau
    const wet = (at: number) => { const s = HALF + at - dist; return s > back + 1.5 && s < front - 1.5; };
    for (const r of this.reefs) this.things.show(r.id, wet(r.at));
    this.goods.forEach((o, i) => { o.raft.visible = !o.gone && wet(o.g.at - HALF) && Math.abs(o.g.at - dist) < 30; this.things.show(this.floats[i], o.raft.visible); });
    const base = Math.round(scroll / PIECE) - (SLOTS >> 1), lag = dist - scroll;
    for (const s of this.slots) {
      const k = base + ((((s.i - base) % SLOTS) + SLOTS) % SLOTS), here = k * PIECE - scroll, on = here > back - 3 && here < front + 3;
      if (s.k !== k || (calm && this.fork)) { s.k = k; this.write(s, lag); }
      for (const id of s.bank) this.banks.show(id, on);
      for (const id of s.trees) this.trees.show(id, here > back + 1 && here < front - 1);
      for (const l of s.low) this.trees.show(l.id, here > back + 1 && here < front - 1);
    }
  }
  private write(s: (typeof this.slots)[number], lag: number): void {
    const mid = s.k * PIECE, d = mid - HALF + lag, x = this.bankAt(s.side, d), slope = (this.bankAt(s.side, d + 2) - this.bankAt(s.side, d - 2)) / 4, { dir } = this;
    const turn = Math.atan(slope) * dir, yaw = (s.side < 0 ? Math.PI / 2 : -Math.PI / 2) + turn, len = Math.hypot(1, slope) * (1.01 + Math.min(0.14, Math.abs(slope) * 0.2));
    const sn = Math.sin(yaw), cs = Math.cos(yaw), put = (along: number, back: number): [number, number] => [x + along * len * cs - back * sn, dir * mid - along * len * sn - back * cs];
    this.banks.move(s.bank[0], at(x, WATER, dir * mid, yaw, [len, 1, 1]));
    s.wood.forEach((w, i) => {
      const [wx, wz] = put(w.dz, w.dx), T = TREES[w.kind], r = yaw + Math.PI + w.r, c = Math.cos(r), n = Math.sin(r), y = 0.25;
      this.trees.move(s.trees[i * 3], at(wx, y, wz, r, w.s)); this.trees.move(s.trees[i * 3 + 1], at(wx, y + OVER * w.s, wz, r, w.s));
      this.trees.move(s.trees[i * 3 + 2], at(wx + (T.x * c + T.z * n) * w.s, y + T.y * w.s, wz + (T.z * c - T.x * n) * w.s, r, w.s));
    });
    for (const l of s.low) { const [lx, lz] = put(l.z, l.x); this.trees.move(l.id, at(lx, 0.12, lz, l.r, l.s)); }
  }
  /** đá chìm xuống khi chui dưới bè, hàng bập bềnh và bị mạn bè đẩy ra, vòng báo món sắp tới */
  drift(dt: number, t: number, reef: THREE.Vector3[]): void {
    const { c, dir, dist, off } = this;
    let n = 0;
    for (const r of this.reefs) {
      const s = HALF + r.at - dist, x = r.x - off;
      if (Math.abs(s) > 30) continue;
      const under = smooth(13.2, 11.6, Math.abs(x)) * smooth(HALF + 1.6, HALF + 0.4, Math.abs(s));
      this.things.move(r.id, at(r.x, WATER - under * 3.2, dir * r.at, r.ry, r.s));
      if (n < reef.length && under < 0.4) reef[n++].set(c.x + x, c.z + dir * s, r.r * (1 - under));
    }
    for (; n < reef.length; n++) reef[n].set(0, 0, 0);
    // vừa qua cửa đã lái sang hướng khác thì bè đè lên cồn: cồn lún xuống nước, hạc bay lên
    for (const b of this.bars) {
      const s = HALF + b.at - dist, under = b.under = smooth(12.7, 11.4, Math.abs(b.x - off)) * smooth(HALF + 8.5, HALF + 7, Math.abs(s));
      if (Math.abs(s) < 40) for (const p of b.parts) { M.copy(p.m); if (p.bird) { M.scale(S.setScalar(1 - under)); M.elements[13] += under * 5; } else M.elements[13] -= under * 3.4; this.things.move(p.id, M); }
    }
    let next: Goods | null = null;
    this.goods.forEach((o, i) => {
      // món tới ngang giữa bè đúng lúc xét vớt; bè lấn tới thì nó dạt ra theo mạn
      const s = o.g.at - dist, near = o.raft.visible, x = Math.max(RAFT.w / 2 + 3.4 - o.g.side * off, Math.abs(s) < 10 ? RAFT.w / 2 + 1.9 : -99) * o.g.side;
      const y = WATER + 0.12 + Math.sin(t * 2.1 + i) * 0.06;
      if (near) {
        o.raft.position.set(x + off, y, dir * (o.g.at - HALF)); o.raft.rotation.set(Math.sin(t * 1.7 + i) * 0.06, Math.sin(t * 0.6 + i * 2) * 0.25, Math.cos(t * 1.9 + i) * 0.06);
        o.view.update?.(dt, t);
        this.things.move(this.floats[i], at(x + off, y, dir * (o.g.at - HALF), o.raft.rotation.y));
        if (!next && s > -0.5 && s < RAFT.goods.see) { next = o; this.ring.position.set(c.x + x, WATER + 0.06, c.z + dir * s); }
      }
    });
    const m = this.ring.material as THREE.MeshBasicMaterial, g = next as Goods | null;
    this.ring.visible = !!g;
    if (g) { const k = 0.5 + 0.5 * Math.sin(t * 5); m.color.set(GOODS_COLOR[g.g.kind]).multiplyScalar(1.5); m.opacity = 0.55 + 0.4 * k; this.ring.scale.setScalar(1.7 + 0.35 * k); }
  }
  /** ván lái: sáng khi có người, đỏ khi địch giữ; cọc mũi chìm xuống lúc sát bến */
  board(dt: number, t: number, hold: readonly [Hold, Hold], gap: number): void {
    for (const i of [0, 1]) {
      // hình L nằm mạn x âm của bè; bè quay đầu thì thành mạn kia
      const h = hold[this.dir === 1 ? 1 - i : i], k = (this.heat[i] += ((h ? 1 : 0) - this.heat[i]) * damp(9, dt));
      // không sáng hơn 0,75: sáng nữa là mũi tên xuyên qua sọc cam của vùng báo nằm đè lên ván
      (this.glow[i].material as THREE.MeshBasicMaterial).color.set(h < 0 ? 0xff3a24 : 0x58c8f0).multiplyScalar(0.3 + k * (0.38 + 0.07 * Math.sin(t * 6)));
    }
    this.prow.position.y = -2.2 * smooth(7, 3, gap);
  }
}

// ── Đàn hạc, đèn giả, cây trôi bịt cửa, dấu hai bên mạn của Ngã Ba Hạc ──
const BIRDS = 5;
/** giây một lượt bay, m/giây, m trước mũi bè lúc cất cánh, m vòng lượn khi đã tới cửa */
const FLY = { sec: 7, v: 2.4, from: 1, ring: 1.7, /** cửa còn ngần này mét thì thôi cất cánh lượt mới, đàn đang bay lượn ở cửa tới khi bè qua: lượt mới sẽ bị cắt ngang */ last: 7.5 };
class Cranes {
  readonly root = new THREE.Group();
  /** gợi ý đã nghe: 1 là hạc bay cả ở ngã ba và in bóng, 2 là cây trôi bịt cửa sai */ hint = 0;
  private flock: Heap; private ids: number[] = []; private logs: number[] = []; private lamps: THREE.Group[] = []; private signs: THREE.Mesh[] = []; private heap: Heap;
  private fork = -1; private since = 0; private stay = false;
  constructor(private leg: Leg, owned: { dispose(): void }[]) {
    const b = river('crane_body'), w = river('crane_wing'), m = river('crane_wing').clone().scale(-1, 1, 1);
    // lật gương thì đổi chiều tam giác
    for (const a of Object.values(m.attributes) as THREE.BufferAttribute[]) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < 3; k++) { const v = a.getComponent(i + 1, k); a.setComponent(i + 1, k, a.getComponent(i + 2, k)); a.setComponent(i + 2, k, v); }
    owned.push(m);
    this.flock = new Heap(MAT.solid, [b, w, m], BIRDS * 6, true, 'đàn hạc');
    for (let i = 0; i < BIRDS * 2; i++) { const dark = i >= BIRDS ? new THREE.Color(0x061a1c) : PLAIN; this.ids.push(this.flock.add(b, at(0, -50, 0), dark), this.flock.add(w, M, dark), this.flock.add(m, M, dark)); }
    this.heap = new Heap(MAT.solid, [river('lantern'), river('drift_log')], 6, true, 'đèn giả, cây trôi');
    const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a3a).multiplyScalar(2.2) }); owned.push(gm);
    for (let i = 0; i < 2; i++) { const g = new THREE.Group(), glow = new THREE.Mesh(river('lantern_glow'), gm); glow.frustumCulled = false; g.add(glow); g.userData.id = this.heap.add(river('lantern'), at(0, -50, 0)); this.lamps.push(g); this.root.add(g); }
    for (let i = 0; i < 2; i++) this.logs.push(this.heap.add(river('drift_log'), at(0, -50, 0)));
    const wrong = leg.plan.forks[2] ? [0, 1, 2].filter((i) => i !== leg.plan.forks[2].gate) : [];
    for (const [i, side] of [[0, -1], [1, 1]] as const) {
      const tex = sign(leg.dir === -1 ? wrong[i] : 2 - wrong[i]), sm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), sg = new THREE.PlaneGeometry(4.4, 1.9).rotateX(-Math.PI / 2);
      const o = new THREE.Mesh(sg, sm); o.position.set(leg.c.x + side * 6.9, 0.07, leg.c.z); o.rotation.y = leg.dir === -1 ? 0 : Math.PI; o.renderOrder = 4; owned.push(tex, sm, sg); this.signs.push(o); this.root.add(o);
    }
    this.root.add(this.flock.mesh, this.heap.mesh); owned.push(this.flock.mesh, this.heap.mesh);
  }
  /** chỗ các đèn giả đang hiện */ hung: V2[] = [];
  update(t: number, on: boolean, people: readonly V2[]): void {
    const { leg } = this, { plan, dist, off, c, dir } = leg, n = forkAt(plan, dist), k = plan.forks[n], X = (x: number) => c.x + x - off, Z = (d: number) => c.z + dir * (HALF + d - dist);
    const fly = on && !!k && (n < 2 || this.hint > 0);
    // sang ngã mới thì bay lượt mới; ngã đầu chờ camera xoay xong
    if (!on) this.fork = -1; else if (n !== this.fork) { this.fork = n; this.since = t + (n ? 0.3 : 1.2); this.stay = false; }
    const close = !!k && k.at - dist < FLY.last, full = FLY.sec - 0.46;
    if (close && t - this.since < full) this.stay = true; else if (!close) { this.stay = false; if (t - this.since >= FLY.sec) this.since = t; }
    for (let i = 0; i < BIRDS; i++) {
      const show = fly, age = Math.min(Math.max(0, t - this.since), this.stay ? full : FLY.sec), lane = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5;
      if (show) {
        // cất cánh ngay trước mũi bè, bay thẳng về cửa đúng; cửa đã gần thì lượn vòng trên đó chờ bè tới
        const gx = X(k.mid + GATES[k.gate]), gz = Z(k.at + 5), sx = c.x, sz = Z(dist + FLY.from), dx = gx - sx, dz = gz - sz, l = Math.hypot(dx, dz) || 1, go = Math.max(0, age * FLY.v - Math.abs(lane) * 0.8), near = smooth(l - 3, l + 2, go), m = Math.min(go, l), head = Math.atan2(dx, dz), w = t * 1.5 + (i * 6.283) / BIRDS;
        const fx = sx + (dx / l) * m + Math.cos(head) * lane, fz = sz + (dz / l) * m - Math.sin(head) * lane, px = lerp(fx, gx + Math.sin(w) * FLY.ring, near), pz = lerp(fz, gz + Math.cos(w) * FLY.ring, near);
        const yaw = near > 0.5 ? w + Math.PI / 2 : head, fade = smooth(0, 0.35, age) * smooth(FLY.sec, FLY.sec - 0.45, age), y = 2.6 + Math.sin(t * 1.3 + i) * 0.25, flap = Math.sin(t * 7 + i * 1.1) * 0.55;
        this.bird(i, px, y, pz, yaw, flap, fade * 1.5, 1); this.bird(i + BIRDS, px - 1.2, WATER + 0.05, pz - 0.4, yaw, flap, this.hint > 0 ? fade * 1.6 : 0, 0.01);
      } else { this.bird(i, 0, -50, 0, 0, 0, 0, 1); this.bird(i + BIRDS, 0, -50, 0, 0, 0, 0, 1); }
    }
    // ngã hai: đèn lồng có mắt treo hai bên cửa sai, lắc như gọi
    const f = plan.forks[1], sway = Math.sin(t * 2.2) * 0.07;
    this.hung = [];
    this.lamps.forEach((g, i) => {
      const side = i ? 1 : -1, x = f.mid + GATES[f.fake] + (side * RAFT.fork.gate) / 2, d = f.at + 2.6, under = leg.bars.find((b) => b.x === x && b.at === f.at + 7)?.under ?? 0;
      g.visible = on && under < 0.9 && Math.abs(d - dist) < 34;
      if (g.visible) this.hung.push({ x: X(x) - side * 0.6, z: Z(d) });
      const m = at(X(x) - side * 0.6, g.visible ? WATER + 0.3 - under * 5 : -50, Z(d), (dir === 1 ? Math.PI : 0) - side * 0.5, 1.35, 0, sway);
      this.heap.move(g.userData.id as number, m); g.children[0].matrixAutoUpdate = false; g.children[0].matrix.copy(m); g.children[0].matrixWorldNeedsUpdate = true;
    });
    const shut = on && k && this.hint > 1 ? [0, 1, 2].filter((g) => g !== k.gate) : [];
    this.logs.forEach((id, i) => this.heap.move(id, shut[i] === undefined ? at(0, -50, 0) : at(X(k.mid + GATES[shut[i]]), WATER, Z(k.at + 3), Math.sin(t * 0.5 + i) * 0.08, [3.4, 2, 2])));
    // ngã ba: mỗi mạn một nửa dấu, lại gần mới thấy
    this.signs.forEach((o) => {
      const m = o.material as THREE.MeshBasicMaterial, near = on && n === 2 ? Math.max(0, ...people.map((p) => smooth(7.2, 4.6, Math.hypot(p.x - o.position.x, (p.z - o.position.z) * 0.6)))) : 0;
      m.opacity += (near - m.opacity) * 0.15; o.visible = m.opacity > 0.01;
    });
  }
  private bird(i: number, x: number, y: number, z: number, yaw: number, flap: number, s: number, thin: number): void {
    this.flock.move(this.ids[i * 3], at(x, y, z, yaw, [s, s * thin, s]));
    for (const k of [1, -1]) this.flock.move(this.ids[i * 3 + (k > 0 ? 1 : 2)], at(x + k * 0.13 * s * Math.cos(yaw), y + 0.1 * s * thin, z - k * 0.13 * s * Math.sin(yaw), yaw, [s, s * thin, s], 0, k * flap * (thin < 1 ? 0.3 : 1)));
  }
}
/** Ba luồng nước dẫn tới ba cửa của ngã sắp tới: luồng bè đang theo thì sáng và chảy, hai luồng kia mờ. */
const STEP = 2.5, PER = 12;
class Lanes {
  readonly mesh: THREE.InstancedMesh; private lit = [0, 0, 0]; private on = 0; private tint = new THREE.Color();
  constructor(private leg: Leg, owned: { dispose(): void }[]) {
    const g = merge([-1, 1].map((s) => place(new THREE.PlaneGeometry(1.25, 0.42).rotateX(-Math.PI / 2), s * 0.46, 0, -0.26, s * 0.62))), m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    this.mesh = new THREE.InstancedMesh(g, m, 3 * (PER + 1)); this.mesh.frustumCulled = false; this.mesh.name = 'luồng vào cửa'; this.mesh.renderOrder = 3;
    for (let i = 0; i < this.mesh.count; i++) { this.mesh.setMatrixAt(i, at(0, -50, 0)); this.mesh.setColorAt(i, this.tint.set(0)); }
    owned.push(g, m, this.mesh);
  }
  /** aim: cửa đang nhắm, -1 = bè không đi tới (chưa rời bến, bị cuốn lùi, cập bến) */
  update(dt: number, t: number, aim: number): void {
    const { c, dir, dist, off, plan } = this.leg, k = plan.forks[forkAt(plan, dist)];
    this.on += ((aim >= 0 && k ? 1 : 0) - this.on) * damp(6, dt);
    this.mesh.visible = !!k;
    if (!k) return;
    const put = (i: number, x: number, d: number, yaw: number, s: number, a: number) => { this.mesh.setMatrixAt(i, at(c.x + x - off, WATER + 0.07, c.z + dir * (HALF + d - dist), yaw, s)); this.mesh.setColorAt(i, this.tint.setHex(0x58d8ff).multiplyScalar(a)); };
    for (let g = 0; g < 3; g++) {
      this.lit[g] += ((g === aim ? 1 : 0) - this.lit[g]) * damp(9, dt);
      const lit = this.lit[g], a = this.on * (0.3 + 0.9 * lit), gx = k.mid + GATES[g], d0 = dist + 1.4, L = k.at + 3 - d0, flow = (t * 3.2) % STEP;
      for (let j = 0; j < PER; j++) {
        const d = j * STEP + flow, u = d / Math.max(0.1, L), x = lerp(off, gx, smooth(0, 1, u)), x2 = lerp(off, gx, smooth(0, 1, u + 0.03));
        put(g * (PER + 1) + j, x, d0 + d, Math.atan2(x2 - x, dir * 0.03 * L), 0.85 + lit * 0.35, a * smooth(0, 1.5, d) * smooth(L, L - 1.5, d));
      }
      // dấu lớn nằm ngay giữa cửa
      put(g * (PER + 1) + PER, gx, k.at + 4.5, dir === 1 ? 0 : Math.PI, 2.6 + lit * (0.9 + 0.25 * Math.sin(t * 5)), a * smooth(-1.5, 2, k.at - dist));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}
/** nửa dấu: ba cửa nhìn theo hướng trôi, cửa thứ `bad` bị gạch đỏ */
function sign(bad: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 352; c.height = 152;
  const x = c.getContext('2d')!; x.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const cx = 62 + i * 114;
    x.strokeStyle = '#08161a'; x.lineWidth = 22; x.beginPath(); x.moveTo(cx - 32, 128); x.lineTo(cx - 32, 62); x.arc(cx, 62, 32, Math.PI, 0); x.lineTo(cx + 32, 128); x.stroke();
    x.strokeStyle = i === bad ? '#b9a9a0' : '#f4fbff'; x.lineWidth = 11; x.stroke();
    if (i === bad) for (const [w, col] of [[26, '#2a0806'], [14, '#ff4a30']] as const) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(cx - 36, 34); x.lineTo(cx + 36, 124); x.moveTo(cx + 36, 34); x.lineTo(cx - 36, 124); x.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Ai đang ở đâu trên bè: để ván sáng, để hiện nửa dấu */
interface Crew { people: readonly V2[]; foes: readonly V2[]; calm: boolean }

export class RaftView {
  readonly root = new THREE.Group();
  /** chặng đang chạy hoặc sắp lên: số thứ tự trong `FloorData.raft.rooms` */ private done = 0; private active = -1;
  private legs: Leg[]; private lands: { root: THREE.Group; forest: Forest; env: Env; camp: number | null }[] = [];
  private cranes: Cranes; private lanes: Lanes; private water: THREE.Mesh; private wake: THREE.Mesh;
  private owned: { dispose(): void }[] = [];
  private track = new RaftTrack(); private now = this.track.now;
  private flow = new THREE.Vector2(); private rooms: number[]; readonly dir: 1 | -1;
  private reef = Array.from({ length: 6 }, () => new THREE.Vector3());
  private uni: Record<string, THREE.IUniform>;
  /** lửa trại tắt khi bến còn đang trôi */ onCamp: (obj: number, lit: boolean) => void = () => {};
  private lit = true;
  /** bờ vừa xê dịch bao nhiêu trong khung này, để quái đang khuỵu trên bờ đi theo */ readonly shift: V2 = { x: 0, z: 0 };
  /** main gán mỗi khung: ai đứng trên bè, và giờ server đang vẽ */ crew: Crew = { people: [], foes: [], calm: false }; view = 0;
  constructor(f: FloorData, batch: (o: THREE.Object3D) => void) {
    const def = f.raft!, wild = f.wild!, look = LOOKS[f.look], { dir } = def;
    this.rooms = def.rooms; this.dir = dir;
    const parts = [place(river('raft').clone(), 0, 0, 0), ...[-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => place(river('raft_rail').clone(), s * 9.9, 0, -6 + i * 3, Math.PI / 2)))];
    for (const [i, s] of [[0, -1], [1, 1]]) parts.push(place(river('paddle').clone(), s * 9.7, 0.95, 5.4 - i * 9, 0, 1, 0, s * 0.95));
    const pile = cargo(); pile.deleteAttribute('uv');
    const box0 = def.rooms.map((id) => { const c = middle(f.rooms[id]); return f.solids.filter((s) => s.obj === undefined && s.hx === 0.75 && Math.abs(s.x - c.x) < 6 && Math.abs(s.z - c.z) < 6).map((s) => [(s.x - c.x) * (dir === 1 ? -1 : 1), (s.z - c.z) * (dir === 1 ? -1 : 1)]); });
    for (const [x, z] of box0[0]) parts.push(place(pile.clone(), x, 0, z, x > 0 ? 0.0 : Math.PI / 2));
    const geos = {
      deck: merge(parts), prow: merge([-6.2, 6.2].map((x) => place(river('raft_prow').clone(), x, 0, 0))), float: float(), ring: new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2),
      bank: ['bank_a', 'bank_b'].map((n) => { const s = slab(PIECE, 26, look.wild!.far); s.deleteAttribute('uv'); return merge([river(n).clone(), s.index ? s.toNonIndexed() : s]); }),
    };
    geos.float.deleteAttribute('uv');
    this.owned.push(geos.deck, geos.prow, geos.float, geos.ring, ...geos.bank);
    this.legs = def.rooms.map((id) => new Leg(f.rooms[id], f, dir, geos, this.owned, batch));
    for (const l of this.legs) this.root.add(l.root);
    this.cranes = new Cranes(this.legs[0], this.owned); this.lanes = new Lanes(this.legs[0], this.owned); this.legs[0].root.add(this.cranes.root, this.lanes.mesh);
    // bến: mỗi mảnh đất giữa hai bè là một nhóm riêng; mép nước không kèm mảng đất phía sau như hai bờ
    const edge = ['bank_a', 'bank_b'].map(river);
    for (let k = 0; k <= this.legs.length; k++) {
      const a = k ? this.legs[k - 1].c.z + dir * EDGE : -dir * 1e4, b = this.legs[k] ? this.legs[k].c.z - dir * EDGE : dir * 1e4, lo = Math.min(a, b), hi = Math.max(a, b), mine = (z: number) => z > lo - 0.1 && z < hi + 0.1;
      const cells = wild.cells.filter((c) => mine(c.z)), g = new THREE.Group(), xs = cells.flatMap((c) => [c.x - c.h, c.x + c.h]), zs = cells.flatMap((c) => [c.z - c.h, c.z + c.h]);
      const rooms = f.rooms.filter((r) => !def.rooms.includes(r.id) && mine((r.z0 + r.z1) / 2)), bounds = { x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, z0: Math.min(...zs) - 1, z1: Math.max(...zs) + 1 };
      const sub: FloorData = { ...f, seed: f.seed * 7 + k, bounds, rooms, objs: f.objs.filter((o) => mine(o.z)), props: f.props.filter((o) => mine(o.z)), wild: { cells, clumps: wild.clumps.filter((c) => mine(c.z)), posts: wild.posts.filter((p) => mine(p.z)), gates: wild.gates.filter((p) => mine(p.z)), sets: wild.sets.filter((p) => mine(p.z)) } };
      const forest = new Forest(sub, [lo, hi]), env = new Env(sub), rows = new Heap(MAT.solid, [...edge, river('dock')], 20, false, 'mép bến');
      g.add(forest.root, env.root, rows.mesh); this.owned.push(rows.mesh);
      // mép nước quay ra bè, chừa lối có bến ván
      for (const [leg, s] of [[this.legs[k - 1], 1], [this.legs[k], -1]] as const) if (leg) {
        const z = leg.c.z + dir * s * (EDGE + 0.35), yaw = dir * s > 0 ? Math.PI : 0;
        for (let i = 0; i < 4; i++) for (const e of [-1, 1]) rows.add(edge[(i + (e > 0 ? 1 : 0)) % 2], at(leg.c.x + e * (2.3 + PIECE * (i + 0.5)), WATER, z, yaw, [1, 1, i ? 1 : 0.8]));
        rows.add(river('dock'), at(leg.c.x, 0.06, leg.c.z + dir * s * (EDGE + 4.4), yaw, [0.94, 1, 1]));
      }
      this.root.add(g); this.lands.push({ root: g, forest, env, camp: sub.objs.find((o) => o.kind === 'camp')?.id ?? null });
    }
    this.uni = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...waterUniforms({ ...look, sky: 0x86c8c0, horizon: 0x2c6a62 }), uTime: U.time, uSpeed: { value: 0 }, uSide: { value: 0 }, uFlow: { value: this.flow }, uRaft: { value: new THREE.Vector4() }, uRaft2: { value: new THREE.Vector4() }, uBank: { value: new THREE.Vector4() }, uReef: { value: this.reef } };
    const wg = new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), wm = new THREE.ShaderMaterial({ vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, uniforms: this.uni, fog: true });
    this.water = new THREE.Mesh(wg, wm); this.water.position.y = WATER; this.water.frustumCulled = false; this.water.name = 'nước';
    const kg = new THREE.PlaneGeometry(RAFT.rock.w, RAFT.d).rotateX(-Math.PI / 2), km = new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uK: { value: 0 }, uDir: { value: dir }, uLeft: { value: 0 }, uRight: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = vec2(uv.x, 1. - uv.y); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: WAKE_FRAG,
    });
    this.wake = new THREE.Mesh(kg, km); this.wake.rotation.y = dir === 1 ? Math.PI : 0; this.wake.renderOrder = 7; this.wake.frustumCulled = false; this.wake.name = 'vệt đá';
    this.root.add(this.water, this.wake); this.owned.push(wg, wm, kg, km);
    this.rest();
  }
  /** sàn của tầng này không có phòng tối: bờ trôi qua mọi chỗ của bản đồ sáng */
  rest(): void { U.field.value = WHITE; U.fieldBox.value.set(0, 0, 1, 1); }
  /** nhóm hình chứa điểm này: đồ ở bến trôi cùng bến, đồ trên bè đi cùng bè */
  home(z: number): THREE.Group {
    const s = z * this.dir, k = this.legs.filter((l) => l.c.z * this.dir < s).length;
    return this.legs.find((l) => Math.abs(z - l.c.z) < EDGE - 0.4)?.root ?? this.lands[k].root;
  }
  /** ba số của bè trong gói tin; null = không chặng nào đang chạy */
  push(t: number, room: number | null, r: readonly [number, number, number] | null): void {
    const k = room === null ? -1 : this.rooms.indexOf(room);
    if (!r || k < 0) { if (this.active >= 0) this.leave(); return; }
    if (this.active !== k) { this.track.clear(); this.active = k; if (k > this.done) this.done = k; const l = this.legs[k]; l.scroll = l.dist = r[0]; for (const g of l.goods) g.gone = false; this.cranes.hint = 0; }
    this.track.push(t, r);
  }
  /** chặng này đã cập bến */
  arrive(room: number): void { const k = this.rooms.indexOf(room); if (k < 0) return; this.done = Math.max(this.done, k + 1); const l = this.legs[k]; l.off = l.plan.end; if (!l.dist) l.dist = l.scroll = (l.plan.forks.at(-1)?.at ?? 40) + RAFT.dock.len; /* vào lại khi chặng đã xong */ if (this.active === k) { l.dist = this.track.last ?? l.dist; this.active = -1; this.track.clear(); } }
  /** cả nhóm gục: bè về lại bến cũ */
  private leave(): void { const l = this.legs[this.active]; if (this.done <= this.active) { l.dist = l.off = l.scroll = 0; } this.active = -1; this.track.clear(); }
  hint(n: number): void { this.cranes.hint = n; }
  /** vớt được món thứ n: trả chỗ nó đang nổi để món trên bè bay từ đó vào */
  take(n: number): GoodsKind | null { const g = this.legs[this.active]?.goods[n]; if (g) g.gone = true; return g?.g.kind ?? null; }
  float(n: number): V2 | null { const l = this.legs[this.active], g = l?.goods[n]?.g; return g ? { x: l.c.x + g.side * (RAFT.w / 2 + 2.4), z: l.c.z } : null; }
  /** fork: đang ở ngã mấy, null = chặng đánh; lamps: chỗ các đèn giả đang treo */
  get leg(): { /** tâm bè */ x: number; off: number; dist: number; docking: boolean; fork: number | null; lamps: V2[] } | null { const l = this.legs[this.active]; return l ? { x: l.c.x, off: l.off, dist: l.dist, docking: this.now.end > 0, fork: l.fork ? forkAt(l.plan, l.dist) : null, lamps: this.cranes.hung } : null; }

  /** Ở ngã ba: chỗ camera nên nhìn để thấy cả người đứng sau cùng lẫn cửa sông sắp tới, mũi bè hướng lên. ahead: tâm nhìn cách người sau cùng mấy mét; đứng lùi về đuôi thì nhích thêm `more` phần quãng lùi. null = camera như thường. */
  scout(people: readonly V2[], ahead: number, more = 0): Scout | null {
    const l = this.legs[this.active];
    if (!l?.fork || this.now.end || !people.length) return null;
    const back = clamp(Math.min(...people.map((p) => (p.z - l.c.z) * this.dir)), -7, 5);
    return { x: l.c.x, z: l.c.z + this.dir * (back + ahead - Math.min(0, back) * more), yaw: this.dir === 1 ? Math.PI : 0 };
  }
  update(dt: number, t: number, focus: V2): void {
    const { crew, view } = this, { dir, legs, lands } = this, a = this.active, cur = legs[a] as Leg | undefined, slow = crew.calm ? 0.5 : 1;
    let gap = 99;
    this.shift.x = this.shift.z = 0;
    if (cur) {
      this.track.read(view);
      const step = this.now.dist - cur.dist, turn = this.now.off - cur.off;
      cur.dist = this.now.dist; cur.off = this.now.off; cur.scroll += step * slow;
      this.shift.x = -turn; this.shift.z = -dir * step * slow;
      this.flow.x += turn * slow; this.flow.y += step * slow * dir;
      if (this.now.end) gap = this.now.end - cur.dist;
    }
    const speed = cur ? clamp(Math.abs(this.now.v) / RAFT.speed, 0, 1.4) : 0;
    this.flow.y += dt * 0.25 * dir * slow;
    // đất và bè cũ trôi lùi, bến mới trôi tới
    lands.forEach((l, k) => {
      const back = cur && k === a, front = cur && k === a + 1 && this.now.end > 0;
      l.root.visible = cur ? (!!back && cur.dist < FAR) || !!front : k === this.done;
      if (back) l.root.position.set(-cur.off, 0, -dir * cur.dist); else if (front) l.root.position.set(cur.plan.end - cur.off, 0, dir * gap); else l.root.position.set(0, 0, 0);
      if (l.root.visible) l.forest.update(dt * slow, focus);
      if (l.camp !== null) { const lit = l.root.visible && !(back || front); if (lit !== this.lit) { this.lit = lit; this.onCamp(l.camp, lit); } }
    });
    const near = cur ? a : Math.min(this.done, legs.length - 1);
    legs.forEach((l, i) => {
      const on = i === a || (cur ? i === a - 1 && cur.dist < FAR : i === this.done || i === this.done - 1);
      l.root.visible = on;
      if (!on) return;
      if (cur && i < a) l.root.position.set(-cur.off, 0, -dir * cur.dist); else l.root.position.set(0, 0, 0);
      const back = i === a ? -EDGE - l.dist : i < this.done ? -99 : -EDGE, front = i === a ? (this.now.end ? EDGE + gap : 99) : i < this.done ? EDGE : 99;
      l.place(back, front, crew.calm);
      if (i !== near) return;
      l.drift(dt, t, this.reef);
      const held = (side: number): Hold => { const on2 = (p: V2) => Math.abs(p.z - l.c.z) < HALF && (p.x - l.c.x) * side > RAFT.w / 2 - RAFT.board; return crew.foes.some(on2) ? -1 : crew.people.some(on2) ? 1 : 0; };
      l.board(dt, t, [held(-1), held(1)], i === a ? Math.min(gap, l.dist + 2) : 0);
      this.uni.uRaft.value.set(l.c.x, l.c.z, dir, 1);
      const w = l.fork ? 999 : WIDE, zb = l.c.z + dir * Math.max(-900, back), zf = l.c.z + dir * Math.min(900, front);
      this.uni.uBank.value.set(l.c.x - l.off - w, l.c.x - l.off + w, zb, zf);
    });
    const other = legs[near - 1];
    this.uni.uRaft2.value.set(other?.c.x ?? 0, other ? other.c.z + other.root.position.z : 0, dir, other?.root.visible ? 1 : 0);
    if (legs[0].root.visible) {
      const k = a === 0 && !this.now.end && this.now.v > 0.1 ? legs[0].plan.forks[forkAt(legs[0].plan, this.now.dist)] : undefined;
      this.cranes.update(t, a === 0, crew.people);
      // gợi ý hai: cửa sai đã bị bịt, nước đưa vào cửa đúng
      this.lanes.update(dt, t, !k ? -1 : this.cranes.hint > 1 ? k.gate : aimOf(k, this.now, this.now.v, this.now.vx, rushLeft(legs[0].plan, this.now.dist)));
    }
    this.uni.uSpeed.value += (speed - this.uni.uSpeed.value) * damp(4, dt); this.uni.uSide.value += ((cur ? this.now.vx / RAFT.steer : 0) - this.uni.uSide.value) * damp(6, dt);
    this.water.position.x = Math.round(focus.x / 10) * 10; this.water.position.z = Math.round(focus.z / 10) * 10;
    this.streak(cur);
  }
  /** vệt nước của tảng đá sắp tới: hiện khi còn `wake` giây nữa chốt, chốt rồi thì vùng báo đòn thay */
  private streak(l: Leg | undefined): void {
    const u = (this.wake.material as THREE.ShaderMaterial).uniforms, R = RAFT.rock, span = R.wake * RAFT.speed, rock = l && !this.now.end ? l.plan.rocks.find((k) => k.at - R.warn * RAFT.speed > l.dist) : undefined;
    const left = rock && l ? rock.at - R.warn * RAFT.speed - l.dist : 99, lane = rock && l ? laneAt(rock, l) : 99;
    u.uK.value = l && left < span && Math.abs(lane) < RAFT.w / 2 + R.w / 2 && this.now.v > 0.2 ? clamp(1 - left / span + 0.15, 0, 1) : 0;
    if (!l) return;
    this.wake.position.set(l.c.x + lane, 0.055, l.c.z); u.uLeft.value = l.c.x - RAFT.w / 2; u.uRight.value = l.c.x + RAFT.w / 2;
  }
  dispose(): void { for (const o of this.owned) o.dispose(); for (const l of this.lands) { l.forest.dispose(); l.env.dispose(); } this.root.removeFromParent(); }
}
