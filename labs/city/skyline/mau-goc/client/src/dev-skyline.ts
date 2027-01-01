// Trang mẫu đường chân trời: /games/city-skyline/dev-skyline.html?q=low|medium|high&mood=day|dusk|night|snow&season=he|thu|dong&view=thanh-pho|khu-pho|via-he|cua-tiem|bac-them|cang&cam=x,y,z,tới x,y,z&fov=34
// Kéo: đi. Lăn chuột: xa gần. Chuột phải hay Shift + kéo: xoay, ngước. Phím 1 tới 6: các góc nhìn, N: đổi giờ, C: bật tắt cắt nhà che.
import * as THREE from 'three';
import { rng, clamp } from '@hub/core/math.ts';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { K, Mesh, lin, rect } from './build/mesh.ts';
import { HUB, PLACE, loadLandmarks } from './build/landmarks.ts';
import { people } from './build/props.ts';
import { SPRUCE, treeSet } from './build/trees.ts';
import { signTexture } from './build/signs.ts';
import { lawn, type Lawn } from './render/lawn.ts';
import { BRIDGE, NORTH, P, SEA, SOUTH, SPAN, buildTown, setHour } from './build/town.ts';
import { MOODS, PEAK, createGfx, type Quality } from './render/gfx.ts';
import { LEAF, LEAF_HEAD, U, cutAt, dressed, reflectTowers, townMaterial } from './render/paint.ts';
import { Store, geometry, lampMap } from './render/stores.ts';
import { waterMaterial } from './render/water.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d), hud = document.querySelector<HTMLElement>('#hud')!, canvas = document.querySelector<HTMLCanvasElement>('#view')!; if (q.has('shot')) hud.style.display = 'none';
let near = 1, leafy = 1, turf = 1; const gfx = createGfx(canvas, (p) => { near = p.near; leafy = p.tree; turf = p.turf; }), { scene, camera } = gfx;
/** nhả luồng chính giữa hai chặng dựng, để trang không đứng một mạch */ const rest = () => new Promise<void>((r) => setTimeout(r)), spans: Record<string, number> = {}; let mark = 0; const pause = async (name: string) => { spans[name] = Math.round(performance.now() - mark); await rest(); mark = performance.now(); };
const t0 = performance.now(), [marks, carsGlb] = await Promise.all([loadLandmarks(new URL('../../assets/bieu-tuong.glb', import.meta.url).href), loadGltf(new URL('../../assets/xe.glb', import.meta.url).href)]); await rest(); mark = performance.now(); const town = buildTown(), t1 = performance.now(); await pause('dựng'); const season = (q.get('season') ?? (q.get('mood') === 'snow' ? 'dong' : 'he')) as 'he' | 'thu' | 'dong'; U.uSnow.value = season === 'dong' ? 1 : 0; U.uSigns.value = signTexture();
const I = new THREE.Matrix4(), M = new THREE.Matrix4(), O = new THREE.Object3D(), v = new THREE.Vector3(), put = (x: number, y: number, z: number, yaw = 0, s = 1) => { O.position.set(x, y, z); O.rotation.set(0, yaw, 0); O.scale.setScalar(s); O.updateMatrix(); return M.copy(O.matrix); };
PEAK.value = Math.max(...town.towers.map((t) => t.top)) + 40;

