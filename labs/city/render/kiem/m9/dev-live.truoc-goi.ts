// Bản ghép thử: mô phỏng của `sim` điều khiển thành phố. /games/city/dev-live.html?t=<giây thành phố>&seed=1&n=1000&q=auto|low|medium|high&speed=1&z=&x=&z0=&auto=0 (máy quay không tự đi)&so=1 (hiện số đo)
// Lõi ở live/worker.ts. Ở đây chỉ phát lại gói đúng giờ của nó, vẽ, và hỏi khi người xem bấm.
import '@hub/core/ui/base.css';
import '@hub/core/ui/fonts.ts';
import './live/live.css';
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { clamp } from '@hub/core/math.ts';
import { ACTS as DOES, M } from '../../sim/core/feed.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from '../../sim/core/types.ts';
import type { CityMap } from './map/types.ts';
import { ACTS, INSIDE, PLACED, WALKING, along, type Sim } from './sim.ts';
import { SPECS } from './drive.ts';
import { PEAK, U, createGfx, type Kit, type Quality } from './render/gfx.ts';
import { along as onPath } from './map/geo.ts';
import { buildCity } from './render/city.ts';
import { KERB, THINGS, WILD } from './build/parked.ts';
import { riseOf } from './build/room.ts';
import type { CityMap as Cang } from './cang/types.ts';
import { loadMarks } from './nha/build/landmarks.ts';
import { baked, type Baked } from './nen/hinh.ts';
import { reflectTowers } from './render/water.ts';
import { PEOPLE, addRide, buildCrowd, type Bones } from './render/crowd.ts';
import { buildRoof } from './render/roof.ts';
import { PARKED, buildFleet, carSkin } from './render/fleet.ts';
import { PHOTO, loadPhotos } from './render/photos.ts';
import { createCars } from './live/cars.ts';
import { createEye } from './live/eye.ts';
import { createFx } from './live/fx.ts';
import { HIDDEN, coreMap, createFolk, type Live } from './live/folk.ts';
import type { Ask2, Card, Found, HouseCard, Life, News, Note, Open, Pack, Scene, Stand2, Tell2, Who, Why } from './live/types.ts';
import { MIN, createDirector, type Cand, type Fit, type Shot } from './live/director.ts';
import type { Lines, Load } from './live/carry.ts';
import { meal, shows, tableaux, type Stand, type Tableau } from './live/tableau.ts';
import { levelOf, marks, type Level, type Name, type Spark } from './live/marks.ts';
import { nameStreets } from './live/streets.ts';
import { callName, createUi, iconOf, type Mine, type Row } from './live/ui.ts';
import { createFaces, type Faces } from './render/face.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), A = '/games/city/assets/', S = 30, seed = num('seed', 1), t00 = performance.now();
/** thời đang xem: `thoi=thuoc-dia|hien-dai|tuong-lai` */ const ERAS = { 'thuoc-dia': { era: 'medieval', phase: 0, people: 600 }, 'hien-dai': { era: 'modern', phase: 3, people: 1000 }, 'tuong-lai': { era: 'future', phase: 4, people: 1000 } } as const, AGE = (q.get('thoi') ?? '') in ERAS ? (q.get('thoi') as keyof typeof ERAS) : 'hien-dai', { era: ERA, phase: PHASE } = ERAS[AGE], /** chưa có xe hơi */ OLD = PHASE === 0, PEOPLE_N = num('n', ERAS[AGE].people);
const canvas = document.querySelector('canvas')!, root = document.querySelector<HTMLElement>('#ui')!;

// ── lõi ──
const brain = new Worker(new URL('./live/worker.ts', import.meta.url), { type: 'module' }), waits = new Map<number, (v: unknown) => void>(), ask = (m: Ask2) => { brain.postMessage(m); }; let calls = 0, loaded = 0, opened: (o: Open) => void = () => {}, onPack: (p: Pack) => void = () => {};
const call = <T>(m: Record<string, unknown>) => new Promise<T>((f) => { const n = ++calls; waits.set(n, f as (v: unknown) => void); ask({ ...m, n } as unknown as Ask2); });
brain.onmessage = (e: MessageEvent<Tell2>) => { const m = e.data; if (m.t === 'open') opened(m); else if (m.t === 'pack') onPack(m); else if (m.t === 'load') { loaded = m.done; ui.loading(loaded, 'Thành phố đang sống những ngày trước đó'); } else { waits.get(m.n)?.(m.v); waits.delete(m.n); } };
brain.onerror = (e) => { console.error('Lõi mô phỏng hỏng:', e.message); };

// ── giao diện ──
let speed = num('speed', 1), /** đang xem thẻ của ai, máy quay có đi cùng không; nhà nào đang mở */ picked = -1, following = false, openId = -1, storey = 0, /** nhà máy quay tự đi đang mở mái, tầng mấy; không kèm thẻ nhà */ stageB = -1, stageF = 0, cardKey = '', /** đang đứng xem một chuyện: nhà và cây che thì nhường chỗ */ watch = false, /** đang xem một nhóm ngoài trời rộng chừng này mét: cây che nhóm đó thì tan */ gather = 0, level: Level = 0;
const KEEP = `city:theo:${AGE === 'hien-dai' ? '' : `${AGE}:`}${seed}`, /** những người đang theo, nhớ qua lần mở sau */ kept: number[] = (() => { try { return (JSON.parse(localStorage.getItem(KEEP) ?? '[]') as unknown[]).filter((x): x is number => Number.isInteger(x)).slice(0, 8); } catch { return []; } })(), /** tin mới nhất đã xem của từng người */ read = new Map<number, number>();
let faces: Faces | null = null; const shy: [HTMLImageElement, number, number, number][] = [];
const ui = createUi(root, {
  speed(k) { speed = k; ui.speed(k); }, zoom(l) { toLevel(l); }, person(id) { pick(id); }, life(id) { void openLife(id); }, why(ev) { stopAuto(); void askWhy(ev); }, house(b) { openHouse(b); },
  keep(id, on) { const i = kept.indexOf(id); if (on && i < 0) { kept.push(id); if (kept.length > 8) kept.shift(); } else if (!on && i >= 0) kept.splice(i, 1); localStorage.setItem(KEEP, JSON.stringify(kept)); cardKey = ''; if (ui.view.k === 'life') void openLife(id); else { if (!on) following = false; refresh(); } },
  close() { picked = openId = -1; following = false; ui.home(); }, spot(w) { free(); eye.go(w.x, -w.y, 0.8); watch = true; fly(); }, auto(on) { if (on) startAuto(false); else stopAuto(); },
  seek() { ui.seek(); }, face(img, id, sex, age) { if (faces) faces.into(img, id, sex, age); else shy.push([img, id, sex, age]); },
  async search(text) { const r = await call<Found>({ t: 'search', text }), q2 = text.trim().toLowerCase(); return { ...r, streets: q2 ? roads.list.filter((s) => s.name.toLowerCase().includes(q2)).slice(0, 4).map((s) => ({ name: s.name, go: () => { const m = s.path[s.path.length >> 1]; free(); ui.home(); eye.go(m[0], -m[1], eye.zFor(120)); fly(); } })) : [] }; },
});
ui.speed(speed); const booting = new Promise<Open>((f) => { opened = f; }); ask({ t: 'open', era: ERA, seed, people: PEOPLE_N, from: num('t', /* lúc phố đông nhất */ 25 * DAY + 17.4 * HOUR) });

