// Cảnh kết của chương 4, ngoài trời. Thắng: bình minh trên đầm, nơi hang cáo đã ngập, cổng torii đứng giữa mặt nước; số phận con cọp cho ba đường:
// được cứu thì nó cúi đầu lần cuối rồi về rừng, bị giết thì tấm da trải bên hồ, chưa từng gặp thì đèn giấy thả trôi trên mặt nước yên. Thua, ở tầng nào cũng vậy: đêm trước cửa hang mõm cáo, người áo trắng đứng hát trong miệng hang.
// Nạp và mồi shader như `camp-forest.ts`, dùng chung đất, cây và cách bày của nó.
import * as THREE from 'three';
import { merge } from '@hub/core/render/geometry.ts';
import { SH, Sprites } from '@hub/core/render/particles.ts';
import type { Fate } from '../../../shared/types.ts';
import { actorMaterial, makeUniforms, MATTER } from './actor-material.ts';
import { Actor } from './actors.ts';
import { loadSolids } from './assets.ts';
import { ground, high, pupils, rand, setter, sky, smooth, type EndScene, type Geos, type Lamp, type Tone } from './camp-forest.ts';
import { paint } from './camp-set.ts';
import { loadWood } from './forest-shapes.ts';
import { surface } from './materials.ts';
import { FOES, loadRigs } from './rigs.ts';
import { WET } from './stage-forest.ts';

const col = new THREE.Color(), tmp = new THREE.Color();
const MORN: Tone = { earth: 0xb09c88, moss: 0x8a9e70, bark: 0x6e5248, leaf: [0x9ab070, 0xc08a5a, 0x7c9c66], low: 0x8ea860, stone: 0xa8a4a0, bamboo: 0xffffff };
const DARK: Tone = { earth: 0x4e5668, moss: 0x42526a, bark: 0x54483f, leaf: [0x486068, 0x547078, 0x3c5660], low: 0x4c6872, stone: 0x6c7688, bamboo: 0xffffff };

/** trang thử: bắt đầu cảnh từ giây này */ export const LAKE = { from: 0 };
/** mép nước theo x: bên phải bờ lùi vào sâu, rừng ở đó */
const shore = (x: number) => -4.7 + Math.sin(x * 0.45 + 0.6) * 0.35 - smooth(6.5, 12, x) * 11 + smooth(-7, -12, x) * 1.6;
/** mặt nước thấp hơn bờ */ const LEVEL = -0.16;
/** cổng lệch trái, Núi Cáo lệch phải: giữa màn hình là tên trận và lời kết */ const GATE = { x: -7.7, z: -24, tall: 5 }, /** mặt trời mọc ở hõm núi, thẳng sau lưng cổng */ SUN = { x: -12.4, y: 3, z: -47 }, PEAK = 15, PETALS = 120, LAMPS = 9;
/** cọp: đứng, cúi đầu, rồi đi (giây) */ const BOW = 2.4, GO = 6.6, PACE = 1.55;
/** cọp cúi đầu về phía này (x, z): chếch ra người xem, không thì đội bốn người có người che mất mặt nó */ const FACE = [3.9, 3.1] as const;
/** đường cọp về rừng; điểm đầu là chỗ đứng cúi đầu */
const TRAIL: [number, number][] = [[7.5, -4.6], [9.1, -5.6], [11, -8.2], [13.4, -12.4], [15.5, -17]];

