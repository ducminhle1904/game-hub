// Trang thử: /games/city/dev-city.html?map=modern|history|log|<file trong assets/maps>&q=low|medium|high|auto&n=1000&m=150&z=0..1&h=12&x=&z0=&follow=&open=&storey=&speed=1
// `map=cang&phase=0..4`: bản đồ cảng của `art` (0 thuộc địa, 1 hơi nước, 2 điện, 3 hiện đại, 4 tương lai); `n` bỏ trống là đủ dân của chặng.
// z: 0 cả thành phố, 0.33 khu phố, 0.66 con phố, 1 vỉa hè. `cam=x,y,z,x,y,z,fov` và `sun=x,y,z`: đứng đúng góc ảnh mẫu. `tour=12`: chạy sổ lịch sử 12 việc mỗi giây.
// `mua=0..3`: xuân, hạ, thu, đông; `tuyet=0..1`: tuyết phủ.
// `looks=b|c`: người và xe tỷ lệ thật; b màu đỉnh, c thêm ảnh dán. Không có thì y như bản đang mở cho người dùng.
// Chuột: cuộn để zoom vào chỗ trỏ, kéo để đi, giữ phải để xoay, bấm vào người để theo, bấm vào nhà để mở mái.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { clamp, damp } from '@hub/core/math.ts';
import { reach } from './map/reach.ts';
import type { CityMap, Step } from './map/types.ts';
import { INSIDE, WALKING, createSim, within } from './sim.ts';
import { PEAK, U, createGfx, type Kit, type Quality } from './render/gfx.ts';
import { buildCity } from './render/city.ts';
import { KERB, THINGS, WILD, parkedOn } from './build/parked.ts';
import { riseOf } from './build/room.ts';
import { loadMarks } from './nha/build/landmarks.ts';
import { PEOPLE, buildCrowd, joinBones, type Bones } from './render/crowd.ts';
import { buildRoof } from './render/roof.ts';
import { reflectTowers } from './render/water.ts';
import type { CityMap as Cang } from './cang/types.ts';
import { SPECS } from './drive.ts';
import { baked, type Baked } from './nen/hinh.ts';
import { buildFleet, carSkin, PARKED } from './render/fleet.ts';
import { PHOTO, loadPhotos } from './render/photos.ts';
import { buildTraffic } from './render/traffic.ts';
import { phoneTest } from './phone.ts';
import { crash } from './stage.ts';

