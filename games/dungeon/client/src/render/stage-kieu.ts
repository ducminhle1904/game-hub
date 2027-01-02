// Đèo Rước Dâu phía hình: kiệu đi trên đường mòn, vầng kiệu nói nó đang đi, bị giữ hay lùi, dây của Kẻ Cướp Dâu, đá lăn, ba mâm đá xoay, cọc chỉ đường ở ngã rẽ, miệng hang.
// Chỗ của kiệu do kieu-track.ts tính theo giờ server; file này chỉ vẽ. Vách núi, torii, đèn đá đi chung lô với vỏ rừng (`lendPass`).
import * as THREE from 'three';
import { damp, rng } from '@hub/core/math.ts';
import { blob, cyl, merge, place } from '@hub/core/render/geometry.ts';
import type { Drift } from '@hub/core/render/motion.ts';
import { KIEU } from '../../../shared/config.ts';
import { hintOf, linkOf, notchOf, rolled, routeOf, spotAt } from '../../../shared/kieu.ts';
import type { Track, TurnDef } from '../../../shared/kieu.ts';
import { EF, ENEMY_KINDS } from '../../../shared/types.ts';
import type { Fate, FloorData, GameEvent, PassProp, SnapEnemy, V2 } from '../../../shared/types.ts';
import { KieuTrack } from '../kieu-track.ts';
import { U } from './cutaway.ts';
import { lend, lendCrag, lendCrown, lendTall } from './forest-shapes.ts';
import { Litter } from './litter.ts';
import { glow, MAT, surface } from './materials.ts';
import { gifts, ink, litPart, STRIP, strip } from './stage-ball.ts';
import { fadeOver } from './tele.ts';

type Geos = Map<string, THREE.BufferGeometry>;
export type Mood = 'wait' | 'go' | 'stop' | 'back';
const TALL: PassProp[] = ['tea_stall', 'wayside', 'torii', 'torii_small', 'toro', 'fox_statue'];
/** Kéo màu từng mặt về gần màu chung, rồi đổi màu chung sang `to`. */
function calm(src: THREE.BufferGeometry, keep: number, to: THREE.Color): THREE.BufferGeometry {
  const g = src.clone(), c = g.attributes.color, m = [0, 0, 0], k = [1, 1, 1];
  for (let i = 0; i < c.count; i++) for (let j = 0; j < 3; j++) m[j] += c.getComponent(i, j) / c.count;
  to.toArray().forEach((v, j) => { k[j] = v / m[j]; });
  for (let i = 0; i < c.count; i++) for (let j = 0; j < 3; j++) c.setComponent(i, j, (m[j] + (c.getComponent(i, j) - m[j]) * keep) * k[j]);
  return g;
}
/** Cho lô vỏ rừng mượn hình của đèo: cây rìa là thông và phong, đồ bày ở `f.kieu.decor`. */
export function lendPass(pass: Geos): void {
  for (const n of TALL) lendTall(`pass_${n}`, merge([pass.get(n)!, ...(litPart(pass, n) ?? [])]));
  for (const n of ['cliff_a', 'cliff_b']) lendCrag(`pass_${n}`, pass.get(n)!, new THREE.Color(0x5e6460));
  lendTall('pass_maple', pass.get('maple')!, false, true);
  lend('pass_ledge', pass.get('ledge')!); lend('pass_shimenawa', pass.get('shimenawa')!);
  for (const [n, x, y, z] of [['pine', -0.18, 4.1, 0], ['maple', -0.05, 3.9, -0.11]] as const) { lendTall(n, pass.get(n)!, false, true); lendCrown(`${n}_top`, pass.get(`${n}_top`)!, x, y, z); }
}

