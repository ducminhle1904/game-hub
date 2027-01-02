// Điện Chín Đuôi phía hình: kiệu hoa và con cọp trong đó, tấm da cọp rơi, khói hát, lửa cáo đổi màu theo đoạn, nước tràn lúc hạ xong, và dáng của Hồ Tinh, của cọp theo từng bước cảnh.
// Luật ở server/fox.ts và fox-tiger.ts. Mọi thứ ở đây là hàm của giờ bắt đầu từng việc, nên vào lại giữa chừng chỉ cần nghe lại tin của việc đó.
import * as THREE from 'three';
import { FOX } from '../../../shared/config.ts';
import { bridePath, DEBT, hallOf, LITTER, spot, tailsOf } from '../../../shared/fox.ts';
import type { Hall } from '../../../shared/fox.ts';
import type { Fate, FloorData, GameEvent, V2 } from '../../../shared/types.ts';
import type { ActorsApi } from '../contracts.ts';
import { KieuTrack } from '../kieu-track.ts';
import { U } from './cutaway.ts';
import { CURTAIN, HOVER, Litter, Ride } from './litter.ts';
import { surface } from './materials.ts';
import { lined } from './stage-ball.ts';
import { fadeOver } from './tele.ts';

/** da cọp nằm trên sàn: ánh xanh của điện nhuộm lông cam thành xanh lá, nên kéo màu về phía ấm */ const PELT = surface({ vertexColors: true, color: new THREE.Color(1.5, 0.8, 0.5), emissive: 0x4c1e06 });
type Geos = Map<string, THREE.BufferGeometry>;
type Ev = Extract<GameEvent, { k: 'fox' }>;
/** mặt bệ, mép trên của nước */
const DECK = 0.62, FLOOD = 0.24;
/** LITTER ở shared/fox.ts -> trạng thái của vầng kiệu */ const MOOD = ['wait', 'go', 'stop', 'back', 'wait'] as const;
const FIRES = 22, PINS = 4;
const clamp = (v: number) => Math.min(1, Math.max(0, v)), smooth = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k); };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
/** màu lửa cáo của từng đoạn: xanh lam lạnh, đỏ đèn cưới, tím */
const TONE = [0x2f8cff, 0xff5a3c, 0xb45cff];
const NOISE = `float h(vec2 q){ return fract(sin(dot(q, vec2(41.3, 289.1))) * 43758.5); }
float n2(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 q){ return n2(q)*.55 + n2(q*2.1+7.)*.3 + n2(q*4.3+3.)*.15; }`;
/** một tấm phủ sàn điện: `o` là tâm loang (x, z), đã loang `r` m, đậm `k` */
function sheet(h: Hall, y: number, frag: string): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const r = h.room, g = new THREE.PlaneGeometry(r.x1 - r.x0 - 0.6, r.z1 - r.z0 - 0.6).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, fadeOver(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: U.time, o: { value: new THREE.Vector2() }, r: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ vec4 q = modelMatrix * vec4(position, 1.); vec3 w = q.xyz; p = w.xz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `uniform float t, r, k; uniform vec2 o; varying vec2 p; ${NOISE}\nvoid main(){ float d = length(p - o); ${frag}\n if (a < .004) discard; gl_FragColor = vec4(c, a);\n#include <colorspace_fragment>\n}`,
  }), 'w'));
  m.position.set(h.cx, y, h.cz); m.visible = false; m.renderOrder = 2; m.frustumCulled = false;
  return m;
}
interface Fall { mesh: THREE.Object3D; t: number; from: THREE.Vector3; v: THREE.Vector3; spin: number }

