// Bản ghép thử: mô phỏng của `sim` điều khiển thành phố. /games/city/dev-live.html?t=<giây thành phố>&seed=1&n=1000&q=auto|low|medium|high&speed=1&z=&x=&z0=
// Lõi ở live/worker.ts. Ở đây chỉ phát lại gói đúng giờ của nó, vẽ, và hỏi khi người xem bấm.
import '@hub/core/ui/base.css';
import '@hub/core/ui/fonts.ts';
import './live/live.css';
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { clamp } from '@hub/core/math.ts';
import { DAY, HOUR, YEAR, YEAR_DAYS } from '../../sim/core/types.ts';
import type { CityMap } from './map/types.ts';
import { ACTS, INSIDE, PLACED, WALKING, along, type Sim } from './sim.ts';
import { SPECS } from './drive.ts';
import { U, createGfx, type Kit, type Quality } from './render/gfx.ts';
import { along as onPath } from './map/geo.ts';
import { STOREY, buildCity, kindOf } from './render/city.ts';
import { PEOPLE, buildCrowd, type Bones } from './render/crowd.ts';
import { buildRoof } from './render/roof.ts';
import { buildFleet, carSkin } from './render/fleet.ts';
import { PHOTO, loadPhotos } from './render/photos.ts';
import { createCars } from './live/cars.ts';
import { createEye } from './live/eye.ts';
import { createFx } from './live/fx.ts';
import { createStands } from './live/stands.ts';
import { HIDDEN, coreMap, createFolk, type Live } from './live/folk.ts';
import type { Ask2, Card, HouseCard, News, Note, Open, Pack, Scene, Stand2, Tell2, Who, Why } from './live/types.ts';
import { createUi, iconOf, type Pin, type Row } from './live/ui.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), A = '/games/city/assets/', S = 30, seed = num('seed', 1), t00 = performance.now();
const canvas = document.querySelector('canvas')!, root = document.querySelector<HTMLElement>('#ui')!;

// ── lõi ──
const brain = new Worker(new URL('./live/worker.ts', import.meta.url), { type: 'module' }), waits = new Map<number, (v: unknown) => void>(), ask = (m: Ask2) => { brain.postMessage(m); }; let calls = 0, loaded = 0, opened: (o: Open) => void = () => {}, onPack: (p: Pack) => void = () => {};
const call = <T>(m: Record<string, unknown>) => new Promise<T>((f) => { const n = ++calls; waits.set(n, f as (v: unknown) => void); ask({ ...m, n } as unknown as Ask2); });
brain.onmessage = (e: MessageEvent<Tell2>) => { const m = e.data; if (m.t === 'open') opened(m); else if (m.t === 'pack') onPack(m); else if (m.t === 'load') { loaded = m.done; ui.loading(loaded, 'Thành phố đang sống những ngày trước đó'); } else { waits.get(m.n)?.(m.v); waits.delete(m.n); } };
brain.onerror = (e) => { console.error('Lõi mô phỏng hỏng:', e.message); };

// ── giao diện ──
let speed = num('speed', 1), /** đang xem ai, theo hay không; nhà nào đang mở */ picked = -1, following = false, openId = -1, storey = 0, cardKey = '';
const ui = createUi(root, {
  speed(k) { speed = k; ui.speed(k); }, zoom(k) { eye.zoom(k); }, person(id) { pick(id); }, why(ev) { void askWhy(ev); }, follow(on) { following = on; if (on) eye.zoom(Math.max(eye.zoomTo, 0.86)); cardKey = ''; refresh(); },
  close() { picked = openId = -1; following = false; ui.home(); }, spot(w) { following = false; openId = -1; eye.go(w.x, -w.y, 0.8); },
});
ui.speed(speed); const booting = new Promise<Open>((f) => { opened = f; }); ask({ t: 'open', seed, people: num('n', 1000), from: num('t', /* lúc phố đông nhất */ 25 * DAY + 17.4 * HOUR) });