// ── Vầng kiệu ──
const MOODS: Mood[] = ['wait', 'go', 'stop', 'back'];
/** Mỗi trạng thái khác cả màu lẫn hoa văn: chờ là chấm trắng, đi là mũi tên xanh chạy tới, bị giữ là vòng đứt có sọc chéo đỏ hồng, lùi là hai vòng có mũi tên chạy ngược. Ánh ấm bên ngoài là vùng đèn kiệu đang che chở. */
const AURA = () => fadeOver(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: U.time, a: { value: 0 }, b: { value: 0 }, k: { value: 1 }, ward: { value: 4 }, roar: { value: 9 } },
  vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `
uniform float t, a, b, k, ward, roar; varying vec2 p;
const float R = ${KIEU.near.toFixed(1)};
vec4 look(float m){
  float r = length(p), an = atan(p.x, p.y), ring = smoothstep(.15, .07, abs(r - R)), band = smoothstep(2.5, 2.9, r) * smoothstep(R, R - .2, r);
  if (m < .5) { float s = 6.2832 / 20., d = length(vec2((fract(an / s + t * .03) - .5) * s * R, r - R)); return vec4(.85, .92, 1., smoothstep(.2, .12, d) * (.6 + .25 * sin(t * 2.5))); }
  if (m < 1.5) return vec4(.42, 1., .66, max(ring * .95, band * bars(.6, (p.y + abs(p.x) * .6) * .8 - t * 1.1) * .42));
  if (m < 2.5) { float u = fract(an * 14. / 6.2832), dash = smoothstep(.27, .33, u) * smoothstep(1., .94, u), h = max(bars(.78, (p.x + p.y) * .8), bars(.78, (p.x - p.y) * .8)); return vec4(1., .22, .5, max(ring * dash, band * h * .5) * (.85 + .15 * sin(t * 5.))); }
  return vec4(1., .3, .78, max(max(ring, smoothstep(.1, .05, abs(r - R - .4))), band * bars(.5, (abs(p.x) * .6 - p.y) * .5 - t * .9) * .75));
}
void main(){
  vec4 x = look(a), y = look(b); x.a *= 1. - k; y.a *= k;
  float r = length(p), w = smoothstep(ward, ward - 2.5, r) * .11 + smoothstep(.12, .03, abs(r - ward)) * .3 * step(R + .6, ward);
  float al = max(x.a, y.a); vec3 c = mix(vec3(1., .72, .38), (x.rgb * x.a + y.rgb * y.a) / max(.001, x.a + y.a), smoothstep(0., .1, al));
  float g = smoothstep(1.1, 0., abs(r - roar * 15.)) * smoothstep(.9, .2, roar);
  gl_FragColor = vec4(mix(c, vec3(1., .78, .3), g) * (1. + al * .35), max(max(al, w), g * .8));
}`,
}), '(modelMatrix * vec4(position, 1.)).xyz');
/** vòng của vầng đi theo kiệu, không thì kiệu chạy là nó nhoè; phần còn lại của tấm vẫn là sàn */
const AURA_GO: Drift = {
  vertex: 'uniform mat4 uWas; varying vec2 p; void main(){ p = position.xz; vec4 w = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * w; vNow = uEye * w; vOld = uEyeWas * (uWas * vec4(position, 1.)); }',
  on: `varying vec2 p; bool on(){ return abs(length(p) - ${KIEU.near.toFixed(1)} - .15) < .4; }`,
};

// ── Đường mòn ──
const ROAD = surface({ vertexColors: true, roughness: 0.95, transparent: true, depthWrite: false });
/** Đất nện dọc mọi tuyến, mép nham nhở mờ dần vào cỏ: nhìn là biết kiệu sẽ đi đâu, kể cả hai nhánh của ngã rẽ và hai khúc đường cụt. Một lưới ô, độ đậm theo khoảng cách tới tuyến gần nhất, nên chỗ các tuyến gặp nhau không có mối nối. */
function road(f: FloorData): THREE.BufferGeometry {
  const CELL = 0.45, WIDE = 2.7, near = new Map<string, number>(), R = Math.ceil(WIDE / CELL), K = f.kieu!;
  K.legs.forEach((l, n) => l.routes.forEach((_, i) => {
    const t = routeOf(f, n, i);
    for (let d = 0; d <= t.len; d += 0.3) {
      const a = spotAt(t, d), cx = Math.round(a.x / CELL), cz = Math.round(a.z / CELL);
      for (let x = cx - R; x <= cx + R; x++) for (let z = cz - R; z <= cz + R; z++) { const k = `${x},${z}`, off = Math.hypot(x * CELL - a.x, z * CELL - a.z); if (off < (near.get(k) ?? WIDE)) near.set(k, off); }
    }
  }));
  const pos: number[] = [], col: number[] = [], nor: number[] = [], ix: number[] = [], id = new Map<string, number>(), base = new THREE.Color(0x8c8276), c = new THREE.Color();
  for (const [k, off] of near) {
    const [x, z] = k.split(',').map((q) => +q * CELL), h = Math.sin(x * 0.83 + z * 0.67) * 0.5 + 0.5, e = off / (1 + (Math.sin(x * 1.9 - z * 1.3) + Math.sin(z * 2.3 + x * 0.7)) * 0.09), v = Math.min(1, Math.max(0, (2.3 - e) / 1.5));
    id.set(k, pos.length / 3); pos.push(x, 0.035, z); nor.push(0, 1, 0); c.copy(base).multiplyScalar(0.86 + h * 0.24); col.push(c.r, c.g, c.b, v * v * (3 - 2 * v) * 0.8);
  }
  for (const k of near.keys()) {
    const [x, z] = k.split(',').map(Number), q = [id.get(k), id.get(`${x},${z + 1}`), id.get(`${x + 1},${z}`), id.get(`${x + 1},${z + 1}`)];
    if (q.every((i) => i !== undefined)) ix.push(q[0]!, q[1]!, q[2]!, q[2]!, q[1]!, q[3]!);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix);
  return g;
}
/** khúc tuyến từ mét `a` tới mét `b`, điểm thưa vừa đủ */
const cut = (t: Track, a: number, b: number): V2[] => { const n = Math.max(1, Math.ceil((b - a) / 0.5)); return Array.from({ length: n + 1 }, (_, i) => { const s = spotAt(t, a + ((b - a) * i) / n); return { x: s.x, z: s.z }; }); };
const ARROWS = 'float d = bars(.45, (q.y + abs(q.x) * .25) * .7 - t * 1.3); gl_FragColor = vec4(c, k * smoothstep(1., .7, abs(q.x)) * (.22 + .55 * d));';

