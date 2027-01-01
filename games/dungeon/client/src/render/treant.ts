// Mộc Tinh phía hình: thân cây đứng sẵn trong sân (ngủ, đánh, chết), mặt trượt quanh thân, tim sau lớp vỏ, rễ trồi, rễ quất, rễ quét, quả gỗ.
// Là một phần của cảnh chứ không phải nhân vật: cây có mặt từ trước trận và còn lại sau khi gục. Mọi dáng là hàm của giờ server nên 30 hay 144 khung/giây như nhau.
import * as THREE from 'three';
import { damp, wrap } from '@hub/core/math.ts';
import { paint } from '@hub/core/render/geometry.ts';
import { TREANT } from '../../../shared/config.ts';
import { BRINK, fruitAt, frontYaw, laneStart, yardOf } from '../../../shared/treant.ts';
import type { Yard } from '../../../shared/treant.ts';
import { EF, ENEMY_KINDS } from '../../../shared/types.ts';
import type { FloorData, GameEvent, SnapEnemy, V2 } from '../../../shared/types.ts';
import { MAT, surface } from './materials.ts';
import type { FloodView } from './stage-flood.ts';

type Ev = Extract<GameEvent, { k: 'treant' }>;
const KIND = ENEMY_KINDS.indexOf('treant'), ROOT = ENEMY_KINDS.indexOf('root');
/** luống đất: tối đa chừng này khúc, mỗi khúc 1,15 m; số rễ trồi cùng lúc; khúc của rễ quất; móc quét */
const PIECES = 18, STEP = 1.15, SLOTS = 8, NODES = 13, SWEEP = 10, BOUGH = 7, PINS = 6;
/** cỡ quả gỗ (model bán kính 1 m), chỗ treo cao bao nhiêu */
const FRUIT = 1.35, HANG = 5.2;
const CREAM = new THREE.Color(0xfff0cf), EYE = [new THREE.Color(0xffe27a), new THREE.Color(0xff5a3a)];
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v)), smooth = (v: number) => { const k = clamp(v); return k * k * (3 - 2 * k); };

/** khúc rễ dài 1 m dọc +Z, đầu gần to hơn: nối nhau thành rễ quất và cành treo quả */
function limb(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.44, 0.52, 1.12, 7, 2).rotateX(Math.PI / 2).translate(0, 0, 0.5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.16 * Math.sin(a * 3 + p.getZ(i) * 4); p.setXY(i, p.getX(i) * k, p.getY(i) * k); }
  g.computeVertexNormals();
  return paint(g, 0x7a695f);
}

/** chấm sáng mờ dần ra mép */
function disc(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#fff7'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** nhân vật của trùm chỉ để ngắm và treo sao choáng: thân thật do `TreantView` vẽ, nên lưới này là một mảnh rỗng */
export const treantCore = (): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)).setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(12), 4));

interface Rise { e: Ev | null; yaw: number; x: number; z: number; /** x của gốc cây lúc rễ bắt đầu chạy */ ox: number; n: number; burst: boolean }

export class TreantView {
  readonly root = new THREE.Group();
  private y: Yard; /** đoạn cuối: cảnh nước, chỗ gốc cây đang đứng (x) và gốc của cú quất */ private flood: FloodView; private ox: number; private lashX = 0;
  /** món nằm ngoài bãi đất của đoạn cuối: cửa phòng, gốc cây sát thân */ readonly sinks: readonly number[];
  /** khúc của hai cành treo quả, để thu lại khi hết đoạn 2 */ private boughs: { id: number; a: THREE.Vector3; b: THREE.Vector3; w: number }[] = []; private held = 1;
  private tree = new THREE.Group(); private face = new THREE.Group(); private hole = new THREE.Group();
  private bark = surface({ vertexColors: true, emissive: 0xffe8c8, emissiveIntensity: 0 });
  private heart = new THREE.MeshBasicMaterial(); private eye = new THREE.MeshBasicMaterial();
  private at = new Map<string, THREE.Mesh>();
  private batch: THREE.BatchedMesh; private geo = new Map<string, number>();
  private rises: Rise[] = []; private first = { rise: [] as number[][], lash: 0, sweep: 0 };
  private fruit: THREE.Mesh; private shell: THREE.Mesh; private halo: THREE.Sprite; private pins: THREE.InstancedMesh;
  /** đang diễn: đòn quất, quét, nhìn trống, chặng của quả gỗ */ private act: Partial<Record<'lash' | 'sweep' | 'gaze' | 'fruit', Ev>> = {};
  private mode: 'sleep' | 'fight' | 'dead' = 'sleep'; private diedAt = -99; private flash = 0; private flashWait = 0; private open = 0; /** rễ cái đã trồi bao nhiêu phần, 0 = nằm dưới đất */ private guard = 0; private hp = 1; private yaw = 0;
  /** rễ vừa trồi: tâm vòng, chỗ thêm hay không */ onBurst: ((x: number, z: number, small: boolean) => void) | null = null;

