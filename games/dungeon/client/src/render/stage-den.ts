// Hang Cáo phía hình: đồ trong hang, lư hương, vòng báo và khói hoá gà, lỗ chui, dải tiếng hát của Bóng Áo Trắng. Con gà do actors.ts vẽ.
// Trạng thái lư hương là hàm của giờ server (`v`), không cộng dồn theo khung: vào lại giữa chừng vẫn đúng chỗ.
import * as THREE from 'three';
import { SMOKE } from '../../../shared/config.ts';
import type { DenProp, FloorData, GameEvent, ObjDef, V2 } from '../../../shared/types.ts';
import { potReady } from '../../../shared/smoke.ts';
import { box, merge, place } from '@hub/core/render/geometry.ts';
import { U } from './cutaway.ts';
import { MAT } from './materials.ts';
import { cullShadow } from './shadow-cull.ts';
import { fadeOver } from './tele.ts';

type Geos = Map<string, THREE.BufferGeometry>;
const RAD = Math.PI / 180;
/** màu phần tự sáng, hệ số sáng (trên 1 thì bloom bắt); giống trang xem model */
const LIT: Partial<Record<string, [number, number]>> = {
  censer: [0xff7a30, 2], burrow: [0xffc070, 1.1], crystal_a: [0x60e8ff, 1.2], crystal_b: [0x60e8ff, 1.2], plinth: [0xff6a80, 1.3], throne: [0xc890ff, 1.4], shoji: [0xffdca8, 0.75], kitsunebi: [0x2f8cff, 1.15],
  candle: [0xffb050, 1.8], lamp_hy: [0xffb050, 1.6], feast: [0xffb050, 1.6], toro: [0xffc070, 1.6],
};
/** nắp lư: hé khi sẵn sàng, đậy khi đang hồi */ const LID = { open: 1.62, tilt: 0.16, shut: 1.34 };
/** gò đá của lỗ chui phóng cho kín một ô tường 4 m (`SMOKE.hole.hx`) và cao hơn đầu người */ const MOUND = new THREE.Vector3(1.38, 1.5, 1);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const at = (x: number, y: number, z: number, yaw = 0, s = 1, tilt = 0) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, tilt)), S.setScalar(s));

/** món dựng cao hay ép tường: hạ theo tường khi đứng giữa camera và người, nên phần sáng phải gộp luôn vào thân cho hạ cùng nhau */
const TALL: ReadonlySet<string> = new Set(['shoji', 'stalac_a', 'stalac_b', 'couplet', 'lamp_hy', 'torii', 'shimenawa', 'byobu', 'maple', 'door_beam']);
/** không đổ bóng: món nhỏ hay nằm bẹp thì bóng lọt trong bóng khuất dưới chân, tinh thể thì tự là đèn; vẽ bóng tốn bốn lượt (trăng và ba ngọn đuốc) */
const SMALL: ReadonlySet<string> = new Set(['candle', 'higanbana', 'tatami', 'crystal_a', 'crystal_b']);
/** dầm cửa, gốc ở tâm: xà đỏ son, mũ sơn đen, hai đầu bịt vàng; bề ngang vừa ô cửa như đà đá cũ */
const doorBeam = (): THREE.BufferGeometry => merge([box(3.9, 0.46, 0.8, 0xc8331e, 0.05), place(box(4.1, 0.2, 0.36, 0x1c1620, 0.05), 0, 0.33, 0), ...[-1, 1].map((s) => place(box(0.16, 0.52, 0.86, 0xd8a23a, 0.05), s * 1.6, 0, 0))]);
function litUp(body: THREE.BufferGeometry, shine: THREE.BufferGeometry | undefined): THREE.BufferGeometry {
  // lúc nào cũng qua `merge`: một lô không trộn được hình có chỉ mục với hình không có
  if (!shine) return merge([body]);
  const g = shine.clone(), c = g.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 2.3, c.getY(i) * 1.75, c.getZ(i) * 1.1);
  return merge([body, g]);
}
/** Một lô cho mọi món cùng vật liệu, tách theo đổ bóng hay không và có động đậy hay không: lô nào có một món nhúc nhích thì engine vẽ lại cả lô để đo chuyển động. */
class Lot {
  readonly mesh: THREE.BatchedMesh; private ids = new Map<string, number>();
  constructor(geos: [string, THREE.BufferGeometry][], n: number, mat: THREE.Material, shadow: boolean) {
    let v = 0, ix = 0;
    for (const [, g] of geos) { v += g.attributes.position.count; ix += g.index?.count ?? 0; }
    this.mesh = new THREE.BatchedMesh(n, v, Math.max(1, ix), mat);
    this.mesh.castShadow = shadow; this.mesh.receiveShadow = !(mat instanceof THREE.MeshBasicMaterial); this.mesh.sortObjects = false; this.mesh.frustumCulled = false;
    if (shadow) cullShadow(this.mesh);
    for (const [name, g] of geos) this.ids.set(name, this.mesh.addGeometry(g));
  }
  add(name: string, tint?: [number, number]): number {
    const id = this.mesh.addInstance(this.ids.get(name)!);
    this.mesh.setMatrixAt(id, M); this.mesh.setColorAt(id, tint ? C.setHex(tint[0]).multiplyScalar(tint[1]) : C.setRGB(1, 1, 1));
    return id;
  }
}