const t00 = performance.now(), phone = document.body.dataset.phone !== undefined, q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), A = '/games/city/assets/', nums = (k: string) => q.get(k)?.split(',').map(Number) ?? null;
let grassOf: (k: number) => void = () => {};
const canvas = document.querySelector('canvas')!, hud = document.querySelector<HTMLElement>('#hud')!; if (q.get('hud') === '0') hud.style.display = 'none';
const gfx = createGfx(canvas, (p) => { grassOf(p.grass); }), { camera, scene } = gfx, auto = q.get('q') === 'auto', level = (auto ? 'high' : q.get('q') ?? (phone ? 'low' : 'high')) as Quality; gfx.setQuality(level); addEventListener('resize', gfx.pipe.resize);
const which = q.get('map') ?? 'modern', port = which === 'cang', phase = num('phase', port ? 3 : 4), people = [600, 1000, 1500, 2000, 2500][phase], N = num('n', port ? people : 1000), CARS = num('m', port ? [26, 40, 120, 250, 250][phase] : 150), /** `cu`: xe và người cũ, chỉ để so; `b`: xe không có ảnh dán */ looks = q.get('looks') === 'cu' ? null : q.get('looks') === 'b' ? 'b' : 'c', seed = num('seed', which === 'modern' ? 1 : 8), start: [number, number] = [num('x', 0), num('z0', 0)];
const marks = port ? loadMarks(`${A}cang/bieu-tuong.glb`) : undefined, opt = { ...(marks ? { marks } : {}), verts: num('verts', looks ? 1200 : 1000), index: num('index', looks ? 3200 : 2700), budget: 1e9, things: 1, size: level }, city = buildCity(opt); scene.add(city.group); grassOf = city.grass; city.grass(gfx.pipe.preset.grass); const mua = num('mua', 1); city.season(mua); U.uSnow.value = num('tuyet', mua === 3 ? 0.85 : 0);
const opened = new Promise<CityMap>((f) => { city.on((m) => { if (m.t === 'map') f(m.map); }); });
gfx.state.far = port; if (['modern', 'history', 'log', 'cang'].includes(which)) city.send({ t: 'open', map: which as 'modern', seed, people: port ? people : N, ...(port ? { trees: true, tone: true } : {}), phase, from: num('from', 0), at: start }); else city.send({ t: 'load', map: await fetch(`${A}maps/${which}.json`).then((r) => r.json() as Promise<CityMap>).then((m) => { /* bản đồ mẫu cũ chưa có lối đi trong nhà */ for (const b of m.buildings) b.nav ??= []; for (const s of m.spots) { s.nav ??= -1; s.walk ??= 0; } return m; }), at: start });
const kit: Kit = new Map(), eat = async (f: string) => { const { scene: s } = await loadGltf(A + f); s.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const g = (o.geometry as THREE.BufferGeometry).clone(); for (const k in g.attributes) if ((g.attributes[k] as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) g.setAttribute(k, (g.attributes[k] as THREE.InterleavedBufferAttribute).clone()); if (!o.matrix.equals(new THREE.Matrix4())) { o.updateMatrix(); g.applyMatrix4(o.matrix); } kit.set((o.userData.name as string | undefined) ?? o.name, g); }); };
/** người của `art` ở assets/nguoi: bộ hiện đại `c29`; thuộc địa, tương lai còn ở bộ `b`, chỉ nạp cho bản đồ đi qua các thời đó. `nguoi=b`: tất cả ở bộ B */ const C = looks && q.get('nguoi') !== 'b' && which !== 'modern' ? 'nguoi/c29/' : '', P = looks ? (which === 'modern' && q.get('nguoi') !== 'b' ? 'nguoi/c29/' : 'nguoi/b/') : '', bonesAt = async (d: string): Promise<Bones> => { const [b, m] = await Promise.all([fetch(`${A}${d}people.bin`).then((r) => r.arrayBuffer()), fetch(`${A}${d}people.json`).then((r) => r.json() as Promise<Omit<Bones, 'data'>>)]); return { ...m, data: new Uint16Array(b) }; };
const [ownBones, moreBones, , , skin] = await Promise.all([bonesAt(P), C ? bonesAt(C) : null, eat(`${P}people.glb`).then(() => (C ? eat(`${C}people.glb`) : undefined)), eat(looks ? 'xe/b.glb' : 'cars.glb'), looks === 'c' ? carSkin() : null]);
if (port) { const [j, d] = await Promise.all([fetch(`${A}cang/thuyen.json`).then((r) => r.json() as Promise<Baked[]>), fetch(`${A}cang/thuyen.bin`).then((r) => r.arrayBuffer())]); void opened.then(() => { city.things.more(baked(j, d)); }); if (phase === 0) { const [bj, bd] = await Promise.all([fetch(`${A}cang/bo.json`).then((r) => r.json() as Promise<Baked[]>), fetch(`${A}cang/bo.bin`).then((r) => r.arrayBuffer())]); void opened.then(() => { city.things.more(baked(bj, bd)); }); } }
{ const until = performance.now() + 60000; while (!city.map && performance.now() < until) { city.update(camera.position, 1, 0); await new Promise((f) => { setTimeout(f, 4); }); } } const map = await opened, clockNow = () => performance.now();
if (port) { const tall = (map as unknown as Cang).buildings.filter((b) => !b.gone && b.h > 16).map((b) => ({ x: b.at[0] - (Math.sin(b.yaw) * b.d) / 2, z: -b.at[1] - (Math.cos(b.yaw) * b.d) / 2, w: b.w, d: b.d, yaw: b.yaw, top: b.h, tint: (b.seed % 997) / 997 })); reflectTowers(tall); PEAK.value = Math.max(20, ...tall.map((t) => t.top)); }
let hour = num('h', 12); const asleep = hour < 6 || hour >= 23 ? 0.75 : hour > 18.5 ? 0.2 : 0, sim = createSim(map, N, CARS, 9, num('out', asleep ? 0.22 : 0.5), asleep, start, !!looks); sim.run(num('warm', 40));
const men = (moreBones ?? ownBones).looks ?? {}; /* tạm chưa dùng hai dáng đội khăn trùm: chưa có tín ngưỡng của từng người */ for (const k of ['nu6', 'gai2']) delete men[k]; const pics = Object.entries(men).filter(([, l]) => l.photo), photos = pics.length ? await loadPhotos(Object.fromEntries(pics.map(([k, l]) => [k, `${A}${C || P}${l.photo}`])), PHOTO[level]) : null;
const crowd = buildCrowd(kit, moreBones ? joinBones(ownBones, moreBones) : ownBones, N, sim.folk.map((p) => p.age), map.phase === 0 ? 0 : map.phase === 4 ? 2 : 1, 21, photos), traffic = looks ? buildFleet(kit, CARS, skin, port ? parkedOn(map as unknown as Cang) : []) : buildTraffic(kit, CARS), roof = buildRoof(city, () => gfx.pipe.level); scene.add(crowd.group, traffic.group, roof.group);
const staged = q.get('stage') === 'crash' && nums('cam') ? crash(sim, crowd, [nums('cam')![3], nums('cam')![5]], [nums('cam')![0], nums('cam')![2]]) : null; staged?.();
crowd.setIndoor((id, t) => roof.stand(sim.folk[id], t)); const step = new Float64Array(5); let rise = 0;
const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false })); ring.name = 'vòng theo dõi'; ring.renderOrder = 7; ring.visible = false; scene.add(ring);