// ── thành phố, người, xe ──
let grassOf: (k: number) => void = () => {};
const gfx = createGfx(canvas, (p) => { grassOf(p.grass); }), { camera, scene } = gfx, auto = (q.get('q') ?? 'auto') === 'auto', grade = (auto ? (isTouch() ? 'low' : 'high') : q.get('q')) as Quality; gfx.setQuality(grade); addEventListener('resize', gfx.pipe.resize);
const opt = { marks: loadMarks(`${A}cang/bieu-tuong.glb`), verts: 1200, index: 3200, budget: 1e9, things: 1, size: grade, wet: true }, city = buildCity(opt); scene.add(city.group); grassOf = city.grass; city.grass(gfx.pipe.preset.grass);
const mapped = new Promise<CityMap>((f) => { city.on((m) => { if (m.t === 'map') f(m.map); }); }); gfx.state.far = true; city.send({ t: 'open', map: 'live', seed, people: PEOPLE_N, phase: PHASE, from: 0, at: [0, 0], tone: true, trees: true });
const kit: Kit = new Map(), eat = async (f: string) => { const { scene: s } = await loadGltf(A + f); s.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const g = (o.geometry as THREE.BufferGeometry).clone(); for (const k in g.attributes) if ((g.attributes[k] as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) g.setAttribute(k, (g.attributes[k] as THREE.InterleavedBufferAttribute).clone()); if (!o.matrix.equals(new THREE.Matrix4())) { o.updateMatrix(); g.applyMatrix4(o.matrix); } kit.set((o.userData.name as string | undefined) ?? o.name, g); }); };
const bonesAt = async (d: string): Promise<Bones> => { const [b, m] = await Promise.all([fetch(`${A}${d}people.bin`).then((r) => r.arrayBuffer()), fetch(`${A}${d}people.json`).then((r) => r.json() as Promise<Omit<Bones, 'data'>>)]); return { ...m, data: new Uint16Array(b) }; };
/** hai thời kia người mức C chưa có: tạm dùng dáng của đúng thời ở bộ `b` */ const MEN = PHASE === 3 ? 'nguoi/c29/' : 'nguoi/b/', [raw, , , skin] = await Promise.all([bonesAt(MEN), eat(`${MEN}people.glb`), eat('xe/b.glb'), carSkin(), OLD ? eat('xe/ngua.glb') : null]), bones = OLD ? addRide(raw) : raw;
{ const until = performance.now() + 60000; while (!city.map && performance.now() < until) { city.update(camera.position, 1, 0); await new Promise((f) => { setTimeout(f, 4); }); } }
{ const [j, d] = await Promise.all([fetch(`${A}cang/thuyen.json`).then((r) => r.json() as Promise<Baked[]>), fetch(`${A}cang/thuyen.bin`).then((r) => r.arrayBuffer())]); city.things.more(baked(j, d)); if (OLD) { const [bj, bd] = await Promise.all([fetch(`${A}cang/bo.json`).then((r) => r.json() as Promise<Baked[]>), fetch(`${A}cang/bo.bin`).then((r) => r.arrayBuffer())]); city.things.more(baked(bj, bd)); } }
const map = await mapped, first = await booting, photos = PHASE !== 3 ? null : await loadPhotos(Object.fromEntries(Object.entries(bones.looks ?? {}).filter(([, l]) => l.photo !== '').map(([k, l]) => [k, `${A}${MEN}${l.photo ?? `${k}.webp`}`])), PHOTO[grade]);
// lõi chưa có tín ngưỡng của từng người, nên dáng đội khăn trùm có thể rơi vào người đang say: tạm chưa dùng hai dáng này
for (const k of ['nu6', 'gai2']) delete bones.looks?.[k];
ui.loading(1, 'Mở cửa thành phố');
{ const tall = (map as unknown as Cang).buildings.filter((b) => !b.gone && b.h > 16).map((b) => ({ x: b.at[0] - (Math.sin(b.yaw) * b.d) / 2, z: -b.at[1] - (Math.cos(b.yaw) * b.d) / 2, w: b.w, d: b.d, yaw: b.yaw, top: b.h, tint: (b.seed % 997) / 997 })); reflectTowers(tall); PEAK.value = Math.max(20, ...tall.map((t) => t.top)); }
/** nghề có đồng phục; 1700 thì chưa ai có */ const SUIT: Record<string, string> = OLD ? {} : { 'cảnh sát': 'police', 'lính cứu hoả': 'fire', 'cứu thương': 'medic', 'bác sĩ': 'nurse', 'y tá': 'nurse', 'thợ kéo xe': 'worker', 'công nhân': 'worker', 'thợ': 'worker' };
/** thợ gốm, in, may, dệt, mộc mặc đồ thường; mũ bảo hộ chỉ ở nhà máy, xưởng cơ khí và đội kéo xe */ const suitFor = (c: Who): string | null => { const s = SUIT[c.role] ?? null; return s === 'worker' && c.role !== 'thợ kéo xe' && !/nhà máy|xưởng máy|cơ khí/.test(c.place) ? null : s; };
const SPARE = 72, cast: Who[] = [...first.people, ...Array.from({ length: SPARE }, (_, i): Who => ({ id: -1, name: '', sex: (i & 1) as 0 | 1, age: i % 8 < 5 ? 30 : i % 8 < 7 ? 9 : 70, role: '', place: '' }))], N = cast.length, looks = { sex: cast.map((p) => p.sex), age: cast.map((p) => p.age) };
const carBase = first.cars + 100, busBase = carBase + first.bases.length, CARS = busBase + first.lines.length * 16, cars: ReturnType<typeof createCars> = createCars(map, CARS, carBase, busBase, first.lines, first.bays, OLD, PHASE === 4, S, (u) => folk.loading(u)), folk = createFolk(map, coreMap(map), N, carBase, busBase, first.bays, OLD, (i) => { const c = cars.rig(i), k = i * 3; return c ? { x: traffic.at[k], z: traffic.at[k + 2], yaw: traffic.at[k + 1], v: c.v, gone: c.gone, mode: c.mode } : null; }, (b, bit, on) => { city.light(b, bit, on); }, (i) => cars.at(i), (i, trip) => cars.left(i, trip), (i) => cars.rushing(i), (i, trip) => cars.waits(i, trip), (i) => cars.parked(i), (x, z) => cars.boxes(x, z), (b): [number, number, number, number] | null => fx.flame(b));
const crowd = buildCrowd(kit, bones, N, looks.age, PHASE === 3 ? 1 : OLD ? 0 : 2, 21, photos, { id: (i) => (cast[i].id >= 0 ? cast[i].id : 90000 + i), sex: looks.sex, job: (i) => suitFor(cast[i]), duty: (i) => folk.onDuty(i) }), traffic = buildFleet(kit, CARS, skin, cars.kerb, carBase), roof = buildRoof(city, () => gfx.pipe.level), fx = createFx(map, city, () => gfx.pipe.level, OLD); scene.add(crowd.group, traffic.group, roof.group, fx.group); fx.weather(first.sky, true); U.uRim.value = 1;
/** người không có ghế quay mặt về chỗ ngồi gần nhất cùng tầng */ const faceTo = new Map<number, number>(), faceAt = (p: Live): number => { const k = p.step!.m * 1024 + Math.round(p.step!.q * 16) + p.inside * 4194304; let a = faceTo.get(k); if (a === undefined) { let d = 1e9; a = p.id * 2.4; for (const i of map.buildings[p.inside].spots) { const s = map.spots[i], n = map.buildings[p.inside].nav[s.nav]; if (!n || Math.abs(n.at[2] - nav[2]) > 0.5) continue; const e = Math.hypot(s.at[0] - nav[0], s.at[1] - nav[1]); if (e > 0.2 && e < d) { d = e; a = Math.atan2(s.at[0] - nav[0], -(s.at[1] - nav[1])); } } faceTo.set(k, a); } return a; };
/** hai phần vẽ đọc trạng thái qua dạng của bộ giả lập cũ */ const folkView = { folk: folk.folk } as unknown as Sim, carView = { fleet: cars.fleet, DT: cars.DT, get carTime() { return cars.carTime; } } as unknown as Sim;
const nav = new Float64Array(5), floorOf = (p: Live): number => { const b = map.buildings[p.inside]; return folk.indoor(p, clock, nav) ? clamp(Math.round(nav[2] / riseOf(b)), 0, b.floors - 1) : 0; };
crowd.setIndoor((i, t) => {
  const p = folk.folk[i]; if (p.inside === HIDDEN) return folk.mount(p, t); if (p.inside !== roof.id || (p.tail >= 0 && cars.left(p.tail, p.trip) >= 5) || !folk.indoor(p, t, nav)) return null; const fh = riseOf(map.buildings[p.inside]), h = nav[2], go = nav[4] > 0, at = roof.level * fh; if (h < at - (go ? 1.7 : 0.1) || h > at + (go ? 2.3 : 0.1)) return null;
  const s = !go && p.spot >= 0 ? map.spots[p.spot] : null; return s ? roof.put(s.at[0], s.at[1], h, s.yaw, false, clamp((t - p.step!.t1) / (0.45 * S), 0, 1), s.at[2]) : roof.put(nav[0], nav[1], h, go ? nav[3] : faceAt(p), nav[4] > 0 && nav[3] !== 0, 0, 0);
});
const roads = nameStreets(map, PHASE); faces = createFaces(gfx.pipe.renderer, kit, crowd.bones, photos, (id, sex, age) => crowd.style(id, sex, age)); for (const x of shy.splice(0)) faces.into(...x);
const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc53d, transparent: true, opacity: 0.95, depthWrite: false })); ring.name = 'vòng theo dõi'; ring.renderOrder = 7; ring.visible = false; scene.add(ring); /** phần bị bàn ghế, xe che vẫn thấy mờ */ { const dim = new THREE.Mesh(ring.geometry, new THREE.MeshBasicMaterial({ color: 0xffc53d, transparent: true, opacity: 0.28, depthWrite: false, depthTest: false })); dim.name = 'vòng theo dõi mờ'; dim.renderOrder = 6; ring.add(dim); }
const eye = createEye(canvas, camera, map, { tap, roof: roofAt, moved() { watch = false; gather = 0; if (following) { following = false; cardKey = ''; refresh(); } } }); eye.zoom(num('z', 0.3)); eye.go(num('x', 0), num('z0', 0)); if (q.has('yaw')) eye.turn(num('yaw', 0));