  constructor(f: FloorData, geos: Map<string, THREE.BufferGeometry>, village: Map<string, THREE.BufferGeometry>, flood: FloodView) {
    const y = (this.y = yardOf(f)!); this.flood = flood; this.ox = y.x; this.sinks = [...y.room.doors, ...f.bamboo!.treant!.trees.filter((id) => (f.objs[id].z - y.cz) * y.f < -BRINK)];
    this.root.add(this.tree); this.tree.position.set(y.x, 0, y.z); this.tree.rotation.y = frontYaw(y);
    const put = (key: string, node: string, to: THREE.Object3D, x = 0, yy = 0, z = 0, side = 1, mat: THREE.Material = this.bark, shadow = false) => {
      const m = new THREE.Mesh(geos.get(node)!, mat);
      m.name = key; m.position.set(x * side, yy, z); m.scale.x = side; m.castShadow = shadow; m.receiveShadow = mat === this.bark;
      to.add(m); this.at.set(key, m);
    };
    put('trunk', 'treant_trunk', this.tree, 0, 0, 0, 1, this.bark, true); put('crown', 'treant_crown', this.tree, 0, 4.35, -0.35, 1, this.bark, true);
    this.tree.add(this.face, this.hole);
    put('face', 'treant_face', this.face); put('jaw', 'treant_jaw', this.face, 0, 2.7, 0.75); put('eyes', 'treant_eyes_glow', this.face, 0, 0, 0, 1, this.eye);
    put('hole', 'treant_heart_hole', this.hole); put('heart', 'treant_heart_glow', this.hole, 0, 1.28, 0.98, 1, this.heart); put('torn', 'treant_torn', this.hole);
    for (const s of [1, -1]) { put(`arm${s}`, 'treant_arm', this.tree, 0.72, 3.55, 0.1, s, this.bark, true); put(`brow${s}`, 'treant_brow', this.face, 0.2, 3.56, 1.1, s); put(`bark${s}`, 'treant_bark', this.hole, 0.585, 1.28, 0.92, s); }
    for (const s of [1, -1]) put(`root${s}`, 'treant_mainroot', this.tree, 2.9, 0, 1.15, s, this.bark, true);
    this.at.get('torn')!.visible = false;

    // luống đất, móc rễ, khúc rễ và cành: một lưới gộp, không đổ bóng
    const flat = new Map([...['furrow_a', 'furrow_b', 'furrow_end', 'root_hook'].map((n) => [n, geos.get(n)!] as const), ['limb', limb()] as const].map(([n, g]) => [n, g.index ? g.toNonIndexed() : g] as const));
    this.batch = new THREE.BatchedMesh(SLOTS * (PIECES + 2) + SWEEP + NODES + BOUGH * 2, [...flat.values()].reduce((a, g) => a + g.attributes.position.count, 0), 1, MAT.solid);
    for (const [n, g] of flat) { const c = g.clone(); for (const a of Object.keys(c.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'color') c.deleteAttribute(a); this.geo.set(n, this.batch.addGeometry(c)); }
    this.batch.sortObjects = false; this.batch.frustumCulled = false; this.batch.receiveShadow = true; this.batch.name = 'rễ';
    const add = (n: string) => { const id = this.batch.addInstance(this.geo.get(n)!); this.batch.setMatrixAt(id, M.identity()); this.batch.setVisibleAt(id, false); return id; };
    for (let i = 0; i < SLOTS; i++) { this.rises.push({ e: null, yaw: 0, x: 0, z: 0, ox: 0, n: 0, burst: false }); this.first.rise.push([add('root_hook'), add('furrow_end'), ...Array.from({ length: PIECES }, (_, k) => add(k % 2 ? 'furrow_b' : 'furrow_a'))]); }
    this.first.sweep = add('root_hook'); for (let i = 1; i < SWEEP; i++) add('root_hook');
    this.first.lash = add('limb'); for (let i = 1; i < NODES; i++) add('limb');
    // hai cành vươn ra trên đầu hai lối lăn
    for (const s of [-1, 1]) {
      const end = laneStart(y, s), from = new THREE.Vector3(y.x + s * 0.7, 3.9, y.z), to = new THREE.Vector3(end.x, HANG + 1.3, end.z), n = BOUGH;
      const at = (u: number, o: THREE.Vector3) => { o.copy(from).lerp(to, u); o.y += Math.sin(u * Math.PI) * 1.1; o.z += y.f * Math.sin(u * 7) * 0.25; return o; };
      for (let i = 0; i < n; i++) { const q = { id: add('limb'), a: at(i / n, new THREE.Vector3()), b: at((i + 1) / n, new THREE.Vector3()), w: 0.75 * (1 - 0.72 * (i / n)) }; this.boughs.push(q); this.seg(q.id, q.a, q.b, q.w); }
    }
    this.root.add(this.batch);
    this.fruit = new THREE.Mesh(village.get('fruit')!, MAT.solid); this.shell = new THREE.Mesh(village.get('fruit_glow')!, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe6a8).multiplyScalar(1.5) }));
    this.fruit.castShadow = true; this.fruit.add(this.shell); this.fruit.scale.setScalar(FRUIT); this.root.add(this.fruit);
    // quầng của tim: mức thấp không có bloom mà vẫn phải thấy tim hở
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: disc(), color: new THREE.Color(0xffe2a8), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.halo.position.set(0, 1.28, 1.35); this.halo.scale.setScalar(3.6); this.hole.add(this.halo);
    this.pins = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.9, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.7) }), PINS);
    this.pins.frustumCulled = false; this.pins.count = 0; this.root.add(this.pins);
    this.update(1e-3, 0, [], 0);
  }

  /** khúc thứ `id` nối từ a tới b, to `w` */
  private seg(id: number, a: THREE.Vector3, b: THREE.Vector3, w: number): void {
    const d = P.copy(b).sub(a), l = d.length();
    this.batch.setMatrixAt(id, M.compose(a, Q.setFromUnitVectors(Z, d.multiplyScalar(1 / (l || 1))), S.set(w, w, l)));
    this.batch.setVisibleAt(id, w > 0.01 && l > 0.01);
  }
  private piece(id: number, x: number, y: number, z: number, yaw: number, s = 1, sy = s): void {
    this.batch.setVisibleAt(id, true); this.batch.setMatrixAt(id, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(s, sy, s)));
  }

  /** Phòng trùm đã xong từ trước lúc vào: cây nằm trong dáng gục, không diễn. */
  kill(): void { this.mode = 'dead'; this.diedAt = -99; }
  event(e: GameEvent, now: number): void {
    if (e.k === 'boss' && e.what === 'dead') { this.mode = 'dead'; this.diedAt = now; this.stop(); }
    if (e.k === 'boss' && e.what === 'phase') this.stop();
    if (e.k === 'stagger') { for (const r of this.rises) if (r.e && r.e.t + r.e.dur > now) r.e = null; delete this.act.lash; delete this.act.sweep; }
    if (e.k === 'hit' && this.flashWait <= 0 && e.dmg > 0 && Math.hypot(e.x - this.ox, e.z - this.y.z) < 1) { this.flash = e.heavy || e.crit ? 0.3 : 0.2; this.flashWait = 0.5; }
    if (e.k !== 'treant') return;
    if (e.what === 'rise') {
      const r = this.rises.find((q) => !q.e) ?? this.rises[0], dx = e.x - this.ox, dz = e.z - this.y.z, l = Math.hypot(dx, dz) || 1, R = TREANT.rise.r;
      // luống dừng ở mép ngoài vòng báo, rễ chỉ trồi khi vòng đã nổ: không gì che vùng nguy hiểm
      const to = Math.max(2.2, l - R - 0.55);
      Object.assign(r, { e, yaw: Math.atan2(dx, dz), x: dx / l, z: dz / l, ox: this.ox, n: Math.min(PIECES, Math.max(0, Math.round((to - 2.2) / STEP))), burst: false });
    } else if (e.what === 'lash' || e.what === 'sweep' || e.what === 'gaze') { this.act[e.what] = e; if (e.what === 'lash') this.lashX = this.ox; }
    else if (e.what === 'open' || e.what === 'shut') { const rip = e.what === 'open' && e.n === 4; this.at.get('torn')!.visible = rip; for (const s of [1, -1]) this.at.get(`bark${s}`)!.visible = !rip; if (e.n === 2) delete this.act.fruit; }
    else if (e.what === 'wave') this.flood.surge(e.t, e.dur);
    else if (e.what === 'shake' || e.what === 'roll' || e.what === 'bounce') this.act.fruit = e;
    else if (e.what === 'burst') delete this.act.fruit;
  }
  private stop(): void { for (const r of this.rises) r.e = null; this.act = {}; }
  clear(): void { this.stop(); this.flood.clear(); if (this.mode !== 'dead') this.mode = 'sleep'; }

  /** now: giờ diễn (giờ server mà vòng báo đang dùng); camYaw: để rễ cong ngang màn hình */
  update(dt: number, now: number, foes: readonly SnapEnemy[], camYaw: number): void {
    const k = foes.find((e) => e[1] === KIND);
    if (this.mode !== 'dead') this.mode = k ? 'fight' : 'sleep';
    if (!k && this.mode === 'sleep') this.stop();
    if (k) this.hp = k[5] / 1000;
    const last = this.mode === 'fight' && this.hp <= TREANT.phases[1];
    // nước rút thì gốc cây trôi về giữa sân
    this.ox = last ? k![2] : this.y.x + (this.ox - this.y.x) * (1 - damp(1.6, dt));
    this.flood.update(dt, now, last, this.ox - this.y.x, !!k);
    this.tree.position.set(this.ox, 0, this.y.z - this.y.f * this.flood.back);
    const held = this.mode === 'dead' ? this.held : 1 - clamp(this.flood.level * 2);
    if (held !== this.held) { this.held = held; for (const q of this.boughs) this.seg(q.id, q.a, q.b, q.w * held); }
    this.cover(dt, now, foes.find((e) => e[1] === ROOT)); this.body(dt, now, k, camYaw); this.dig(now, camYaw); this.whip(now); this.round(now, camYaw); this.roll(now);
  }

  /** rễ cái vắt trước thân che tim: trồi lên thì vừa chui vừa rùng mình, bị cây đè thì sụp ngay */
  private cover(dt: number, now: number, r: SnapEnemy | undefined): void {
    const up = r ? 1 : 0, rising = !!r && !!(r[6] & EF.UNDER);
    this.guard += (up - this.guard) * damp(up ? 2.6 : 11, dt);
    for (const s of [1, -1]) {
      const m = this.at.get(`root${s}`)!, k = this.guard;
      m.visible = k > 0.02; m.position.y = -2 * (1 - k) + (rising ? Math.sin(now * 31 + s) * 0.03 : 0);
      m.rotation.z = s * 0.5 * (1 - k) + 0.015 * Math.sin(now * 1.7 + s);
    }
  }
  private body(dt: number, now: number, k: SnapEnemy | undefined, camYaw: number): void {
    const m = (n: string) => this.at.get(n)!, act = this.act, fight = this.mode === 'fight', dead = this.mode === 'dead', fall = dead ? smooth((now - this.diedAt) / 1.6) : 0;
    const rage = fight && this.hp <= TREANT.phases[1] ? 1 : 0, stun = !!k && !!(k[6] & (EF.STUN | EF.GROGGY));
    // mặt trượt quanh thân về phía mục tiêu, tối đa 70 độ; hốc tim theo một phần, phần kia hướng về camera để đứng đâu cũng thấy tim
    const want = k ? clamp(wrap(k[4] - frontYaw(this.y)), -1.22, 1.22) : 0;
    this.yaw += (want - this.yaw) * damp(7, dt); this.face.rotation.y = this.yaw; this.hole.rotation.y = this.yaw * 0.3 + clamp(wrap(camYaw - frontYaw(this.y)), -1, 1) * 0.5;
    const lash = act.lash && phase(act.lash, now), sweep = act.sweep && phase(act.sweep, now), dig = this.rises.some((r) => r.e && !r.e.n && now < r.e.t + r.e.dur), fruit = act.fruit?.what === 'shake' ? act.fruit : null;
    /** giơ lên rồi đập xuống: 1 là giơ hết cỡ, âm là đập */
    const swing = (u: number | undefined) => (u === undefined || u > 1.6 ? 0 : u < 0.9 ? smooth(u / 0.55) : u < 1 ? 1 - ((u - 0.9) / 0.1) ** 2 * 1.7 : -0.7 * (1 - smooth((u - 1) / 0.6)));
    const beat = swing(lash) + swing(sweep) * 0.8, idle = Math.sin(now * 1.3);
    for (const s of [1, -1]) {
      const shaking = fruit && Math.sign(fruit.n) === s ? Math.sin(now * 21) * 0.1 + 0.35 : 0;
      m(`arm${s}`).rotation.set(-0.35 * Math.max(0, beat) + 0.3 * fall, 0, s * (0.05 * idle + 0.85 * beat + shaking + 0.25 * rage - (dig ? 0.3 : 0) - 0.6 * fall - (stun ? 0.45 : 0)));
      m(`brow${s}`).rotation.z = s * (dead ? -0.35 : stun ? -0.2 : 0.25 + 0.25 * Math.max(rage, clamp(beat), dig ? 0.6 : 0)); m(`brow${s}`).position.y = 3.56 - 0.08 * fall;
      // vỏ bật ra nhanh, quá đà một chút rồi đứng
      m(`bark${s}`).rotation.y = s * 1.9 * this.open;
    }
    const on = k && k[6] & EF.HEART ? 1 : 0, gone = dead ? 1 : on;
    this.open += (gone - this.open) * damp(gone ? 16 : 7, dt);
    const roar = clamp(beat) * 0.8 + (fight && !act.lash && dig ? 0.5 : 0) + (stun ? 0.4 : 0);
    m('jaw').rotation.x = 0.06 + 0.3 * Math.min(1, roar) + 0.2 * fall; m('jaw').position.y = 2.7 - 0.22 * Math.min(1, roar) - 0.15 * fall;
    m('crown').rotation.set(0.02 * Math.sin(now * 0.9) + 0.05 * beat, 0, 0.025 * idle + (fruit ? Math.sin(now * 17) * 0.02 : 0)); m('crown').visible = fall < 1; m('crown').scale.setScalar(Math.max(0.001, 1 - fall));
    const shut = this.mode !== 'fight', blink = (now % 4.7) < 0.12;
    m('eyes').visible = !shut && !blink; this.eye.color.copy(EYE[rage]).multiplyScalar(2.1 + 0.4 * clamp(beat));
    // tim đập: khép thì hé mờ qua khe vỏ, hở thì sáng bừng; gục thì nguội dần
    const pulse = Math.max(0, Math.sin(now * (on ? 7.5 : 3.2))) ** 6;
    m('heart').scale.setScalar((on ? 1.5 : 1) + (on ? 0.16 : 0.06) * pulse);
    this.halo.visible = this.open > 0.05 && !dead; this.halo.material.opacity = this.open * (0.6 + 0.2 * pulse);
    this.heart.color.copy(CREAM).multiplyScalar(dead ? 1.9 - 1.5 * fall : on ? 2 + 0.35 * pulse : this.mode === 'sleep' ? 0.5 : 0.95 + 0.2 * pulse);
    this.flashWait -= dt; this.flash = Math.max(0, this.flash - dt * 1.6);
    // gục: thân nứt sáng lên rồi tắt
    this.bark.emissiveIntensity = this.flash + (dead ? 0.1 * Math.sin(Math.PI * clamp((now - this.diedAt) / 1.8)) : 0);
    this.tree.rotation.z = 0.012 * idle * (fight ? 1 : 0.4) - 0.03 * beat;
  }

  /** luống đất nứt chạy từ gốc tới mép vòng, rồi rễ trồi lên giữa vòng */
  private dig(now: number, camYaw: number): void {
    this.rises.forEach((r, i) => {
      const ids = this.first.rise[i], e = r.e, t = e ? now - e.t : 0, out = e ? t - e.dur : 9;
      if (!e || out > 1.1) { r.e = null; for (const id of ids) this.batch.setVisibleAt(id, false); return; }
      const run = clamp(t / (e.dur * 0.82)) * (r.n + 1), sink = smooth((out - 0.35) / 0.6) * 0.45;
      for (let j = 0; j < PIECES; j++) {
        const up = clamp((run - j) * 1.6), d = 2.2 + (j + 0.5) * STEP;
        if (j >= r.n || up <= 0) { this.batch.setVisibleAt(ids[j + 2], false); continue; }
        this.piece(ids[j + 2], r.ox + r.x * d, -0.32 * (1 - up) - sink, this.y.z + r.z * d, r.yaw + (j % 3 ? 0 : Math.PI), 1, 0.75 + 0.25 * up);
      }
      // ụ đất đi đầu luống
      const head = 2.2 + Math.min(run, r.n) * STEP; this.piece(ids[1], r.ox + r.x * head, -sink, this.y.z + r.z * head, r.yaw, 0.95 + 0.08 * Math.sin(now * 30));
      if (out < 0) { this.batch.setVisibleAt(ids[0], false); return; }
      if (!r.burst) { r.burst = true; this.onBurst?.(e.x, e.z, e.n === 1); }
      const h = out < 0.08 ? Math.sin((out / 0.08) * (Math.PI / 2)) * 1.12 : 1 + 0.12 * Math.exp(-(out - 0.08) * 9) * Math.cos((out - 0.08) * 26), s = e.n ? 0.72 : 1;
      this.piece(ids[0], e.x, -2.5 * s * (1 - Math.min(1, h)) - 2.6 * s * smooth((out - 0.55) / 0.45), e.z, camYaw + (i % 2 ? 1 : -1) * 1.35, s, s * Math.max(1, h));
    });
  }

  /** rễ quất: mọc lên từ trước gốc, giơ cao, rồi đập nằm đúng dải báo */
  private whip(now: number): void {
    const e = this.act.lash, u = e ? phase(e, now) : 9, id = this.first.lash;
    if (!e || u > 2) { delete this.act.lash; for (let i = 0; i < NODES; i++) this.batch.setVisibleAt(id + i, false); return; }
    const ox = this.lashX, dx = e.x - ox, dz = e.z - this.y.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, r = this.y.room, after = (u - 1) * e.dur;
    // chỉ vẽ phần nằm trong sân
    const len = Math.min(l, ...([[ux, ox, r.x0, r.x1], [uz, this.y.z, r.z0, r.z1]] as const).map(([d, at, lo, hi]) => (Math.abs(d) < 1e-3 ? l : ((d > 0 ? hi : lo) - at) / d)));
    const grow = smooth(u / 0.6), slam = u < 0.9 ? 0 : clamp((u - 0.9) / 0.1) ** 2, sink = smooth((after - 0.3) / 0.5) * 1.3, tremble = u < 0.9 ? Math.sin(now * 34) * 0.07 * grow : 0;
    const node = (k: number, o: THREE.Vector3) => {
      const q = k / NODES, flat = 1.8 + (len - 1.8) * q, fore = 2.4 + 4.6 * Math.sin(q * 2.5) * grow, high = (7.2 * q ** 0.75 * grow) * (1 + tremble * q);
      const d = fore + (flat - fore) * slam, y = high + (0.28 - high) * slam - sink - 0.3 * (1 - grow);
      // giơ lên thì vặn ngang: nhìn dọc theo rễ vẫn thấy nó cong
      const side = (1 - slam) * grow * 2.4 * Math.sin(q * 3.6);
      return o.set(ox + ux * d + uz * side, y, this.y.z + uz * d - ux * side);
    };
    for (let i = 0; i < NODES; i++) this.seg(id + i, node(i, A), node(i + 1, B), 1.05 * (1 - 0.68 * (i / NODES)));
  }

  /** quét gốc: một vòng rễ bật lên quanh thân phía trước */
  private round(now: number, camYaw: number): void {
    const e = this.act.sweep, out = e ? now - e.t - e.dur : 9, id = this.first.sweep;
    if (!e || out < 0 || out > 0.9) { if (out > 0.9) delete this.act.sweep; for (let i = 0; i < SWEEP; i++) this.batch.setVisibleAt(id + i, false); return; }
    for (let i = 0; i < SWEEP; i++) {
      const u = i / (SWEEP - 1), a = frontYaw(this.y) + (u - 0.5) * 3.5, t = out - u * 0.12, h = t <= 0 ? 0 : t < 0.08 ? t / 0.08 : 1 - smooth((t - 0.3) / 0.4);
      this.piece(id + i, this.ox + Math.sin(a) * 3.9, -2.1 * (1 - h), this.y.z + Math.cos(a) * 3.9, camYaw + (i % 2 ? 1.2 : -1.2), 0.85);
    }
  }

  /** dấu chỉ chỗ cần tới, nhấp nhô trên đầu từng chỗ */
  point(at: readonly V2[], now: number): void {
    this.pins.count = Math.min(PINS, at.length);
    for (let i = 0; i < this.pins.count; i++) this.pins.setMatrixAt(i, M.compose(P.set(at[i].x, 2.5 + 0.3 * Math.sin(now * 5), at[i].z), Q.setFromEuler(E.set(0, now * 1.5, 0)), S.setScalar(1)));
    this.pins.instanceMatrix.needsUpdate = true;
  }
  private at2: V2 & { back: boolean; done: boolean } = { x: 0, z: 0, back: false, done: false };
  private roll(now: number): void {
    const e = this.act.fruit, f = this.fruit;
    f.visible = !!e;
    if (!e) return;
    const side = Math.sign(e.n) as 1 | -1, home = laneStart(this.y, side), t = now - e.t;
    if (e.what === 'shake' || (e.what === 'roll' && t < e.dur)) {
      // rung mạnh dần rồi rụng ở 0,35 giây cuối của vùng báo
      const k = e.what === 'shake' ? clamp(t / e.dur) : 1, left = e.what === 'roll' ? e.dur - t : 9, drop = left < 0.35 ? (1 - left / 0.35) ** 2 : 0, in_ = e.what === 'shake' ? smooth(t / 0.35) : 1;
      f.scale.setScalar(FRUIT * in_);
      f.position.set(home.x + Math.sin(now * 23) * 0.16 * k * (1 - drop), HANG - (HANG - FRUIT) * drop, home.z + Math.sin(now * 19 + 1) * 0.1 * k * (1 - drop));
      f.rotation.set(0, 0, Math.sin(now * 23) * 0.22 * k * (1 - drop));
      return;
    }
    const stop = e.what === 'bounce' ? Math.abs(e.n) : 0, since = e.what === 'bounce' ? t : t - e.dur, at = fruitAt(this.y, side, since, stop, this.at2);
    const gone = TREANT.roll.speed * since, back = at.back ? clamp((gone - stop) / Math.hypot(this.y.x - home.x, this.y.z - (home.z + this.y.f * stop))) : 0;
    f.visible = since < 2; f.scale.setScalar(FRUIT);
    // dội về thì nảy vồng lên rồi đâm đúng tim
    f.position.set(at.x, FRUIT + Math.sin(back * Math.PI) * 1.8 + back * 0.1, at.z); f.rotation.set((this.y.f * gone) / FRUIT * (at.back ? -1 : 1), 0, 0);
  }
  /** đang chờ gõ tre: bên nào, dãy của nó; null = không có quả nào rung */
  get side(): number { const e = this.act.fruit; return e && e.what !== 'bounce' ? Math.sign(e.n) : 0; }
  dispose(): void { this.batch.dispose(); this.pins.dispose(); this.pins.geometry.dispose(); (this.pins.material as THREE.Material).dispose(); this.halo.material.map?.dispose(); this.halo.material.dispose(); this.bark.dispose(); this.heart.dispose(); this.eye.dispose(); (this.shell.material as THREE.Material).dispose(); this.root.removeFromParent(); }
}
const phase = (e: Ev, now: number): number => (now - e.t) / e.dur;