// ── camera: một số `z` cho cả quãng, độ chúc và vị trí ──
const wide = Math.max(...map.blocks.filter((b) => b.open).flatMap((b) => b.poly.map((p) => Math.hypot(p[0], p[1])))), FAR = wide * num('wide', port ? 1.55 : 2.05), NEAR = 14, v = new THREE.Vector3(), focus = new THREE.Vector3(start[0], 0, start[1]), goal = focus.clone(), ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), fixed = nums('cam'); if (fixed) camera.fov = fixed[6] ?? 34; { const s = nums('sun'); if (s) gfx.state.sun = new THREE.Vector3(...s).normalize(); }
let z = num('z', 0), zTo = z, yaw = num('yaw', 0.35), yawTo = yaw, follow = num('follow', -1), openId = num('open', -1), storey = num('storey', 0), speed = num('speed', 1), clock = sim.time, dist = 0, flow = num('flow', 0), want = -1, flank = 1;
const distAt = (k: number) => FAR * (NEAR / FAR) ** k, pitchAt = (k: number) => (port ? 19 + 62 * k * (1 - k) + 2 * k : 48 - 25 * k ** 1.7) * (Math.PI / 180);
/** từ chỗ đứng nhìn ra tim đường gần nhất: camera đứng về phía đó thì nhà ít che */
function roadSide(x: number, zz: number): number | null { let best = 1e9, a = 0; for (const e of map.edges) { if (!e.open) continue; for (let i = 0; i + 1 < e.path.length; i++) { const [ax, ay] = e.path[i], [bx, by] = e.path[i + 1], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (-zz - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = ax + dx * t - x, pz = -(ay + dy * t) - zz, d = px * px + pz * pz; if (d < best) { best = d; a = Math.atan2(px, pz); } } } return best > 1 ? a : null; }
function aim(dt: number): void {
  z += (zTo - z) * damp(7, dt); if (Math.abs(zTo - z) < 1e-4) z = zTo; yaw += (yawTo - yaw) * damp(8, dt); dist = distAt(z);
  if (fixed) { camera.position.set(fixed[0], fixed[1], fixed[2]); focus.set(fixed[3], fixed[4], fixed[5]); dist = camera.position.distanceTo(focus); camera.lookAt(focus); camera.updateMatrixWorld(); return; }
  if (follow >= 0) { const a = crowd.at; if (a[follow * 3 + 1] >= 0) goal.set(a[follow * 3], 0, a[follow * 3 + 2]); if (z > 0.7 && sim.folk[follow].state !== INSIDE) { // đứng chéo trước mặt, về phía lòng đường: thấy mặt người và cả con phố sau lưng họ
    const road = roadSide(goal.x, goal.z) ?? yawTo, face = crowd.yaw[follow], score = (s: number) => Math.cos(face + s * 0.72 - road) + (s === flank ? 0.35 : 0); if (score(-flank) > score(flank)) flank = -flank; const to = face + flank * 0.72; yawTo += Math.atan2(Math.sin(to - yawTo), Math.cos(to - yawTo)) * damp(1.6, dt); } }
  focus.lerp(goal, damp(follow >= 0 ? 5 : 9, dt)); rise += (roof.floor - rise) * (dt ? damp(5, dt) : 1); const p = pitchAt(z), lift = 0.9 * z ** 3 + rise + (port ? 46 * Math.max(0, 1 - z * 2.2) ** 2 : 0);
  v.set(focus.x, lift, focus.z); camera.position.set(v.x + Math.sin(yaw) * Math.cos(p) * dist, v.y + Math.sin(p) * dist, v.z + Math.cos(yaw) * Math.cos(p) * dist); camera.lookAt(v); camera.updateMatrixWorld();
}
const keep = reach(map);
const under = (e: { clientX: number; clientY: number }) => { ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera); return ray.ray.intersectPlane(floor, new THREE.Vector3()); };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = under(e), was = distAt(zTo); zTo = clamp(zTo - e.deltaY * 0.0009, 0, 1); if (p && follow < 0) { goal.lerp(p, 1 - distAt(zTo) / was); keep(goal, distAt(zTo)); } }, { passive: false });
let grab: { x: number; y: number; p: THREE.Vector3 | null; b: number; far: number } | null = null;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); grab = { x: e.clientX, y: e.clientY, p: under(e), b: e.button, far: 0 }; });
canvas.addEventListener('pointermove', (e) => { if (!grab) return; grab.far += Math.abs(e.movementX) + Math.abs(e.movementY); if (grab.b === 2) { yawTo -= e.movementX * 0.005; return; } const p = under(e); if (p && grab.p && grab.far > 4) { follow = -1; goal.add(grab.p).sub(p); keep(goal, dist); focus.copy(goal); aim(0); } });
canvas.addEventListener('pointerup', (e) => { if (grab && grab.far < 5) tap(e); grab = null; });
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });
function tap(e: PointerEvent): void {
  const p = under(e); if (!p) return; let best = -1, d = 1.4 + dist * 0.012; for (let i = 0; i < N; i++) if (crowd.at[i * 3 + 1] >= 0 && sim.folk[i].state !== INSIDE) { const k = Math.hypot(crowd.at[i * 3] - p.x, crowd.at[i * 3 + 2] - p.z); if (k < d) { d = k; best = i; } }
  if (best >= 0) { follow = best; zTo = Math.max(zTo, 0.95); return; } const h = city.pick(p.x, p.z); if (h >= 0) peek(openId === h ? -1 : h);
}
/** mở mái một công trình, nhìn vào giữa nhà */
function peek(h: number, f = storey): void { openId = h; storey = f; if (h < 0) return; follow = -1; const s = city.spots[h]; goal.set(s.x, 0, s.z); zTo = Math.max(zTo, clamp(Math.log((Math.max(s.w, s.d) * 1.9) / FAR) / Math.log(NEAR / FAR), 0, 1)); yawTo = s.yaw + 0.45; }
addEventListener('keydown', (e) => { if ('1234'.includes(e.key)) zTo = (Number(e.key) - 1) / 3; if (e.key === 'n') hour = hour > 6 && hour < 18 ? 22 : 12; if (e.key === 't') flow = flow ? 0 : 0.6; if (e.key === '+') speed *= 2; if (e.key === '-') speed /= 2; if (e.key === 'Escape') { follow = openId = -1; } });