export class HallView {
  readonly root = new THREE.Group(); readonly hall: Hall;
  /** id của trùm, 0 = chưa ra hay đã đi */ king = 0; phase = 1;
  /** bước đang diễn của cảnh con cọp, 0 = không có cảnh; `at` là nơi nó đang nhắm */ step = 0; at: V2 | null = null;
  /** kiệu đang ở đâu; đoạn 2 thì theo server */ readonly litter: V2 & { yaw: number };
  /** cọp đồng minh: id, 0 = chưa có */ cat = 0;
  private box: Litter; private ride: Ride; private saved: boolean; private peek = 0; private home: V2; private dais: V2;
  private hide: THREE.Mesh | null = null; private pelt: THREE.BufferGeometry | null = null; private drop: { t: number; x: number; z: number; /** trượt bao xa */ dx: number; dz: number } | null = null; private torn: Fall[] = []; private burstAt = Infinity;
  private fog: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private water: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private fires: THREE.InstancedMesh; private pins: THREE.InstancedMesh;
  private sungAt = -1; private clearAt = -1; private wonAt = -1; private phaseAt = -99; private cloakAt = -1; private burntAt = -1; private tone = new THREE.Color(TONE[0]);
  private moved = -1; private carried = false; private plan: { at: number; fn: (a: ActorsApi) => void }[] = []; private tailsSet = 0;
  constructor(f: FloorData, pass: Geos, fair: Geos, fate: Fate | undefined) {
    const h = (this.hall = hallOf(f)!), add = (g: THREE.BufferGeometry | undefined, m: THREE.Material, to: THREE.Object3D, cast = true) => { const o = new THREE.Mesh(g ?? new THREE.BufferGeometry(), m); o.castShadow = o.receiveShadow = cast; to.add(o); return o; };
    // mượn nguyên cách bám mốc của kiệu ở Đèo Rước Dâu, chỉ thay tuyến
    this.track = new KieuTrack({ ...f, kieu: { ...f.kieu!, legs: [{ room: h.room.id, routes: [bridePath(h)], marks: [] }] } });
    this.home = h.route[0]; this.dais = spot(h, 0, FOX.debt.dais[1]); this.litter = { ...this.home, yaw: h.f > 0 ? Math.PI : 0 };
    this.box = new Litter(pass); this.ride = new Ride(this.box); this.saved = fate === 'saved';
    const fur = fate === 'slain' ? fair.get('hide') : undefined;
    if (fur) { this.pelt = lined(fur); this.hide = add(this.pelt, PELT, this.root); this.hide.visible = false; }
    // khói hát: cuộn từ chân nó ra tới mép đã loang, rồi nằm lại mỏng trên sàn suốt đoạn cuối
    this.fog = sheet(h, 0.3, `float w = fbm(p * .32 + vec2(t * .16, -t * .1)), s = fbm(p * .8 - vec2(t * .2, t * .12) + w * 2.), e = smoothstep(r + 1.2, r - 2.4, d + (w - .5) * 3.), ring = smoothstep(1.6, 0., abs(d - r + .6)) * step(d, 40.);
      vec3 c = mix(vec3(.15, .06, .3), vec3(.44, .27, .68), smoothstep(.3, .95, s) * .7 + ring * .5); float a = e * k * (.34 + .26 * smoothstep(.2, .9, s)) + ring * k * .35;`);
    this.water = sheet(h, 0.03, `float w = fbm(p * .55 + vec2(t * .25, t * .1)), g = smoothstep(.06, .0, abs(fbm(p * .9 - vec2(t * .3, -t * .2) + w) - .5)), e = smoothstep(r, r - 1.1, d + (w - .5) * 2.), foam = e * smoothstep(r - 2.4, r - .3, d + (w - .5) * 2.);
      vec3 c = mix(mix(vec3(.03, .2, .25), vec3(.07, .37, .41), w), vec3(.75, .98, .96), max(g * .16, foam * .8)); float a = e * k * (.5 + .4 * foam);`);
    // giọt lửa: bụng tròn, ngọn nhọn hơi cong
    const flame = new THREE.LatheGeometry([[0, -0.2], [0.13, -0.13], [0.18, 0.02], [0.13, 0.2], [0.05, 0.42], [0, 0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 7), fp = flame.attributes.position;
    for (let i = 0; i < fp.count; i++) { const y = Math.max(0, fp.getY(i)); fp.setX(i, fp.getX(i) + 0.28 * y * y); }
    this.fires = new THREE.InstancedMesh(flame, new THREE.MeshBasicMaterial(), FIRES); this.fires.frustumCulled = false;
    this.pins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.9, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.7) }), PINS); this.pins.frustumCulled = false; this.pins.count = 0;
    for (let i = 0; i < FIRES; i++) this.fires.setColorAt(i, C.setHex(TONE[0]));
    this.root.add(this.box.root, this.ride.aura, this.fog, this.water, this.fires, this.pins);
    this.reset();
  }
  /** cả nhóm gục: như lúc chưa vào điện */
  reset(): void {
    this.king = this.step = this.cat = this.tailsSet = 0; this.phase = 1; this.at = null; this.plan = []; this.torn = []; this.burstAt = Infinity; this.drop = null; this.carried = false; this.moved = -1; this.hop = null;
    this.sungAt = this.clearAt = this.wonAt = this.cloakAt = this.burntAt = -1; this.phaseAt = -99; this.pins.count = 0;
    Object.assign(this.litter, this.home, { yaw: this.hall.f > 0 ? Math.PI : 0 });
    this.mood = this.peek = 0; this.ride.feel('wait');
    // còn treo thì nằm khuất dưới mái: khỏi vẽ thêm ở ba lượt bóng
    for (const c of [...this.box.curtains, this.box.tail]) c.castShadow = false;
    for (const c of this.box.curtains) { this.box.root.add(c); c.position.set(c.userData.s * CURTAIN.x, CURTAIN.y, CURTAIN.z); c.rotation.set(0, 0, 0); c.scale.set(c.userData.s, 1, 1); }
    if (this.hide) this.hide.visible = false;
  }
  /** mốc kiệu của snapshot ở đoạn 2 */ push(t: number, k: [number, number] | undefined): void { if (k && this.phase === 2) { this.carried = true; this.track.push(t, k[0], k[1]); } }
  private track: KieuTrack; /** trạng thái kiệu, LITTER ở shared/fox.ts */ mood = 0;
  get cloaked(): boolean { return this.cloakAt >= 0 && this.burntAt < 0; }
  private hop: Extract<GameEvent, { k: 'leap' }> | null = null;
  /** đang diễn cảnh con cọp, hay vừa diễn xong chưa tới nửa giây */ staging(now: number): boolean { return this.step > 0 && this.step < DEBT.done || this.clash(now); }
  /** đã hạ xong, cáo đang chạy trốn hay cọp đang chào */ get won(): boolean { return this.wonAt >= 0; }

  /** rèm vừa bung, cọp đang chặn cáo */ private clash(now: number): boolean { return this.burstAt <= now && now < this.burstAt + 1.2; }
  /** hai đầu cú nhảy trùm đang gồng hay đang bay, giữ tới lúc vùng báo mờ hẳn; cú bị cọp chặn thì giữ tới lúc cả hai đã nằm đất */
  span(now: number): V2[] | null { return this.hop && (now < this.hop.t1 + 0.3 || this.clash(now)) ? [{ x: this.hop.fx, z: this.hop.fz }, this.hop] : null; }
  event(e: GameEvent, now: number): void {
    if (e.k === 'leap') { if (e.id === this.king && !this.clash(now)) this.hop = e; return; }
    if (e.k === 'boss') { if (e.what === 'intro') { this.reset(); this.king = e.id; } if (e.what === 'phase') { /* máy còn ở màn tải lúc nó ra mắt thì lỡ tin intro */ this.king = e.id; this.turn(e.n, now); } return; }
    if (e.k !== 'fox') return;
    if (e.what === 'open' && !this.clash(now)) this.hop = null;
    const t = e.t, later = (d: number, fn: (a: ActorsApi) => void) => { if (t + d > now - 0.5) this.plan.push({ at: t + d, fn }); };
    switch (e.what) {
      case 'phase': this.king = e.id; if (e.n !== this.phase) this.turn(e.n, t); this.tailsSet = 0; break;
      case 'toss': later(0, (a) => a.act(e.id, 'toss', { dur: 0.9 })); break;
      case 'open': later(0, (a) => this.swoon(a, e, now)); break;
      case 'shut': later(0, (a) => a.act(e.id, 'rise', { dur: 0.6 })); break;
      case 'ring': later(0, (a) => a.act(e.id, 'sing', { dur: e.dur, hold: 0.3 })); break;
      case 'hide': {
        // trượt ra xa lư vừa phun, kẻo nằm lẫn dưới chân lư
        const far = (p: V2) => Math.hypot(e.x - p.x, e.z - p.z), pot = this.pots.reduce((a, b) => (far(b) < far(a) ? b : a)), l = far(pot) || 1;
        this.burntAt = t; this.drop = { t, x: e.x, z: e.z, dx: ((e.x - pot.x) / l) * 1.7, dz: ((e.z - pot.z) / l) * 1.7 }; break;
      }
      case 'debt': this.debt(e, now, later); break;
      case 'kieu': this.mood = e.n; this.ride.feel(MOOD[e.n]); break;
      case 'flee': this.wonAt = t; this.step = 0; this.clearAt = t; later(0, (a) => a.act(e.id, 'cower', { dur: FOX.flee.cower })); later(FOX.flee.cower, (a) => a.gait(e.id, 'flee')); break;
    }
  }
  /** hở: bị cầu trúng thì choáng, bị cọp quật thì ngã lăn; trong khói thì đã là con cáo nhỏ, để nó tự chạy */
  private swoon(a: ActorsApi, e: Ev, now: number): void {
    if (e.n === 3) return;
    if (e.n === 1) return a.act(e.id, 'stun', { loop: true });
    if (e.n === 2) return a.act(e.id, 'peek', { loop: true });
    if (now - e.t > 1) return a.act(e.id, 'down', { loop: true });
    a.act(e.id, 'fall', { dur: 0.6, hold: 0.2 }); this.plan.push({ at: e.t + 0.6, fn: (b) => b.act(e.id, 'down', { loop: true }) });
  }
  private turn(n: number, now: number): void {
    this.phase = n; this.phaseAt = now;
    // kiệu chưa tới bệ thì bóng của nó rước nốt
    if (n === 2) this.track.set(0, 0, true);
    if (n === 3) { this.moved = now; this.carried = false; this.ride.feel('wait'); }
  }
  private debt(e: Ev, now: number, later: (d: number, fn: (a: ActorsApi) => void) => void): void {
    const D = FOX.debt;
    // vào lại sau cảnh, lúc nó còn khoác da: chỉ khoác, không diễn lại
    if (e.n === DEBT.cloak && now - e.t > 5) { this.cloakAt = e.t; return; }
    if (e.n === DEBT.burst && now - e.t > 5) { this.burst(e.t); return; }
    this.step = e.n; this.at = { x: e.x, z: e.z };
    // vào lại giữa cảnh: bài hát đã xong, khói đã tràn kín
    if (e.n > DEBT.sing && e.n < DEBT.done && this.sungAt < 0) this.sungAt = e.t - D.sing;
    switch (e.n) {
      case DEBT.sing: this.sungAt = e.t; this.at = null; (this.fog.material.uniforms.o.value as THREE.Vector2).set(e.x, e.z); later(0, (a) => a.act(e.id, 'sing', { loop: true })); break;
      case DEBT.hens: later(0, (a) => a.act(e.id, 'sing', { dur: 0.5 })); break;
      case DEBT.growl: later(0, (a) => a.act(e.id, 'stalk', { dur: e.dur })); break;
      case DEBT.burst: this.burst(e.t); break;
      case DEBT.cloak: this.cloakAt = e.t; later(0, (a) => a.act(e.id, 'toss', { dur: e.dur })); break;
      case DEBT.fang: later(0, (a) => a.act(e.id, 'hit', { dur: 0.5, hold: 0.2 })); break;
      case DEBT.done: this.clearAt = e.t; this.at = null; if (now - e.t > 1) this.step = 0; break;
      case DEBT.watch: this.step = 0; break;
      // `id` của bước này là con cọp
      case DEBT.bow: this.step = 0; this.cat = e.id; later(0, (a) => a.act(e.id, 'bow', { dur: 3.6, hold: 0.4 })); break;
    }
  }
  /** Rèm bung: hai cánh rách khỏi kiệu, xoay tít rồi rơi xuống sân. */
  private burst(t: number): void {
    this.burstAt = t;
    const yaw = this.hall.f > 0 ? 0 : Math.PI, face = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), side = new THREE.Vector3(face.z, 0, -face.x);
    for (const c of this.box.curtains) {
      const s = c.userData.s as number, from = new THREE.Vector3(this.dais.x, DECK + HOVER + CURTAIN.y, this.dais.z).addScaledVector(face, CURTAIN.z).addScaledVector(side, s * CURTAIN.x);
      this.root.add(c); c.castShadow = true; c.scale.set(s, 1, 1);
      this.torn.push({ mesh: c, t, from, v: face.clone().multiplyScalar(5.5).addScaledVector(side, s * 4.2).setY(6.2), spin: s * 7 });
    }
  }
  /** dấu chỉ tại chỗ, treo cao trên đầu món cần tới */ point(at: readonly V2[], now: number, y = 2.9): void {
    this.pins.count = Math.min(PINS, at.length);
    for (let i = 0; i < this.pins.count; i++) this.pins.setMatrixAt(i, M.compose(P.set(at[i].x, y + 0.3 * Math.sin(now * 5), at[i].z), Q.setFromEuler(E.set(0, now * 1.5, 0)), S.setScalar(1)));
    this.pins.instanceMatrix.needsUpdate = true;
  }

  /** now: giờ diễn đòn; t0: giờ server lúc này, kiệu theo giờ này để máy nào cũng thấy một chỗ */
  update(dt: number, now: number, t0: number, actors: ActorsApi): void {
    for (let i = 0; i < this.plan.length; i++) if (now >= this.plan[i].at) { this.plan.splice(i--, 1)[0].fn(actors); }
    const h = this.hall, t = U.time.value, D = FOX.debt;
    if (this.king) {
      // vừa vào lại thì đặt luôn số đuôi, không diễn cảnh mất đuôi
      const n = tailsOf(this.phase); actors.tails(this.king, n, this.tailsSet === 0); if (actors.head(this.king, true, P)) this.tailsSet = n;
      actors.cloak(this.king, this.cloaked ? clamp((now - this.cloakAt) / D.cloak) : 0);
    }
    if (this.cat) actors.kin(this.cat);
    // kiệu: đầu trận đỗ ở cửa, đoạn cuối nằm trên bệ
    const L = this.litter, slide = this.moved < 0 ? -1 : clamp((now - this.moved) / 1.6);
    // rèm luôn quay ra cửa nên lúc đi vào là nó đi lùi
    if (this.carried) { this.track.update(t0, dt); L.x = this.track.x; L.z = this.track.z; L.yaw = this.track.yaw + Math.PI; }
    if (slide >= 0 && !this.carried) { const k = Math.min(1, dt * (slide < 1 ? 3.2 : 40)); L.x += (this.dais.x - L.x) * k; L.z += (this.dais.z - L.z) * k; L.yaw = h.f > 0 ? 0 : Math.PI; }
    const near = clamp(1 - (Math.hypot(L.x - this.dais.x, L.z - this.dais.z) - 1.2) / 2), age = now - this.burstAt, growl = this.step === DEBT.growl || this.step === DEBT.lunge;
    // cọp sốt ruột trong kiệu: cả kiệu lắc, rồi giật mạnh lúc nó lao ra
    const shake = age >= 0 ? 0.16 * Math.exp(-age * 4) * Math.sin(age * 32) : this.saved && growl ? 0.035 * Math.sin(t * 31) * (0.5 + 0.5 * Math.sin(t * 5)) : 0;
    // đoạn 1 chưa có kiệu: nó đỗ ở cửa thì che mất quả tú cầu
    const box = this.box.root; box.visible = this.phase > 1; this.ride.aura.visible = this.carried && this.mood !== LITTER.home;
    this.ride.move(dt, this.carried ? this.track : { ...L, v: 0 }, L.yaw); box.position.y += DECK * near; box.rotation.z += shake;
    // nó chúi đầu vào thì rèm hé ra; rèm đã bung thì thôi, chỉ còn khung kiệu trống
    this.peek += ((this.mood === LITTER.home && this.carried ? 0.55 : 0) - this.peek) * Math.min(1, dt * 5);
    if (!this.torn.length) this.box.pose(t, this.peek, this.saved, this.ride.sway); else this.box.tail.visible = false;
    for (const c of this.torn) {
      const u = Math.max(0, now - c.t), land = (c.v.y + Math.sqrt(c.v.y ** 2 + 2 * 11 * (c.from.y - 0.1))) / 11, k = Math.min(u, land), flat = smooth((u - land * 0.55) / (land * 0.45));
      c.mesh.position.set(c.from.x + c.v.x * k * (1 - 0.18 * k), c.from.y + c.v.y * k - 5.5 * k * k, c.from.z + c.v.z * k * (1 - 0.18 * k));
      c.mesh.rotation.set(-Math.PI / 2 * flat + Math.sin(k * 9) * 0.9 * (1 - flat), c.spin * k * (1 - 0.3 * k), Math.sin(k * 7) * 0.7 * (1 - flat));
    }
    if (this.hide && this.drop) {
      // da cháy rụng: trượt khỏi lưng, xoè ra rồi nằm phẳng
      const u = clamp((now - this.drop.t) / 0.7), m = this.hide, e = smooth(u); m.visible = true;
      Q.setFromEuler(E.set(-Math.PI / 2 * (0.55 + 0.45 * e), 0.7 + e * 0.9, 0, 'YXZ')); m.quaternion.copy(Q); m.scale.setScalar(0.9);
      P.set(0, 1.52, 0.14).multiplyScalar(0.9).applyQuaternion(Q); m.position.set(this.drop.x + this.drop.dx * e, 0.08 + 1.9 * (1 - u * u) + 0.5 * Math.sin(u * Math.PI), this.drop.z + this.drop.dz * e).sub(P);
    }
    this.sheets(now); this.flames(dt, now, t);
  }
  private sheets(now: number): void {
    const D = FOX.debt, F = this.fog, W = this.water, fog = this.sungAt < 0 ? 0 : clamp((now - this.sungAt) / 0.4), gone = this.clearAt < 0 ? 0 : smooth((now - this.clearAt) / 1.1);
    // hết cảnh thì tan gần hết, chừa lại chút khói mỏng của đoạn cuối; hạ xong thì sạch
    const left = this.wonAt >= 0 ? 0 : 0.16; F.material.uniforms.k.value = fog * (1 + (left - 1) * gone); F.material.uniforms.r.value = this.sungAt < 0 ? 0 : 34 * clamp((now - this.sungAt) / D.sing) ** 1.5;
    F.visible = F.material.uniforms.k.value > 0.01;
    const u = this.wonAt < 0 ? -1 : now - this.wonAt - FOX.flee.open;
    W.visible = u > 0;
    if (u > 0) { const o = this.hall.out; (W.material.uniforms.o.value as THREE.Vector2).set(o.x, o.z); W.material.uniforms.r.value = 1 + 11 * u; W.material.uniforms.k.value = clamp(u / 0.5); W.position.y = 0.03 + (FLOOD - 0.03) * smooth(u / 5); }
  }
  /** Lửa cáo quanh điện. Đoạn 1 lơ lửng dọc hai bên; đoạn 2 xếp thành hai hàng rước theo đường kiệu; đoạn 3 tụ quanh bốn lư hương. */
  private flames(dt: number, now: number, t: number): void {
    const h = this.hall, R = h.route, fly = smooth((now - this.phaseAt) / 1.5); this.tone.lerp(C.setHex(TONE[this.phase - 1]), 1 - Math.exp(-dt * 2.5));
    for (let i = 0; i < FIRES; i++) {
      const to = (phase: number): [number, number, number] => {
        if (phase === 2 && R.length > 1) { const u = ((i >> 1) / (FIRES / 2)) * (R.length - 1), k = Math.min(R.length - 2, Math.floor(u)), a = R[k], b = R[k + 1], v = u - k, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, s = (i % 2 ? 1 : -1) * 2.3; return [a.x + (b.x - a.x) * v + ((b.z - a.z) / l) * s, 1.1, a.z + (b.z - a.z) * v - ((b.x - a.x) / l) * s]; }
        if (phase === 3) { const p = this.pots[i % 4], a = (i / FIRES) * Math.PI * 2 * 4 + t * 0.9; return [p.x + Math.sin(a) * 1.5, 2 + 0.3 * Math.sin(a * 2), p.z + Math.cos(a) * 1.5]; }
        const z = ((i >> 1) / (FIRES / 2 - 1)) * 26 - 13, p = spot(h, (i % 2 ? 1 : -1) * 13, z); return [p.x, 2.5, p.z];
      };
      const a = to(this.phase), b = fly < 1 ? to(this.phase === 1 ? 1 : this.phase - 1) : a;
      const k = smooth(fly * 1.5 - (i % 5) * 0.1), size = (this.won ? Math.max(0, 1 - (now - this.wonAt) * 0.6) : 1) * (1 + 0.14 * Math.sin(t * 9 + i * 2.1));
      P.set(b[0] + (a[0] - b[0]) * k + Math.sin(t * 0.8 + i) * 0.16, b[1] + (a[1] - b[1]) * k + Math.sin(k * Math.PI) * 1.4 + Math.sin(t * 1.5 + i * 1.7) * 0.15, b[2] + (a[2] - b[2]) * k);
      this.fires.setMatrixAt(i, M.compose(P, Q.identity(), S.set(size, size * (1.05 + 0.2 * Math.sin(t * 11 + i)), size))); this.fires.setColorAt(i, C.copy(this.tone).multiplyScalar(2.1));
    }
    this.fires.instanceMatrix.needsUpdate = true; if (this.fires.instanceColor) this.fires.instanceColor.needsUpdate = true;
  }
  /** chỗ bốn lư hương, `Stage` điền lúc dựng */ pots: V2[] = [];
  dispose(): void {
    this.ride.dispose(); this.pelt?.dispose(); for (const m of [this.fog, this.water]) { m.geometry.dispose(); m.material.dispose(); }
    for (const m of [this.fires, this.pins]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }
    this.root.removeFromParent();
  }
}