// ── phát lại gói ──
interface Item { t: number; at: number; data: Int32Array | null; note: Note | null }
let queue: Item[] = [], head = 0, clock = first.now, have = first.now, asked = first.now, late = 0; const news = new Map<number, News>(), titles = new Map<number, string>();
function take(data: Int32Array, notes: Note[]): Item[] { const a: Item[] = []; for (let i = 0; i < data.length; i += data[i] >>> 8) { folk.foresee(data, i); a.push({ t: data[i + 1], at: i, data, note: null }); } for (const n of notes) { folk.early(n); cars.early(n); a.push({ t: n.t, at: 0, data: null, note: n }); } return a.sort((x, y) => x.t - y.t); }
function apply(i: Item): void {
  if (i.data) { const k = i.data[i.at] & 255, [p, at, trip] = i.data.subarray(i.at + 2, i.at + 5); if (k === M.line) { folk.line(p, at, trip); cars.line(p, at, trip); return; } if (k === M.car) { if (trip < 0) cars.settle(p, at); return; } folk.packet(i.data, i.at, (t) => { if (t.ride) cars.start(t); }); cars.crossing(folk.takeCrossed()); return; }
  const n = i.note!; folk.note(n); if (n.k === 'sky') fx.weather(n.sky); else if (n.k === 'scene') { const P = folk.places[n.scene.at]; if (n.scene.kind === 'fire' || !n.scene.open) fx.fire(n.scene, P?.b ?? -1, P?.floor ?? 0); } if (n.k === 'wreck') cars.wreck(n); else if (n.k === 'clear') cars.clear(n); else if (n.k === 'park') cars.park(n); else if (n.k === 'hush') { for (const [k, x] of news) if (x.who.includes(n.id)) { news.delete(k); titles.delete(k); } } else if (n.k === 'news') { news.set(n.news.id, n.news); titles.set(n.news.id, n.news.text); if (news.size > 160) for (const k of [...news.keys()].slice(0, 60)) news.delete(k); }
}
onPack = (p) => { for (const w of p.fresh) folk.join(w); queue.push(...take(p.data, p.notes)); have = p.to; };
function play(dt: number): void {
  const want = clock + dt * S * speed, to = Math.min(want, have); if (want > have + 1e-6 && speed) late++; while (head < queue.length && queue[head].t <= to) apply(queue[head++]); if (head > 4000) { queue = queue.slice(head); head = 0; }
  clock = to; cars.run(clock); folk.update(clock); const lead = 230 + 45 * speed; /* đủ xa để biết trước giờ xe cứu thương rời hiện trường */ if (clock + lead > asked) { asked = clock + lead + 15 * Math.max(1, speed); ask({ t: 'until', to: asked, seen: clock }); }
}
cars.reset(first.now, first.parked); folk.open(first, looks); for (const i of take(first.data, first.notes)) apply(i);