// ── vòng khung hình ──
const cost = { sim: 0, town: 0, folk: 0, cars: 0, draw: 0, next: 0 }; let held = false, tour = num('tour', 0), tourLeft = num('for', 30), due = 0;
function frame(dt: number): void {
  let t0 = clockNow(); clock += dt * speed; sim.run(clock); staged?.(); for (const [h, b, on] of sim.takeLights()) city.light(h, b, on); cost.sim = clockNow() - t0;
  if (tour > 0 && tourLeft > 0) { tourLeft -= dt; due += dt * tour; if (due >= 1) { const k = Math.floor(due); due -= k; city.ask({ t: 'next', k }); } }
  if (flow) hour += dt * flow; gfx.hour(hour); city.hour(hour); aim(dt);
  // người đang theo mà vào nhà thì công trình đó tự mở mái ở đúng tầng của người ấy
  const who = follow >= 0 ? sim.folk[follow] : null, inside = who && who.state === INSIDE && who.spot >= 0 && z > 0.8, to = inside ? who.inside : openId, lv = inside ? (within(map, who, clock, step) ? clamp(Math.round(step[2] / riseOf(map.buildings[to])), 0, map.buildings[to].floors - 1) : map.rooms[map.spots[who.spot].room].floor) : storey; // người ấy lên thang thì tầng đang xem lên theo
  if (to !== want && to >= 0 && roof.id < 0) { want = to; roof.show(to, lv); } else if (to >= 0 && to === roof.id && to === want && lv !== roof.level) roof.show(to, lv); if (roof.update(to === want && to >= 0, dt, camera)) want = -1; if (to < 0 && roof.id < 0) want = -1;
  const pipe = gfx.pipe, tall = canvas.clientHeight * Math.min(devicePixelRatio, pipe.preset.dpr), /* không theo `pipe.pixelRatio`: máy nặng thì engine hạ nó liên tục, bậc chi tiết sẽ nhảy theo */ px = (camera.projectionMatrix.elements[5] * tall) / 2, near = pipe.preset.near, ref = px / ((1 / Math.tan((15 * Math.PI) / 180)) * 540);
  // nhìn từ rất xa thì phóng người lên tới 1,7 lần để còn thấy phố có người; đổi dần theo zoom nên không ai thấy lúc nó đổi
  const big = q.get('big') === '0' ? 1 : 1 + 0.7 * clamp((dist - 90) / 350, 0, 1);
  U.uPeek.value.set(focus.x, 0.9, focus.z, follow >= 0 && z > 0.6 ? 1.5 : 0); city.near(focus, dist, dt, U.uNight.value);
  t0 = clockNow(); city.update(camera.position, near * ref, dt); city.things.update(camera, focus, near * ref, THINGS[pipe.level as Quality], clamp(dist * 0.62, 16, 330), WILD[pipe.level as Quality]); city.clear(camera.position, v.set(focus.x, 1 + roof.floor, focus.z), city.things.on && z > 0.55 && !fixed ? 2.4 : 0, dt, roof.id >= 0 && roof.amount > 0.05 ? roof.id : -1); city.duck(camera.position, v.set(focus.x, 1 + roof.floor, focus.z), !fixed && z > (port ? 0.24 : city.things.on ? 0.45 : follow >= 0 || want >= 0 ? 0.5 : 0.62), dt, want); cost.town = clockNow() - t0; crowd.update(sim, clock, dt, camera, px, near, big, roof.id, speed, PEOPLE[pipe.level as Quality], pipe.level === 'low'); cost.folk = crowd.stats.ms; PARKED.cap = KERB[pipe.level as Quality]; traffic.update(sim, clock, camera, px, near, big); cost.cars = traffic.stats.ms;
  crowd.spot.uniforms.uDir.value.copy(gfx.sun.position).sub(gfx.sun.target.position).normalize(); crowd.spot.uniforms.uDark.value = 0.42 - 0.2 * U.uNight.value;
  ring.visible = follow >= 0 && crowd.at[follow * 3 + 1] >= 0; if (ring.visible) { ring.position.set(crowd.at[follow * 3], crowd.at[follow * 3 + 1] + 0.04, crowd.at[follow * 3 + 2]); ring.scale.setScalar(Math.max(1, dist / 60)); }
  t0 = clockNow(); gfx.render(dt, v.set(focus.x, 0, focus.z), dist); cost.draw = clockNow() - t0;
}
if (follow === -2) follow = sim.folk.findIndex((p) => p.state === WALKING && Math.hypot(p.path[0], p.path[1]) < 90);
if (follow >= 0) { const p = sim.folk[follow]; focus.set(p.path[0] ?? p.x, 0, p.path[1] ?? p.z); goal.copy(focus); }
/** chờ tới khi mọi mảnh đã lên GPU */
async function calm(): Promise<void> { const until = performance.now() + 15000; while (city.busy || city.stats.waiting) { if (performance.now() > until) { console.error('Thành phố dựng quá 15 giây chưa xong', city.stats.waiting, city.store.stats.fails); return; } city.update(camera.position, 1, 0); aim(0); await new Promise((f) => { setTimeout(f, 2); }); } }
const pickKind = q.get('kind'); if (pickKind) { const l = map.buildings.filter((b) => !b.gone && !b.work && b.kind === pickKind).map((b) => [b.id, sim.folk.filter((p) => p.inside === b.id && p.spot >= 0 && map.rooms[map.spots[p.spot].room].floor === storey).length]).sort((a, b) => b[1] - a[1]); if (l.length) openId = l[0][0]; } if (openId >= 0 && q.has('fill')) sim.seat(openId, num('fill', 0));
gfx.hour(hour); city.hour(hour); for (const [h, b, on] of sim.takeLights()) city.light(h, b, on); aim(0); await calm(); if (openId >= 0) { const yw = q.has('yaw'), zm = q.has('z'); peek(openId); if (yw) yawTo = yaw; if (zm) zTo = z; focus.copy(goal); z = zTo; yaw = yawTo; }
frame(0); if (openId >= 0) { for (let k = 0; k < 400 && roof.id < 0; k++) { await new Promise((f) => { setTimeout(f, 5); }); frame(0); } for (let i = 0; i < 60; i++) frame(1 / 60); }
await calm(); frame(0); await gfx.pipe.settle({ all: true }); frame(0); if (q.get('warm0') !== '0') for (let i = 0; i < 4; i++) { city.warm(); frame(0); await new Promise((f) => { setTimeout(f, 0); }); } opt.budget = num('budget', 700) * 1024;
document.title = 'ready'; const load = performance.now() - t00;
const dev = { gfx, sim, map, city, crowd, traffic, roof, cost, U, kit, frame, opt, load, calm, /** bỏ vòng khung hình của trang để công cụ đo tự bơm khung */ hold: () => { held = true; }, peek, do: (steps: Step[]) => city.ask({ t: 'do', steps }), next: (k = 1) => city.ask({ t: 'next', k }), tour: (rate: number, sec: number) => { tour = rate; tourLeft = sec; due = 0; },
  set: (o: { z?: number; x?: number; z0?: number; hour?: number; follow?: number; open?: number; speed?: number; yaw?: number; snap?: boolean }) => { if (o.z !== undefined) zTo = o.z; if (o.x !== undefined) goal.x = o.x; if (o.z0 !== undefined) goal.z = o.z0; if (o.hour !== undefined) hour = o.hour; if (o.follow !== undefined) follow = o.follow; if (o.open !== undefined) openId = o.open; if (o.speed !== undefined) speed = o.speed; if (o.yaw !== undefined) yawTo = o.yaw; if (o.snap) { z = zTo; yaw = yawTo; focus.copy(goal); } }, get zoom() { return z; }, get dist() { return dist; }, get hour() { return hour; }, get focus() { return focus; } };
