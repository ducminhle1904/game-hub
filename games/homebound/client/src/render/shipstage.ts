// Trong tàu Hải Âu: cảnh menu (tàu còn lành) và màn mở đầu (cháy, thủng, ôm thùng về khoang).
// Mọi mesh và đèn tạo sẵn; giữa trận chỉ ẩn hiện, dời chỗ, đổi cường độ.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { gloss } from '@hub/core/render/mirror.ts';
import { SHIP } from '../../../shared/config.ts';
import { CEIL, DOORS, POD, ROOMS, type ShipMap } from '../../../shared/ship.ts';
import type { CampState, ShipState, SnapPlayer, V3 } from '../../../shared/types.ts';
import type { MenuSpot, ShipStageApi } from '../contracts.ts';
import { solid, patch } from './materials.ts';
import { bend } from './bend.ts';
import { disposeTree, loadParts, planet, stars, type Parts } from './space.ts';

/** FOV dọc mà các góc máy menu được canh theo */
export const SHIP_FOV = 50;

type Spot = Exclude<MenuSpot, 'deck'>;
type ShipFire = ShipState['fires'][number];
const PROPS: readonly Spot[] = ['helm', 'radio', 'locker', 'panel'];
/** góc máy: điểm nhìn, hướng từ vật ra máy (x, z), quãng, độ cao máy, vị trí ngang của vật trên hình (-1..1) */
const SHOTS: Record<Spot, readonly [number, number, number, number, number, number, number, number]> = {
  helm: [2.1, 1.25, -19.7, -0.12, 1, 2.6, 1.9, 0.42],
  radio: [-2.15, 1.35, -19.7, 0.1, 1, 2.2, 1.75, 0.42],
  locker: [4.2, 1.3, -19.3, -0.47, 0.88, 3.55, 1.75, 0.4],
  panel: [-4.15, 1.4, -19.4, 0.47, 0.88, 2.75, 1.75, 0.42],
};
// hai đèn trần, đèn hắt cho ba người, hai góc, một ánh hành tinh xanh hắt qua kính: x, y, z, màu, độ sáng
const MENU_LIGHTS: readonly (readonly [number, number, number, number, number])[] = [[-3, 2.9, -17.4, 0xffc27a, 7], [3, 2.9, -17.4, 0xffc27a, 7], [1.2, 2.6, -13.6, 0xffe4c4, 9], [-3.6, 2.4, -14.5, 0xffb060, 4], [-2, 2.2, -19.2, 0x6fc8ff, 3], [0, 2.9, -8, 0xffc27a, 5]];
// một hàng ngang sát máy ở góc deck: đầu thấp hơn bàn lái và bốn vật bấm được, không ai che ai
const HEROES = [{ x: -1.85, y: 0, z: -15.65, yaw: 0 }, { x: 0, y: 0, z: -15.65, yaw: 0 }, { x: 1.85, y: 0, z: -15.65, yaw: 0 }];
/** góc deck: cao, chúi (rad), quãng tối thiểu tới vách mũi, nửa bề ngang cần thấy ở đó */
const DECK = { h: 3.12, pitch: 0.38, dist: 7.4, half: 5.6 };

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) =>
  m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz)));
const roomOf = (x: number, z: number) => Object.values(ROOMS).findIndex(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
const flat = (color: number, k = 1, o: THREE.MeshBasicMaterialParameters = {}) => bend(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...o }));
const glowing = (o: THREE.MeshBasicMaterialParameters = {}) => flat(0xffffff, 1, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...o });

/** hạt mềm trong shader: khói (trộn thường) và tia lửa (cộng sáng) */
/** nhịp đèn báo động 0..1; giảm chuyển động thì sáng gần đều, thở rất chậm */
export const alarmBeat = (t: number, danger: number, still: boolean): number => (still ? 0.7 + 0.08 * Math.sin(t * 1.2) : 0.5 + 0.5 * Math.sin(t * (4 + danger * 5)));