// ── bấm, hỏi ──
const v = new THREE.Vector3(), clockText = (t: number) => `${Math.floor((t % DAY) / HOUR)}:${String(Math.floor((t % HOUR) / 60)).padStart(2, '0')}`, SEASON = ['Mùa xuân', 'Mùa hạ', 'Mùa thu', 'Mùa đông'];
const toScreen = (x: number, y: number, z: number): [number, number] | null => { v.set(x, y, z).project(camera); return v.z > 1 || v.z < -1 ? null : [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; };
const navS = new Float64Array(5);
/** người đang ở yên một chỗ: ngoài trời hay trong nhà, tầng mấy; đang đi, chưa xuống xe thì null. Tính được cả khi nhà chưa mở mái */
function stand(p: Live, moving = false): Stand {
  if (p.state === PLACED) return { x: p.x, z: p.z, floor: 0 }; if (p.state !== INSIDE || p.inside < 0 || (p.tail >= 0 && cars.left(p.tail, p.trip) >= 5) || !folk.indoor(p, clock, navS) || (navS[4] > 0 && !moving)) return null;
  const b = map.buildings[p.inside], s = city.spots[p.inside], at = p.spot >= 0 && !navS[4] ? map.spots[p.spot].at : navS, lz = b.d / 2 - at[1], c = Math.cos(s.yaw), n = Math.sin(s.yaw); return { x: s.x + c * at[0] + n * lz, z: s.z - n * at[0] + c * lz, floor: clamp(Math.round(navS[2] / riseOf(b)), 0, b.floors - 1) };
}
/** người này đang ở đâu trên hình: x, cao, z */
function placeOf(p: Live): [number, number, number] | null { const i = p.id * 3; if (crowd.at[i + 1] >= 0) return [crowd.at[i], crowd.at[i + 1], crowd.at[i + 2]]; if (p.tail >= 0 && cars.left(p.tail, p.trip) < 5) p.tail = -1; const on = p.ride >= 0 ? p.ride : p.tail; if (on >= 0) { const c = cars.at(on); if (c) return [c[0], 0, c[1]]; } if (p.state === INSIDE && p.inside >= 0) { const s = stand(p, true) ?? city.spots[p.inside]; return [s.x, 0, s.z]; } return null; }
const TALL = new Set(['wardrobe', 'shelf', 'shelfShop', 'lift', 'cabinet', 'bunk', 'bars', 'stairU', 'stairSpiral', 'board']);
/** Người đang ngồi, đứng yên: nhìn từ hướng nào thì vách phòng, đồ cao và người đứng sát không che, thấy mặt hơn thấy lưng, gần hướng đang nhìn nhất. Tường ngoài không tính vì tường phía máy quay luôn hạ thấp */
function clearYaw(p: Live): number {
  const near: [number, number][] = [], me = placeOf(p); if (me) for (const q of folk.folk) { const i = q.id * 3; if (q !== p && q.who >= 0 && crowd.at[i + 1] >= 0 && Math.hypot(crowd.at[i] - me[0], crowd.at[i + 2] - me[2]) < 1.9 && Math.abs(crowd.at[i + 1] - me[1]) < 1.2) near.push([crowd.at[i] - me[0], crowd.at[i + 2] - me[2]]); }
  /** người đứng sát che bao nhiêu, và lệch khỏi trước mặt bao nhiêu */ const mild = (a: number, front: number): number => { let s = 0.45 * Math.cos(a - front); for (const [ox, oz] of near) { const t = ox * Math.sin(a) + oz * Math.cos(a); if (t > 0.15 && Math.abs(ox * Math.cos(a) - oz * Math.sin(a)) < 0.42) s -= 1.5 * (1 - t / 2.2); } return s; };
  const sweep = (rate: (a: number) => number): number => { let best = eye.goalYaw, top = -1e9; for (let k = 0; k <= 12; k++) for (const s of k ? [1, -1] : [1]) { const a = eye.goalYaw + s * k * 0.26, r = rate(a) - k * 0.09; if (r > top) { top = r; best = a; } } return best; };
  if (p.state === PLACED) return sweep((a) => mild(a, p.yaw));
  const b = map.buildings[p.inside]; if (!b || !folk.indoor(p, clock, navS)) return eye.goalYaw; const at = p.spot >= 0 && !navS[4] ? map.spots[p.spot].at : navS, fl = clamp(Math.round(navS[2] / riseOf(b)), 0, b.floors - 1), x = at[0], y = at[1], yaw = city.spots[p.inside].yaw, c = Math.cos(yaw), n = Math.sin(yaw), R = b.rooms.map((i) => map.rooms[i]).find((r) => r.floor === fl && Math.abs(x - r.x) < r.w / 2 + 0.01 && Math.abs(y - r.y) < r.d / 2 + 0.01), tall = b.items.map((i) => map.items[i]).filter((i) => TALL.has(i.model) && map.rooms[i.room]?.floor === fl && Math.hypot(i.at[0] - x, i.at[1] - y) < 2.4);
  const front = yaw + (p.spot >= 0 && !navS[4] ? map.spots[p.spot].yaw : navS[3]); return sweep((a) => { const dx = Math.sin(a), dz = Math.cos(a), u = c * dx - n * dz, v = -(n * dx + c * dz); let free = 2; /* hướng tới máy quay, trong hệ của nhà */
    if (R) for (const [o, d, lo, hi, end] of [[x, u, R.x - R.w / 2, R.x + R.w / 2, [-b.w / 2, b.w / 2]], [y, v, R.y - R.d / 2, R.y + R.d / 2, [0, b.d]]] as [number, number, number, number, number[]][]) { if (Math.abs(d) < 0.05) continue; const w = d > 0 ? hi : lo; if (Math.abs(w - end[d > 0 ? 1 : 0]) > 0.5) free = Math.min(free, (w - o) / d); }
    for (const i of tall) { const ox = i.at[0] - x, oy = i.at[1] - y, t = ox * u + oy * v; if (t > 0.1 && Math.abs(ox * v - oy * u) < 0.75) free = Math.min(free, Math.max(0, t - 0.4) * 0.75); }
    return Math.min(free, 1) * 3 + Math.min(free, 2) * 0.3 + mild(a, front); });
}
/** Lưới chiều cao nhà, ô 4 m, dựng một lần: dò một điểm trên mặt đường có bị tháp che không */ let tops: { x: number; z: number; n: number; h: Float32Array; most: number } | undefined;
function grid(): NonNullable<typeof tops> {
  if (!tops) { const L = city.spots.filter((h) => h && !h.gone), x0 = Math.min(...L.map((h) => h.x)) - 60, z0 = Math.min(...L.map((h) => h.z)) - 60, n = Math.ceil((Math.max(...L.map((h) => h.x - x0), ...L.map((h) => h.z - z0)) + 60) / 4), H = new Float32Array(n * n); let most = 0;
    for (const h of L) { most = Math.max(most, h.h); const c = Math.cos(h.yaw), s = Math.sin(h.yaw), r = Math.hypot(h.w, h.d) / 2; for (let i = Math.floor((h.x - r - x0) / 4); i <= (h.x + r - x0) / 4; i++) for (let k = Math.floor((h.z - r - z0) / 4); k <= (h.z + r - z0) / 4; k++) { const ox = x0 + i * 4 + 2 - h.x, oz = z0 + k * 4 + 2 - h.z; if (Math.abs(c * ox - s * oz) < h.w / 2 && Math.abs(s * ox + c * oz) < h.d / 2) H[k * n + i] = Math.max(H[k * n + i], h.h); } }
    tops = { x: x0, z: z0, n, h: H, most }; }
  return tops;
}
function roofAt(x: number, z: number): number { const T = grid(), i = Math.floor((x - T.x) / 4), k = Math.floor((z - T.z) / 4); return i >= 0 && k >= 0 && i < T.n && k < T.n ? T.h[k * T.n + i] : 0; }
function unhidden(x: number, z: number): boolean {
  const T = grid(), dx = camera.position.x - x, dz = camera.position.z - z, L = Math.hypot(dx, dz) || 1, up = camera.position.y / L; for (let d = 4; d < L && d * up < T.most; d += 4) { const i = Math.floor((x + (dx / L) * d - T.x) / 4), k = Math.floor((z + (dz / L) * d - T.z) / 4); if (i >= 0 && k >= 0 && i < T.n && k < T.n && T.h[k * T.n + i] > d * up) return false; } return true;
}
/** giảm chuyển động: đổi chỗ bằng mờ dần thay vì bay */ const still = matchMedia('(prefers-reduced-motion: reduce)');
function fly(pace = 1): void { if (still.matches) void ui.blink(() => { eye.snap(); }); else eye.fly(pace); }
/** buông người và nhà đang xem */ function free(): void { picked = openId = stageB = -1; following = watch = false; gather = 0; }
function pick(id: number): void { const was = picked; picked = id; following = true; openId = -1; cardKey = ''; const p = folk.of(id), at = p ? placeOf(p) : null, near = Math.max(eye.zoomTo, 0.9); if (at) { eye.go(at[0], at[2], near); if ((p!.state === INSIDE && p!.inside >= 0) || p!.state === PLACED) eye.turn(clearYaw(p!)); if (was !== id && Math.hypot(at[0] - eye.focus.x, at[2] - eye.focus.z) > 12) fly(); } else eye.zoom(near); for (const n of news.values()) if (n.who.includes(id)) read.set(id, Math.max(read.get(id) ?? -1, n.id)); refresh(); }
function openHouse(b: number, f = 0): void { free(); openId = b; storey = f; cardKey = ''; const s = city.spots[b]; eye.go(s.x, s.z, Math.max(eye.zoomTo, 0.8)); eye.turn(s.yaw + 0.45); if (Math.hypot(s.x - eye.focus.x, s.z - eye.focus.z) > 40) fly(); refresh(); }
/** nhảy tới một mức nhìn; "Trong nhà" mà chưa mở nhà nào thì mở nhà gần chỗ đang nhìn nhất */
function toLevel(l: Level): void { if (l < 3) { if (l < 2) stageB = -1; if (l < 2 && openId >= 0) { openId = -1; cardKey = ''; ui.home(); } eye.zoom(l === 0 ? 0.08 : eye.zFor(l === 1 ? Math.min(170, eye.most * 0.4) : 32)); return; } const p = following ? folk.of(picked) : null; if (openId < 0 && !(p && p.state === INSIDE)) { let b = -1, d = 1e9; city.spots.forEach((h, i) => { if (!h || h.gone) return; const k = Math.hypot(h.x - eye.goal.x, h.z - eye.goal.z); if (k < d) { d = k; b = i; } }); if (b >= 0) openHouse(b); } eye.zoom(eye.zFor(12)); }
async function openLife(id: number): Promise<void> { const c = await call<Life>({ t: 'life', id, at: shown(id) }); cardKey = 'life'; ui.life(c, kept.includes(id)); }
function tap(x: number, y: number): void {
  let best = -1, d = isTouch() ? 34 : 24; for (const p of folk.folk) { if (p.who < 0 || crowd.at[p.id * 3 + 1] < 0) continue; const s = toScreen(crowd.at[p.id * 3], crowd.at[p.id * 3 + 1] + 0.9, crowd.at[p.id * 3 + 2]); if (!s) continue; const k = Math.hypot(s[0] - x, s[1] - y); if (k < d) { d = k; best = p.who; } }
  if (best < 0) for (const c of cars.fleet) { const s = toScreen(c.x, 0.8, c.z); if (!s) continue; const k = Math.hypot(s[0] - x, s[1] - y); if (k < d + 14) { const p = folk.folk.find((f) => f.who >= 0 && f.ride === c.id); if (p) { d = k; best = p.who; } } }
  if (best >= 0) { if (best === picked && !kept.includes(best)) { kept.push(best); if (kept.length > 8) kept.shift(); localStorage.setItem(KEEP, JSON.stringify(kept)); } pick(best); return; } const g = eye.ground(x, y), h = g ? city.pick(g.x, g.z) : -1; if (h >= 0 && h !== openId) openHouse(h); else { free(); ui.home(); }
}
/** làm mới thẻ đang mở; chỉ dựng lại khi chữ đổi, để nút không mất dưới ngón tay */
/** người này trên hình đang ở giờ nào: xe tới trễ thì vẫn tính là còn ngồi xe */ const shown = (id: number): number => { const p = folk.of(id); return p && p.tail >= 0 && cars.left(p.tail, p.trip) >= 5 ? Math.min(clock, p.tailAt - 1) : clock; };
function refresh(): void {
  const id = picked, b = openId; if (cardKey && (ui.view.k === 'why' || ui.view.k === 'life' || ui.view.k === 'seek')) return; if (ui.view.k === 'seek' && id < 0 && b < 0) return;
  if (id >= 0) void call<Card>({ t: 'who', id, at: shown(id) }).then((c) => { if (picked !== id) return; const f = folk.of(id); if (f && f.ride >= 0 && clock < f.board) c.doing = c.doing.replace(/^Đang (lái|ngồi) xe/, 'Đang ra xe').replace(/^Đang (cưỡi|ngồi) ngựa/, 'Đang ra lấy ngựa').replace(/^Đang đi xe buýt/, 'Đang chờ xe buýt'); const k = JSON.stringify([c, kept.includes(id)]); if (k !== cardKey) { cardKey = k; ui.person(c, kept.includes(id)); } });
  else if (b >= 0) void call<HouseCard>({ t: 'house', b, ids: folk.inHouse(b).filter((p) => p.tail < 0 || cars.left(p.tail, p.trip) < 5).map((p) => p.who), at: clock }).then((c) => { if (openId !== b || picked >= 0) return; const k = JSON.stringify(c); if (k !== cardKey) { cardKey = k; ui.house(c); } });
}
async function askWhy(ev: number): Promise<void> { const w = await call<Why>({ t: 'why', ev }); cardKey = 'why'; ui.why(w); }
/** màn hình dọc hẹp bề ngang: nhìn thẳng vào chỗ có chuyện và lùi ra một chút */ const upright = (): boolean => innerHeight > innerWidth;
/** giữa hiện trường: xe cứu hộ xếp hàng phía sau xe hỏng nên nhìn lùi lại vài mét */ const midOf = (k: Scene): [number, number] => { if (k.lane < 0 || k.kind !== 'crash') return [k.x, -k.y]; const a = onPath(map.lanes[k.lane].path, Math.max(0, k.off - (upright() ? 1.5 : 5))); return Math.hypot(a[0] - k.x, a[1] - k.y) < 9 ? [a[0], -a[1]] : [k.x, -k.y]; };
/** đặt máy quay vào một vụ, chưa bay */ const frameScene = (k: Scene) => { free(); watch = true; eye.scene(...midOf(k), upright() ? 0.72 : 0.78, (yaw, pitch) => blocked(k, yaw, pitch)); }, goScene = (k: Scene) => { ui.home(); frameScene(k); fly(); };
/** từ hướng này có bao nhiêu người bị nạn khuất sau thân xe */
function blocked(k: Scene, yaw: number, pitch: number): number { let n = 0; for (const w of k.down) { const p = folk.of(w); if (!p) continue; const x = crowd.at[p.id * 3], z = crowd.at[p.id * 3 + 2], reach = 1.9 / Math.tan(pitch); if (cars.fleet.some((c) => { if (c.gone > 0.5 || Math.hypot(c.x - x, c.z - z) > 12) return false; const S = SPECS[c.kind], a = Math.sin(c.yaw), b = Math.cos(c.yaw); for (let d = 0.2; d < reach; d += 0.4) { const dx = x + Math.sin(yaw) * d - c.x, dz = z + Math.cos(yaw) * d - c.z; if (Math.abs(dx * a + dz * b) < S.len / 2 + 0.2 && Math.abs(dx * b - dz * a) < S.wide / 2 + 0.2) return true; } return false; })) n++; } return n; }
const goTo = (n: { x: number; y: number; who: number[] }) => { if (Number.isFinite(n.x)) { free(); ui.home(); eye.scene(n.x, -n.y, 0.82); watch = true; fly(); } else { const p = n.who.find((i) => folk.of(i)); if (p !== undefined) pick(p); } };
const LABEL: Record<string, string> = { crash: OLD ? 'Tai nạn ngựa' : 'Tai nạn xe', fire: 'Cháy', brawl: 'Đánh nhau', collapse: 'Có người ngã quỵ' }, when = (t: number) => (Math.floor(t / DAY) === Math.floor(clock / DAY) ? clockText(t) : `Hôm qua, ${clockText(t)}`);
const live = (): Scene[] => [...folk.scenes.values()].filter((s) => s.open && s.kind && !s.hush).sort((a, b) => b.t - a.t);
function rows(): Row[] {
  const L = live(), busy = new Set(L.map((s) => s.ev)), R: Row[] = L.slice(0, 5).map((s) => ({ key: `s${s.id}`, ev: s.ev, icon: iconOf(s.kind), red: s.down.length > 0 || s.kind === 'fire', text: titles.get(s.ev) ?? LABEL[s.kind] ?? 'Có chuyện', sub: `${clockText(s.t)}, ${s.say.charAt(0).toLowerCase()}${s.say.slice(1)}`, go: () => { goScene(s); } }));
  const score = (n: News) => n.w - ((clock - n.t) / HOUR) * 4; for (const n of [...news.values()].filter((n) => !busy.has(n.id) && n.t <= clock).sort((a, b) => score(b) - score(a)).slice(0, Math.max(2, 5 - R.length))) R.push({ key: `n${n.id}`, ev: n.id, icon: iconOf(n.kind), red: false, text: n.text, sub: when(n.t), go: () => { goTo(n); } }); return R;
}
/** tên phố chỗ này */ const streetAt = (lane: number): string => (lane >= 0 ? roads.of.get(map.lanes[lane]?.edge ?? -1)?.name ?? '' : '');
const mineRows = (): Mine[] => kept.flatMap((id) => { const p = folk.of(id), c = p ? cast[p.id] : null; if (!c) return []; let last = -1; for (const n of news.values()) if (n.t <= clock && n.who.includes(id)) last = Math.max(last, n.id); if (!read.has(id)) read.set(id, last); return [{ id, name: c.name, sex: c.sex, age: c.age, news: last > read.get(id)! }]; });

// ── máy quay tự tìm chuyện ──
const director = createDirector(() => kept); /** máy quay đang tự đi; đang bám ai; đang quay vụ nào */ let auto2 = q.get('auto') !== '0', lead = -1, filming = -1, idle = 0, side = 1; const waitFor = (): number => (!q.has('auto') || q.get('auto') !== '0' ? (ui.view.k === 'list' && !following ? 20 : 60) : Infinity);
const hourNow = () => (clock % DAY) / HOUR, crewAt = (place: number): number => { let n = 0; for (const p of folk.folk) if (p.who >= 0 && p.place === place && (p.state === INSIDE || p.state === PLACED)) n++; return n; }; let scenes2 = new Map<string, Tableau>(), /** nhóm người đang trong khung */ framed: Tableau | null = null, checked = 0, lastFit: Fit = 'live';
/** chuyện vừa xong thì chỉ tới trong 10 phút thành phố */ const FRESH = 600;
/** ai đang mang chuyện gì nặng nhất, hỏi lõi vài giây một lần; những chuyện đã kể gần đây */ let loads = new Map<number, { ev: number; w: number }>(), loadedAt = -1e9; const told: number[] = [];
function weigh(): void { if (performance.now() - loadedAt < 4000) return; loadedAt = performance.now(); void call<Load[]>({ t: 'loads', at: clock, told: [...told] }).then((l) => { loads = new Map(l.map(([i, ev, w]) => [i, { ev, w }])); }); }
/** người mang chuyện nặng nhất trong nhóm này */ const starOf = (who: readonly number[]): { id: number; ev: number; w: number } | null => { let s: { id: number; ev: number; w: number } | null = null; for (const id of who) { const l = loads.get(id); if (l && !told.includes(l.ev) && (!s || l.w > s.w)) s = { id, ...l }; } return s; }, /** có người mang chuyện thì cảnh đáng xem hơn */ worth = (s: { w: number } | null): number => (s ? 10 + Math.min(26, s.w * 0.6) : 0), siteOf = (place: number): string => { const P = folk.places[place]; return P ? (P.b >= 0 ? `b${P.b}` : `p${place}`) : ''; };
/** mọi cảnh quay được lúc này: vụ đang mở, chuyện vừa xong mà người trong cuộc còn ở đó, cảnh đời thường đang có thật, người đang theo, vài người đang đi bộ */
function cands(): Cand[] {
  const L = live(), busy = new Set(L.map((k) => k.ev)), C: Cand[] = []; for (const k of L) { const n = news.get(k.ev); if (n?.quiet ?? k.kind === 'murder') continue; C.push({ key: `s${k.id}`, type: 'story', ev: k.ev, kind: k.kind, w: Math.max(n?.w ?? 0, 55), who: [...new Set([k.by, ...k.down, ...(n?.who ?? [])])].filter((i) => i >= 0), by: n?.by ?? [], open: true, spot: siteOf(k.at) }); }
  for (const n of news.values()) if (n.t <= clock && clock - n.t < FRESH && !n.quiet && !busy.has(n.id) && shows(n, folk.of, crewAt)) C.push({ key: `n${n.id}`, type: 'story', ev: n.id, kind: n.kind, w: n.w, who: n.who, by: n.by, open: false, spot: siteOf(n.at) });
  scenes2 = new Map(tableaux(folk.folk, folk.places, stand, hourNow()).map((t) => [`l${t.key}`, t])); for (const [key, t] of scenes2) { const s = starOf(t.who); C.push({ key, type: 'life', ev: -1, kind: t.kind, w: t.score + worth(s), who: t.who, by: [], open: false, spot: siteOf(Number(key.slice(1).split('|')[0])), ...(s ? { star: s } : {}) }); }
  for (const id of kept) { const p = folk.of(id); if (p && placeOf(p) && p.does !== 1) C.push({ key: `p${id}`, type: 'person', ev: -1, kind: 'người', w: 30 + worth(starOf([id])), who: [id], by: [], open: false, spot: '' }); }
  const far = clock + (MIN + 6) * S * Math.max(1, speed), walk = folk.folk.filter((p) => p.who >= 0 && p.age >= 13 && p.state === WALKING && p.ride < 0 && p.unit < 0 && p.n > 1 && p.path[p.n * 4 - 2] > far && crowd.at[p.id * 3 + 1] >= 0); const some = walk.length ? [walk[(director.recent.length * 7 + Math.floor(clock / 97)) % walk.length]] : [], laden = walk.map((p) => ({ p, s: starOf([p.who]) })).filter((x) => x.s).sort((a, b) => b.s!.w - a.s!.w).slice(0, 3).map((x) => x.p); for (const p of new Set([...laden, ...some])) C.push({ key: `p${p.who}`, type: 'person', ev: -1, kind: 'đường', w: 27 + worth(starOf([p.who])), who: [p.who], by: [], open: false, spot: '' }); return C;
}
/** cảnh đang quay còn đúng với lời không. Cảnh đời thường thì cập nhật luôn số người trong câu tả */
function fit(c: Cand): Fit {
  if (c.key[0] === 's') return folk.scenes.get(Number(c.key.slice(1)))?.open ? 'live' : 'done'; const t = performance.now(); if (t - checked < 400 && !held) return lastFit; checked = t;
  if (c.type === 'story') lastFit = shows(news.get(c.ev) ?? { kind: '', at: -1, who: [] }, folk.of, crewAt) ? 'live' : 'gone';
  else if (c.type === 'person') { const p = folk.of(c.who[0]); lastFit = p && placeOf(p) && (c.kind !== 'đường' || p.state === WALKING) ? 'live' : 'gone'; if (lastFit === 'live' && c.kind === 'người' && t - toldAt > 1500) describe(c.who[0]); }
  else if (lead >= 0) { /* có người dẫn: cảnh còn đúng khi người ấy còn ở đó, còn làm việc ấy */ const p = folk.of(lead); lastFit = p && placeOf(p) && `${p.place}|${p.does}` === doingKey ? 'live' : 'gone'; }
  else { const k = tableaux(folk.folk, folk.places, stand, hourNow(), c.key.slice(1), eye.goal)[0]; lastFit = k ? 'live' : 'gone'; if (k) { framed = k; line(k.text); } } return lastFit;
}
/** Lời của cảnh: chỉ hiện khi máy quay đã tới nơi, kẻo đọc một đằng thấy một nẻo */ let cue: [string, number] = ['', -1], landed = true; const line = (t: string, ev = -1): void => { cue = [t, ev]; if (landed) ui.caption(t, ev); }, land = (): void => { landed = true; ui.caption(...cue); };
/** một người: đang làm gì, rồi đang mang theo chuyện gì. Câu do lõi đặt từ sổ (live/carry.ts) */ let asking = false, toldAt = 0, /** nơi và việc của người dẫn lúc bắt đầu quay */ doingKey = '';
function describe(id: number): void {
  const p = folk.of(id), at = p ? placeOf(p) : null; if (asking || !p || !at) return; asking = true; toldAt = performance.now(); const mates = p.place < 0 ? [] : folk.folk.filter((o) => { const q = o !== p && o.who >= 0 && o.place === p.place && o.does === p.does ? placeOf(o) : null; return q && Math.hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]) < 1.9; }).map((o) => o.who);
  void call<Lines>({ t: 'lines', at: shown(id), seen: { id, does: DOES[Math.max(0, p.does)], place: p.place, mates, told: told.filter((e) => e !== cue[1]), meal: meal(hourNow()) } }).then((l) => { asking = false; if (lead !== id) return; if (l.ev >= 0 && !told.includes(l.ev)) { told.push(l.ev); if (told.length > 14) told.shift(); } line(l.text, l.ev); });
}
function startAuto(wide: boolean): void { auto2 = true; idle = 0; free(); cardKey = ''; ui.auto(true); director.start(wide); }
/** dừng ngay tại chỗ: nhà đang mở mái vẫn mở, máy quay đứng yên */
function stopAuto(): void { if (!auto2) return; const p = lead >= 0 ? folk.of(lead) : null; if (p && p.state === INSIDE && p.inside >= 0 && roof.id === p.inside) { stageB = p.inside; stageF = floorOf(p); } auto2 = false; idle = 0; lead = filming = -1; director.stop(); ui.auto(false); landed = true; cue = ['', -1]; ui.caption(''); eye.halt(); }
/** cả thành phố: bao nhiêu người, xe đang ngoài phố */ const overview = (): string => { let n = 0; for (const p of folk.folk) if (p.who >= 0 && p.state !== INSIDE && p.ride < 0) n++; const c = cars.fleet.filter((k) => k.mode === 'run' && k.gone < 0.5 && !(OLD && k.unit >= 0)).length; return `Lúc ${clockText(clock)}, ${n ? `${n} người đang ở ngoài phố` : 'ngoài phố không có ai'}${c ? (OLD ? `, ${c} người cưỡi ngựa` : `, ${c} xe đang chạy`) : ''}${fx.sky.to === 'clear' ? '' : fx.sky.to === 'snow' ? ', tuyết đang rơi' : ', trời đang mưa'}.`; };
function shoot(s: Shot): void {
  free(); lead = filming = -1; landed = false; cue = ['', -1]; asking = false; ui.caption(''); loadedAt = -1e9; lastFit = 'live'; checked = performance.now(); side = -side; const move = () => { if (still.matches) void ui.blink(() => { eye.snap(); }).then(land); else eye.fly(1.05); }, slow = (k: number) => { eye.drift = still.matches ? 0 : side * k; };
  if (s.k === 'city') { line(overview()); eye.go(0, 0, 0.1); eye.turn(eye.yaw + side * 0.5); move(); slow(0.022); return; }
  const c = s.cand, k = c.key[0] === 's' ? folk.scenes.get(Number(c.key.slice(1))) : undefined; if (k) { filming = k.id; frameScene(k); move(); slow(0.012); return; }
  /** một chỗ: trong nhà thì mở mái đúng tầng. Khung vừa đủ cả nhóm: ít người thì lại gần */ const aim = (x: number, z: number, b: number, f: number, span: number) => { const zoom = eye.zFor(upright() ? clamp(span * 3.4 + 8, 13, 30) : clamp(span * 2.1 + 4.5, 8, b >= 0 ? 17 : 21)); if (b >= 0) { stageB = b; stageF = f; eye.go(x, z, zoom); eye.turn(city.spots[b].yaw + side * 0.5); } else { eye.scene(x, z, zoom); watch = true; gather = Math.min(8, span + 1.5); } move(); slow(0.012); };
  /** quay một người: vòng vàng dưới chân, máy quay đi cùng */ const follow = (id: number, zoom: number) => { const p = folk.of(id)!, at = placeOf(p)!; lead = id; doingKey = `${p.place}|${p.does}`; eye.go(at[0], at[2], zoom); if (p.state === INSIDE && p.inside >= 0) { eye.turn(city.spots[p.inside].yaw + side * 0.5); eye.turn(clearYaw(p)); } else if (p.state === PLACED) eye.turn(clearYaw(p)); move(); describe(id); };
  if (c.type === 'life') { const t = scenes2.get(c.key)!; framed = t; if (c.star) { follow(c.star.id, eye.zFor(upright() ? clamp(t.span * 2.2 + 7, 11, 20) : clamp(t.span * 1.3 + 5, 7.5, 13))); return; } line(t.text); aim(t.x, t.z, t.b, t.floor, t.span); return; }
  if (c.type === 'story') { line(titles.get(c.ev) ?? news.get(c.ev)?.text ?? '', c.ev); const p = folk.of(c.who[0]), at = p && stand(p); if (at) aim(at.x, at.z, p.state === INSIDE ? p.inside : -1, at.floor, 2.5); return; }
  follow(c.who[0], upright() ? 0.84 : 0.88);
}
/** mỗi khung: đếm giờ rảnh, đổi cảnh, đổi góc */
function guide(dt: number): void {
  if (!auto2) { idle += dt; if (idle > waitFor()) startAuto(false); return; } weigh(); if (!landed && !still.matches && !eye.flying) land(); const s = director.step(dt, cands, !eye.flying, fit); if (s === 'turn') { side = -side; eye.turn(eye.yaw + side * 0.85); if (still.matches) eye.snap(); else eye.fly(2.2); eye.drift = still.matches ? 0 : side * 0.012; } else if (s) shoot(s);
  if (director.shot?.k === 'city' && performance.now() - checked > 1000) { checked = performance.now(); line(overview()); }
  const k = filming >= 0 ? folk.scenes.get(filming) : undefined; if (k?.kind) line(`${titles.get(k.ev) ?? LABEL[k.kind] ?? 'Có chuyện'} ${k.open ? `${k.say}.` : 'Đã giải quyết xong.'}`, k.ev);
}
/** chạm vào đâu cũng dừng máy quay tự đi, trừ nút tốc độ và chính nút vàng */ const touched = (e: Event): void => { idle = 0; if (e.target instanceof Element && e.target.closest('.speed, .auto, .more, .cap .ask')) return; stopAuto(); };
addEventListener('pointerdown', touched, true); addEventListener('wheel', touched, { capture: true, passive: true });
const KEYS: Record<string, string> = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', KeyQ: 'q', KeyE: 'e', ArrowUp: 'w', ArrowDown: 's', ArrowLeft: 'a', ArrowRight: 'd', Equal: '+', NumpadAdd: '+', Minus: '-', NumpadSubtract: '-' }, SPEED = [0, 1, 4, 16]; let before = 1, story = -1;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) { idle = 0; return; } const b = e.target instanceof HTMLButtonElement ? e.target : null, k = e.key;
  if (k === ' ') { if (b && !b.closest('.speed')) { if (!b.closest('.auto')) stopAuto(); return; } /* nút khác đang được chọn thì phím cách bấm nút đó */ e.preventDefault(); idle = 0; if (speed) before = speed; speed = speed ? 0 : before; ui.speed(speed); return; }
  if (k === ',' || k === '.') { idle = 0; speed = SPEED[clamp(SPEED.indexOf(speed) + (k === '.' ? 1 : -1), 0, 3)]; ui.speed(speed); return; } if (e.code === 'KeyF') { if (auto2) stopAuto(); else startAuto(false); return; }
  if (k === 'Shift') return; if (k === 'Enter' && b) { if (!b.closest('.speed, .auto')) stopAuto(); return; } idle = 0; stopAuto(); if (KEYS[e.code]) { e.preventDefault(); eye.key(KEYS[e.code], true); } else if ('1234'.includes(k)) toLevel((Number(k) - 1) as Level); else if (k === '/') { e.preventDefault(); ui.seek(); }
  else if (k === 'Tab' && !b && !e.shiftKey) { const R = rows(); if (R.length) { e.preventDefault(); story = (story + 1) % R.length; R[story].go(); } } else if (k === 'Escape') { if (ui.view.k !== 'list') ui.back(); else if (level > 0) toLevel((level - 1) as Level); }
});
addEventListener('keyup', (e) => { if (KEYS[e.code]) eye.key(KEYS[e.code], false); }); addEventListener('blur', () => { eye.free(); });