Object.assign(window, { dev });
let last = performance.now(), tick = 0, ask = 0; const avg = { ms: 16, folk: 0, cars: 0 }, test = phone ? phoneTest(hud, dev) : null;
requestAnimationFrame(function loop(t) {
  if (held) return;
  const gap = t - last, dt = Math.min(0.05, Math.max(0, gap) / 1000); avg.ms += (gap - avg.ms) * 0.05; last = t; test?.(t, gap); frame(dt); if (auto && (ask += dt) > 2) { ask = 0; const s = gfx.pipe.suggest(); if (s) gfx.setQuality(s); } avg.folk += (cost.folk - avg.folk) * 0.05; avg.cars += (cost.cars - avg.cars) * 0.05;
  if (!phone && ++tick % 15 === 0 && hud.style.display !== 'none') hud.textContent = `${Math.round(1000 / avg.ms)} khung/giây | zoom ${z.toFixed(2)}, cách ${dist.toFixed(0)} m | ${gfx.pipe.renderer.info.render.calls} lệnh, ${Math.round(gfx.pipe.renderer.info.render.triangles / 1000)} nghìn tam giác | mảnh [${city.stats.level}] chờ ${city.stats.waiting} | người ${crowd.stats.drawn}/${N} [${crowd.stats.lod}] ${avg.folk.toFixed(2)} ms | xe ${traffic.stats.drawn}/${CARS} [${traffic.stats.lod}] ${avg.cars.toFixed(2)} ms | ${Math.floor(((hour % 24) + 24) % 24)} giờ, x${speed}${city.stats.log ? ` | việc ${city.stats.step}/${city.stats.log}` : ''}`;
  requestAnimationFrame(loop);
});
export type Dev = typeof dev;