// ---- phố: nhà, đất, biểu tượng đứng yên
const icons: Mesh[] = []; for (const [name, [x, z, yaw, y]] of Object.entries(PLACE)) { const m = marks.get(name)!, w = new Mesh(); m.into(w, x, z, yaw, y); icons.push(w); }
for (const [name, x, z, yaw] of town.boats) { const w = new Mesh(); marks.get(name)!.into(w, x, z, yaw, -1.6); town.parts.push({ mesh: w, near: name === 'lobster' ? 430 : 760 }); }
await pause('biểu tượng');
// mặt cắt của nhà cao: tấm sàn sẫm và lõi thang, chỉ hiện khi toà đang bị cắt
const CUT = 13, lids = town.towers.map((t) => { const m = new Mesh(), c = lin(0x4a4f5c); m.deck(rect(t.w - 0.4, t.d - 0.4, t.x, t.z), CUT - 0.05, c, K.plain); m.box(t.x - 4, t.x + 4, CUT - 0.05, CUT + 0.6, t.z - 3, t.z + 3, lin(0x7a8090)); return m; });
/** `slit` cắt được nhà, đắt hơn: phố chỉ đổi sang nó lúc có toà đang bị cắt; kho chi tiết dùng sẵn nên shader đã mồi */ const skin = townMaterial(), slit = townMaterial(true), solid = town.parts.filter((p) => !p.near), small = town.parts.filter((p) => p.near), shell = new Store([...solid.map((p) => geometry(p.mesh)), ...lids.map((m) => geometry(m))], solid.length + lids.length, skin, 'phố');
await pause('phố'); /** chi tiết nhỏ ở kho riêng: xa thì ẩn, và thôi đổ bóng */ const fine = new Store(small.map((p) => geometry(p.mesh)), small.length, slit, 'chi tiết'), ball = small.map((p) => { const b = new THREE.Box3(), s = new THREE.Sphere(); for (let i = 0; i < p.mesh.p.length; i += 3) b.expandByPoint(v.set(p.mesh.p[i], p.mesh.p[i + 1], p.mesh.p[i + 2])); return b.getBoundingSphere(s); });
solid.forEach((_, i) => shell.put(i, I)); small.forEach((_, i) => fine.put(i, I)); const lidAt = lids.map((_, i) => { const id = shell.put(solid.length + i, I); shell.setVisibleAt(id, false); return id; }); /** biểu tượng ở kho riêng: mức `low` nhìn từ rất xa thì thôi đổ bóng */ const icon = new Store(icons.map((m) => geometry(m)), icons.length, skin, 'biểu tượng'); icons.forEach((_, i) => icon.put(i, I)); scene.add(fine, icon, shell);

await pause('chi tiết');
// ---- chi tiết tầm mắt: mỗi món một hình, đặt nhiều chỗ, đổi hình theo quãng xa
const kitNames = [...town.kit.shapes.keys()], kitTris = [...town.kit.shapes.values()].reduce((n, m) => n + m.tris, 0), kit = new Store(kitNames.map((n) => geometry(town.kit.shapes.get(n)!)), town.kit.spots.length, townMaterial(), 'vỉa hè'), tint = new THREE.Color();
const spots = town.kit.spots.map((s) => { O.position.set(s.x, s.y, s.z); O.rotation.set(0, s.yaw, 0); O.scale.set(s.sx, 1, 1); O.updateMatrix(); const a = kitNames.indexOf(s.kind), id = kit.put(a, O.matrix, s.tint ? tint.setRGB(...(s.tint as [number, number, number])) : tint.setRGB(1, 1, 1)); kit.setVisibleAt(id, false); return { id, x: s.x, z: s.z, a, b: s.far ? kitNames.indexOf(s.far) : -1, near: s.near, until: s.until, now: -1 }; }); kit.renderOrder = -2; scene.add(kit);

