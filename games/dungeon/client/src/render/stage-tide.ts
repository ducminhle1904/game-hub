// Giếng Ngập phía hình: đáy rãnh và gờ đá, mặt nước gộp một lưới cả tầng, tia của Trụ Sấm, thùng trôi, cửa cống, Trụ Sấm và van.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { damp, rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { TIDE } from '../../../shared/config.ts';
import { inRect, stepAt } from '../../../shared/tide.ts';
import type { Brook, FloorData, Groove, TideState, V2 } from '../../../shared/types.ts';
import { LOOKS } from './looks.ts';
import { glow, MAT, shiny, surface } from './materials.ts';
import type { ObjView } from './stage-objs.ts';
import { WATER_GLSL, waterUniforms } from './water.ts';

/** mỗi phòng một mức nước, thêm một cho bệ giữa chìm */
const SLOTS = 8, /** mặt nước đầy: thấp hơn gờ đá (0,09) cho rãnh đọc ra lõm */ TOP = 0.055, ZAPS = 10;
const rand = rng(41);
const STONE = 0x5d7a78, DARK = 0x14252a, BED = 0x1d363a, BRONZE = 0xc08a45, COPPER = 0x8a5a38, IRON = 0x3c4450, MOSS = 0x3f6a54;

interface Cell { x0: number; z0: number; x1: number; z1: number; slot: number; /** mép ngoài: tây, đông, bắc, nam */ edge: [number, number, number, number]; /** góc lõm (ô chéo là bờ, hai ô kề là nước): tây bắc, đông bắc, tây nam, đông nam */ corner: [number, number, number, number] }
/** Hợp của các rãnh cắt thành ô không chồng nhau, mỗi ô biết cạnh nào giáp bờ: không trộn nước hai lần, viền chạy đúng mép. */
export function cells(list: readonly (Brook | Groove)[], slot: number, skip: readonly Groove[] = []): Cell[] {
  const uniq = (v: number[]) => [...new Set(v)].sort((a, b) => a - b);
  const xs = uniq(list.flatMap((g) => [g.x0, g.x1])), zs = uniq(list.flatMap((g) => [g.z0, g.z1])), out: Cell[] = [];
  const wet = (x: number, z: number) => list.some((g) => inRect(g, x, z));
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (!wet(mx, mz) || skip.some((g) => inRect(g, mx, mz))) continue;
    const dry = (x: number, z: number) => +(!wet(x, z) && wet(x, mz) && wet(mx, z)), w = x0 - 0.05, e = x1 + 0.05, n = z0 - 0.05, s = z1 + 0.05;
    out.push({ x0, z0, x1, z1, slot, edge: [+!wet(w, mz), +!wet(e, mz), +!wet(mx, n), +!wet(mx, s)], corner: [dry(w, n), dry(e, n), dry(w, s), dry(e, s)] });
  }
  return out;
}
const box = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number) => place(paint(new THREE.BoxGeometry(w, h, d), hex, 0.1, rand), x, y, z);
const flat = (c: Cell, y: number, hex: number) => place(paint(new THREE.PlaneGeometry(c.x1 - c.x0, c.z1 - c.z0).rotateX(-Math.PI / 2), hex, 0.03, rand), (c.x0 + c.x1) / 2, y, (c.z0 + c.z1) / 2);
const KERB = [1.35, 0.6, 0.95, 0.5, 1.15, 0.75];
const kerbStone = (w: number, d: number, x: number, z: number) => place(paint(new RoundedBoxGeometry(w, 0.11, d, 1, 0.045), STONE, 0.14, rand), x, 0.035, z);
/** đáy suối: nền tối, mép trong tối hơn như lõm xuống */
function bed(list: Cell[]): THREE.BufferGeometry[] {
  return list.flatMap((c) => [flat(c, 0.012, BED), ...strips(c, 0.4).map((r, i) => flat({ ...c, ...r }, 0.016 + i * 0.0005, DARK))]);
}
/** dải rộng `w` mét chạy dọc từng cạnh giáp bờ */
function strips(c: Cell, w: number): { x0: number; x1: number; z0: number; z1: number; /** cạnh nào: tây, đông, bắc, nam */ side: number }[] {
  const { x0, x1, z0, z1, edge } = c;
  return [{ x0, x1: x0 + w, z0, z1, side: 0 }, { x0: x1 - w, x1, z0, z1, side: 1 }, { x0, x1, z0, z1: z0 + w, side: 2 }, { x0, x1, z0: z1 - w, z1, side: 3 }].filter((r) => edge[r.side]);
}
/** gờ đá bo mềm dọc bờ rãnh, khúc dài ngắn xen nhau */
function kerbs(list: Cell[]): THREE.BufferGeometry[] {
  return list.flatMap((c) => strips(c, 0.24).flatMap((r) => {
    const out: THREE.BufferGeometry[] = [], tall = r.side < 2, len = tall ? c.z1 - c.z0 : c.x1 - c.x0, x = (r.x0 + r.x1) / 2, z = (r.z0 + r.z1) / 2, off = r.side % 2 ? 0.06 : -0.06, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
    for (let i = 0, done = 0; done < len - 0.01; i++) {
      let l = KERB[(i + Math.abs(Math.round(cx + cz))) % KERB.length];
      if (len - done - l < 0.5) l = len - done;
      const t = done + l / 2 - len / 2; done += l;
      out.push(tall ? kerbStone(0.24, l - 0.05, x + off, z + t) : kerbStone(l - 0.05, 0.24, x + t, z + off));
    }
    return out;
  }));
}
/** Nước rút còn một lớp mỏng phủ lên phiến đá đáy rãnh: đá tối lại và bóng, soi được đuốc; càng sát bờ càng tối nên rãnh đọc ra lõm. Màu đỉnh có alpha. */
const FILM = shiny(surface({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.5 }), { amount: 1, rim: 1.4, blur: 0.3, far: 7 });
function film(list: Cell[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], ix: number[] = [], bedC = new THREE.Color(BED), dark = new THREE.Color(DARK);
  const quad = (r: { x0: number; x1: number; z0: number; z1: number }, y: number, c: THREE.Color, alpha: (x: number, z: number) => number) => {
    const n = pos.length / 3;
    for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) { pos.push(x, y, z); nor.push(0, 1, 0); col.push(c.r, c.g, c.b, alpha(x, z)); }
    ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const c of list) {
    quad(c, 0.018, bedC, () => 0.62);
    for (const r of strips(c, 0.7)) quad(r, 0.02, dark, (x, z) => ([x === r.x0, x === r.x1, z === r.z0, z === r.z1][r.side] ? 0.94 : 0));
  }
  const g = new THREE.BufferGeometry();
  for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 4]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n));
  return g.setIndex(ix);
}