/** dãy núi xa, tô sẵn màu sương; đỉnh giữa có hai tai: Núi Cáo đã sụt */
function hills(): THREE.BufferGeometry {
  const ridge = (z: number, hex: number, foot: number, y: (x: number) => number) => {
    const g = new THREE.PlaneGeometry(130, 1, 260, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), p.getY(i) > 0 ? y(p.getX(i)) : LEVEL, z);
    paint(g, (_x, v) => col.setHex(hex).lerp(tmp.setHex(foot), 1 - smooth(0, 6, v)));
    return g.toNonIndexed();
  };
  const bump = (x: number, c: number, w: number, h: number) => Math.max(0, h * (1 - Math.abs(x - c) / w));
  /** tai cáo trên lưng núi: sườn lõm, chót hơi ngả ra ngoài */ const ear = (x: number, c: number) => 2.7 * Math.max(0, 1 - (x < c ? (c - x) / 2.5 : (x - c) / 4)) ** 1.5;
  return merge([
    ridge(-46, 0xc79aa8, 0xf0c4b0, (x) => 3.4 + Math.sin(x * 0.11 + 1) * 1.2 + Math.sin(x * 0.27) * 0.6 + bump(x, -28, 12, 4.4) + bump(x, 27, 15, 5.2) - 3.4 * Math.exp(-(((x - SUN.x) / 7) ** 2))),
    // Núi Cáo: lưng võng xuống, hai bên còn hai chỏm nhọn như tai cáo
    ridge(-41, 0x9a7c94, 0xe0b0a8, (x) => 0.9 + Math.sin(x * 0.19 + 2) * 0.3 + 3.1 * Math.exp(-(((x - PEAK) / 9.5) ** 4)) + ear(x - PEAK, -6) + ear(PEAK - x, -6)),
    ridge(-36, 0x6e6a78, 0xc09c9c, (x) => 0.5 + Math.abs(Math.sin(x * 1.7) * 0.22 + Math.sin(x * 0.63) * 0.34) + smooth(14, 34, Math.abs(x)) * 2.2),
  ]);
}