await pause('vỉa hè');
// ---- cây
const kinds = treeSet(), r = rng(9), leaf = dressed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), 'la', 0.98, LEAF, LEAF_HEAD); leaf.defines = { ...leaf.defines, LEAFY: '0.5' };
{ const old = leaf.onBeforeCompile; leaf.onBeforeCompile = (s, g) => { old.call(leaf, s, g); s.vertexShader = s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nif (color.a < .1) vColor.rgb = color.rgb; // vỏ cây không ăn màu lá'); }; }
await pause('dựng cây');
/** lá mùa thu New England: đỏ phong, cam, vàng, nâu đỏ, vài cây còn xanh */ const FALL: [number, number, number][] = [[2.5, 0.42, 0.4], [2.9, 0.78, 0.3], [2.7, 1.15, 0.35], [1.7, 0.5, 0.45], [1.1, 1, 0.8]], LV = 6;
const trees = new Store(kinds.flatMap((k) => (season === 'dong' ? k.winter : k.summer).map((m) => geometry(m, false))), town.trees.length, leaf, 'cây'), wood = town.trees.map(([x, z, k, wild]) => { const kind = Math.floor(r() * 3), t = 0.88 + r() * 0.22, w = r(), f = FALL[Math.floor(r() * 5)], pine = !!wild && w > 0.62, c = pine ? new THREE.Color(t, t, t) : season === 'thu' ? new THREE.Color(f[0] * t, f[1] * t, f[2] * t) : new THREE.Color(t * (0.94 + w * 0.16), t, t * 0.94), kd = pine ? SPRUCE : kind; return { id: trees.put(kd * LV + 5, put(x, 0.1, z, r() * 6.28, k * (pine ? 1.15 : 1)), c), x, z, kind: kd }; }); scene.add(trees);

await pause('cây');
// ---- cỏ công viên: từng mảnh 13,75 m, chỉ vẽ mảnh ở gần
const lawns: Lawn[] = []; if (season !== 'dong') for (const l of town.lawns) { for (const g of lawn(l)) { lawns.push(g); scene.add(g.grass.mesh); } await pause('cỏ'); }

// ---- xe, người, bánh xe quay
function plain(m: Mesh, glow: boolean): Mesh { for (let i = 0; i < m.t.length; i += 4) m.c[i + 3] = glow && m.t[i + 1] === K.glow ? 0.75 : glow ? 0.3 : 0; return m; }
/** xe ở xa: thân và buồng lái */ const crate = (n: string) => { const g = new Mesh(), c = n === 'taxi' ? lin(0xe9b52c) : n === 'schoolbus' ? lin(0xe8a823) : lin(0xffffff), l = n === 'schoolbus' ? 5.2 : 2.3; g.box(-0.95, 0.95, 0.3, n === 'schoolbus' ? 2.9 : 0.95, -l, l, c, 'xXYzZ'); if (l < 3) g.box(-0.8, 0.8, 0.95, 1.4, -1.5, 0.9, lin(0x3a4450), 'xXYzZ'); return plain(g, false); };
const carNames = ['sedan', 'taxi', 'schoolbus', 'police'], carGeo = carNames.flatMap((n) => ['1', '2', '3', 'x'].map((l) => { if (l === 'x') return crate(n); const o = (carsGlb.scene.getObjectByName(`${n}~${l}`) ?? carsGlb.scene.getObjectByName(`${n}~2`)) as THREE.Mesh, g = new Mesh(), A = o.geometry.attributes, i0 = o.geometry.index!; o.updateWorldMatrix(true, false); for (let i = 0; i < A.position.count; i++) { v.fromBufferAttribute(A.position, i).applyMatrix4(o.matrixWorld); const e = new THREE.Vector3().fromBufferAttribute(A.normal, i).normalize(); g.vert([v.x, v.y, v.z], [e.x, e.y, e.z], [A.color.getX(i), A.color.getY(i), A.color.getZ(i)], 0, 0, 0, A.color.getW(i)); } for (let i = 0; i < i0.count; i++) g.i.push(i0.getX(i)); return g; })), folk = people();
const wheelRing = plain(marks.get('wheelRing')!, true), cabin = plain(marks.get('wheelCabin')!, true);
const lively = dressed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), 'xe', 0.98, 'if (vColor.a > .9) totalEmissiveRadiance += vec3(1., .9, .7) * uNight * 3.; else if (vColor.a > .6) totalEmissiveRadiance += diffuseColor.rgb * mix(.3, 2.4, uNight); else if (vColor.a > .4) totalEmissiveRadiance += vec3(1., .08, .04) * uNight * 1.8; else if (vColor.a > .2) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .8, .55) * uNight * .55;');
const movers = new Store([...carGeo, ...folk, wheelRing, cabin].map((m) => geometry(m, false)), 1100, lively, 'xe và người'); movers.renderOrder = -1; scene.add(movers); const PAINT = [0xf2efe8, 0x2b3038, 0x8f979f, 0xb23a32, 0x2f5f8f, 0xd8d3c4, 0x45694f, 0xc9a24a, 0x5b3f3a];
interface Car { id: number; kind: number; x0: number; z0: number; dx: number; dz: number; len: number; s: number; v: number; bridge: boolean }
const fleet: Car[] = [], rc = rng(21), deck = (z: number) => { const d = Math.abs(z - (NORTH + SOUTH) / 2), t = clamp((93 - d) / 60, 0, 1); return 0.15 + 5.95 * t * t * (3 - 2 * t); };
for (const e of town.roads) for (const side of [1, -1]) { const vert = e.x0 === e.x1, len = vert ? e.z1 - e.z0 : e.x1 - e.x0, center = Math.hypot((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2) < 220, n = Math.round(len / (center ? 46 : 95)), sp = 7 + rc() * 3; for (let i = 0; i < n; i++) { const u = rc(), kind = u < 0.68 ? 0 : u < 0.93 ? 1 : u < 0.96 ? 2 : 3; fleet.push({ id: movers.put(kind * 4 + 3, I, new THREE.Color(kind ? 0xffffff : PAINT[Math.floor(rc() * PAINT.length)])), kind, x0: vert ? e.x0 - side * 2.4 : side > 0 ? e.x0 : e.x1, z0: vert ? (side > 0 ? e.z0 : e.z1) : e.z0 + side * 2.4, dx: vert ? 0 : side, dz: vert ? side : 0, len, s: ((i + 0.2 + rc() * 0.6) / n) * len, v: sp, bridge: false }); } }
for (const side of [1, -1]) for (let i = 0; i < 7; i++) fleet.push({ id: movers.put(3, I, new THREE.Color(PAINT[Math.floor(rc() * PAINT.length)])), kind: i % 4 === 1 ? 1 : 0, x0: BRIDGE - side * 3.4, z0: side > 0 ? 106 : 292, dx: 0, dz: side, len: 186, s: i * 26 + rc() * 9, v: 8, bridge: true });
const parked: { id: number; kind: number; x: number; z: number }[] = []; for (const e of town.roads) { const vert = e.x0 === e.x1, len = vert ? e.z1 - e.z0 : e.x1 - e.x0; for (const side of [1, -1]) for (let s = 14; s < len - 14; s += 6.2) { const m = s % P; if (m < 12 || m > P - 12 || rc() > 0.42) continue; const x = vert ? e.x0 + side * 4.35 : e.x0 + s, z = vert ? e.z0 + s : e.z0 + side * 4.35; if (Math.hypot(x, z + 30) > 215) continue; parked.push({ id: movers.put(3, put(x, 0.02, z, vert ? (side > 0 ? Math.PI : 0) : (side > 0 ? Math.PI / 2 : -Math.PI / 2)), new THREE.Color(PAINT[Math.floor(rc() * PAINT.length)])), kind: 0, x, z }); } }
const walkers: { id: number; x: number; z: number; dx: number; dz: number; s: number; v: number }[] = []; for (let i = 0; i < 260; i++) { const a = Math.floor(rc() * 5) - 2, b = Math.floor(rc() * 4) - 2, e = 27.5 + 2.8 - 2.2 - rc() * 1.6, side = rc() > 0.5 ? 1 : -1, along = (rc() - 0.5) * 52, dir = rc() > 0.5 ? 1 : -1, vert = rc() > 0.5, x = a * P + (vert ? side * e : along), z = b * P + (vert ? along : side * e); walkers.push({ id: movers.put(16 + Math.floor(rc() * 6), put(x, 0.14, z, vert ? (dir > 0 ? 0 : Math.PI) : (dir * Math.PI) / 2)), x, z, dx: vert ? 0 : dir, dz: vert ? dir : 0, s: 0, v: 1.2 }); }
const ringId = movers.put(22, I), CABS = 20, cabs = Array.from({ length: CABS }, (_, i) => movers.put(23, I, new THREE.Color([0xffffff, 0xffe2b0, 0xbfe8e2, 0xffc0a8][i % 4]))); let spun = 0;

await pause('xe, người');
// ---- sông, và biển ngoài cửa cảng
function waters(): THREE.BufferGeometry { const p: number[] = [], i: number[] = [], add = (x0: number, z0: number, x1: number, z1: number) => { const k = p.length / 3; p.push(x0, 0, z1, x1, 0, z1, x1, 0, z0, x0, 0, z0); i.push(k, k + 1, k + 2, k, k + 2, k + 3); }; add(-4200, NORTH - 4, SEA, SOUTH + 4); add(SEA, -4200, 5600, 4200); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, n) => +(n % 3 === 1)), 3)); g.setIndex(i); return g; }
const river = new THREE.Mesh(waters(), waterMaterial({ color: 0x2c6a76, ripple: 0.05, flow: [0.5, 0.05], far: 260 })); river.position.y = -1.6; river.renderOrder = 1; river.receiveShadow = true; river.name = 'sông'; reflectTowers(town.towers.map((t) => { const i = Math.floor(t.hull.p.length / 6) * 3, c = t.hull.c, k = (i / 3) * 4; return { x: t.x, z: t.z, w: t.w * (t.style === 'deco' ? 0.8 : t.style === 'glass' && t.floors > 30 ? 0.88 : 0.96), d: t.d * (t.style === 'deco' ? 0.8 : 0.96), top: t.top, row: t.row, color: [Math.min(0.98, c[k]), c[k + 1], c[k + 2]] as [number, number, number] }; })); scene.add(river);
const lampAt: [number, number][] = [...town.lamps]; for (let z = 112; z < 290; z += 12) lampAt.push([BRIDGE - 5, z], [BRIDGE + 5, z]); for (let i = 0; i < 10; i++) lampAt.push([PLACE.wheel[0] - 11, NORTH + 2 + i * 6], [PLACE.wheel[0] + 11, NORTH + 2 + i * 6]); for (const [x, z, n] of [[-4, 299, 1], [PLACE.needle[0], PLACE.needle[1], 3], [0, 22, 0]]) for (let i = 0; i < n; i++) lampAt.push([x + i * 5 - 5, z]);
U.uLamps.value = lampMap(lampAt, ...SPAN); U.uSpan.value.set(...SPAN);