const VERT = /* glsl */ `
attribute vec4 aEdge, aCorner; attribute vec2 aSize; attribute float aSlot;
uniform vec4 uRoom[${SLOTS}];
varying vec2 vAt, vSize, vUv; varying vec4 vEdge, vCorner, vRoom;
void main(){
  vCorner = aCorner; vRoom = uRoom[int(aSlot + .5)]; vEdge = aEdge; vSize = aSize; vUv = uv;
  vec3 p = position; p.y = mix(.025, ${TOP.toFixed(3)}, vRoom.x);
  vAt = p.xz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
// vRoom: x mức nước 0..1, y bọt báo đã bò tới đâu 0..1, z độ đậm của bọt báo
const FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vAt, vSize, vUv; varying vec4 vEdge, vCorner, vRoom;
${WATER_GLSL}
// khoảng cách tới bờ gần nhất (m), âm = đã ra ngoài rãnh
float shore(vec2 at){
  float d = 9.;
  if (vEdge.x > .5) d = min(d, at.x); if (vEdge.y > .5) d = min(d, vSize.x - at.x);
  if (vEdge.z > .5) d = min(d, vSize.y - at.y); if (vEdge.w > .5) d = min(d, at.y);
  // góc lõm: thiếu nó thì bọt đứt thành ô vuông ở chỗ rãnh giao nhau (v = 1 là mép bắc)
  if (vCorner.x > .5) d = min(d, length(vec2(at.x, vSize.y - at.y))); if (vCorner.y > .5) d = min(d, length(vSize - at));
  if (vCorner.z > .5) d = min(d, length(at)); if (vCorner.w > .5) d = min(d, length(vec2(vSize.x - at.x, at.y)));
  return d;
}
void main(){
  float level = vRoom.x, warn = vRoom.y;
  if (level < .01 && warn < .01) discard;
  vec2 at = vUv * vSize; float d = shore(at);
  float a = sin(vAt.x*1.9 + uTime*1.7 + sin(vAt.y*1.3 + uTime)*1.4), b = sin(vAt.y*2.3 - uTime*2.1 + sin(vAt.x*1.7 - uTime*.8)*1.5);
  float wob = .09*sin(vAt.x*5. + uTime*3.) + .09*sin(vAt.y*4.3 - uTime*2.6);
  vec3 W = vec3(vAt.x, mix(.025, ${TOP.toFixed(3)}, level), vAt.y);
#ifdef BROOK
  // suối rừng: nước xám lam trong, dòng chảy về một phía
  vec3 col = nuoc(W, uTime, vec2(uTime*.55, uTime*.12), .2, d, vec3(.05,.135,.16), vec3(.01,.036,.056));
  col = mix(col, vec3(.6,.72,.74), bo(d, vAt, uTime) * .75);
  float alpha = mix(.78, .93, smoothstep(0., .9, d));
#else
  vec3 col = nuoc(W, uTime, vec2(0.), .13, d, vec3(.03,.22,.22), vec3(.003,.045,.07));
  // lòng rãnh sâu hơn mặt sàn: lần theo tia nhìn xuống đáy, ra ngoài mép thì đang thấy vách đá chìm dưới nước
  vec3 V = normalize(cameraPosition - W); vec2 off = -V.xz / max(V.y, .3) * .55;
  float deep = shore(at + vec2(off.x, -off.y)), wall = 1. - smoothstep(-.015, .015, deep);
  float joint = smoothstep(.0, .05, abs(fract((vAt.x + vAt.y) * .95) - .5)), top = 1. - clamp(-deep / max(length(off), .05), 0., 1.);
  col = mix(col, mix(vec3(.002,.012,.018), vec3(.028,.095,.095) * (.6 + .4*joint), top*top), wall * .85);
  float foam = bo(d, vAt, uTime);
  col = mix(col, vec3(.6,.93,.9), foam*.85);
  float alpha = level * max(mix(.74, .95, smoothstep(0., .8, d)), foam);
#endif
  // báo trước: một mép bọt liền, gợn như mép nước ngập, bò dần từ bờ vào giữa rãnh
  if (warn > 0.) {
    float x = d + wob, front = mix(.2, 1.9, warn);
    float behind = smoothstep(front + .05, front - .05, x), crest = smoothstep(.24, .04, abs(x - front + .1));
    float k = max(behind*(.42 + .12*a*b), crest*(.85 + .1*sin(uTime*7.)));
    k *= vRoom.z;
    col = mix(col, vec3(.85,.97,1.), min(1., k*1.3)); alpha = max(alpha, k);
  }
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

function water(list: Cell[]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], edge: number[] = [], corner: number[] = [], size: number[] = [], slot: number[] = [], index: number[] = [];
  list.forEach((c, i) => {
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(u ? c.x1 : c.x0, TOP, v ? c.z0 : c.z1); uv.push(u, v);
      edge.push(...c.edge); corner.push(...c.corner); size.push(c.x1 - c.x0, c.z1 - c.z0); slot.push(c.slot);
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  for (const [name, data, n] of [['position', pos, 3], ['uv', uv, 2], ['aEdge', edge, 4], ['aCorner', corner, 4], ['aSize', size, 2], ['aSlot', slot, 1]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
  g.setIndex(index);
  return g;
}

/** cửa cống gắn tường: khung đá, song sắt, bánh răng đồng */
function sluiceGate(): THREE.BufferGeometry {
  const out = [box(0.5, 3, 0.45, STONE, 0, 1.5, -1.5), box(0.5, 3, 0.45, STONE, 0, 1.5, 1.5), box(0.6, 0.45, 3.5, STONE, 0, 3.2, 0), box(0.12, 2.6, 2.5, DARK, -0.1, 1.3, 0)];
  for (let i = -2; i <= 2; i++) out.push(box(0.18, 2.6, 0.14, IRON, 0.06, 1.3, i * 0.5));
  for (const y of [0.6, 1.8]) out.push(box(0.2, 0.14, 2.5, BRONZE, 0.1, y, 0));
  out.push(place(paint(new THREE.TorusGeometry(0.55, 0.11, 8, 18), BRONZE, 0.08, rand), 0.34, 3.2, 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) out.push(place(paint(new THREE.BoxGeometry(0.08, 1.05, 0.1), COPPER, 0.08, rand), 0.34, 3.2, 0, 0, 1, (i * Math.PI) / 3));
  return smoothByAngle(merge(out), 35);
}

/** Mặt nước luôn đầy trên các dải này (suối ở rừng): đáy tối, bọt dọc bờ. */
export interface Stream { root: THREE.Group; time(t: number): void; dispose(): void }
export function stream(list: readonly Brook[]): Stream {
  const flat = cells(list, 0), root = new THREE.Group(), floor = smoothByAngle(merge(bed(flat)), 35), top = water(flat), uTime = { value: 0 };
  const mat = new THREE.ShaderMaterial({ defines: { BROOK: '' }, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...waterUniforms(LOOKS.grove), uTime, uRoom: { value: Array.from({ length: SLOTS }, () => new THREE.Vector4(1, 0, 0, 0)) } }, transparent: true, depthWrite: false });
  const ground = new THREE.Mesh(floor, MAT.solid), surface = new THREE.Mesh(top, mat);
  ground.receiveShadow = true; surface.renderOrder = 1; surface.name = 'nước suối'; root.add(ground, surface);
  return { root, time: (t) => { uTime.value = t % 1000; }, dispose: () => { floor.dispose(); top.dispose(); mat.dispose(); } };
}

interface Drift { v: THREE.Object3D; path: V2[]; t: number; dur: number; len: number }
interface Zap { obj: number; ids: number[]; t: number; dur: number }

export class TideView {
  readonly root = new THREE.Group();
  /** chỗ quái theo id, main gán: tia của Trụ Sấm bám theo quái */ aim: ((id: number) => V2 | null) | null = null;
  private states = new Map<number, TideState>();
  private slot = new Map<number, number>();
  private sunkSlot = -1; private sunkRoom = -1;
  private level = new Array<number>(SLOTS).fill(0);
  private uniforms = { ...waterUniforms(LOOKS.tide), uTime: { value: 0 }, uRoom: { value: Array.from({ length: SLOTS }, () => new THREE.Vector4()) } };
  private drifts = new Map<number, Drift>();
  private zaps: Zap[] = [];
  private lines: THREE.InstancedMesh;
  private warm = 2;
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  constructor(f: FloorData) {
    const grooves = f.tide!.grooves, rooms = [...new Set(grooves.map((g) => g.room))];
    rooms.forEach((r, i) => this.slot.set(r, i));
    const flat: Cell[] = [], all: Cell[] = [];
    for (const r of rooms) {
      const base = grooves.filter((g) => g.room === r && !g.sunk), low = grooves.filter((g) => g.room === r && g.sunk);
      const list = cells(base, this.slot.get(r)!);
      flat.push(...list); all.push(...list);
      if (low.length) { this.sunkSlot = rooms.length; this.sunkRoom = r; all.push(...cells(low, this.sunkSlot, base)); }
    }
    const floor = smoothByAngle(merge(kerbs(flat)), 50), skin = film(flat);
    const ground = new THREE.Mesh(floor, MAT.solid), bottom = new THREE.Mesh(skin, FILM);
    ground.receiveShadow = bottom.receiveShadow = true; bottom.name = 'đáy rãnh';
    const wg = water(all);
    const wm = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false });
    const surface = new THREE.Mesh(wg, wm);
    surface.frustumCulled = false; surface.renderOrder = 2; surface.name = 'nước rãnh';
    this.root.add(ground, bottom, surface);
    this.geos.push(floor, skin, wg); this.mats.push(wm);
    // hai cửa cống ở tường đầm
    const pond = f.rooms.find((r) => r.boss === 'turtle');
    if (pond) {
      const gate = sluiceGate();
      this.geos.push(gate);
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(gate, MAT.solid);
        m.position.set(s < 0 ? pond.x0 + 0.1 : pond.x1 - 0.1, 0, (pond.z0 + pond.z1) / 2); m.rotation.y = s < 0 ? 0 : Math.PI;
        m.castShadow = m.receiveShadow = true;
        this.root.add(m);
      }
    }
    const bar = new THREE.BoxGeometry(0.05, 0.05, 1).translate(0, 0, 0.5);
    this.lines = new THREE.InstancedMesh(bar, glow(0x9ad8ff, 2.6), ZAPS);
    this.lines.frustumCulled = false; this.lines.count = 1;
    // mồi shader lúc nạp: một tia tí hon dưới sàn
    this.lines.setMatrixAt(0, M.makeScale(1e-3, 1e-3, 1e-3).setPosition(0, -5, 0));
    this.geos.push(bar);
    this.root.add(this.lines);
  }

  set(room: number, s: TideState): void { this.states.set(room, s); }
  drift(v: THREE.Object3D, obj: number, path: V2[], dur: number): void {
    let len = 0;
    for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
    this.drifts.set(obj, { v, path, t: 0, dur, len });
  }
  /** server đã đặt món xuống: thôi trôi */
  stop(obj: number): void { const d = this.drifts.get(obj); if (d) { d.v.rotation.z = d.v.rotation.x = 0; d.v.position.y = 0; this.drifts.delete(obj); } }
  zap(obj: number, ids: number[], dur: number): void { this.zaps.push({ obj, ids, t: 0, dur }); }

  update(dt: number, now: number, objAt: (id: number) => V2 | undefined): void {
    this.uniforms.uTime.value = now % 1000;
    for (const [room, i] of this.slot) this.fill(i, this.states.get(room), now, dt, true);
    if (this.sunkSlot >= 0) { const s = this.states.get(this.sunkRoom); this.fill(this.sunkSlot, s, now, dt, !!s?.sunk); }
    for (const [id, d] of this.drifts) {
      d.t += dt;
      let left = Math.min(1, d.t / d.dur) * d.len, i = 1;
      for (; i < d.path.length - 1; i++) { const l = Math.hypot(d.path[i].x - d.path[i - 1].x, d.path[i].z - d.path[i - 1].z); if (left <= l) break; left -= l; }
      const a = d.path[i - 1], b = d.path[i], k = Math.min(1, left / Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z)));
      d.v.position.set(a.x + (b.x - a.x) * k, 0.05 + Math.sin(d.t * 7 + id) * 0.05, a.z + (b.z - a.z) * k);
      d.v.rotation.z = Math.sin(d.t * 5.3) * 0.08; d.v.rotation.x = Math.sin(d.t * 4.1) * 0.06;
    }
    // tia từ đỉnh trụ tới từng quái ướt, run nhẹ
    let n = 0;
    for (let i = this.zaps.length - 1; i >= 0; i--) {
      const z = this.zaps[i];
      z.t += dt;
      const from = objAt(z.obj);
      if (z.t > z.dur || !from) { this.zaps.splice(i, 1); continue; }
      for (const id of z.ids) {
        const to = this.aim?.(id);
        if (!to || n >= ZAPS) continue;
        A.set(from.x, 2.9, from.z); B.set(to.x, 1.1, to.z).sub(A);
        const len = B.length(), w = 0.6 + (z.t / z.dur) * 1.4 + Math.sin(z.t * 90 + id) * 0.3;
        this.lines.setMatrixAt(n++, M.compose(A, Q.setFromUnitVectors(FORWARD, B.normalize()), S.set(w, w, len)));
      }
    }
    if (this.warm > 0) { this.warm--; return; }
    this.lines.count = n;
    if (n) this.lines.instanceMatrix.needsUpdate = true;
  }
  /** mức nước dâng trong 0,35 giây, rút trong 0,7 giây; y = độ gần tới lúc ngập */
  private fill(i: number, s: TideState | undefined, now: number, dt: number, on: boolean): void {
    const step = on ? stepAt(s, now) : 'dry', to = step === 'flood' ? 1 : 0;
    this.level[i] += (to - this.level[i]) * damp(to ? 9 : 5, dt);
    const long = s && s.st === 'warn' ? TIDE.warn : 1;
    // lúc mới ngập bọt báo còn đó rồi tan theo mức nước, không thì rãnh chớp tối một nhịp
    const foam = step === 'warn' ? 1 : step === 'flood' ? Math.max(0, 1 - this.level[i]) : 0;
    this.uniforms.uRoom.value[i].set(this.level[i], step === 'warn' ? Math.min(1, Math.max(0.05, 1 - (s!.until - now) / long)) : foam ? 1 : 0, foam, 0);
  }
  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.lines.dispose();
    this.root.removeFromParent();
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), S = new THREE.Vector3(), FORWARD = new THREE.Vector3(0, 0, 1);

// ── Món ──
const cache = new Map<string, THREE.BufferGeometry>();
function built(key: string, make: () => THREE.BufferGeometry[]): THREE.BufferGeometry {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = smoothByAngle(merge(make()), 40)));
  return g;
}
const lathe = (p: [number, number][], hex: number, seg = 14) => paint(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), seg), hex, 0.08, rand);
const ring = (r: number, t: number, hex: number, y: number) => place(paint(new THREE.TorusGeometry(r, t, 8, 20).rotateX(Math.PI / 2), hex, 0.06, rand), 0, y, 0);
function mesh(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, y = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.position.y = y; o.castShadow = o.receiveShadow = !(m instanceof THREE.MeshBasicMaterial);
  parent.add(o);
  return o;
}

/** Trụ Sấm: trụ đồng trên đế đá, ba vòng cuộn, bốn ngạnh ôm quả cầu. */
export function buildPylon(v: ObjView): void {
  mesh(built('pylon', () => {
    const out = [lathe([[0.62, 0], [0.56, 0.22], [0.4, 0.28], [0.34, 0.42], [0, 0.42]], STONE, 8), lathe([[0.3, 0.4], [0.19, 0.6], [0.15, 1.9], [0.26, 2.15], [0.3, 2.3], [0, 2.34]], COPPER)];
    for (const [y, r] of [[0.75, 0.28], [1.2, 0.26], [1.65, 0.24]] as const) out.push(ring(r, 0.07, BRONZE, y));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(c * 0.22, 2.2, s * 0.22), new THREE.Vector3(c * 0.66, 2.55, s * 0.66), new THREE.Vector3(c * 0.3, 3.15, s * 0.3));
      out.push(paint(new THREE.TubeGeometry(curve, 8, 0.055, 6), BRONZE, 0.08, rand));
    }
    return out;
  }), MAT.metal, v.root);
  const orbG = built('pylon.orb', () => [paint(new THREE.IcosahedronGeometry(0.28, 2), 0xffffff)]);
  const off = mesh(orbG, glow(0x2a4a68, 0.9), v.root, 2.8), on = mesh(orbG, glow(0x8fd8ff, 2.8), v.root, 2.8);
  const arcs = mesh(built('pylon.arcs', () => [0, 1, 2].map((i) => place(paint(new THREE.TorusGeometry(0.5, 0.018, 4, 22, 4.2), 0xffffff), 0, 0, 0, i * 2.1, 1, i * 1.1))), glow(0xc8f0ff, 2.2), v.root, 2.8);
  const floor = mesh(built('pylon.floor', () => [place(paint(new THREE.RingGeometry(0.85, 1.02, 36).rotateX(-Math.PI / 2), 0xffffff), 0, 0.04, 0)]), glow(0x5ac0ff, 1.5), v.root);
  v.update = (_dt, t) => {
    const charged = v.st === 1, firing = v.st === 2;
    off.visible = !charged && !firing; on.visible = arcs.visible = !off.visible; floor.visible = charged;
    on.scale.setScalar(firing ? 1.35 + 0.2 * Math.sin(t * 50) : 1 + 0.1 * Math.sin(t * 9));
    arcs.rotation.set(t * 2.3, t * 3.1, t * 1.7);
    floor.scale.setScalar(1 + 0.07 * Math.sin(t * 6));
  };
}
/** Van nước: cọc đá, bánh lái đồng, mũi tên sáng chỉ bên đang gạt. */
export function buildValve(v: ObjView): void {
  mesh(built('valve', () => [lathe([[0.5, 0], [0.44, 0.18], [0.2, 0.28], [0.16, 0.95], [0.24, 1.05], [0, 1.1]], STONE, 10), ring(0.2, 0.06, MOSS, 0.3)]), MAT.solid, v.root);
  const wheel = new THREE.Group(); wheel.position.y = 1.2; v.root.add(wheel);
  mesh(built('valve.wheel', () => {
    const out = [ring(0.55, 0.075, BRONZE, 0), lathe([[0.14, -0.06], [0.1, 0.12], [0, 0.14]], COPPER, 10)];
    for (let i = 0; i < 3; i++) out.push(place(paint(new THREE.BoxGeometry(1.06, 0.07, 0.09), COPPER, 0.08, rand), 0, 0, 0, (i * Math.PI) / 3));
    return out;
  }), MAT.metal, wheel);
  // mũi tên dọc trục x, không xoay theo tầng: v 0 chỉ -x, 1 chỉ +x
  const arrow = new THREE.Group(); arrow.position.y = 1.75; arrow.rotation.y = -v.root.rotation.y; v.root.add(arrow);
  mesh(built('valve.arrow', () => [box(0.8, 0.14, 0.2, 0xffffff, -0.15, 0, 0), place(paint(new THREE.ConeGeometry(0.3, 0.55, 8).rotateZ(-Math.PI / 2), 0xffffff), 0.5, 0, 0)]), glow(0xffc650, 2), arrow);
  let spin = 0;
  v.update = (dt, t) => {
    const to = v.v ? 0 : Math.PI;
    spin += (to - spin) * damp(10, dt);
    arrow.rotation.y = -v.root.rotation.y + spin;
    wheel.rotation.y = spin * 2;
    arrow.position.y = 1.75 + Math.sin(t * 3) * 0.05;
  };
}