// ── Hình phẳng trên sàn: vòng báo khói (0), vành sẵn sàng hay đang hồi quanh chân lư (1), vết chân gà chỉ đường (2), khói (3) ──
const MAX = 96;
const FLAT_VERT = `attribute vec4 iA, iB; varying vec2 p; varying vec4 a; varying vec2 k; uniform float t;
void main(){ a = iA; k = iB.xy; p = position.xz * (iA.z + .3); float c = cos(iB.z), s = sin(iB.z); vec3 w = vec3(iA.x + p.x*c + p.y*s, iB.w, iA.y - p.x*s + p.y*c);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const NOISE = `float h(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 q){ return n2(q)*.55 + n2(q*2.1+7.)*.3 + n2(q*4.3+3.)*.15; }`;
const FLAT_FRAG = `uniform float t; varying vec2 p; varying vec4 a; varying vec2 k; ${NOISE}
void main(){
  float r = length(p), R = a.z, aa = fwidth(r) * 1.3 + .002; vec3 c; float o = 0.;
  if (a.w < .5) { // mép vẽ nằm đúng ở bán kính luật, phần đầy lan từ lư ra tới mép đúng lúc khói phun
    float in_ = smoothstep(aa, -aa, r - R), edge = smoothstep(aa, -aa, abs(r - R + .07) - .07), out_ = smoothstep(aa, -aa, abs(r - R - .06) - .06);
    float an = atan(p.x, p.y), dots = smoothstep(.16, .08, length(vec2(fract(an * 24. / 6.2832) - .5, (r - R + .42) * 1.6)));
    float front = smoothstep(.16, 0., abs(r - R * k.x)), full = smoothstep(aa, -aa, r - R * k.x);
    c = mix(vec3(.46, .13, .95), vec3(1., .86, 1.), max(edge, max(dots, front * .7)));
    o = max(in_ * (.16 + .24 * full + .45 * front * step(r, R)), max(edge * .95, dots * .8 * in_)); if (out_ > .01 && edge < .5) { c = mix(vec3(.05, .01, .1), c, edge); o = max(o, out_ * .6); }
  } else if (a.w < 1.5) { // k.x = 1 sẵn sàng; nhỏ hơn là phần đã hồi
    float an = fract(atan(p.x, -p.y) / 6.2832 + .5), line = smoothstep(aa, -aa, abs(r - R) - .055), on = step(.999, k.x), done = step(an, k.x);
    c = mix(mix(vec3(.16, .18, .26), vec3(.62, .66, .82), done), vec3(1., .62, .22), on); o = line * mix(.55, .8 + .2 * sin(t * 3.), on);
  } else if (a.w < 2.5) { // vết chân gà: ba ngón và một cựa
    vec2 q = p / R; float d = 1e3; for (int i = -1; i < 2; i++) { float an = float(i) * .62; vec2 e = vec2(sin(an), cos(an)); d = min(d, length(q - e * clamp(dot(q, e), 0., .85))); } d = min(d, length(q - vec2(0., -1.) * clamp(-q.y, 0., .35)));
    c = vec3(1., .84, .4); o = smoothstep(.17, .08, d) * (.45 + .5 * smoothstep(.55, 1., sin(t * 4. - k.x * .9)));
  } else { // khói: cuộn ra từ lư, mép tan đúng ở vòng luật
    float e = r / R, w = fbm(p * .9 + vec2(t * .35, -t * .22) + a.xy) , s = fbm(p * 1.9 - vec2(t * .5, t * .3) + w * 2.);
    float body = smoothstep(1.02, .72, e + (w - .5) * .22) * smoothstep(1.03, .98, e), lit = smoothstep(.35, .8, s);
    c = mix(vec3(.3, .12, .5), vec3(.86, .62, 1.), lit); o = body * (.28 + .5 * s) ;
  }
  o *= k.y; if (o < .004) discard; gl_FragColor = vec4(c, o);
  #include <colorspace_fragment>
}`;
class Flats {
  readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial; private geo = new THREE.InstancedBufferGeometry(); private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private n = 0;
  constructor() {
    const q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
    for (const x of [this.a, this.b]) x.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('iA', this.a).setAttribute('iB', this.b); this.geo.instanceCount = 0;
    // nhường chỗ cho vùng báo đòn: khói và vòng khói không bao giờ che nó
    this.mat = fadeOver(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time }, vertexShader: FLAT_VERT, fragmentShader: FLAT_FRAG }), 'w');
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  begin(): void { this.n = 0; }
  /** k: tiến độ hay số thứ tự, tuỳ loại */
  push(x: number, z: number, r: number, kind: 0 | 1 | 2 | 3, k: number, alpha: number, yaw = 0, y = 0.085): void {
    if (this.n >= MAX || alpha <= 0.004) return;
    this.a.setXYZW(this.n, x, z, r, kind); this.b.setXYZW(this.n++, k, alpha, yaw, y);
  }
  end(): void { this.geo.instanceCount = Math.max(1, this.n); if (!this.n) this.b.setXYZW(0, 0, 0, 0, -50); this.a.needsUpdate = this.b.needsUpdate = true; }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}
/** Dải sáng từ người hát tới người nghe: lượn như tơ, phần sáng chạy dần về phía người nghe, tới nơi là hát trọn. */
function ribbon(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const N = 20, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { pos.push(i / N, -1, 0, i / N, 1, 0); if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, fadeOver(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: U.time, a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, k: { value: 0 }, o: { value: 0 } },
    vertexShader: `uniform vec3 a, b; uniform float t; varying vec2 q; void main(){ float u = position.x, s = sin(u * 3.1416); q = vec2(u, position.y); vec3 d = normalize(b - a), w = mix(a, b, u); w.y += s * (.35 + .16 * sin(u * 9. - t * 5.));
      vec3 side = normalize(cross(d, normalize(cameraPosition - w))); w += side * (position.y * (.1 + .16 * s) + s * .18 * sin(u * 12. + t * 4.)); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `uniform float t, k, o; varying vec2 q; void main(){ float e = 1. - abs(q.y), on = smoothstep(.02, -.02, q.x - k), head = smoothstep(.1, 0., abs(q.x - k)); vec3 c = mix(vec3(.62, .74, 1.), vec3(1., .5, .86), on) + head * .6;
      gl_FragColor = vec4(c, o * smoothstep(0., .6, e) * (.3 + .5 * on + .5 * head) * (.75 + .25 * sin(q.x * 40. - t * 12.)));\n#include <colorspace_fragment>\n}`,
  }), 'w'));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 6;
  return m;
}