// ---- máy quay
type View = [number, number, number, number, number, number, number];
const VIEWS: Record<string, View> = { 'thanh-pho': [-265, 118, 520, -8, 40, -20, 34], 'khu-pho': [-84, 92, 118, 14, 10, -40, 34], 'via-he': [-4, 1.7, 84, 0, 22, 0, 62], 'cua-tiem': [-44, 1.75, 99.6, -84, 4.4, 95.6, 56], 'bac-them': [-164, 1.75, 30.6, -122, 5.4, 22, 58], cang: [116, 4.2, 122, 196, 8, 156, 46] };
const focus = new THREE.Vector3(), eye = camera.position; let mood = (q.get('mood') ?? 'day') as keyof typeof MOODS, fov = 34, cutting = q.get('cut') !== '0';
const look = (c: readonly number[]) => { eye.set(c[0], c[1], c[2]); focus.set(c[3], c[4], c[5]); fov = c[6] ?? fov; camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(focus); camera.updateProjectionMatrix(); };
const setMood = (m: keyof typeof MOODS) => { mood = m; gfx.mood(MOODS[m]); setHour(town, MOODS[m].hour); };
look(q.get('cam')?.split(',').map(Number) ?? VIEWS[q.get('view') ?? 'thanh-pho']); if (q.has('fov')) { fov = camera.fov = num('fov', 34); camera.updateProjectionMatrix(); }
const ground = new THREE.Vector3(), aim = new THREE.Vector3(); let dist = 100;
/** điểm đang nhìn trên mặt đất; ngước lên thì lấy chỗ cách máy chừng 60 m */
function sight(): void { camera.getWorldDirection(aim); if (aim.y < -0.06) { dist = eye.y / -aim.y; ground.copy(eye).addScaledVector(aim, Math.min(dist, 900)); } else { dist = 46 + eye.y; ground.copy(eye).addScaledVector(v.copy(aim).setY(0).normalize(), 40).setY(0); } }