/** Mặt hồ: màu trời soi xiên, vệt nắng vỡ theo gợn, vòng gợn quanh chân cổng. Không ghi độ sâu để bóng soi (`mirror`) vẽ đè lên được. */
function lake(sun: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const g = new THREE.PlaneGeometry(130, 42).rotateX(-Math.PI / 2).translate(0, LEVEL, -24);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    depthWrite: false, uniforms: { t: { value: 0 }, sun: { value: sun }, gate: { value: new THREE.Vector2(GATE.x, GATE.z) }, legs: { value: 2.4 }, deep: { value: new THREE.Color(0x3f6f86) }, low: { value: new THREE.Color(0xf2b9a0) }, high: { value: new THREE.Color(0x9fb4d4) }, gold: { value: new THREE.Color(0xffd9a0) } },
    vertexShader: 'varying vec3 p; varying vec3 e; void main(){ p = position; vec4 w = modelMatrix * vec4(position, 1.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float t, sun, legs; uniform vec2 gate; uniform vec3 deep, low, high, gold; varying vec3 p; varying vec3 e;
void main(){
  float far = smoothstep(-6., -40., p.z), calm = 1. - far * .7;
  float a = sin(p.x * .9 + p.z * 2.3 + t * .7) + sin(p.x * -1.7 + p.z * 3.1 - t * .9) * .7 + sin(p.x * .35 + p.z * 5.3 + t * 1.3) * .5;
  float rip = 0.;
  for (int i = 0; i < 2; i++) { float d = distance(p.xz * vec2(1., 1.6), (gate + vec2(float(i) * 2. - 1., 0.) * vec2(legs, 1.)) * vec2(1., 1.6)); rip += sin(d * 5. - t * 1.6) * exp(-d * .9); }
  vec3 v = normalize(e); float up = clamp(v.y + (a * .012 + rip * .03) * calm, 0., 1.), f = pow(1. - up, 5.);
  vec3 c = mix(deep, mix(high, low, smoothstep(.35, .95, f + far * .5)), clamp(.22 + f * .95, 0., 1.));
  // vệt nắng: dải sáng từ chân trời về phía người xem, vỡ thành vảy
  float w = 1.3 + (-p.z) * .05, lane = exp(-pow((p.x - sun) / w, 2.)), chip = smoothstep(.35, 1.5, a + sin(p.x * 6. + p.z * 11. + t * 2.) * .5);
  c += gold * lane * (chip * .95 + far * .5) * smoothstep(-4.5, -10., p.z);
  c += vec3(1., .9, .8) * max(0., rip) * .22;
  gl_FragColor = vec4(c, 1.);
}`,
  }));
  m.renderOrder = 1;
  return m;
}
/** bóng của cổng trên mặt nước: lật hình qua mặt hồ rồi ép từng đỉnh về đúng chỗ tia nhìn chạm mặt nước, nên bờ và người che nó như che mặt nước còn đáy hồ thì không; mờ dần xuống đáy, rung theo gợn */
function mirror(g: THREE.BufferGeometry, tall: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, tall: { value: tall }, level: { value: LEVEL + 0.01 } },
    vertexShader: 'attribute vec3 color; uniform float t, tall, level; varying vec3 c; varying float k; varying vec3 w; void main(){ c = color; vec4 p = modelMatrix * vec4(position, 1.); k = position.y / tall; w = p.xyz; p.x += sin(p.y * 4. + t * 1.8) * .05 * k; vec3 q = mix(cameraPosition, p.xyz, (level - cameraPosition.y) / min(-.01, p.y - cameraPosition.y)); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }',
    fragmentShader: 'uniform float t; varying vec3 c; varying float k; varying vec3 w; void main(){ gl_FragColor = vec4(c * .62 + vec3(.16, .1, .1), (.72 - k * .4) * (.8 + .2 * sin(w.y * 9. + w.x * 2. + t * 2.2))); }',
  }));
  m.scale.y = -1; m.renderOrder = 2;
  return m;
}
/** kéo hình về đúng chiều cao, gốc ở giữa chân */
export function fitTall(src: THREE.BufferGeometry | undefined, tall: number): THREE.BufferGeometry | undefined {
  if (!src) return undefined;
  const g = src.clone(); g.computeBoundingBox();
  const b = g.boundingBox!;
  return g.translate(0, -b.min.y, 0).scale(tall / (b.max.y - b.min.y), tall / (b.max.y - b.min.y), tall / (b.max.y - b.min.y));
}
/** tấm da căng trên giá ở hội đêm (`hide` trong fair.glb, ngả ra sau 14 độ): gỡ xuống cho nằm phẳng, lông ngửa lên trời, đầu về phía người xem */
export function spread(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone(); g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3());
  return g.translate(-c.x, -c.y, -c.z).rotateX((14 * Math.PI) / 180 - Math.PI / 2).rotateY(Math.PI);
}

export class LakeEnd implements EndScene {
  readonly win = new THREE.Group(); readonly lose = new THREE.Group(); floor = 1; fate: Fate | undefined; ready = false;
  private loading: Promise<void> | null = null; private age = 0; private tiger: Actor | null = null; private singer: Actor | null = null;
  private pelt = new THREE.Group(); private gate: THREE.Mesh | null = null; private water: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null; private shade: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private petals: THREE.InstancedMesh | null = null; private boats: THREE.InstancedMesh | null = null; private half = 9; private walked = 0; private legs: number[] = [];
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);
  private solid = surface({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }); private glow = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0xffb060).multiplyScalar(1.5) });
  constructor() { for (let i = 1; i < TRAIL.length; i++) this.legs.push(Math.hypot(TRAIL[i][0] - TRAIL[i - 1][0], TRAIL[i][1] - TRAIL[i - 1][1])); }

  load(floor: number): Promise<void> {
    this.floor = floor;
    return (this.loading ??= Promise.all([loadSolids('pass'), loadSolids('fair'), loadWood(), loadRigs([FOES.tiger, FOES.singer])]).then(async ([pass, fair]) => {
      // tải xong giữa trận: mỗi cảnh dựng ở một khung riêng cho khỏi khựng
      await new Promise((r) => setTimeout(r, 30)); this.buildWin(pass, fair);
      await new Promise((r) => setTimeout(r, 30)); this.buildLose(pass);
      this.ready = true;
    }));
  }
  private add(zone: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material = this.solid, cast = true): THREE.Mesh { const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = true; zone.add(o); return o; }

  private buildWin(pass: Geos, fair: Geos): void {
    this.add(this.win, ground(MORN, (x, z) => smooth(0.5, -0.9, z - shore(x)) * 1.5), this.solid, false);
    const s = setter(pass, MORN, 41), on = (x: number, z: number) => z > shore(x) + 0.5;
    for (let i = 0; i < 26; i++) { const x = 11.5 + s.r() * 16, z = -6 - s.r() * 19; if (on(x, z)) s.tree((1 + (i % 3)) as 1 | 2 | 3, x, z, 0.8 + s.r() * 0.35); }
    for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1, x = side * (5.4 + s.r() * 9), z = 3 - s.r() * 12, k = s.r(); if (on(x, z)) s.low(k < 0.45 ? 'fern' : k < 0.75 ? 'shrub' : 'pebble', x, z, 0.6 + s.r() * 0.5); }
    // lau và đá ở mép nước
    for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * (2.6 + s.r() * 8.5); s.low(i % 4 === 3 ? 'pebble' : 'fern', x, shore(x) + 0.1 + s.r() * 0.5, 0.55 + s.r() * 0.4); }
    const cherry = (x: number, z: number, k: number, yaw: number) => { s.put(fair.get('sakura'), x, z, yaw, k); s.put(fair.get('sakura_top'), x, z, yaw, k); };
    cherry(-8.2, -3.4, 1.25, 0.6); cherry(-12.5, -2.2, 1.1, 2.4); cherry(9.6, -2.6, 1, 4);
    s.thing('toro', -5.9, -3.3, 0.3, 1.1); s.thing('toro', 6.9, -5.6, -0.3, 1);
    this.add(this.win, s.done());
    for (const [x, z, k] of [[-5.9, -3.3, 1.1], [6.9, -5.6, 1]]) { const g = pass.get('toro_glow'); if (g) { const o = this.add(this.win, g, this.glow, false); o.position.set(x, high(x, z), z); o.scale.setScalar(k); } }
    const far = this.add(this.win, hills(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), false); far.receiveShadow = false;
    const sun = this.add(this.win, new THREE.CircleGeometry(1.7, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd690).multiplyScalar(1.5), fog: false }), false); sun.receiveShadow = false; sun.position.set(SUN.x, SUN.y, SUN.z);
    this.water = lake(GATE.x); this.win.add(this.water);
    const gate = fitTall(pass.get('torii'), GATE.tall);
    if (gate) {
      gate.computeBoundingBox(); this.water.material.uniforms.legs.value = gate.boundingBox!.max.x * 0.72;
      const o = (this.gate = this.add(this.win, gate, this.solid, false)); o.position.set(GATE.x, LEVEL - 0.35, GATE.z);
      this.shade = mirror(gate, GATE.tall); this.shade.position.set(GATE.x, LEVEL + 0.35, GATE.z); this.win.add(this.shade);
    }
    const cub = (this.tiger = new Actor(FOES.tiger, false)); cub.mesh.castShadow = true; pupils(cub); this.win.add(cub.root);
    this.buildPelt(fair);
    const petal = new THREE.CircleGeometry(0.085, 5).scale(1, 0.7, 1);
    this.petals = new THREE.InstancedMesh(petal, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PETALS); this.petals.frustumCulled = false; this.petals.renderOrder = 3;
    for (let i = 0; i < PETALS; i++) this.petals.setColorAt(i, col.setHex([0xffc4d4, 0xffdce4, 0xf6a8c0][i % 3]));
    // đèn giấy thả trôi: thân giấy sáng, chân là miếng gỗ
    const paper = new THREE.BoxGeometry(0.5, 0.52, 0.5).translate(0, 0.36, 0), foot = new THREE.BoxGeometry(0.72, 0.1, 0.72).translate(0, 0.05, 0);
    paint(paper, (_x, y) => col.setHex(0xffb25a).multiplyScalar(1.5 - y * 0.7)); paint(foot, () => col.setHex(0x5a3a2c));
    this.boats = new THREE.InstancedMesh(merge([paper.toNonIndexed(), foot.toNonIndexed()]), new THREE.MeshBasicMaterial({ vertexColors: true }), LAMPS); this.boats.frustumCulled = false; this.boats.renderOrder = 3;
    this.win.add(this.petals, this.boats, sky(0xffc9a6, 0x8fa6d0, 0xffe0a0, [SUN.x, SUN.y - 14], 0.75));
  }
  /** tảng đá nghiêng bên hồ, tấm da trải trên đó cho người xem thấy trọn */
  private buildPelt(fair: Geos): void {
    const hide = fair.get('hide'), tilt = 0.62;
    const slab = new THREE.CylinderGeometry(1.75, 2.1, 0.9, 9, 1).scale(1, 1, 0.92); paint(slab, (x, y, z) => col.setHex(0x8c8890).multiplyScalar(y > 0.4 ? 1.12 : 0.72 + rand(Math.round(x * 3 + z * 5)) * 0.2));
    const bed = new THREE.Group(); bed.rotation.x = tilt; bed.position.y = 0.42;
    const rock = this.add(bed, slab.toNonIndexed()); rock.geometry.computeVertexNormals();
    if (hide) {
      // màu đỉnh của da và của cọp là một, nên dùng cùng vật liệu nhân vật (kênh thứ tư: loại bề mặt, lông cọp là 0); vật liệu đồ vật tăng độ tươi làm da ngả cam
      const g = spread(hide), c = g.attributes.color, rgba = new Float32Array(c.count * 4), u = makeUniforms();
      for (let i = 0; i < c.count; i++) rgba.set([c.getX(i), c.getY(i), c.getZ(i), MATTER.cloth], i * 4);
      g.setAttribute('color', new THREE.BufferAttribute(rgba, 4)); u.uRim.value.set(FOES.tiger.rim);
      const fur = actorMaterial(u); fur.side = THREE.DoubleSide;
      this.add(bed, g, fur).position.y = 0.53;
    }
    this.pelt.add(bed); this.pelt.rotation.y = -0.3; this.win.add(this.pelt);
  }
  private buildLose(pass: Geos): void {
    this.add(this.lose, ground(DARK), WET, false);
    const s = setter(pass, DARK, 53), pine = (x: number, z: number, k: number) => { const yaw = s.r() * 6.28; s.put(pass.get('pine'), x, z, yaw, k, DARK.bark); s.put(pass.get('pine_top'), x, z, yaw, k, DARK.leaf[Math.floor(s.r() * 3)]); };
    s.thing('cave_mouth', 0, -9.5, 0, 1, undefined, 0);
    for (const [n, x, z, yaw, k] of [['cliff_a', -8.8, -10.4, 0.3, 1.1], ['cliff_b', 8.9, -10.6, -0.3, 1.05], ['cliff_b', -14.2, -9, 0.5, 1.1], ['cliff_a', 14.4, -9.2, -0.5, 1.15]] as const) s.thing(n, x, z, yaw, k);
    for (const [x, z, k] of [[-6.9, -5.4, 0.85], [7.6, -5.8, 0.9], [-10.6, -4.2, 1], [11.4, -4.6, 1], [-13.6, -1.6, 1.05], [14.6, -2.2, 1.1]]) pine(x, z, k);
    for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : -1, x = side * (4.6 + s.r() * 10), z = 2.5 - s.r() * 9.5, k = s.r(); s.low(k < 0.4 ? 'fern' : k < 0.65 ? 'shrub' : 'pebble', x, z, 0.6 + s.r() * 0.5); }
    for (const x of [-4, 4]) { s.thing('toro', x, -5.2, 0, 1.15); const g = pass.get('toro_glow'); if (g) { const o = this.add(this.lose, g, this.glow, false); o.position.set(x, high(x, -5.2), -5.2); o.scale.setScalar(1.15); } }
    s.put(pass.get('shimenawa'), 0, -6.2, 0, 1, 0xffffff, 4.35);
    this.add(this.lose, s.done());
    const eyes = pass.get('cave_mouth_glow'); if (eyes) this.add(this.lose, eyes, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc060).multiplyScalar(1.7) }), false).position.set(0, 0, -9.5);
    const a = (this.singer = new Actor(FOES.singer, false)); a.reset(0, -12, 0); a.both('Idle', 0.01); this.lose.add(a.root);
    this.lose.add(sky(0x2a3a5c, 0x0e1428, 0x8090c8, [14, 9], 0.3));
  }

  start(): void {
    this.age = LAKE.from; this.walked = 0;
    const a = this.tiger;
    if (a) { a.reset(...TRAIL[0], -1.05); a.both('tiger/idle', 0.01); }
  }
  /** màn hình dọc: cọp, tấm da và cổng vào gần giữa để không bị cắt */
  fit(half: number): void {
    this.half = half;
    const x = half < 7 ? GATE.x + 2.3 : GATE.x, u = this.water?.material.uniforms;
    if (!u || !this.gate || this.gate.position.x === x) return;
    this.gate.position.x = this.shade!.position.x = u.gate.value.x = u.sun.value = x;
  }
  lamps(win: boolean, t: number): readonly [Lamp, Lamp] {
    if (win) return [[0xffd8c0, 15, 15, 0, 4, 5], [0xffc890, 6, 8, 2.5, 3, 2]];
    return [[0xa0b4e0, 17, 15, 0, 5, 4.5], [0xbcd0ff, 10 + Math.sin(t * 1.3) * 2, 8, 0, 3.2, -6.6]];
  }

  private stroll(dt: number): void {
    const a = this.tiger!, was = this.age - dt, pass = (at: number) => was < at && this.age >= at, near = Math.min(0, this.half - 1.9 - TRAIL[0][0]);
    if (pass(BOW)) a.both('tiger/bow', 0.35, 0.72, true, true, 1.35);
    if (pass(GO)) a.both('tiger/walk', 0.4, PACE / 1.5);
    let [x, z] = TRAIL[0], yaw = Math.atan2(FACE[0] - x, FACE[1] - z);
    if (this.age > GO) {
      let left = (this.walked = (this.age - GO) * PACE), i = 0;
      while (i < this.legs.length - 1 && left > this.legs[i]) left -= this.legs[i++];
      const k = Math.min(1, left / this.legs[i]), [p, n] = [TRAIL[i], TRAIL[i + 1]]; x = p[0] + (n[0] - p[0]) * k; z = p[1] + (n[1] - p[1]) * k; yaw = Math.atan2(n[0] - p[0], n[1] - p[1]);
    }
    // xoay người từ từ, không quay phắt
    const turn = Math.atan2(Math.sin(yaw - a.yaw), Math.cos(yaw - a.yaw)), step = this.age > GO ? Math.sign(turn) * Math.min(Math.abs(turn), dt * 1.9) : turn;
    a.move(dt, x + near, z, a.yaw + step); a.yaw += step; a.root.rotation.y = a.yaw; a.root.position.y = high(x + near, z);
    a.animate(dt);
    a.root.visible = this.walked < this.legs.reduce((n, v) => n + v, 0);
  }
  updateWin(dt: number, t: number, x0: number, P: Sprites): void {
    this.age += dt;
    const saved = this.fate === 'saved', slain = this.fate === 'slain';
    this.tiger!.root.visible = saved; if (saved) this.stroll(dt);
    this.pelt.visible = slain; if (slain) { const x = Math.min(6.5, this.half - 2.1); this.pelt.position.set(x, high(x, -2.9), -2.9); }
    this.water!.material.uniforms.t.value = t; if (this.shade) this.shade.material.uniforms.t.value = t;
    const L = this.petals!;
    for (let i = 0; i < PETALS; i++) {
      // hai phần ba bay, một phần ba đã đáp xuống nước, trôi chậm sang phải
      if (i % 3) {
        const u = (t * (0.03 + rand(i) * 0.035) + rand(i + 7)) % 1;
        this.v.set((rand(i + 1) - 0.5) * 26 + u * 4 + Math.sin(t * 0.7 + i) * 0.8, 7.6 - u * 7.7, -10 + rand(i + 2) * 12.5); this.e.set(t * 1.2 + i, t * 0.7 + i * 2, i);
      } else {
        const x = ((rand(i + 3) * 30 + t * 0.12) % 30) - 15, z = -6.2 - rand(i + 4) * 11;
        this.v.set(x, LEVEL + 0.03, Math.min(z, shore(x) - 0.9)); this.e.set(-Math.PI / 2, 0, i + Math.sin(t * 0.3 + i) * 0.4);
      }
      L.setMatrixAt(i, this.m.compose(this.v, this.q.setFromEuler(this.e), this.one));
    }
    L.instanceMatrix.needsUpdate = true;
    const B = this.boats!; B.visible = !this.fate;
    if (!this.fate) {
      for (let i = 0; i < LAMPS; i++) {
        const x = -8.4 + i * 2.05 + rand(i + 60) * 0.9 + Math.sin(t * 0.13 + i * 2) * 0.35, z = -7.2 - rand(i + 70) * 6, y = LEVEL + Math.sin(t * 1.1 + i * 1.7) * 0.03;
        B.setMatrixAt(i, this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(0, rand(i) * 3 + t * 0.06, 0)), this.one));
        P.push(x0 + x, y + 0.4, z + 0.3, SH.GLOW, 1.7, 1.5, 1, 0.62, 0.25, 0.34 + Math.sin(t * 5 + i * 3) * 0.04);
      }
      B.instanceMatrix.needsUpdate = true;
    }
    // sương mỏng trên mặt nước lúc mới sáng
    for (let i = 0; i < 16; i++) { const x = ((rand(i + 200) * 30 + t * 0.16) % 30) - 15; P.push(x0 + x, 0.25, -8 - rand(i + 210) * 12, SH.SMOKE, 5.4, 0.9, 1, 0.8, 0.72, 0.12 * Math.min(1, (15 - Math.abs(x)) / 3), i); }
  }
  updateLose(dt: number, t: number, x0: number, P: Sprites): void {
    const a = this.singer!;
    a.animate(dt); a.root.rotation.y = Math.sin(t * 0.45) * 0.12; a.root.position.y = 0.05 + Math.sin(t * 0.9) * 0.05;
    P.push(x0, 1.5, -12.3, SH.GLOW, 3.4, 4.2, 0.55, 0.68, 1, 0.2 + Math.sin(t * 1.3) * 0.04);
    // tiếng hát: đốm sáng thả ra khỏi miệng hang, bay tới chỗ người nằm
    for (let i = 0; i < 20; i++) {
      const u = (t * (0.05 + rand(i) * 0.03) + rand(i + 20)) % 1, w = (rand(i + 40) - 0.5) * (1.5 + u * 9);
      P.push(x0 + w + Math.sin(t * 0.8 + i) * 0.3, 1.9 + Math.sin(u * 5 + i) * 0.5 + u * 0.8, -8.4 + u * 9.5, SH.GLOW, 0.13, 0.13, 0.75, 0.85, 1, Math.sin(u * Math.PI) * 0.75);
    }
    // lửa cáo
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, x = s * (5 + (i >> 1) * 1.9) + Math.sin(t * 0.6 + i * 2) * 0.4, y = 1.7 + (i >> 1) * 0.5 + Math.sin(t * 1.1 + i) * 0.25, z = -6.4 + (i >> 1) * 1.1;
      P.push(x0 + x, y, z, SH.FLAME, 0.42, 0.66 + Math.sin(t * 9 + i * 2) * 0.05, 0.35, 0.72, 1, 0.9, i); P.push(x0 + x, y, z, SH.GLOW, 1.6, 1.6, 0.2, 0.5, 1, 0.3);
    }
    for (const s of [-1, 1]) P.push(x0 + s * 4, 1.5, -4.9, SH.GLOW, 1.9, 1.6, 1, 0.6, 0.25, 0.32);
    for (let i = 0; i < 20; i++) { const x = ((rand(i + 400) * 24 + t * 0.2) % 24) - 12; P.push(x0 + x, 0.3, -8 + rand(i + 500) * 7, SH.SMOKE, 4.4, 1.2, 0.2, 0.24, 0.4, 0.13 * Math.min(1, (12 - Math.abs(x)) / 3), i); }
  }
}