function puffs(n: number, seed: number, spark: boolean): { points: THREE.Points; u: { uT: { value: number }; uA: { value: number } }; base: THREE.BufferAttribute } {
  const rand = rng(seed), S4 = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) S4[i] = rand();
  const g = new THREE.BufferGeometry(), base = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  g.setAttribute('position', base); g.setAttribute('seed', new THREE.BufferAttribute(S4, 4));
  const u = { uT: { value: 0 }, uA: { value: 0 } };
  const mat = bend(patch(new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: spark ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute vec4 seed; uniform float uT; varying float vA;
void main(){ vec3 transformed = position;
  ${spark
    // tia lửa: mỗi chùm bắn ra rồi rơi, nghỉ, bắn lại
    ? 'float k = fract(uT * (.5 + seed.w * .4) + seed.z); float burst = step(k, .4); vec3 v = vec3(seed.x - .5, seed.y * .3, seed.z - .5) * 3.; transformed += v * k + vec3(0., -5. * k * k, 0.); vA = burst * (1. - k / .4);'
    : 'float k = fract(uT * .05 * (.5 + seed.w) + seed.x); transformed += vec3((seed.x - .5) * 3. + sin(uT * .4 + seed.w * 30.) * .4, seed.y * .45, (seed.z - .5) * 3. + cos(uT * .3 + seed.y * 20.) * .4); vA = sin(k * 3.1416);'}
  #include <project_vertex>
  gl_PointSize = min(400., ${spark ? '.05' : '1.5'} * projectionMatrix[1][1] * 450. / -mvPosition.z); }`,
    fragmentShader: `uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
  gl_FragColor = vec4(${spark ? 'vec3(3., 1.8, .6)' : 'vec3(.09, .075, .09)'}, vA * uA * (1. - d * d)); }`,
  }), spark ? 'shipSpark' : 'shipSmoke', () => {}));
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false; points.renderOrder = spark ? 4 : 3; if (spark) points.userData.quick = 'true';
  return { points, u, base };
}

const FLAMES = 9, PAPERS = 16;

export class ShipStage implements ShipStageApi {
  readonly root = new THREE.Group();
  readonly hot: Record<Spot, V3> = { helm: { x: 2.1, y: 1.6, z: -19.55 }, radio: { x: -2.2, y: 1.5, z: -19.7 }, locker: { x: 4.2, y: 1.73, z: -19.7 }, panel: { x: -4.65, y: 1.65, z: -19.7 } };
  readonly heroes = HEROES;
  private readonly body = new THREE.Group();
  private readonly space = new THREE.Group();
  private readonly menuOnly = new THREE.Group();
  private readonly play = new THREE.Group();
  /** vách sau buồng lái và hành lang: menu bỏ đi để máy lùi được khi màn hình hẹp */ private readonly back: THREE.Object3D[] = [];
  private readonly lights: THREE.PointLight[] = [];
  private readonly ambient = new THREE.HemisphereLight(0xffe6c8, 0x4a3a55, 0.9);
  private map: ShipMap | null = null;
  private state: CampState | null = null;
  private star = stars(900, 90, 5);
  private globe = planet(0x2f7d6c, 0x8fbf6a, 0x7fd8ff, 0xe8b98a);
  private lever!: THREE.Mesh; private needle!: THREE.Mesh; private blink!: THREE.InstancedMesh;
  private outline = {} as Record<Spot, THREE.Mesh>;
  private alarm!: THREE.MeshBasicMaterial;
  private glows: THREE.MeshBasicMaterial[] = [];
  private flames!: THREE.InstancedMesh; private scorch!: THREE.InstancedMesh;
  private holes!: THREE.InstancedMesh; private patches!: THREE.InstancedMesh; private papers!: THREE.InstancedMesh; private hiss!: THREE.InstancedMesh;
  private crates!: THREE.InstancedMesh; private marks!: THREE.InstancedMesh; private lintels!: THREE.InstancedMesh;
  private smoke = puffs(150, 11, false);
  private sparks = puffs(120, 12, true);
  private readonly seen = new Set<number>();
  private readonly time = { value: 0 };
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private spot: MenuSpot = 'deck';

  async build(map: ShipMap, onProgress?: (k: number) => void): Promise<void> {
    const [part, desk] = await Promise.all([loadParts('haiau'), loadParts('cockpit')]);
    // dựng lại thì tự dọn tàu cũ; đặt sau await để hai lần gọi chồng nhau cũng chỉ còn một tàu
    this.dispose();
    this.map = map;
    onProgress?.(0.6);
    // sàn và mặt bàn đánh bóng ở mức high: chỉ mặt ngửa soi bóng nên dùng chung cho cả thân tàu
    const mat = gloss(solid({ roughness: 0.75 }, 1.12), { amount: 0.4, rim: 0.85, blur: 0.35, far: 6 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.body) => { const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    for (const name of ['lab', 'cargo', 'engine', 'bay', 'ceil']) add(trim(part(name)), mat);
    const [nose, aft] = split(trim(part('bridge')), -12.4);
    add(nose, mat);
    this.back.push(add(aft, mat), add(part('hall'), mat));
    for (const name of ['bridge', 'hall', 'lab', 'cargo', 'engine', 'bay']) {
      const m = bend(new THREE.MeshBasicMaterial({ vertexColors: true }));
      this.glows.push(m);
      add(trim(part(`${name}Glow`)), m);
    }
    this.alarm = bend(new THREE.MeshBasicMaterial({ color: 0x401010 }));
    add(part('alarm'), this.alarm);
    // vật rời xoay quanh gốc riêng: gốc đọc từ file
    const local = (from: Parts, n: string) => { const at = from.at(n); return from(n).translate(-at.x, -at.y, -at.z); };
    const place = (from: Parts, n: string) => { const mesh = add(local(from, n), mat); mesh.position.copy(from.at(n)); return mesh; };
    const meshes = Object.fromEntries((['helm', 'radio', 'locker', 'panel'] as const).map((n) => [n, place(desk, n)])) as Record<Spot, THREE.Mesh>;
    const base = place(desk, 'leverBase');
    this.lever = place(desk, 'lever');
    place(part, 'podIn');
    // cần gạt phóng khoang: chép cả bệ lẫn cần từ buồng lái, quay mặt về phía cửa
    for (const src of [base, this.lever]) {
      const copy = src.clone();
      copy.position.set(map.lever.x, 0.9, map.lever.z); copy.rotation.y = Math.PI;
      this.body.add(copy);
    }

    // viền sáng của góc đang chọn: vỏ lật mặt, phình theo pháp tuyến
    const edge = bend(patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(2.2), side: THREE.BackSide }), 'shipEdge', (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * .022;');
    }));
    for (const k of PROPS) {
      const src = k === 'helm' ? this.lever : meshes[k];
      // vỏ riêng bỏ chi tiết nhỏ: phình cả chi tiết thì sáng lọt thành sọc
      const o = new THREE.Mesh(local(desk, k === 'helm' ? 'leverEdge' : `${k}Edge`), edge);
      o.visible = false; src.add(o); this.outline[k] = o;
    }
    // kim radio và đèn nhấp nháy trên bảng điện
    this.needle = add(new THREE.BoxGeometry(0.016, 0.15, 0.012), flat(0xff4a3a, 1.6), this.menuOnly);
    this.needle.position.set(-1.96, 1.29, meshes.radio.position.z + 0.23);
    this.blink = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.07, 0.03), flat(0xffffff, 2), 6);
    for (let i = 0; i < 6; i++) {
      const u = -0.29 + (i % 3) * 0.29, v = i < 3 ? 1.02 : 1.92, w = 0.19, a = (28 * Math.PI) / 180;
      put(this.blink, i, -4.2 + u * Math.cos(a) + w * Math.sin(a), v, meshes.panel.position.z - u * Math.sin(a) + w * Math.cos(a), 1, 1, 1, a);
      this.blink.setColorAt(i, C.set(0x7dff8a));
    }
    this.menuOnly.add(this.blink);

    // ngoài kính
    this.globe.position.set(-9, 4.2, -44); this.globe.scale.setScalar(4.2);
    this.star.points.position.set(0, 1.5, -20);
    this.space.add(this.star.points, this.globe);

    // lửa: lưỡi nhọn cộng sáng, liếm trong shader
    const cone = new THREE.ConeGeometry(0.5, 1, 6, 4, true).translate(0, 0.5, 0);
    const tint = new Float32Array(cone.attributes.position.count * 3);
    for (let i = 0; i < cone.attributes.position.count; i++) { const h = cone.attributes.position.getY(i); tint.set([1 - h * 0.2, 0.45 - h * 0.4, 0.07 - h * 0.07].map((v) => Math.max(0.02, v)), i * 3); }
    cone.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    const fire = bend(patch(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff }), 'shipFire', (s) => {
      s.uniforms.uT = this.time;
      s.vertexShader = `uniform float uT;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ float ph = instanceMatrix[3].x * 7. + instanceMatrix[3].z * 11.; float h = position.y;
  transformed.x += sin(uT * 9. + ph + h * 5.) * .22 * h; transformed.z += cos(uT * 7. + ph * 1.7 + h * 4.) * .22 * h;
  transformed.y *= .82 + .28 * sin(uT * 13. + ph) * sin(uT * 5.3 + ph * 2.); }`)}`;
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .85;');
    }));
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, parent: THREE.Object3D = this.play) => {
      const mesh = new THREE.InstancedMesh(g, m, n);
      mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      parent.add(mesh);
      return mesh;
    };
    this.flames = inst(cone, fire, map.fires.length * FLAMES);
    this.scorch = inst(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), flat(0xff6a20, 1, { transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }), map.fires.length);
    // lỗ thủng và miếng vá trên tường
    this.holes = inst(part('hole').scale(1.5, 1.5, 1.5), mat, map.leaks.length);
    this.patches = inst(part('patch').scale(1.6, 1.6, 1.6), mat, map.leaks.length);
    this.hiss = inst(new THREE.BoxGeometry(0.018, 0.018, 1), glowing({ color: 0x9fc8ff, opacity: 0.55 }), map.leaks.length * PAPERS);
    this.papers = inst(new THREE.PlaneGeometry(0.16, 0.22), flat(0xf4eee0, 1, { side: THREE.DoubleSide }), map.leaks.length * 6);
    this.crates = inst(part('crateIn'), mat, map.crates.length);
    for (let i = 0; i < map.crates.length; i++) this.crates.setColorAt(i, C.set(0xffffff));
    this.marks = inst(new THREE.OctahedronGeometry(0.13).scale(1, 1.5, 1), flat(0xffd23f, 2.2), map.crates.length);
    this.lintels = inst(new THREE.BoxGeometry(1, 0.16, 0.05), flat(0xffffff, 1), DOORS.length * 2);
    for (let i = 0; i < DOORS.length * 2; i++) {
      const d = DOORS[i >> 1], side = i & 1 ? 1 : -1, x = d.along === 'z' ? d.x + side * 0.19 : d.x, z = d.along === 'x' ? d.z + side * 0.19 : d.z;
      put(this.lintels, i, x, 2.9, z, d.w * 1.2, 1, 1, d.along === 'z' ? Math.PI / 2 : 0);
      this.lintels.setColorAt(i, C.set(0x2a2e3a));
    }
    this.lintels.count = DOORS.length * 2;
    this.buildGuides();
    this.smoke.points.visible = this.sparks.points.visible = true;
    this.play.add(this.smoke.points, this.sparks.points);

    for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffffff, 0, 9, 1.4); this.lights.push(l); this.body.add(l); }
    this.body.add(this.ambient, this.menuOnly, this.play);
    this.root.add(this.space, this.body);
    this.sync(null);
    onProgress?.(1);
  }

  /** vạch sáng dưới sàn chạy về khoang: dọc hành lang và từ cửa từng phòng ra */
  private buildGuides(): void {
    const at: [number, number, number][] = []; // x, z, hướng
    for (let z = -11; z <= 9.6; z += 1.5) at.push([0, z, 0]);
    for (let z = 11.2; z <= 13; z += 0.9) at.push([0, z, 0]);
    for (const d of DOORS) if (d.along === 'z') for (let i = 0; i < 3; i++) at.push([d.x + Math.sign(d.x) * (1.6 - i * 0.7), d.z, -Math.sign(d.x) * (Math.PI / 2)]);
    for (let z = -15.5; z < -12; z += 1.4) at.push([0, z, 0]);
    const shape = new THREE.Shape([[-0.32, -0.12], [0, 0.18], [0.32, -0.12], [0.32, -0.28], [0, 0.02], [-0.32, -0.28]].map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
    const m = bend(patch(new THREE.MeshBasicMaterial({ color: 0x55ffd0, side: THREE.DoubleSide, transparent: true, depthWrite: false }), 'shipGuide', (s) => {
      s.uniforms.uT = this.time;
      s.vertexShader = `varying float vQ;\n${s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvQ = instanceMatrix[3].z - abs(instanceMatrix[3].x);')}`;
      s.fragmentShader = `uniform float uT; varying float vQ;\n${s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat w = fract(vQ * .16 - uT * .9); diffuseColor.rgb *= 1. + 2.5 * pow(w, 3.); diffuseColor.a = .7 + .3 * w;')}`;
    }));
    const mesh = new THREE.InstancedMesh(geo, m, at.length);
    at.forEach(([x, z, r], i) => put(mesh, i, x, 0.02, z, 1, 1, 1, r));
    mesh.frustumCulled = false;
    this.play.add(mesh);
  }

  sync(s: CampState | null): void {
    if (!s?.ship) this.seen.clear();
    this.state = s?.ship ? s : null;
    const menu = !this.state;
    this.menuOnly.visible = menu; this.play.visible = !menu;
    for (const o of this.back) o.visible = !menu;
    if (menu) for (const k of PROPS) this.outline[k].visible = k === this.spot;
    else for (const k of PROPS) this.outline[k].visible = false;
    for (const m of this.glows) m.color.setScalar(menu ? 1.5 : 0.35);
    if (menu) { this.alarm.color.set(0x5a2418); this.body.position.set(0, 0, 0); }
  }

  update(t: number, dt: number, now: number, cam: V3, players: readonly SnapPlayer[]): void {
    if (!this.map) return;
    this.time.value = t;
    this.star.t.value = t;
    // hành tinh to dần rất chậm
    this.globe.scale.setScalar(4.2 + Math.min(2.2, t * 0.006)); this.globe.rotation.y = t * 0.008;
    // góc deck nhìn chúi nên hành tinh phải thấp hơn mới lọt khung kính
    this.globe.position.y += ((this.spot === 'deck' ? -1.6 : 4.2) - this.globe.position.y) * Math.min(1, dt * 2.5 || 1);
    const s = this.state;
    if (!s) this.menu(t);
    else this.alarmed(t, now, cam, players, s);
  }

  private menu(t: number): void {
    const move = this.still ? 0 : 1;
    this.lever.rotation.x = Math.sin(t * 23) * 0.012 * move + Math.sin(t * 0.7) * 0.02;
    this.needle.position.x = -1.96 + Math.sin(t * 1.3) * 0.11 + Math.sin(t * 4.7) * 0.015;
    for (let i = 0; i < 6; i++) this.blink.setColorAt(i, C.set(i % 3 === 1 ? 0xffd23f : 0x7dff8a).multiplyScalar(Math.sin(t * (1.1 + i * 0.37) + i * 2) > -0.2 ? 1 : 0.15));
    this.blink.instanceColor!.needsUpdate = true;
    this.ambient.color.set(0xffe2c0); this.ambient.groundColor.set(0x554060); this.ambient.intensity = 0.55;
    // hai đèn trần, đèn hắt cho ba người, hai góc, một ánh hành tinh xanh hắt qua kính
    for (let n = 0; n < MENU_LIGHTS.length; n++) {
      const [x, y, z, c, i] = MENU_LIGHTS[n], l = this.lights[n];
      l.position.set(x, y, z); l.color.setHex(c); l.intensity = i; l.userData.halo = 0; // đèn chiếu phụ, không có thân đèn
    }
  }

  private alarmed(t: number, now: number, cam: V3, players: readonly SnapPlayer[], state: CampState): void {
    const ship = state.ship!, map = this.map!, still = this.still;
    const danger = THREE.MathUtils.clamp(1 - (ship.until - now) / SHIP.sec, 0, 1);
    const beat = alarmBeat(t, danger, still);
    this.alarm.color.setRGB(0.25 + beat * 2.4, 0.03, 0.02);
    // rung nhẹ, mạnh dần, giật từng đợt
    const amp = still ? 0 : (0.004 + 0.022 * danger * danger) * (0.4 + Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 0.53)));
    this.body.position.set(Math.sin(t * 47) * amp, Math.sin(t * 61) * amp * 0.6, 0);
    this.ambient.color.set(0x9a8fd0); this.ambient.groundColor.set(0x2a1a30); this.ambient.intensity = 0.6;

    // lửa, vết cháy sáng dưới sàn, khói và tia lửa bám quanh chỗ cháy
    let n = 0, k = 0;
    let burning = 0; // bit theo phòng
    for (const f of ship.fires) {
      const at = map.fires[f.i];
      if (!at || f.hp <= 0) continue;
      burning |= 1 << roomOf(at.x, at.z);
      const h = 0.45 + f.hp * 0.55;
      for (let i = 0; i < FLAMES; i++) {
        const a = i * 2.4 + f.i, r = i ? 0.2 + ((i * 0.618) % 1) * 0.45 : 0, tall = (i ? 0.45 + ((i * 0.37) % 1) * 0.55 : 1.45) * h;
        put(this.flames, n++, at.x + Math.cos(a) * r * h, 0, at.z + Math.sin(a) * r * h, (i ? 0.45 : 0.8) * h, tall, (i ? 0.45 : 0.8) * h, a);
      }
      put(this.scorch, k++, at.x, 0.015, at.z, 0.5 + h * 0.7);
    }
    this.flames.count = n; this.scorch.count = k;
    this.flames.instanceMatrix.needsUpdate = this.scorch.instanceMatrix.needsUpdate = true;
    const sp = this.sparks.base, sm = this.smoke.base;
    for (let i = 0; i < sp.count; i++) {
      const f = ship.fires.length && i % 3 ? map.fires[ship.fires[i % ship.fires.length].i] : null;
      // phần không bám lửa thì tóe từ máng điện trên tường hành lang
      if (f) sp.setXYZ(i, f.x, 0.9, f.z);
      else { const g = (i / 3) % 4 | 0; sp.setXYZ(i, g & 1 ? 1.45 : -1.45, 2.6, -9 + g * 5.5); }
    }
    for (let i = 0; i < sm.count; i++) {
      const f = ship.fires.length && i % 4 ? map.fires[ship.fires[i % ship.fires.length].i] : null;
      sm.setXYZ(i, f ? f.x : 0, CEIL - 0.6, f ? f.z : -10 + ((i / 4) % 20));
    }
    sp.needsUpdate = sm.needsUpdate = true;
    this.sparks.u.uT.value = this.smoke.u.uT.value = t;
    this.sparks.u.uA.value = 0.5 + danger * 0.5; this.smoke.u.uA.value = 0.12 + danger * 0.2;

    // cửa sáng cam khi phòng phía sau đang cháy
    for (let i = 0; i < DOORS.length * 2; i++) {
      const d = DOORS[i >> 1], side = i & 1 ? 1 : -1;
      const far = roomOf(d.x - (d.along === 'z' ? side * 0.8 : 0), d.z - (d.along === 'x' ? side * 0.8 : 0));
      this.lintels.setColorAt(i, far >= 0 && burning & (1 << far) ? C.setRGB(2.4 + beat * 2, 0.7 + beat * 0.3, 0.05) : C.setRGB(0.08, 0.5, 0.4));
    }
    this.lintels.instanceColor!.needsUpdate = true;

    // lỗ thủng: khí và giấy bị hút vào
    let holes = 0, patches = 0, streak = 0, paper = 0;
    for (const i of ship.leaks) this.seen.add(i);
    for (const i of this.seen) {
      const l = map.leaks[i], a = (l.r * Math.PI) / 180, dx = Math.sin(a), dz = Math.cos(a), x = l.x - dx * 0.14, z = l.z - dz * 0.14, y = 1.5;
      put(this.holes, holes++, x, y, z, 1, 1, 1, a);
      if (!ship.leaks.includes(i)) { put(this.patches, patches++, x + dx * 0.1, y, z + dz * 0.1, 1, 1, 1, a); continue; }
      for (let j = 0; j < PAPERS; j++) {
        const u = (t * (1.1 + (j % 5) * 0.13) + j * 0.618) % 1, far = (1 - u * u) * 2.4, sw = (((j * 0.37) % 1) - 0.5) * 2.2, up = (((j * 0.71) % 1) - 0.55) * 1.6;
        const px = x + dx * far + dz * sw * (1 - u), pz = z + dz * far - dx * sw * (1 - u), py = y + up * (1 - u);
        M.lookAt(P.set(x, y, z), S.set(px, py, pz), UP);
        this.hiss.setMatrixAt(streak++, M.scale(S.set(1, 1, 0.12 + u * 0.4)).setPosition(px, py, pz));
        if (j < 6) put(this.papers, paper++, px, Math.max(0.1, py - 0.3), pz, 1, 1, 1, t * 5 + j, t * 3.3 + j * 2);
      }
    }
    this.holes.count = holes; this.patches.count = patches; this.hiss.count = streak; this.papers.count = paper;
    for (const m of [this.holes, this.patches, this.hiss, this.papers]) m.instanceMatrix.needsUpdate = true;

    // thùng: nằm đất (có dấu nổi), trên tay, đã vào khoang, cháy đen
    let crate = 0, mark = 0, stowed = 0;
    for (const c of ship.crates) {
      let x = c.x, y = 0, z = c.z, ry = c.k * 0.7, sc = 1;
      C.set(0xffffff);
      if (c.by > 0) {
        let p: SnapPlayer | undefined;
        for (const q of players) if (q.id === c.by) p = q;
        if (p) { x = p.x + Math.sin(p.yaw) * 0.48; y = p.y + 0.62; z = p.z + Math.cos(p.yaw) * 0.48; ry = p.yaw; sc = 0.85; }
      } else if (c.by === -1) {
        const i = stowed++;
        x = -0.9 + (i % 4) * 0.6; y = Math.floor(i / 4) * 0.52; z = POD.z + 1.15 - Math.floor(i / 4) * 0.1; ry = (i % 3) * 0.06; sc = 0.9;
      } else if (c.by === -2) { C.setRGB(0.08, 0.06, 0.06); sc = 0.9; }
      else put(this.marks, mark++, x, 1.15 + (still ? 0 : Math.sin(t * 3 + c.k) * 0.09), z, 1, 1, 1, t * 2);
      put(this.crates, crate, x, y, z, sc, sc, sc, ry);
      this.crates.setColorAt(crate++, C);
    }
    this.crates.count = crate; this.marks.count = mark;
    this.crates.instanceMatrix.needsUpdate = this.marks.instanceMatrix.needsUpdate = this.crates.instanceColor!.needsUpdate = true;

    // đèn: ba cái bám ba đám cháy gần máy nhất, đèn báo động quay quanh người xem, đèn khoang, đèn đỏ buồng lái
    let taken = -1; // khoảng cách đám đã chọn trước đó
    for (let i = 0; i < 3; i++) {
      let f: ShipFire | undefined, best = Infinity;
      for (const x of ship.fires) { const d = d2(map.fires[x.i], cam) + x.i * 1e-6; if (x.hp > 0 && d > taken && d < best) { best = d; f = x; } }
      taken = best;
      const l = this.lights[i];
      l.color.setHex(0xff8a30); l.userData.halo = 1; // có ngọn lửa thật nên có quầng
      if (!f) { l.intensity = 0; continue; }
      const at = map.fires[f.i];
      l.position.set(at.x, 1.3, at.z); l.intensity = (6 + 5 * f.hp) * (0.85 + 0.15 * Math.sin(t * 17 + i * 3));
    }
    // giảm chuyển động: đèn đỏ đứng yên, không quét quanh
    const a = still ? 0.6 : t * 3.2, r = this.lights[3], pod = this.lights[4], hall = this.lights[5];
    // đèn đỏ quét quanh máy, đèn khoang và hành lang không có thân đèn: quầng sẽ thành sương phủ kín hình
    r.userData.halo = pod.userData.halo = hall.userData.halo = 0;
    r.position.set(cam.x + Math.cos(a) * 3, 2.8, cam.z + Math.sin(a) * 3); r.color.setHex(0xff2a1a); r.intensity = 6 + beat * 8;
    pod.position.set(0, 2.6, POD.z - 0.6); pod.color.setHex(0x50ffd8); pod.intensity = 9;
    hall.position.set(0, 3, THREE.MathUtils.clamp(cam.z - 4, -14, 8)); hall.color.setHex(0xff6a50); hall.intensity = 3 + (1 - beat) * 4;
  }

  shot(spot: MenuSpot, t: number, aspect: number, outPos: THREE.Vector3, outLook: THREE.Vector3): void {
    if (spot !== this.spot) {
      this.spot = spot;
      if (!this.state) for (const k of PROPS) this.outline[k].visible = k === spot;
    }
    const sway = this.still ? 0 : Math.sin(t * 0.21) * 0.07;
    if (spot === 'deck') {
      const z = -19.7 + Math.max(DECK.dist, DECK.half / (Math.tan((SHIP_FOV * Math.PI) / 360) * aspect));
      // màn hẹp máy lùi: ba người tiến theo một nửa để vẫn không đè lên vật phía sau
      for (const h of HEROES) h.z = -15.65 + (z + 19.7 - DECK.dist) * 0.5;
      outPos.set(sway, DECK.h, z); outLook.set(0, DECK.h - Math.tan(DECK.pitch) * 5, z - 5);
      return;
    }
    const [x, y, z, nx, nz, dist, h, ndc] = SHOTS[spot], len = Math.hypot(nx, nz), ux = nx / len, uz = nz / len;
    // dời cả máy lẫn điểm nhìn sang trái để vật nằm ở nửa phải màn hình
    const side = dist * Math.tan((SHIP_FOV * Math.PI) / 360) * aspect * ndc;
    const rx = uz, rz = -ux;
    outPos.set(x + ux * dist - rx * (side - sway), h + (this.still ? 0 : Math.sin(t * 0.33) * 0.025), z + uz * dist - rz * (side - sway));
    outLook.set(x - rx * side, y, z - rz * side);
  }

  dispose(): void {
    disposeTree(this.root);
    this.glows.length = this.lights.length = 0; this.map = null; this.seen.clear();
    this.back.length = 0; this.body.clear(); this.play.clear(); this.menuOnly.clear(); this.space.clear();
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/** bỏ sao và hành tinh vẽ chết ngoài kính trong model: cảnh tự vẽ bản động */
function trim(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position, idx = g.index!.array, keep: number[] = [];
  for (let i = 0; i < idx.length; i += 3) if (p.getZ(idx[i]) > -20.6) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  if (keep.length !== idx.length) g.setIndex(keep);
  return g;
}

/** tách các tam giác nằm hẳn phía sau mặt z ra hình riêng (chung đỉnh, khác chỉ số) */
function split(g: THREE.BufferGeometry, z: number): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = g.attributes.position, idx = g.index!.array, keep: number[] = [], cut: number[] = [];
  for (let i = 0; i < idx.length; i += 3) (Math.min(p.getZ(idx[i]), p.getZ(idx[i + 1]), p.getZ(idx[i + 2])) > z ? cut : keep).push(idx[i], idx[i + 1], idx[i + 2]);
  const other = g.clone();
  other.setIndex(cut); g.setIndex(keep);
  return [g, other];
}