// ---- cắt nhà che: từ 2 trong 5 tia bị chắn thì cắt; trôi 0,35 giây, giữ ít nhất 1 giây
const cuts = town.towers.map(() => ({ y: 0, hold: 0, on: false })), box = new THREE.Box3(), ray = new THREE.Ray(), hit = new THREE.Vector3();
function cutaway(dt: number): void {
  const range = cutting && aim.y < -0.3 && dist > 36 && dist < 300, R = clamp(dist * 0.16, 8, 26);
  town.towers.forEach((t, i) => { const c = cuts[i], full = t.top + 60; let want = false; if (range) { box.min.set(t.x - t.w / 2, 0, t.z - t.d / 2); box.max.set(t.x + t.w / 2, t.top, t.z + t.d / 2); let n = 0; for (const [a, b] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) { v.set(ground.x + a, 1.5, ground.z + b); if (box.containsPoint(v)) continue; ray.origin.copy(eye); ray.direction.copy(v).sub(eye); const l = ray.direction.length(); ray.direction.divideScalar(l); if (ray.intersectBox(box, hit) && hit.distanceTo(eye) < l - 1 && hit.y > CUT) n++; } want = n >= 2; }
    if (want !== c.on && (c.hold -= dt) <= 0) { c.on = want; c.hold = 1; } if (!c.y) c.y = c.on ? CUT : full; c.y = c.on ? Math.max(CUT, c.y - (full - CUT) * (dt / 0.35)) : Math.min(full, c.y + (full - CUT) * (dt / 0.35)); cutAt(t.row, c.y >= full ? 9e3 : c.y); shell.setVisibleAt(lidAt[i], c.y <= CUT + 0.01); });
  shell.material = cuts.some((c, i) => c.y < town.towers[i].top + 60) ? slit : skin;
}
const lod = new Float32Array(small.length).fill(-1);
function step(dt: number): void {
  sight(); cutaway(dt); const k = near * (34 / fov) ** 0.5;
  small.forEach((p, i) => { const on = eye.distanceTo(ball[i].center) - ball[i].radius * 0.6 < p.near * k ? 1 : 0; if (lod[i] !== on) { lod[i] = on; fine.setVisibleAt(i, !!on); } });
  const kt = k * leafy; for (const t of wood) { const d = (t.x - eye.x) ** 2 + (t.z - eye.z) ** 2 + eye.y ** 2; trees.swap(t.id, t.kind * LV + (d < (19 * kt) ** 2 && leafy === 1 ? 0 : d < (50 * kt) ** 2 ? 1 : d < (120 * kt) ** 2 ? 2 : d < (240 * kt) ** 2 ? 3 : d < (640 * kt) ** 2 ? 4 : 5)); }
  for (const s of spots) { const d = (s.x - eye.x) ** 2 + (s.z - eye.z) ** 2 + eye.y ** 2, w = d < (s.near * k) ** 2 ? s.a : s.b >= 0 && d < (s.until * k) ** 2 ? s.b : -1; if (w !== s.now) { if (w >= 0) kit.swap(s.id, w); if ((w >= 0) !== (s.now >= 0)) kit.setVisibleAt(s.id, w >= 0); s.now = w; } }
  for (const l of lawns) { const d = Math.max(0, Math.hypot(l.x - eye.x, l.z - eye.z) - 7) + eye.y * 1.6; l.show(turf * (d < 9 * k ? 1 : d < 20 * k ? 0.5 : d < 40 * k ? 0.22 : 0), dt); }
  trees.castShadow = movers.castShadow = dist < 420; fine.castShadow = kit.castShadow = dist < 120; icon.castShadow = dist < 420 || near > 0.5;
  for (const c of fleet) { c.s = (c.s + c.v * dt) % c.len; const x = c.x0 + c.dx * c.s, z = c.z0 + c.dz * c.s, y = c.bridge ? deck(z) + 0.02 : 0.02; O.position.set(x, y, z); O.rotation.set(c.bridge ? Math.atan2(deck(z - 1) - deck(z + 1), 2) * c.dz : 0, Math.atan2(c.dx, c.dz), 0, 'YXZ'); O.scale.setScalar(1); O.updateMatrix(); movers.setMatrixAt(c.id, O.matrix); const d = v.set(x, y, z).distanceTo(eye); movers.swap(c.id, c.kind * 4 + (d < 24 * k ? 0 : d < 110 * k ? 1 : d < 300 * k ? 2 : 3)); }
  for (const c of parked) { const d = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 + eye.y ** 2; movers.setVisibleAt(c.id, d < (330 * k) ** 2); movers.swap(c.id, d < (22 * k) ** 2 ? 0 : d < (90 * k) ** 2 ? 1 : 2); }
  for (const w of walkers) movers.setVisibleAt(w.id, (w.x - eye.x) ** 2 + (w.z - eye.z) ** 2 + eye.y ** 2 < (210 * k) ** 2);
  spun += dt * 0.05; O.rotation.set(0, 0, spun); O.position.set(...HUB); O.scale.setScalar(1); O.updateMatrix(); movers.setMatrixAt(ringId, O.matrix); const seat = eye.distanceTo(O.position) < 900 * k; cabs.forEach((id, i) => { movers.setVisibleAt(id, seat); const a = spun + (i / CABS) * Math.PI * 2; movers.setMatrixAt(id, put(HUB[0] + Math.cos(a) * 20, HUB[1] + Math.sin(a) * 20, HUB[2])); });
}