interface Pot { o: ObjDef; /** lúc đổi trạng thái, giờ đang vẽ */ since: number; lid: number; lit: number; curl: number; warm: number }
export class DenView {
  readonly root = new THREE.Group();
  /** lư vừa phun: main.ts nối sang hạt và tiếng */ onPuff: (x: number, z: number) => void = () => {};
  private pots = new Map<number, Pot>(); private solid: Lot; private small: Lot | null; /** nắp và khói của lư */ private loose: Lot; private tall: Lot; private lit: Lot; private baked: THREE.BufferGeometry[] = []; private flats = new Flats(); private beam = ribbon(); private flames: { id: number; x: number; y: number; z: number }[] = [];
  private song: { id: number; who: number; t: number; dur: number; end: number } | null = null;
  private trail: { x: number; z: number; yaw: number }[] = []; private gap = -1; private hintLevel = 0; private hintRoom = -1; private now = 0; private size: number;
  constructor(f: FloorData, den: Geos, pass: Geos) {
    this.size = f.size;
    const D = f.smoke!, doors = f.objs.filter((o) => o.kind === 'door'), beam = doorBeam(), geo = (n: string) => (n === 'door_beam' ? beam : den.get(n) ?? pass.get(n)), names = new Set<string>([...D.decor.map((d) => d.m), 'door_beam', 'shimenawa', 'censer', 'censer_lid', 'censer_smoke', 'burrow']);
    const own = f.objs.filter((o) => o.kind === 'censer' || o.kind === 'burrow'), body = [...names].flatMap((n): [string, THREE.BufferGeometry][] => { const g = geo(n); return g && !TALL.has(n) ? [[n, g]] : []; }), glow = [...names].flatMap((n): [string, THREE.BufferGeometry][] => { const g = geo(`${n}_glow`); return g && !TALL.has(n) ? [[n, g]] : []; });
    const high = [...names].filter((n) => TALL.has(n) && geo(n)).map((n): [string, THREE.BufferGeometry] => { const g = litUp(geo(n)!, geo(`${n}_glow`)); this.baked.push(g); return [n, g]; });
    const has = new Set(body.map(([n]) => n)), shines = new Set(glow.map(([n]) => n));
    const LOOSE = ['censer_lid', 'censer_smoke'], pick = (on: (n: string) => boolean) => body.filter(([n]) => on(n)), small = pick((n) => SMALL.has(n));
    this.solid = new Lot(pick((n) => !SMALL.has(n) && !LOOSE.includes(n)), D.decor.length + own.length, MAT.solid, true);
    this.small = small.length ? new Lot(small, D.decor.length, MAT.solid, false) : null; this.loose = new Lot(pick((n) => LOOSE.includes(n)), own.length * 2, MAT.solid, false);
    this.tall = new Lot(high, D.decor.filter((d) => TALL.has(d.m)).length + doors.length * 3, MAT.wall, true);
    this.lit = new Lot(glow, D.decor.length + own.length, new THREE.MeshBasicMaterial(), false);
    const put = (n: string, x: number, y: number, z: number, yaw: number, s: number): number => { at(x, y, z, yaw, s); if (TALL.has(n)) { this.tall.add(n); return -1; } if (has.has(n)) (SMALL.has(n) ? this.small! : this.solid).add(n); return shines.has(n) ? this.lit.add(n, LIT[n] ?? [0xffb050, 1.6]) : -1; };
    for (const d of D.decor) { const id = put(d.m, d.x, d.y ?? 0, d.z, d.r * RAD, d.s ?? 1); if (d.m === 'kitsunebi') this.flames.push({ id, x: d.x, y: d.y ?? 0, z: d.z }); }
    // khung cửa của hang: dầm sơn và dây thừng thiêng ở cả hai mặt, thay đà đá của hầm mộ. Song sắt báo khoá hay mở vẫn do stage-objs.ts
    for (const o of doors) { const yaw = o.r * RAD; put('door_beam', o.x, 3.78, o.z, yaw, 1); for (const s of [-1, 1]) put('shimenawa', o.x + Math.sin(yaw) * s * 0.5, 3.95, o.z + Math.cos(yaw) * s * 0.5, yaw, 0.74); }
    for (const o of own) {
      if (o.kind === 'burrow') { for (const lot of [this.solid, this.lit]) { at(o.x, 0, o.z); M.scale(MOUND); lot.add('burrow', lot === this.lit ? LIT.burrow : undefined); } continue; }
      const lit = put('censer', o.x, 0, o.z, 0, 1), lid = this.loose.add('censer_lid'), curl = this.loose.add('censer_smoke');
      this.pots.set(o.id, { o: { ...o }, since: -99, lid, lit, curl, warm: 1 });
    }
    for (const r of f.rooms) if (r.puzzle?.kind === 'burrow') {
      const z = r.puzzle, [pot, hole, plate] = [z.censer, z.burrow, z.plate].map((id) => f.objs.find((o) => o.id === id)!), far = Math.sign(plate.z - hole.z), way: V2[] = [pot, { x: hole.x, z: hole.z - far * 2.2 }, { x: hole.x, z: hole.z + far * 2.2 }, plate];
      this.gap = hole.id; this.hintRoom = r.id;
      for (let i = 1; i < way.length; i++) { const a = way[i - 1], b = way[i], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.round(l / 0.75), yaw = Math.atan2(b.x - a.x, b.z - a.z); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, s = (k % 2 ? 1 : -1) * 0.16; if (i !== 2 || u < 0.18 || u > 0.82) this.trail.push({ x: a.x + (b.x - a.x) * u + Math.cos(yaw) * s, z: a.z + (b.z - a.z) * u - Math.sin(yaw) * s, yaw }); } }
    }
    if (this.small) this.root.add(this.small.mesh);
    this.root.add(this.solid.mesh, this.loose.mesh, this.tall.mesh, this.lit.mesh, this.flats.mesh, this.beam);
  }
  setObj(id: number, st: number, v: number, snap: boolean): void {
    if (id === this.gap) { this.hintLevel = v; return; }
    const p = this.pots.get(id);
    if (!p) return;
    if (p.o.st !== st) { p.since = this.now; if (st === 4 && !snap) this.onPuff(p.o.x, p.o.z); }
    p.o.st = st; p.o.v = v;
  }
  event(e: GameEvent): void {
    if (e.k !== 'fox' || e.what !== 'song') return;
    if (e.dur) this.song = { id: e.id, who: e.n ?? 0, t: e.t, dur: e.dur, end: Infinity };
    else if (this.song?.id === e.id) this.song.end = Math.min(this.song.end, this.now);
  }
  /** người đang bị hát vào và phần đã hát, null = không ai */ get singing(): { id: number; who: number; k: number } | null { const q = this.song; return q && q.end === Infinity ? { id: q.id, who: q.who, k: Math.min(1, (this.now - q.t) / q.dur) } : null; }
  clear(): void { this.song = null; this.beam.visible = false; }

  /** now: giờ server đang vẽ, cùng giờ với vùng báo đòn. room: phòng đang đánh. end: đầu dải (người hát) và cuối dải (người nghe) */
  update(dt: number, now: number, room: number | null, end: (id: number, foe: boolean, out: THREE.Vector3) => boolean): void {
    this.now = now;
    const F = this.flats, t = U.time.value;
    F.begin();
    for (const p of this.pots.values()) {
      const { x, z, st, v } = p.o, ready = st === 0, warn = st === 1, age = now - p.since;
      // sắp phun: lư rung, nắp nảy, than rực lên
      const k = warn ? Math.min(1, Math.max(0, 1 - (v - now) / SMOKE.delay)) : 0, jig = warn ? 0.03 + k * 0.05 : 0, jump = st === 4 ? Math.max(0, 1 - age / 0.35) : 0;
      p.warm += ((ready || warn || st === 4 ? 1 : 0) - p.warm) * Math.min(1, dt * 7);
      at(x + Math.sin(t * 61) * jig * 0.6, 0, z + Math.cos(t * 53) * jig * 0.6, 0, 1); this.lit.mesh.setMatrixAt(p.lit, M); this.lit.mesh.setVisibleAt(p.lit, p.warm > 0.04);
      this.lit.mesh.setColorAt(p.lit, C.setHex(0xff7a30).lerp(new THREE.Color(0xd080ff), k).multiplyScalar((1.5 + 0.4 * Math.sin(t * 3 + x)) * p.warm + k * 2));
      at(x, LID.shut + (LID.open - LID.shut) * p.warm + Math.abs(Math.sin(t * 38)) * jig + Math.sin(jump * Math.PI) * 0.7, z, warn ? Math.sin(t * 29) * 0.1 : 0, 1, LID.tilt * p.warm); this.loose.mesh.setMatrixAt(p.lid, M);
      at(x, 1.55 + 0.06 * Math.sin(t * 2 + z), z, t * 0.5 + x, ready ? 1 : 0.001); this.loose.mesh.setMatrixAt(p.curl, M); this.loose.mesh.setVisibleAt(p.curl, ready);
      if (warn) F.push(x, z, SMOKE.r, 0, k, 1);
      else if (st !== 4) F.push(x, z, 0.95, 1, ready ? 1 : Math.min(0.99, potReady(v, now, this.size)), 0.9);
      // khói: bung ra trong 0,2 giây, còn hoá gà được thì còn đặc và còn viền, rồi tan trong nửa giây
      const fade = st === 4 ? 1 : st === 3 ? Math.max(0, 1 - age / 0.5) : 0;
      if (fade > 0) {
        const grow = st === 4 ? Math.min(1, age / 0.18) : 1, r = SMOKE.r * (0.35 + 0.65 * (1 - (1 - grow) ** 3));
        for (let i = 0; i < 4; i++) F.push(x, z, r * (1 - i * 0.09), 3, 0, fade * (0.95 - i * 0.16), i * 1.3, 0.1 + i * 0.28 * (0.5 + grow * 0.5));
        if (st === 4) F.push(x, z, SMOKE.r, 0, 1, 0.75);
      }
    }
    if (this.hintLevel > 0 && room === this.hintRoom) this.trail.forEach((q, i) => { if (this.hintLevel > 1 || i % 2 === 0) F.push(q.x, q.z, 0.3, 2, i, 1, q.yaw); });
    F.end();
    // lửa cáo lơ lửng; lửa vẽ bằng ánh sáng nên bay lên xuống không cần bóng
    for (const q of this.flames) if (q.id >= 0) { at(q.x + Math.sin(t * 0.7 + q.z) * 0.18, q.y + Math.sin(t * 1.3 + q.x) * 0.16, q.z, t * 0.6 + q.x, 1 + 0.1 * Math.sin(t * 7 + q.x)); this.lit.mesh.setMatrixAt(q.id, M); }
    const q = this.song, u = this.beam.material.uniforms;
    if (q) {
      const gone = q.end < Infinity ? (now - q.end) / 0.25 : now - q.t > q.dur + 1 ? 1 : 0, ok = gone < 1 && end(q.id, true, u.a.value) && end(q.who, false, u.b.value);
      if (!ok) { this.song = null; this.beam.visible = false; } else { this.beam.visible = true; u.k.value = Math.min(1, (now - q.t) / q.dur); u.o.value = Math.min(1, (now - q.t) / 0.25) * (1 - Math.max(0, gone)); }
    }
  }
  dispose(): void { for (const g of this.baked) g.dispose(); this.solid.mesh.dispose(); this.small?.mesh.dispose(); this.loose.mesh.dispose(); this.tall.mesh.dispose(); this.lit.mesh.dispose(); (this.lit.mesh.material as THREE.Material).dispose(); this.flats.dispose(); this.beam.geometry.dispose(); this.beam.material.dispose(); this.root.removeFromParent(); }
}
export type { DenProp };