// ── thành phố, người, xe ──
let grassOf: (k: number) => void = () => {};
const gfx = createGfx(canvas, (p) => { grassOf(p.grass); }), { camera, scene } = gfx, auto = (q.get('q') ?? 'auto') === 'auto', level = (auto ? (isTouch() ? 'low' : 'high') : q.get('q')) as Quality; gfx.setQuality(level); addEventListener('resize', gfx.pipe.resize);
const opt = { verts: 1200, index: 3200, budget: 1e9, wet: true }, city = buildCity(opt); scene.add(city.group); grassOf = city.grass; city.grass(gfx.pipe.preset.grass);
const mapped = new Promise<CityMap>((f) => { city.on((m) => { if (m.t === 'map') f(m.map); }); }); city.send({ t: 'open', map: 'modern', seed, people: num('n', 1000), phase: 4, from: 0, at: [0, 0], tone: true, trees: true });
const kit: Kit = new Map(), eat = async (f: string) => { const { scene: s } = await loadGltf(A + f); s.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const g = (o.geometry as THREE.BufferGeometry).clone(); for (const k in g.attributes) if ((g.attributes[k] as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) g.setAttribute(k, (g.attributes[k] as THREE.InterleavedBufferAttribute).clone()); if (!o.matrix.equals(new THREE.Matrix4())) { o.updateMatrix(); g.applyMatrix4(o.matrix); } kit.set((o.userData.name as string | undefined) ?? o.name, g); }); };
const bonesAt = async (d: string): Promise<Bones> => { const [b, m] = await Promise.all([fetch(`${A}${d}people.bin`).then((r) => r.arrayBuffer()), fetch(`${A}${d}people.json`).then((r) => r.json() as Promise<Omit<Bones, 'data'>>)]); return { ...m, data: new Uint16Array(b) }; };
const MEN = 'nguoi/c25/', [bones, , , skin] = await Promise.all([bonesAt(MEN), eat(`${MEN}people.glb`), eat('xe/b.glb'), carSkin()]); // đủ mọi giới, tuổi, nghề nên một bộ là hết
{ const until = performance.now() + 60000; while (!city.map && performance.now() < until) { city.update(camera.position, 1, 0); await new Promise((f) => { setTimeout(f, 4); }); } }
const map = await mapped, first = await booting, photos = await loadPhotos(Object.fromEntries(Object.entries(bones.looks ?? {}).filter(([, l]) => l.photo !== '').map(([k, l]) => [k, `${A}${MEN}${l.photo ?? `${k}.webp`}`])), PHOTO[level]);
// lõi chưa có tín ngưỡng của từng người, nên dáng đội khăn trùm có thể rơi vào người đang say: tạm chưa dùng hai dáng này
for (const k of ['nu6', 'gai2']) delete bones.looks?.[k];
ui.loading(1, 'Mở cửa thành phố');
/** nghề có đồng phục */ const SUIT: Record<string, string> = { 'cảnh sát': 'police', 'lính cứu hoả': 'fire', 'cứu thương': 'medic', 'bác sĩ': 'nurse', 'y tá': 'nurse', 'thợ kéo xe': 'worker', 'công nhân': 'worker', 'thợ': 'worker' };
/** thợ gốm, in, may, dệt, mộc mặc đồ thường; mũ bảo hộ chỉ ở nhà máy, xưởng cơ khí và đội kéo xe */ const suitFor = (c: Who): string | null => { const s = SUIT[c.role] ?? null; return s === 'worker' && c.role !== 'thợ kéo xe' && !/nhà máy|cơ khí/.test(c.place) ? null : s; };
const SPARE = 72, cast: Who[] = [...first.people, ...Array.from({ length: SPARE }, (_, i): Who => ({ id: -1, sex: (i & 1) as 0 | 1, age: i % 8 < 5 ? 30 : i % 8 < 7 ? 9 : 70, role: '', place: '' }))], N = cast.length, looks = { sex: cast.map((p) => p.sex), age: cast.map((p) => p.age) };
const carBase = first.cars + 100, CARS = carBase + first.bases.length, cars: ReturnType<typeof createCars> = createCars(map, CARS, carBase, S, (u) => folk.loading(u)), folk = createFolk(map, coreMap(map), N, carBase, (b, bit, on) => { city.light(b, bit, on); }, (i) => cars.at(i), (i, trip) => cars.left(i, trip), (i) => cars.rushing(i), (i, trip) => cars.waits(i, trip), (i) => cars.parked(i), (x, z) => cars.boxes(x, z), (b): [number, number, number, number] | null => fx.flame(b));
const crowd = buildCrowd(kit, bones, N, looks.age, 1, 21, photos, { id: (i) => (cast[i].id >= 0 ? cast[i].id : 90000 + i), sex: looks.sex, job: (i) => suitFor(cast[i]), duty: (i) => folk.onDuty(i) }), traffic = buildFleet(kit, CARS, skin), roof = buildRoof(city), fx = createFx(map, city, () => gfx.pipe.level), stands = createStands(map); scene.add(crowd.group, traffic.group, roof.group, fx.group); fx.weather(first.sky, true); U.uRim.value = 1;
/** mỗi người trong căn đang mở đang lệch khỏi nút của lõi bao nhiêu, ở căn và tầng nào; bước tối đa trong khung này */ const off = new Float32Array(N * 2), offAt = new Int32Array(N).fill(-1); let stride = 0;
/** hai phần vẽ đọc trạng thái qua dạng của bộ giả lập cũ */ const folkView = { folk: folk.folk } as unknown as Sim, carView = { fleet: cars.fleet, DT: cars.DT, get carTime() { return cars.carTime; } } as unknown as Sim;
const nav = new Float64Array(5), floorOf = (p: Live): number => { const b = map.buildings[p.inside]; return folk.indoor(p, clock, nav) ? clamp(Math.round(nav[2] / STOREY[kindOf(b)]), 0, b.floors - 1) : 0; };
crowd.setIndoor((i, t) => {
  const p = folk.folk[i]; if (p.inside !== roof.id || (p.tail >= 0 && cars.left(p.tail, p.trip) >= 5) || !folk.indoor(p, t, nav)) return null; const b = map.buildings[p.inside], fh = STOREY[kindOf(b)], h = nav[2], go = nav[4] > 0, at = roof.level * fh; if (h < at - (go ? 1.7 : 0.1) || h > at + (go ? 2.3 : 0.1)) return null;
  const s = !go && p.spot >= 0 ? map.spots[p.spot] : null; // không có ghế thì bước ra một chỗ trống quanh bàn, dọc quầy; tới lúc đi thì về lại lối của lõi
  const st = go || s ? null : stands.of(p.who, p.inside, roof.level, nav[0], nav[1]), key = p.inside * 32 + roof.level, a = p.id * 2.4, tx = st ? st.x - nav[0] : go || s ? 0 : Math.cos(a) * 0.36, ty = st ? st.y - nav[1] : go || s ? 0 : Math.sin(a) * 0.36, o = i * 2; if (go) stands.leave(p.who);
  if (offAt[i] !== key) { offAt[i] = key; const now = !go && t > p.step!.t1 + S; off[o] = now ? tx : 0; off[o + 1] = now ? ty : 0; } const dx = tx - off[o], dy = ty - off[o + 1], d = Math.hypot(dx, dy), m = Math.min(1, stride / (d || 1)); off[o] += dx * m; off[o + 1] += dy * m; const walk = go || d > stride + 0.03;
  if (s) return roof.put(s.at[0] + off[o], s.at[1] + off[o + 1], h, s.yaw, false, clamp((t - p.step!.t1) / (0.45 * S), 0, 1), s.at[2]); return roof.put(nav[0] + off[o], nav[1] + off[o + 1], h, go ? nav[3] : walk ? Math.atan2(dx, -dy) : st ? st.yaw : a, walk, 0, 0);
});
const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc53d, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false })); ring.name = 'vòng theo dõi'; ring.renderOrder = 7; ring.visible = false; scene.add(ring);
const eye = createEye(canvas, camera, map, { tap, moved() { if (following) { following = false; cardKey = ''; refresh(); } } }); eye.zoom(num('z', 0.3)); eye.go(num('x', 0), num('z0', 0)); if (q.has('yaw')) eye.turn(num('yaw', 0));