// ---- điều khiển
const keys = new Map<number, [number, number]>(); let turning = false;
canvas.addEventListener('contextmenu', (e) => e.preventDefault()); canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); keys.set(e.pointerId, [e.clientX, e.clientY]); turning = e.button === 2 || e.shiftKey; });
for (const n of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(n, (e) => keys.delete(e.pointerId));
canvas.addEventListener('pointermove', (e) => { const p = keys.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; keys.set(e.pointerId, [e.clientX, e.clientY]); camera.getWorldDirection(aim); if (turning || keys.size > 1) { const yaw = Math.atan2(aim.x, aim.z) - dx * 0.004, pitch = clamp(Math.asin(aim.y) - dy * 0.004, -1.35, 0.7), up = aim.y < -0.06 && eye.y > 6, D = up ? dist : 40; const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); if (up && pitch < -0.06) { v.copy(ground); eye.copy(v).addScaledVector(d, -D); eye.y = Math.max(1.7, eye.y); camera.lookAt(v); } else camera.lookAt(v.copy(eye).add(d)); } else { const s = (dist * 2 * Math.tan((fov * Math.PI) / 360)) / canvas.clientHeight, f = v.copy(aim).setY(0).normalize(); eye.x += f.z * dx * s + f.x * dy * s * 1.3; eye.z += -f.x * dx * s + f.z * dy * s * 1.3; } });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); camera.getWorldDirection(aim); const d = Math.min(dist, 700) * (1 - Math.exp(-e.deltaY * 0.0012)) * -1; if (eye.y - aim.y * d < 1.7 || eye.y > 900 && d > 0) return; eye.addScaledVector(aim, -d); }, { passive: false });
addEventListener('keydown', (e) => { const n = Object.values(VIEWS)[+e.key - 1]; if (n) look(n); if (e.key === 'n') setMood(mood === 'day' ? 'dusk' : mood === 'dusk' ? 'night' : 'day'); if (e.key === 'c') cutting = !cutting; });