// ── vòng khung hình ──
const HURT = ACTS.indexOf('hurt'), HOSE = ACTS.indexOf('hose'), victims: [number, number, number][] = [], hoses: [number, number, number][] = [], SKY = { clear: '', rain: ', mưa', storm: ', mưa bão', snow: ', tuyết' };
const cost = { play: 0, town: 0, folk: 0, cars: 0, draw: 0, ui: 0 }; let glowOf = -1, glowK = 0, want = -1, held = false, soon = 0, gone = 0, /** chỗ của người đang theo, lúc quay máy lần cuối */ sat = '';
/** mùa theo lịch của lõi: giữ màu mùa đó gần hết ba ngày, chuyển dần trong 18 giờ cuối */ const seasonAt = (t: number): number => { const k = ((t % YEAR) / YEAR) * 4, f = k - Math.floor(k), e = clamp((f - 0.75) / 0.25, 0, 1); return Math.floor(k) + e * e * (3 - 2 * e); };
const SHOW = { talk: 'chat-circle-dots', argue: 'hand-fist', dance: 'confetti', mourn: 'smiley-sad', toast: 'confetti' } as const, FEEL = new Map(Object.entries(SHOW).map(([k, i]) => [ACTS.indexOf(k as (typeof ACTS)[number]), i]));
/** dấu, tên trên hình */
function draw(track: number): void {
  level = levelOf(eye.seen, level, eye.most); const L = live(), dist = eye.dist, big = 1 + 0.7 * clamp((dist - 90) / 350, 0, 1), names: Name[] = [], used = new Set<number>(), add = (id: number, mine: boolean) => { if (used.has(id)) return; const p = folk.of(id), at = p ? placeOf(p) : null; if (!p || !at) return; used.add(id); names.push({ key: `t${id}`, x: at[0], y: at[1] + (crowd.at[p.id * 3 + 1] < 0 ? 2.6 : p.state === INSIDE ? 1.6 : 2.05 * big), z: at[2], label: callName(cast[p.id].name), mine, go: () => { pick(id); } }); };
  for (const id of kept) add(id, true); if (track >= 0) add(track, kept.includes(track)); if (level === 2) for (const k of L) if (Math.hypot(k.x - eye.focus.x, k.y + eye.focus.z) < 45) for (const id of [...k.down, k.by, ...(news.get(k.ev)?.who ?? [])].slice(0, 4)) if (id >= 0) add(id, false);
  const sparks: Spark[] = L.map((k) => { const red = k.down.length > 0 || k.kind === 'fire', P = folk.places[k.at], road = streetAt(k.lane), what = LABEL[k.kind] ?? 'Có chuyện'; return { key: `s${k.id}`, x: k.x, y: 3.4, z: -k.y, icon: iconOf(k.kind), label: road ? `${what}, ${road}` : what, where: P && k.kind !== 'crash' ? `${P.name.charAt(0).toUpperCase()}${P.name.slice(1)}` : what, red, go: () => { goScene(k); } }; }).sort((a, b) => +b.red - +a.red);
  const moods: { key: string; x: number; y: number; z: number; icon: (typeof SHOW)[keyof typeof SHOW] }[] = []; if (level === 2) for (const p of folk.folk) { const icon = p.who >= 0 && p.state !== INSIDE ? FEEL.get(p.act) : undefined, i = p.id * 3; if (!icon || used.has(p.who) || crowd.at[i + 1] < 0 || Math.hypot(crowd.at[i] - eye.focus.x, crowd.at[i + 2] - eye.focus.z) > 26 || moods.some((m) => Math.hypot(m.x - crowd.at[i], m.z - crowd.at[i + 2]) < 2.4)) continue; moods.push({ key: `m${p.who}`, x: crowd.at[i], y: crowd.at[i + 1] + 2.05, z: crowd.at[i + 2], icon }); if (moods.length >= 5) break; }
  ui.pins(marks({ level, w: innerWidth, h: innerHeight, box: ui.box(), screen: toScreen, open: unhidden }, sparks, names, moods, roads.list));
}
function frame(dt: number): void {
  let t0 = performance.now(); play(dt); cost.play = performance.now() - t0; gfx.state.grey = fx.grey; gfx.hour((clock % DAY) / HOUR); city.hour((clock % DAY) / HOUR); city.season(seasonAt(clock)); guide(dt);
  const track = auto2 ? lead : following ? picked : -1, p = track >= 0 ? folk.of(track) : null, at = p ? placeOf(p) : null; if (p && !at && p.inside === HIDDEN) { gone += dt; if (gone > 3) { following = false; lead = -1; } } else gone = 0; eye.locked = !!at;
  eye.steep = eye.zoomTo > 0.74 && ((p && p.state === INSIDE && p.inside >= 0) || (!p && (openId >= 0 || stageB >= 0))) ? 1 : 0; if (stageB >= 0 && !auto2 && eye.zoomTo < 0.7) stageB = -1; if (at) { eye.go(at[0], at[2]); if (eye.z > 0.7 && !eye.flying && p!.state === WALKING) eye.face(at[0], at[2], crowd.yaw[p!.id], dt); } /* vừa đổi chỗ trong nhà thì quay sang phía thoáng */ if (p && (p.state === PLACED || (p.state === INSIDE && p.inside >= 0 && roof.amount > 0.9 && folk.indoor(p, clock, navS) && !navS[4]))) { const k = p.state === PLACED ? `${p.who}|${Math.round(p.x)}|${Math.round(p.z)}` : `${p.who}|${p.inside}|${p.spot}|${p.step?.m}`; if (k !== sat) { sat = k; if (!eye.flying) eye.turn(clearYaw(p)); } } eye.update(dt, roof.floor);
  // người đang theo mà ở trong nhà thì nhà đó tự mở mái, đúng tầng của người ấy
  const inside = p && p.state === INSIDE && p.inside >= 0 && p.tail < 0 && eye.z > 0.76, to = inside ? p.inside : openId >= 0 ? openId : eye.z > 0.6 ? stageB : -1, lv = inside ? floorOf(p) : openId >= 0 ? storey : stageF;
  if (to !== want && to >= 0 && roof.id < 0) { want = to; roof.show(to, lv); } else if (to >= 0 && to === roof.id && to === want && lv !== roof.level) roof.show(to, lv); if (roof.update(to === want && to >= 0, dt, camera)) want = -1; if (to < 0 && roof.id < 0) want = -1;
  const pipe = gfx.pipe, tall = canvas.clientHeight * Math.min(devicePixelRatio, pipe.preset.dpr), px = (camera.projectionMatrix.elements[5] * tall) / 2, near = pipe.preset.near, ref = px / ((1 / Math.tan((15 * Math.PI) / 180)) * 540), dist = eye.dist, big = 1 + 0.7 * clamp((dist - 90) / 350, 0, 1), f = eye.focus;
  const open = !p && watch && eye.z > 0.6 && [...folk.scenes.values(), ...cars.fleet.filter((c) => c.mode === 'wreck' || c.mode === 'towed').map((c) => ({ x: c.x, y: -c.z }))].some((k) => Math.hypot(k.x - f.x, k.y + f.z) < 11); const room = roof.id >= 0 && roof.amount > 0.3 ? city.spots[roof.id] : null; city.clear(camera.position, v.set(f.x, room ? 1 + roof.floor : 0.9, f.z), room ? Math.min(7, Math.max(room.w, room.d) * 0.5) : p && eye.z > 0.6 ? 1.3 : open ? 5 : /* vừa rời một cảnh gần: nhà đã hạ thì giữ hạ tới khi bay lên khỏi */ eye.flying && eye.z > 0.6 ? 6 : gather, dt, roof.id >= 0 && roof.amount > 0.05 ? roof.id : -1); city.near(f, dist, dt, U.uNight.value); t0 = performance.now(); city.update(camera.position, near * ref, dt); city.things.update(camera, f, near * ref, THINGS[pipe.level as Quality], clamp(dist * 0.62, 16, 330), WILD[pipe.level as Quality]); /* xem tự do thì để nguyên nhà; chỉ hạ khi nó che người hay chuyện đang xem */ city.duck(camera.position, v.set(f.x, 1 + roof.floor, f.z), (!!p || want >= 0 || watch) && eye.z > 0.5, dt, want); cost.town = performance.now() - t0;
  PARKED.cap = KERB[pipe.level as Quality]; traffic.update(carView, clock / S, camera, px, near, big); cost.cars = traffic.stats.ms; /* xe trước, người sau: người cưỡi ngựa bám theo con ngựa của chính khung này */ crowd.update(folkView, clock, dt, camera, px, near, big, roof.id, Math.max(1, speed), PEOPLE[pipe.level as Quality], pipe.level === 'low'); cost.folk = crowd.stats.ms;
  crowd.spot.uniforms.uDir.value.copy(gfx.sun.position).sub(gfx.sun.target.position).normalize(); crowd.spot.uniforms.uDark.value = 0.42 - 0.2 * U.uNight.value; const s = p && crowd.at[p.id * 3 + 1] >= 0 ? p.id * 3 : -1; ring.visible = s >= 0; if (s >= 0) { ring.position.set(crowd.at[s], p!.state === INSIDE ? 0.24 + roof.floor : p!.state === PLACED ? 0.18 : crowd.at[s + 1] + 0.04, /* ngồi ghế băng thì vòng vẫn nằm dưới đất */ crowd.at[s + 2]); ring.scale.setScalar(Math.max(1, dist / 60)); }
  victims.length = 0; for (const k of folk.scenes.values()) if (!k.hush) for (const w of k.down) { const q = folk.of(w); if (q && q.state !== INSIDE && crowd.at[q.id * 3 + 1] >= 0) { const x = crowd.at[q.id * 3], z = crowd.at[q.id * 3 + 2]; victims.push([x, crowd.at[q.id * 3 + 1], z]); if (k.kind === 'crash' && q.act === HURT) cars.spare(x, z); } }
  hoses.length = 0; for (const q of folk.folk) if (q.act === HOSE && q.state === PLACED) hoses.push([q.x + Math.sin(q.yaw) * 0.75, 1.15, q.z + Math.cos(q.yaw) * 0.75]);
  /* đổi người thì quầng tắt ở người cũ rồi mới rõ dần ở người mới */ if (s >= 0 && track !== glowOf) { glowK = Math.max(0, glowK - dt * 5); if (glowK === 0) glowOf = track; } else glowK = clamp(glowK + (s >= 0 ? dt * 2.5 : -dt * 4), 0, 1); const g = glowOf >= 0 ? folk.of(glowOf) : null, gi = g && crowd.at[g.id * 3 + 1] >= 0 ? g.id * 3 : -1; U.uPeek.value.set(f.x, s >= 0 ? crowd.at[s + 1] + 1 : 1, f.z, s >= 0 && !room && eye.z > 0.55 ? 1.5 : 0);
  fx.update({ dt: speed ? dt : 0, camera, lead: gi >= 0 && glowK > 0 ? [crowd.at[gi], crowd.at[gi + 1], crowd.at[gi + 2], glowK] : null, focus: f, dist, night: U.uNight.value, scenes: folk.scenes.values(), cars: cars.fleet, victims, hoses, speed, open: roof.id });
  t0 = performance.now(); gfx.render(dt, v.set(f.x, 0, f.z), dist); cost.draw = performance.now() - t0; faces?.step();
  t0 = performance.now(); if ((soon -= dt) <= 0) { soon = 0.4; const d = Math.floor(clock / DAY); ui.time(clockText(clock), `${SEASON[Math.floor(((d % YEAR_DAYS) * 4) / YEAR_DAYS)]}, năm ${first.year + Math.floor(clock / YEAR)}${SKY[fx.sky.to]}`, U.uNight.value > 0.5); ui.level(level); eye.cover(...ui.cover2()); if (ui.view.k === 'list') ui.list(rows(), mineRows()); refresh(); }
  draw(track); cost.ui = performance.now() - t0;
}
async function calm(): Promise<void> { const until = performance.now() + 20000; while (city.busy || city.stats.waiting) { if (performance.now() > until) { console.error('Thành phố dựng quá 20 giây chưa xong', city.stats.waiting); return; } city.update(camera.position, 1, 0); eye.update(0, 0); await new Promise((f) => { setTimeout(f, 2); }); } }
gfx.hour((clock % DAY) / HOUR); city.hour((clock % DAY) / HOUR); eye.cover(...ui.cover2()); eye.snap(); eye.update(0, 0); await calm(); frame(0); await gfx.pipe.settle({ all: true }); frame(0); for (let i = 0; i < 4; i++) { city.warm(); frame(0); await new Promise((f) => { setTimeout(f, 0); }); } opt.budget = 700 * 1024; ui.ready(); if (auto2) startAuto(true);
document.title = 'ready';
/** phép kiểm tự đặt máy quay thì máy quay không được tự đi */ const manual = () => { stopAuto(); idle = -Infinity; };
const dev = { AGE, first, ring, stand, get framed() { return framed; }, get stage() { return [stageB, stageF] as const; }, tabs: () => tableaux(folk.folk, folk.places, stand, hourNow()), gfx, fx, director, roads, faces, kept, cands, startAuto, stopAuto, manual, toLevel, openLife, get auto() { return auto2; }, get lead() { return lead; }, get cue() { return [...cue, landed] as const; }, get level() { return level; }, set idle(k: number) { idle = k; }, get idle() { return idle; }, U, map, city, crowd, traffic, roof, cost, folk, cars, eye, ui, frame, play, call, placeOf, /** bỏ mọi thẻ, nhìn vào một điểm */ look: (x: number | null, z: number | null, k: number) => { manual(); free(); ui.home(); if (x === null || z === null) eye.zoom(k); else { eye.scene(x, z, k); watch = true; } }, along, specs: SPECS, news, shown, goScene, queue: () => queue.length - head, hash: first.hash, load: performance.now() - t00, simMs: first.ms, scenes: live, rows, pick, openHouse, askWhy, tap, hold: () => { manual(); held = true; }, run: () => { held = false; last = performance.now(); requestAnimationFrame(loop); }, get clock() { return clock; }, get have() { return have; }, get late() { return late; }, set speed(k: number) { speed = k; ui.speed(k); }, get speed() { return speed; }, get picked() { return picked; }, probe: (ids: number[]) => call<{ t: number; at: (Stand2 | null)[]; ride: number[]; place: number[] }>({ t: 'probe', ids }) };
Object.assign(window, { dev }); let last = performance.now(), wait = 0;
function loop(t: number): void { if (held) return; const dt = Math.min(0.05, Math.max(0, t - last) / 1000); last = t; frame(dt); if (auto && (wait += dt) > 2) { wait = 0; const s = gfx.pipe.suggest(); if (s) gfx.setQuality(s); } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
export type LiveDev = typeof dev;