// ── phát lại gói ──
interface Item { t: number; at: number; data: Int32Array | null; note: Note | null }
let queue: Item[] = [], head = 0, clock = first.now, have = first.now, asked = first.now, late = 0; const news = new Map<number, News>(), titles = new Map<number, string>();
function take(data: Int32Array, notes: Note[]): Item[] { const a: Item[] = []; for (let i = 0; i < data.length; i += data[i] >>> 8) { folk.foresee(data, i); a.push({ t: data[i + 1], at: i, data, note: null }); } for (const n of notes) { folk.early(n); cars.early(n); a.push({ t: n.t, at: 0, data: null, note: n }); } return a.sort((x, y) => x.t - y.t); }
function apply(i: Item): void {
  if (i.data) { folk.packet(i.data, i.at, (t) => { if (t.ride) cars.start(t); }); cars.crossing(folk.takeCrossed()); return; }
  const n = i.note!; folk.note(n); if (n.k === 'sky') fx.weather(n.sky); else if (n.k === 'scene') { const P = folk.places[n.scene.at]; if (n.scene.kind === 'fire' || !n.scene.open) fx.fire(n.scene, P?.b ?? -1, P?.floor ?? 0); } if (n.k === 'wreck') cars.wreck(n); else if (n.k === 'clear') cars.clear(n); else if (n.k === 'park') cars.park(n); else if (n.k === 'hush') { for (const [k, x] of news) if (x.who.includes(n.id)) { news.delete(k); titles.delete(k); } } else if (n.k === 'news') { news.set(n.news.id, n.news); titles.set(n.news.id, n.news.text); if (news.size > 160) for (const k of [...news.keys()].slice(0, 60)) news.delete(k); }
}
onPack = (p) => { for (const w of p.fresh) folk.join(w); queue.push(...take(p.data, p.notes)); have = p.to; };
function play(dt: number): void {
  const want = clock + dt * S * speed, to = Math.min(want, have); if (want > have + 1e-6 && speed) late++; while (head < queue.length && queue[head].t <= to) apply(queue[head++]); if (head > 4000) { queue = queue.slice(head); head = 0; }
  clock = to; cars.run(clock); folk.update(clock); const lead = 230 + 45 * speed; /* đủ xa để biết trước giờ xe cứu thương rời hiện trường */ if (clock + lead > asked) { asked = clock + lead + 15 * Math.max(1, speed); ask({ t: 'until', to: asked, seen: clock }); }
}
cars.reset(first.now); folk.open(first, looks); for (const i of take(first.data, first.notes)) apply(i);