// ── Cửa đá ──
const DOOR = { w: 6.6, h: 4.5 };
function slab(): THREE.BufferGeometry {
  const r = () => 0.5, box = (w: number, h: number, d: number, hex: number, x = 0, y = 0, z = 0) => place(cyl(0.7071, 0.7071, 1, 4, hex, 0.05).rotateY(Math.PI / 4), x, y, z, 0, [w, h, d]);
  return merge([box(DOOR.w, DOOR.h, 0.5, 0x6c7486, 0, DOOR.h / 2), box(DOOR.w, 0.34, 0.66, 0xb8862c, 0, 0.5), box(DOOR.w, 0.34, 0.66, 0xb8862c, 0, 3.4), box(0.16, DOOR.h, 0.6, 0x3c4254, 0, DOOR.h / 2),
    place(blob(0.62, 1, 0xa83228, r, 0), 0, 1.95, 0.24, 0, [1, 1, 0.3]), ...[-1, 1].map((s) => place(cyl(0.02, 0.26, 0.5, 4, 0xa83228), s * 0.42, 2.6, 0.24, 0, [1, 1, 0.5]))]);
}

/** Đá và bụi bám trên nóc miệng hang, dò mặt nóc bằng tia: camera ở lối vào nhìn thẳng xuống đó, để trơ thì là một tấm phẳng lớn. `head` là hình cái đầu cáo, `k` cỡ vẽ của nó. */
function crag(head: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  const rand = rng(77), ray = new THREE.Raycaster(), mesh = new THREE.Mesh(head, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), out: THREE.BufferGeometry[] = [], down = new THREE.Vector3(0, -1, 0);
  for (let x = -5.4; x <= 5.4; x += 0.95) for (let z = -3.6; z <= -0.5; z += 0.95) {
    const px = x + (rand() - 0.5) * 0.7, pz = z + (rand() - 0.5) * 0.7; ray.set(new THREE.Vector3(px / k, 20, pz / k), down);
    const hit = ray.intersectObject(mesh)[0]; if (!hit || hit.face!.normal.y < 0.35 && hit.face!.normal.y > -0.35) continue;
    const green = rand() < 0.6, r = green ? 0.45 + rand() * 0.35 : 0.4 + rand() * 0.5;
    out.push(place(blob(r, green ? 1 : 0, green ? [0x2a4f50, 0x335a55, 0x24464a][out.length % 3] : [0x6e7080, 0x626476][out.length % 2], rand, 0.3), px, hit.point.y * k + r * 0.15, pz, rand() * 6, [1.15, 0.7, 1.15]));
  }
  mesh.material.dispose(); return merge(out);
}
interface Turn { t: TurnDef['turns'][number]; disc: THREE.Mesh; ghost: THREE.Mesh; st: number; v: number; to: number; ring: THREE.Mesh }
interface Rock { mesh: THREE.Mesh; id: number; x: number; z: number; yaw: number; /** giây bắt đầu nhô lên, gồng bao lâu */ t0: number; dur: number; /** đã lăn: giờ server lúc rời tay, dài bao nhiêu */ t: number; len: number; puff: number }
const ROPES = 6, SEG = 10, UP = new THREE.Vector3(0, 1, 0);
const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), OFF = new THREE.Matrix4().makeScale(0, 0, 0);