// hình đã nằm trên GPU: nhả mảng tạm, chỉ giữ số đếm
const total = [...town.parts.map((p) => p.mesh), ...icons].reduce((n, m) => n + m.tris, 0), each = town.towers.map((t) => `${t.style} ${t.floors}: ${t.hull.tris}+${t.fine.tris}`); for (const m of [...town.parts.map((p) => p.mesh), ...icons, ...town.towers.flatMap((t) => [t.hull, t.fine]), ...lids, ...marks.values(), ...carGeo, ...folk, ...town.kit.shapes.values(), ...kinds.flatMap((k) => [...k.summer, ...k.winter])]) m.p = m.n = m.c = m.w = m.t = m.i = [];
setMood(mood); gfx.setQuality((q.get('q') ?? 'high') as Quality); addEventListener('resize', gfx.pipe.resize); step(0.4); step(0.4);
await gfx.pipe.settle({ all: true }); document.title = 'ready';
const info = gfx.pipe.renderer.info.render, peak = [0, 0], facts = () => ({ /** khung nặng nhất, có cả lượt bóng */ tris: peak[0], calls: peak[1], bytes: shell.bytes + icon.bytes + fine.bytes + kit.bytes + trees.bytes + movers.bytes, kit: [kitNames.length, spots.length, kitTris], build: Math.round(t1 - t0), spans, cut: cuts.filter((c) => c.on).length, dist: Math.round(dist), all: total, tower: each });
declare global { interface Window { dev: unknown } } window.dev = { gfx, look, setMood, facts, VIEWS, camera, town, shell, icon, fine, kit, trees, lawns, movers, river, step, setCut: (b: boolean) => { cutting = b; } };
const seen = Array.from({ length: 5 }, () => [0, 0]); let last = performance.now(), n = 0; requestAnimationFrame(function frame(t) { const dt = Math.min(0.05, Math.max(0, t - last) / 1000); last = t; step(dt); gfx.render(dt, ground, Math.min(dist, 900), aim.y > -0.12 ? 1 : 0); seen[n % 5][0] = info.triangles; seen[n % 5][1] = info.calls; peak[0] = Math.max(...seen.map((s) => s[0])); peak[1] = Math.max(...seen.map((s) => s[1])); if (++n % 30 === 0) { const f = facts(); hud.textContent = `${(f.tris / 1000).toFixed(0)}k tam giác · ${f.calls} lệnh vẽ · cách ${f.dist} m${f.cut ? ` · cắt ${f.cut} toà` : ''} · ${mood}`; } if (!q.has('q') && n % 120 === 0) { const s = gfx.pipe.suggest(); if (s) gfx.setQuality(s); } requestAnimationFrame(frame); });