// ── bấm, hỏi ──
const v = new THREE.Vector3(), clockText = (t: number) => `${Math.floor((t % DAY) / HOUR)}:${String(Math.floor((t % HOUR) / 60)).padStart(2, '0')}`, SEASON = ['Mùa xuân', 'Mùa hạ', 'Mùa thu', 'Mùa đông'];
const toScreen = (x: number, y: number, z: number): [number, number] | null => { v.set(x, y, z).project(camera); return v.z > 1 || v.z < -1 ? null : [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; };
/** người này đang ở đâu trên hình: x, cao, z */
function placeOf(p: Live): [number, number, number] | null { const i = p.id * 3; if (crowd.at[i + 1] >= 0) return [crowd.at[i], crowd.at[i + 1], crowd.at[i + 2]]; if (p.tail >= 0 && cars.left(p.tail, p.trip) < 5) p.tail = -1; const on = p.ride >= 0 ? p.ride : p.tail; if (on >= 0) { const c = cars.at(on); if (c) return [c[0], 0, c[1]]; } if (p.state === INSIDE && p.inside >= 0) { const s = city.spots[p.inside]; return [s.x, 0, s.z]; } return null; }
function pick(id: number): void { picked = id; following = true; openId = -1; cardKey = ''; eye.zoom(Math.max(eye.zoomTo, 0.9)); refresh(); }
function openHouse(b: number, f = 0): void { openId = b; storey = f; picked = -1; following = false; cardKey = ''; const s = city.spots[b]; eye.go(s.x, s.z, Math.max(eye.zoomTo, 0.8)); eye.turn(s.yaw + 0.45); refresh(); }
function tap(x: number, y: number): void {
  let best = -1, d = isTouch() ? 34 : 24; for (const p of folk.folk) { if (p.who < 0 || crowd.at[p.id * 3 + 1] < 0) continue; const s = toScreen(crowd.at[p.id * 3], crowd.at[p.id * 3 + 1] + 0.9, crowd.at[p.id * 3 + 2]); if (!s) continue; const k = Math.hypot(s[0] - x, s[1] - y); if (k < d) { d = k; best = p.who; } }
  if (best < 0) for (const c of cars.fleet) { const s = toScreen(c.x, 0.8, c.z); if (!s) continue; const k = Math.hypot(s[0] - x, s[1] - y); if (k < d + 14) { const p = folk.folk.find((f) => f.who >= 0 && f.ride === c.id); if (p) { d = k; best = p.who; } } }
  if (best >= 0) { pick(best); return; } const g = eye.ground(x, y), h = g ? city.pick(g.x, g.z) : -1; if (h >= 0 && h !== openId) openHouse(h); else { picked = openId = -1; following = false; ui.home(); }
}
/** làm mới thẻ đang mở; chỉ dựng lại khi chữ đổi, để nút không mất dưới ngón tay */
/** người này trên hình đang ở giờ nào: xe tới trễ thì vẫn tính là còn ngồi xe */ const shown = (id: number): number => { const p = folk.of(id); return p && p.tail >= 0 && cars.left(p.tail, p.trip) >= 5 ? Math.min(clock, p.tailAt - 1) : clock; };
function refresh(): void {
  const id = picked, b = openId; if (ui.view.k === 'why' && cardKey) return;
  if (id >= 0) void call<Card>({ t: 'who', id, at: shown(id) }).then((c) => { if (picked !== id) return; const f = folk.of(id); if (f && f.ride >= 0 && clock < f.board) c.doing = c.doing.replace(/^Đang (lái|ngồi) xe/, 'Đang ra xe'); const k = JSON.stringify([c, following]); if (k !== cardKey) { cardKey = k; ui.person(c, following); } });
  else if (b >= 0) void call<HouseCard>({ t: 'house', b, ids: folk.inHouse(b).filter((p) => p.tail < 0 || cars.left(p.tail, p.trip) < 5).map((p) => p.who), at: clock }).then((c) => { if (openId !== b || picked >= 0) return; const k = JSON.stringify(c); if (k !== cardKey) { cardKey = k; ui.house(c); } });
}
async function askWhy(ev: number): Promise<void> { const w = await call<Why>({ t: 'why', ev }); cardKey = 'why'; ui.why(w, () => { cardKey = ''; if (picked < 0 && openId < 0) ui.home(); else refresh(); }); }
/** màn hình dọc hẹp bề ngang: nhìn thẳng vào chỗ có chuyện và lùi ra một chút */ const upright = (): boolean => innerHeight > innerWidth;
/** giữa hiện trường: xe cứu hộ xếp hàng phía sau xe hỏng nên nhìn lùi lại vài mét */ const midOf = (k: Scene): [number, number] => { if (k.lane < 0 || k.kind !== 'crash') return [k.x, -k.y]; const a = onPath(map.lanes[k.lane].path, Math.max(0, k.off - (upright() ? 1.5 : 5))); return Math.hypot(a[0] - k.x, a[1] - k.y) < 9 ? [a[0], -a[1]] : [k.x, -k.y]; };
const goScene = (k: Scene) => { picked = openId = -1; following = false; ui.home(); eye.scene(...midOf(k), upright() ? 0.72 : 0.78, (yaw, pitch) => blocked(k, yaw, pitch)); };
/** từ hướng này có bao nhiêu người bị nạn khuất sau thân xe */
function blocked(k: Scene, yaw: number, pitch: number): number { let n = 0; for (const w of k.down) { const p = folk.of(w); if (!p) continue; const x = crowd.at[p.id * 3], z = crowd.at[p.id * 3 + 2], reach = 1.9 / Math.tan(pitch); if (cars.fleet.some((c) => { if (c.gone > 0.5 || Math.hypot(c.x - x, c.z - z) > 12) return false; const S = SPECS[c.kind], a = Math.sin(c.yaw), b = Math.cos(c.yaw); for (let d = 0.2; d < reach; d += 0.4) { const dx = x + Math.sin(yaw) * d - c.x, dz = z + Math.cos(yaw) * d - c.z; if (Math.abs(dx * a + dz * b) < S.len / 2 + 0.2 && Math.abs(dx * b - dz * a) < S.wide / 2 + 0.2) return true; } return false; })) n++; } return n; }
const goTo = (n: { x: number; y: number; who: number[] }) => { if (Number.isFinite(n.x)) { picked = openId = -1; following = false; eye.scene(n.x, -n.y, 0.82); } else { const p = n.who.find((i) => folk.of(i)); if (p !== undefined) pick(p); } };
const LABEL: Record<string, string> = { crash: 'Tai nạn xe', fire: 'Cháy', brawl: 'Đánh nhau', collapse: 'Có người ngã quỵ' }, when = (t: number) => (Math.floor(t / DAY) === Math.floor(clock / DAY) ? clockText(t) : `Hôm qua, ${clockText(t)}`);
const live = (): Scene[] => [...folk.scenes.values()].filter((s) => s.open && s.kind && !s.hush).sort((a, b) => b.t - a.t);
function rows(): Row[] {
  const L = live(), busy = new Set(L.map((s) => s.ev)), R: Row[] = L.slice(0, 5).map((s) => ({ key: `s${s.id}`, ev: s.ev, icon: iconOf(s.kind), red: s.down.length > 0 || s.kind === 'fire', text: titles.get(s.ev) ?? LABEL[s.kind] ?? 'Có chuyện', sub: `${clockText(s.t)}, ${s.say.charAt(0).toLowerCase()}${s.say.slice(1)}`, go: () => { goScene(s); } }));
  const score = (n: News) => n.w - ((clock - n.t) / HOUR) * 4; for (const n of [...news.values()].filter((n) => !busy.has(n.id) && n.t <= clock).sort((a, b) => score(b) - score(a)).slice(0, Math.max(2, 5 - R.length))) R.push({ key: `n${n.id}`, ev: n.id, icon: iconOf(n.kind), red: false, text: n.text, sub: when(n.t), go: () => { goTo(n); } }); return R;
}
addEventListener('keydown', (e) => { if (e.key === ' ') { const b = e.target instanceof HTMLButtonElement ? e.target : null; if (b && !b.closest('.speed')) return; /* nút khác đang được chọn thì phím cách bấm nút đó */ e.preventDefault(); speed = speed ? 0 : 1; ui.speed(speed); } else if ('123'.includes(e.key)) eye.zoom([0.12, 0.45, 0.82][Number(e.key) - 1]); else if (e.key === 'Escape') { picked = openId = -1; following = false; ui.home(); } });

// ── vòng khung hình ──
const HURT = ACTS.indexOf('hurt'), HOSE = ACTS.indexOf('hose'), victims: [number, number, number][] = [], hoses: [number, number, number][] = [], SKY = { clear: '', rain: ', mưa', storm: ', mưa bão', snow: ', tuyết' };
const cost = { play: 0, town: 0, folk: 0, cars: 0, draw: 0, ui: 0 }; let want = -1, held = false, soon = 0, gone = 0, nameOf = '';
function frame(dt: number): void {
  let t0 = performance.now(); play(dt); cost.play = performance.now() - t0; gfx.state.grey = fx.grey; stride = dt * 1.35 * Math.max(1, speed) * +(speed > 0); gfx.hour((clock % DAY) / HOUR);
  const p = following && picked >= 0 ? folk.of(picked) : null, at = p ? placeOf(p) : null; if (p && !at && p.inside === HIDDEN) { gone += dt; if (gone > 3) following = false; } else gone = 0; eye.locked = !!at;
  if (at) { eye.go(at[0], at[2]); if (eye.z > 0.7 && p!.state === WALKING) eye.face(at[0], at[2], crowd.yaw[p!.id], dt); } eye.update(dt, roof.floor);
  // người đang theo mà ở trong nhà thì nhà đó tự mở mái, đúng tầng của người ấy
  const inside = p && p.state === INSIDE && p.inside >= 0 && p.tail < 0 && eye.z > 0.76, to = inside ? p.inside : openId, lv = inside ? floorOf(p) : storey;
  if (to !== want && to >= 0 && roof.id < 0) { want = to; roof.show(to, lv); } else if (to >= 0 && to === roof.id && to === want && lv !== roof.level) roof.show(to, lv); if (roof.update(to === want && to >= 0, dt, camera)) want = -1; if (to < 0 && roof.id < 0) want = -1;
  const pipe = gfx.pipe, tall = canvas.clientHeight * Math.min(devicePixelRatio, pipe.preset.dpr), px = (camera.projectionMatrix.elements[5] * tall) / 2, near = pipe.preset.near, ref = px / ((1 / Math.tan((15 * Math.PI) / 180)) * 540), dist = eye.dist, big = 1 + 0.7 * clamp((dist - 90) / 350, 0, 1), f = eye.focus;
  const open = !p && eye.z > 0.6 && [...folk.scenes.values(), ...cars.fleet.filter((c) => c.mode === 'wreck' || c.mode === 'towed').map((c) => ({ x: c.x, y: -c.z }))].some((k) => Math.hypot(k.x - f.x, k.y + f.z) < 11); const room = roof.id >= 0 && roof.amount > 0.3 ? city.spots[roof.id] : null; city.clear(camera.position, v.set(f.x, room ? 1 + roof.floor : 0.9, f.z), room ? Math.min(7, Math.max(room.w, room.d) * 0.5) : p && eye.z > 0.6 ? 1.3 : open ? 5 : 0, dt); city.near(f, dist, dt, U.uNight.value); t0 = performance.now(); city.update(camera.position, near * ref, dt); city.duck(camera.position, v.set(f.x, 1 + roof.floor, f.z), eye.z > (p || want >= 0 ? 0.5 : 0.62), dt, want); cost.town = performance.now() - t0;
  crowd.update(folkView, clock, dt, camera, px, near, big, roof.id, Math.max(1, speed), PEOPLE[pipe.level as Quality], pipe.level === 'low'); cost.folk = crowd.stats.ms; traffic.update(carView, clock / S, camera, px, near, big); cost.cars = traffic.stats.ms;
  crowd.spot.uniforms.uDir.value.copy(gfx.sun.position).sub(gfx.sun.target.position).normalize(); crowd.spot.uniforms.uDark.value = 0.42 - 0.2 * U.uNight.value; const s = p && crowd.at[p.id * 3 + 1] >= 0 ? p.id * 3 : -1; ring.visible = s >= 0; if (s >= 0) { ring.position.set(crowd.at[s], p!.state === INSIDE ? 0.24 + roof.floor : crowd.at[s + 1] + 0.04, crowd.at[s + 2]); ring.scale.setScalar(Math.max(1, dist / 60)); }
  victims.length = 0; for (const k of folk.scenes.values()) if (!k.hush) for (const w of k.down) { const q = folk.of(w); if (q && q.state !== INSIDE && crowd.at[q.id * 3 + 1] >= 0) { const x = crowd.at[q.id * 3], z = crowd.at[q.id * 3 + 2]; victims.push([x, crowd.at[q.id * 3 + 1], z]); if (k.kind === 'crash' && q.act === HURT) cars.spare(x, z); } }
  hoses.length = 0; for (const q of folk.folk) if (q.act === HOSE && q.state === PLACED) hoses.push([q.x + Math.sin(q.yaw) * 0.75, 1.15, q.z + Math.cos(q.yaw) * 0.75]);
  fx.update({ dt: speed ? dt : 0, camera, focus: f, dist, night: U.uNight.value, scenes: folk.scenes.values(), cars: cars.fleet, victims, hoses, speed, open: roof.id });
  t0 = performance.now(); gfx.render(dt, v.set(f.x, 0, f.z), dist); cost.draw = performance.now() - t0;
  t0 = performance.now(); if ((soon -= dt) <= 0) { soon = 0.4; const d = Math.floor(clock / DAY); ui.time(clockText(clock), `${SEASON[Math.floor(((d % YEAR_DAYS) * 4) / YEAR_DAYS)]}, năm ${Math.floor(clock / YEAR) + 1}${SKY[fx.sky.to]}`, U.uNight.value > 0.5); ui.level(eye.z); eye.cover(...ui.cover2()); ui.list(rows()); refresh(); if (cardKey.startsWith('[{')) nameOf = (JSON.parse(cardKey) as [Card])[0].name; }
  const pins: Pin[] = []; if (dist > 26) for (const k of live().slice(0, 5)) { const c = toScreen(k.x, 3.4, -k.y); if (c) pins.push({ x: c[0], y: c[1], icon: iconOf(k.kind), tone: k.down.length || k.kind === 'fire' ? 'red' : 'dark', go: () => { goScene(k); } }); } if (p && at && nameOf) { const c = toScreen(at[0], at[1] + (crowd.at[p.id * 3 + 1] < 0 ? 2.6 : p.state === INSIDE ? 1.6 : 2.05 * big), at[2]); if (c) pins.push({ x: c[0], y: c[1], label: nameOf, tone: 'lamp' }); } ui.pins(pins); cost.ui = performance.now() - t0;
}
async function calm(): Promise<void> { const until = performance.now() + 20000; while (city.busy || city.stats.waiting) { if (performance.now() > until) { console.error('Thành phố dựng quá 20 giây chưa xong', city.stats.waiting); return; } city.update(camera.position, 1, 0); eye.update(0, 0); await new Promise((f) => { setTimeout(f, 2); }); } }
gfx.hour((clock % DAY) / HOUR); eye.cover(...ui.cover2()); eye.snap(); eye.update(0, 0); await calm(); frame(0); await gfx.pipe.settle({ all: true }); frame(0); for (let i = 0; i < 4; i++) { city.warm(); frame(0); await new Promise((f) => { setTimeout(f, 0); }); } opt.budget = 700 * 1024; ui.ready();
document.title = 'ready';
const dev = { gfx, fx, stands, U, map, city, crowd, traffic, roof, cost, folk, cars, eye, ui, frame, play, call, placeOf, /** bỏ mọi thẻ, nhìn vào một điểm */ look: (x: number | null, z: number | null, k: number) => { picked = openId = -1; following = false; ui.home(); if (x === null || z === null) eye.zoom(k); else eye.scene(x, z, k); }, along, specs: SPECS, news, shown, goScene, queue: () => queue.length - head, hash: first.hash, load: performance.now() - t00, simMs: first.ms, scenes: live, rows, pick, openHouse, askWhy, tap, hold: () => { held = true; }, run: () => { held = false; last = performance.now(); requestAnimationFrame(loop); }, get clock() { return clock; }, get have() { return have; }, get late() { return late; }, set speed(k: number) { speed = k; ui.speed(k); }, get speed() { return speed; }, get picked() { return picked; }, probe: (ids: number[]) => call<{ t: number; at: (Stand2 | null)[]; ride: number[]; place: number[] }>({ t: 'probe', ids }) };
Object.assign(window, { dev }); let last = performance.now(), wait = 0;
function loop(t: number): void { if (held) return; const dt = Math.min(0.05, Math.max(0, t - last) / 1000); last = t; frame(dt); if (auto && (wait += dt) > 2) { wait = 0; const s = gfx.pipe.suggest(); if (s) gfx.setQuality(s); } requestAnimationFrame(loop); }
requestAnimationFrame(loop);
export type LiveDev = typeof dev;