export class KieuView {
  readonly root = new THREE.Group(); readonly track: KieuTrack;
  mood: Mood = 'wait';
  /** bụi và đá vụn: main.ts nối sang fx và tiếng */ onDust: (x: number, z: number, k: number) => void = () => {}; onBreak: (x: number, z: number) => void = () => {};
  private litter: Litter; private gift: THREE.Mesh; private aura: THREE.Mesh; private glowAt = 1; private fade = 1; private open = 0; private burst = 9; private tilt = 0; private shake = 0; private puff = 0;
  private ropes: THREE.InstancedMesh; private knots: THREE.InstancedMesh; private throws = new Map<number, { t: number; dur: number }>();
  private rocks: Rock[] = []; private stone: THREE.BufferGeometry; private kinds = new Map<number, string>();
  private turns: Turn[] = []; private link: THREE.Mesh; private linked = ''; private sign: { body: THREE.Group; v: number; st: number; paths: THREE.Mesh[] } | null = null;
  private cave: { root: THREE.Group; /** 0..1 miệng hang đã hiện mấy phần */ rise: number; slab: THREE.Mesh; eyes: THREE.Mesh; bar: THREE.Mesh; veil: THREE.Mesh; to: number; k: number; st: number };
  private own: { dispose(): void }[] = []; private f: FloorData; private fate: Fate | undefined;

  constructor(f: FloorData, pass: Geos, fate: Fate | undefined) {
    this.f = f; this.fate = fate; this.track = new KieuTrack(f);
    const K = f.kieu!, add = (g: THREE.BufferGeometry | undefined, mat: THREE.Material, to: THREE.Object3D = this.root, cast = true) => { const m = new THREE.Mesh(g ?? new THREE.BufferGeometry(), mat); m.castShadow = m.receiveShadow = cast; to.add(m); return m; };
    const keep = <T extends { dispose(): void }>(o: T): T => { this.own.push(o); return o; };
    const way = add(keep(road(f)), ROAD); way.castShadow = false; way.renderOrder = 1; way.name = 'đường kiệu';
    this.litter = new Litter(pass); this.root.add(this.litter.root); this.litter.root.name = 'kiệu';
    this.gift = add(keep(gifts()), MAT.solid, this.litter.root); this.gift.position.set(0, 0.34, 0.25); /* sàn kiệu */ this.gift.scale.setScalar(0.62); this.gift.visible = !fate;
    const mat = keep(AURA()); this.aura = add(keep(new THREE.PlaneGeometry(28, 28).rotateX(-Math.PI / 2)), mat, this.root, false); this.aura.renderOrder = 2; this.aura.name = 'vầng kiệu'; this.aura.userData.drift = AURA_GO;
    this.ropes = new THREE.InstancedMesh(keep(cyl(0.055, 0.055, 1, 5, 0xe8d6b4)), MAT.solid, ROPES * SEG); this.knots = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(0.19, 1)), glow(0xff3060, 1.7), ROPES);
    for (const m of [this.ropes, this.knots]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < m.count; i++) m.setMatrixAt(i, OFF); this.root.add(m); keep(m); }
    this.ropes.castShadow = true;
    // model tô xanh đậm, chìm trên nền đêm; đá lăn là thứ phải né nên sáng và ấm hẳn lên
    this.stone = keep(calm(pass.get('boulder')!, 0.5, new THREE.Color(0xd8c4a8)));
    // mồi shader của đá lăn: vật liệu này chỉ đá mới dùng
    add(this.stone, STONE).visible = false;

    // ba mâm đá
    const puzzle = f.rooms.find((r) => r.puzzle?.kind === 'turntable')?.puzzle as TurnDef, lit = glow(0x8fe0ff, 1.35), gold = glow(0xffc850, 1.6);
    for (const t of puzzle.turns) {
      const o = f.objs[t.obj], name = t.stub ? 'turn_curve' : 'turn_straight', base = add(pass.get('turn_base'), MAT.solid), disc = add(pass.get(name), MAT.solid, base), ring = add(keep(new THREE.TorusGeometry(2.3, 0.07, 5, 40).rotateX(Math.PI / 2)), gold, base, false);
      add(pass.get(`${name}_glow`), lit, disc, false); const ghost = add(pass.get(`${name}_glow`), gold, base, false);
      base.position.set(o.x, 0, o.z); ring.position.y = 0.34; ghost.position.y = 0.1; ghost.rotation.y = this.turnYaw(t, t.right[0]); ghost.visible = ring.visible = false;
      const to = this.turnYaw(t, notchOf(o.v)); disc.rotation.y = to; this.turns.push({ t, disc, ghost, ring, st: o.st, v: o.v, to });
      if (!t.stub) continue;
      // cuối khúc cụt: vạch chắn đỏ nằm ngang đường
      const dead = routeOf(f, puzzle.leg, t.stub), e = spotAt(dead, dead.len), c = Math.cos(e.yaw) * 1.5, s = Math.sin(e.yaw) * 1.5, bar = add(keep(strip([{ x: e.x - c, z: e.z + s }, { x: e.x + c, z: e.z - s }], 0.22)), keep(STRIP('gl_FragColor = vec4(c, .85 * bars(.5, q.y * 1.6 + q.x * .3));')), this.root, false);
      (bar.material as THREE.ShaderMaterial).uniforms.c.value.setHex(0xff3a4a); bar.renderOrder = 3;
    }
    this.link = add(undefined, keep(STRIP(ARROWS)), this.root, false); this.link.renderOrder = 3; this.link.visible = false;

    // cọc chỉ đường
    const at = f.objs[K.fork.turn], body = new THREE.Group(); body.position.set(at.x, 0, at.z); body.scale.setScalar(1.35); this.root.add(body);
    add(pass.get('marker'), MAT.solid, body); add(pass.get('marker_glow'), glow(0xffd070, 1.6), body, false);
    const paths = [0, 1].map((i) => { const m = add(keep(strip(cut(routeOf(f, K.fork.leg, i), K.fork.at + 1, K.fork.at + 15), 0.75)), keep(STRIP(ARROWS)), this.root, false); m.renderOrder = 3; m.visible = false; (m.material as THREE.ShaderMaterial).uniforms.c.value.setHex(0xffd070); return m; });
    this.sign = { body, v: at.v, st: at.st, paths }; body.rotation.y = this.signYaw(at.v);

    // miệng hang: cửa đá kéo lên khuất sau hàm trên, vạch sáng ở ngưỡng cửa đầy dần theo số phần đã mở
    const o = f.objs[K.gate.stairs], face = (o.r * Math.PI) / 180, cave = new THREE.Group(), deep = 2.7; cave.position.set(o.x - Math.sin(face) * deep, 0, o.z - Math.cos(face) * deep); cave.rotation.y = face; this.root.add(cave);
    const head = add(pass.get('cave_mouth'), MAT.solid, cave), eyes = add(pass.get('cave_mouth_glow'), glow(0xffb050, 2), cave, false); for (const m of [head, eyes]) m.scale.setScalar(1.3); head.name = 'miệng hang'; add(keep(crag(pass.get('cave_mouth')!, 1.3)), MAT.solid, cave);
    const wing = add(keep(slab()), MAT.solid, cave); wing.position.z = 0.4;
    const bar = add(keep(new THREE.BoxGeometry(5.6, 0.1, 0.3)), glow(0x7dffb8, 1.5), cave, false); bar.position.set(0, 0.06, 3.9); bar.visible = false;
    const veil = add(keep(new THREE.PlaneGeometry(5.6, 3.6).translate(0, 1.8, 0)), glow(0xffc070, 1.1), cave, false); veil.position.z = -2.2; veil.visible = false;
    this.cave = { root: cave, rise: 0, slab: wing, eyes, bar, veil, to: 0, k: 0, st: 0 };
    this.place(0);
  }
  /** mâm cong ở nấc v nối cạnh v với v + 1, model ở góc 0 nối -X với -Z; mâm thẳng ở góc 0 nối -X với +X */
  private turnYaw(t: Turn['t'], v: number): number { return ((v + (t.stub ? 1 : 0)) * Math.PI) / 2; }
  /** mũi tên của cọc nằm dọc +X, quay về đầu nhánh đang chọn */
  private signYaw(v: number): number { const K = this.f.kieu!, o = this.f.objs[K.fork.turn], a = spotAt(routeOf(this.f, K.fork.leg, v), K.fork.at + 11); return Math.atan2(a.x - o.x, a.z - o.z) - Math.PI / 2; }

  // ── Tin của server ──
  push(now: number, s: readonly [number, number] | undefined): void { if (s) this.track.push(now, s[0], s[1]); }
  setObj(id: number, st: number, v: number, snap: boolean): void {
    const K = this.f.kieu!;
    if (id === K.kieu) return this.track.set(st, v, snap);
    if (id === K.gate.stairs) { this.cave.to = st === 1 ? 1 : v / 100; this.cave.st = st; if (snap) this.cave.k = this.cave.to; return; }
    if (id === K.fork.turn) { if (this.sign!.v !== v && !snap) this.onDust(this.sign!.body.position.x, this.sign!.body.position.z, 0.4); this.sign!.v = v; this.sign!.st = st; if (snap) this.sign!.body.rotation.y = this.signYaw(v); return; }
    const q = this.turns.find((o) => o.t.obj === id); if (!q) return;
    const more = (notchOf(v) - notchOf(q.v) + 4) & 3;
    q.to += (more * Math.PI) / 2; q.v = v; q.st = st;
    if (snap) q.disc.rotation.y = q.to;
  }
  event(e: GameEvent, now: number): void {
    if (e.k === 'wipe') { this.clear(); return; }
    if (e.k === 'eatk') {
      const kind = this.kinds.get(e.id);
      if (kind === 'snatcher') { if (e.n === 1 && e.dur) this.throws.set(e.id, { t: now, dur: e.dur }); else this.throws.delete(e.id); }
      if (kind === 'roller') { if (e.dur) this.rock(e.id, now, e.dur); else this.drop(e.id); }
      return;
    }
    if (e.k === 'hit' && e.kill) { this.throws.delete(e.id); this.drop(e.id); return; }
    if (e.k !== 'kieu') return;
    if (e.what === 'rock') { const r = this.rocks.find((q) => q.id === e.obj && q.t < 0) ?? this.rock(e.obj, now - 1, 1); Object.assign(r, { x: e.x, z: e.z, yaw: e.yaw, t: e.t, len: e.len }); return; }
    if (e.what === 'roar') { this.burst = 0; (this.aura.material as THREE.ShaderMaterial).uniforms.roar.value = 0; return; }
    const m = e.what === 'end' ? 'wait' : e.what; if (m === 'mark' || m === 'turn') return;
    this.feel(m);
  }
  private feel(m: Mood): void {
    if (m === this.mood) return;
    const u = (this.aura.material as THREE.ShaderMaterial).uniforms; u.a.value = MOODS.indexOf(this.mood); u.b.value = MOODS.indexOf(m); this.fade = 0;
    if (m === 'stop' || m === 'back') this.shake = 1;
    this.mood = m;
  }
  private rock(id: number, t0: number, dur: number): Rock {
    const mesh = new THREE.Mesh(this.stone, STONE); mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; this.root.add(mesh);
    const r: Rock = { mesh, id, x: 0, z: 0, yaw: 0, t0, dur, t: -1, len: 0, puff: 0 }; this.rocks.push(r); return r;
  }
  /** đang nhấc đá thì bị ngắt hay bị hạ: đá rơi vỡ tại chỗ; đã lăn thì nó tự lăn hết đường */
  private drop(id: number): void { for (const r of this.rocks) if (r.id === id && r.t < 0) { if (r.mesh.visible) this.onBreak(r.mesh.position.x, r.mesh.position.z); r.len = -1; } }
  /** cả nhóm gục: đá, dây bỏ hết; kiệu về đầu phòng do `setObj` và mốc mới lo */
  clear(): void { for (const r of this.rocks) r.mesh.removeFromParent(); this.rocks.length = 0; this.throws.clear(); this.track.set(this.track.leg, this.track.route, true); }

  /** chỗ kiệu đang vẽ */ get at(): V2 { return this.track; }
  /** nhánh đang chọn ở ngã rẽ khi còn đổi được, null = chưa tới hay đã chốt */
  get fork(): number | null { return this.track.leg === this.f.kieu!.fork.leg && this.sign!.st === 0 ? this.sign!.v : null; }
  /** cửa đá đã mở mấy phần, null = chưa tới trước cửa */
  get gate(): number | null { const g = this.f.kieu!.gate; return this.track.leg === g.leg && this.track.dist > g.at - 0.3 && this.cave.to < 1 ? this.cave.to : null; }

  /** `now`: giờ vẽ vùng báo (đá lăn đi cùng nó); `t`: giờ server, chỗ của kiệu theo giờ này */
  update(dt: number, now: number, t: number, foes: readonly SnapEnemy[]): void {
    this.track.update(t, dt); this.place(dt);
    this.kinds.clear(); for (const e of foes) this.kinds.set(e[0], ENEMY_KINDS[e[1]]);
    this.pull(now, t, foes); this.roll(dt, now, foes); this.table(dt, t); this.mouth(dt, t);
  }
  private place(dt: number): void {
    const k = this.track, t = U.time.value, v = Math.abs(k.v), g = this.litter.root, moving = Math.min(1, v / 1.2);
    this.burst += dt; this.shake = Math.max(0, this.shake - dt * 2.2); this.fade = Math.min(1, this.fade + dt * 5);
    // là là trên mặt đường, nhún theo nhịp bước lúc đi; bị giật thì nghiêng rồi lắc tắt dần
    this.tilt += ((this.mood === 'back' || (this.mood === 'stop' && k.v < 0) ? -0.06 : 0.02 * moving) - this.tilt) * damp(4, dt);
    g.position.set(k.x, 0.35 + Math.sin(t * 1.9) * 0.035 + Math.abs(Math.sin(t * 4.2)) * 0.05 * moving, k.z);
    g.rotation.set(this.tilt + Math.sin(t * 26) * 0.02 * this.shake, k.yaw, Math.sin(t * 2.1) * 0.014 * moving + Math.sin(t * 22) * 0.035 * this.shake, 'YXZ');
    // rèm hé cho thấy lễ vật khi không có cọp; cọp gầm thì rèm bật tung rồi khép lại
    const pop = this.burst < 1.1 ? Math.sin(Math.min(1, this.burst / 0.18) * 1.57) * (1 - Math.max(0, (this.burst - 0.5) / 0.6)) : 0;
    this.open += ((this.fate ? 0 : 0.75) - this.open) * Math.min(1, dt * 4);
    this.litter.pose(t, Math.max(this.open, pop), this.fate === 'saved', Math.sin(t * 1.9) * (0.015 + 0.03 * moving) + this.shake * Math.sin(t * 19) * 0.08);
    for (const c of this.litter.curtains) c.rotation.x = -pop * 0.9;
    const lit = this.mood === 'stop' || this.mood === 'back' ? HELD : this.mood === 'go' ? GO : REST; if (this.litter.lamps.material !== lit) this.litter.lamps.material = lit;
    const u = (this.aura.material as THREE.ShaderMaterial).uniforms, ward = this.mood === 'go' ? KIEU.ward.r : KIEU.near;
    this.glowAt += (ward - this.glowAt) * damp(4, dt); u.k.value = this.fade; u.ward.value = this.glowAt; u.roar.value += dt;
    this.aura.position.set(k.x, 0.085, k.z); this.aura.rotation.y = k.yaw;
    this.puff -= dt * v; if (this.puff < 0 && v > 0.4) { this.puff = 2.2; this.onDust(k.x - Math.sin(k.yaw) * 2, k.z - Math.cos(k.yaw) * 2, 0.15); }
  }
  /** dây: đang quăng thì bay theo cung tới kiệu, trúng rồi thì căng và rung theo nhịp giật */
  private pull(now: number, t: number, foes: readonly SnapEnemy[]): void {
    const c = Math.cos(this.track.yaw), s = Math.sin(this.track.yaw); let n = 0;
    for (const e of foes) {
      if (n >= ROPES || ENEMY_KINDS[e[1]] !== 'snatcher') continue;
      const held = !!(e[6] & EF.OPEN), q = this.throws.get(e[0]), k = held ? 1 : q ? (now - q.t) / q.dur : 2;
      if (held) this.throws.delete(e[0]); if (!held && k > 1.3) { this.throws.delete(e[0]); continue; }
      const dx = e[2] - this.track.x, dz = e[3] - this.track.z, side = Math.sign(dx * c - dz * s) || 1, ahead = Math.sign(dx * s + dz * c) || 1, u = Math.min(1, Math.max(0, (k - 0.45) / 0.55));
      A.set(e[2] + Math.sin(e[4]) * 0.75, 1.15, e[3] + Math.cos(e[4]) * 0.75);
      B.set(this.track.x + c * side * 0.95 + s * ahead * 2, 0.95, this.track.z - s * side * 0.95 + c * ahead * 2);
      if (!u) continue;
      B.lerpVectors(A, B, u); B.y += Math.sin(u * Math.PI) * 1.5;
      const sag = held ? 0.1 + 0.06 * Math.sin(t * 9 + e[0]) : 0.5;
      const point = (i: number, out: THREE.Vector3) => { const w = i / SEG; return out.lerpVectors(A, B, w).setY(A.y + (B.y - A.y) * w - Math.sin(w * Math.PI) * sag); };
      for (let i = 0; i < SEG; i++) { point(i, D); point(i + 1, S); const l = S.distanceTo(D); M.compose(ROPE.copy(D).lerp(S, 0.5), Q.setFromUnitVectors(UP, S.sub(D).normalize()), D.set(1, l * 1.05, 1)); this.ropes.setMatrixAt(n * SEG + i, M); }
      const z = held ? 1 + 0.25 * Math.sin(t * 8) : 0.8; this.knots.setMatrixAt(n, M.makeScale(z, z, z).setPosition(B)); n++;
    }
    this.ropes.count = n * SEG; this.knots.count = n; this.ropes.visible = this.knots.visible = n > 0;
    this.ropes.instanceMatrix.needsUpdate = this.knots.instanceMatrix.needsUpdate = true;
  }
  private roll(dt: number, now: number, foes: readonly SnapEnemy[]): void {
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i], m = r.mesh, R = KIEU.boulder.r;
      if (r.t < 0) {
        const e = foes.find((q) => q[0] === r.id);
        if (e) { r.x = e[2]; r.z = e[3]; r.yaw = e[4]; }
        const k = Math.min(1, (now - r.t0) / (r.dur * 0.7));
        // bị choáng, đóng băng giữa lúc nhấc: đá rơi vỡ tại chỗ
        if (e && r.len >= 0 && e[6] & (EF.STUN | EF.FROZEN | EF.GROGGY | EF.PINNED)) this.drop(r.id);
        if (r.len < 0 || !e || now > r.t0 + r.dur + 0.5) { m.removeFromParent(); this.rocks.splice(i, 1); continue; }
        // đổ từ gùi ra trước mặt, lớn dần thành tảng đá
        m.visible = k > 0.05; m.scale.setScalar(Math.max(0.01, k * R)); m.position.set(r.x + Math.sin(r.yaw) * (0.3 + k), R * k + Math.sin(k * Math.PI) * 0.9, r.z + Math.cos(r.yaw) * (0.3 + k));
        continue;
      }
      const at = rolled(r.t, now), d = Math.max(1.3, at);
      if (at >= r.len) { this.onBreak(r.x + Math.sin(r.yaw) * r.len, r.z + Math.cos(r.yaw) * r.len); m.removeFromParent(); this.rocks.splice(i, 1); continue; }
      m.visible = true; m.scale.setScalar(R); m.position.set(r.x + Math.sin(r.yaw) * d, R + Math.abs(Math.sin(at * 1.1)) * 0.16, r.z + Math.cos(r.yaw) * d);
      m.quaternion.setFromAxisAngle(D.set(Math.cos(r.yaw), 0, -Math.sin(r.yaw)), at / R);
      r.puff -= dt * KIEU.boulder.speed; if (r.puff < 0) { r.puff = 1.7; this.onDust(m.position.x, m.position.z, 0.35); }
    }
  }
  /** mâm xoay, gợi ý, vệt sáng từ cửa vào tới chỗ tuyến đang nối tới */
  private table(dt: number, t: number): void {
    const leg = (this.f.rooms.find((r) => r.puzzle?.kind === 'turntable')!.puzzle as TurnDef).leg, near = this.track.leg === leg || this.track.leg === leg - 1;
    for (const q of this.turns) {
      q.disc.rotation.y += (q.to - q.disc.rotation.y) * damp(11, dt);
      const hint = near ? hintOf(q.v) : 0, bad = linkOf(q.t, q.v) !== 'right', beat = 0.5 + 0.5 * Math.sin(t * 4);
      q.ring.visible = hint > 0 && bad; q.ring.scale.setScalar(1 + 0.03 * beat); q.ghost.visible = hint > 1 && bad && beat > 0.35;
    }
    const key = near ? this.turns.map((q) => notchOf(q.v)).join() : '';
    if (key !== this.linked) { this.linked = key; this.trail(leg, near); }
    const S2 = this.sign!, pick = this.fork;
    let d = (this.signYaw(S2.v) - S2.body.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    S2.body.rotation.y += d * damp(10, dt); S2.paths.forEach((m, i) => { m.visible = pick === i; });
  }
  private trail(leg: number, near: boolean): void {
    this.link.geometry.dispose(); this.link.visible = near;
    if (!near) { this.link.geometry = new THREE.BufferGeometry(); return; }
    const main = routeOf(this.f, leg, 0), stop = this.turns.find((q) => linkOf(q.t, q.v) !== 'right'), way = stop && linkOf(stop.t, stop.v);
    const line = !stop ? cut(main, 0, main.len) : way === 'wrong' ? ((t) => cut(t, 0, t.len - 0.3))(routeOf(this.f, leg, stop.t.stub)) : cut(main, 0, Math.max(0.5, stop.t.at - 2.3));
    this.link.geometry = strip(line, 0.42); (this.link.material as THREE.ShaderMaterial).uniforms.c.value.setHex(!stop ? 0x7dffb0 : way === 'wrong' ? 0xff6a5a : 0x8fe0ff);
  }
  private mouth(dt: number, t: number): void {
    const c = this.cave, gate = this.f.kieu!.gate.leg, lit = this.track.leg === gate;
    // hang cao 11 m: còn đánh ở Đèo Gió mà dựng lên là che mép sân gần camera
    c.rise += ((this.track.leg >= gate - 1 ? 1 : 0) - c.rise) * damp(3, dt); c.root.visible = c.rise > 0.01; c.root.scale.y = Math.max(0.01, c.rise);
    c.k += (c.to - c.k) * damp(c.to < c.k ? 9 : 3, dt); c.slab.position.y = c.k * (DOOR.h - 0.2) + (c.to > c.k + 0.002 ? Math.sin(t * 31) * 0.012 : 0); c.slab.visible = c.k < 0.99;
    c.eyes.visible = lit; c.bar.visible = lit && c.k > 0.002 && c.to < 1; c.bar.scale.x = Math.max(0.01, c.k); c.veil.visible = c.k > 0.05;
  }
  dispose(): void { this.link.geometry.dispose(); for (const o of this.own) o.dispose(); this.root.removeFromParent(); }
}
const STONE = ink(MAT.solid), ROPE = new THREE.Vector3();
/** đèn kiệu: đi thì ấm và sáng, đứng chờ thì dịu, bị giữ thì đỏ */ const GO = glow(0xffc060, 2), REST = glow(0xffb050, 1.1), HELD = glow(0xff4860, 1.9);
