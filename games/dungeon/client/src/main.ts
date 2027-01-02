// Nối dây: mạng (hoặc phòng chạy tại chỗ, hay chơi chung một màn hình) ↔ dự đoán ↔ cảnh, nhân vật, hiệu ứng ↔ giao diện, âm thanh.
import * as THREE from 'three';
import { loadSolids } from './render/assets.ts';
import { foesOf, needsKit, propsFor, roomCast } from './render/cast.ts';
import { faces } from './ui/pics.ts';
import { Net } from '@hub/core/net/client.ts';
import { Predictor, Remotes } from '@hub/core/net/predict.ts';
import { visit } from '@hub/core/profile.ts';
import { damp } from '@hub/core/math.ts';
import { openPads } from '@hub/core/pad/screen.ts';
import { trace } from '../../shared/beam.ts';
import { CHAPTERS, lastFloor, testEntry, type ChapterId } from '../../shared/chapters.ts';
import { CLASSES, CLASS_IDS, COMBO_GAP, DT, ENEMIES, FOX, INPUT_BATCH, INTERP, KIEU, LANTERN, MOVE, RAFT, SLEEP, SMOKE, TIGER, TREANT, soulsOf } from '../../shared/config.ts';
import { buildFloor } from '../../shared/floors/index.ts';
import { stepOpts } from '../../shared/pace.ts';
import { inWater } from '../../shared/tide.ts';
import type { PaceIn } from '../../shared/pace.ts';
import { isHen } from '../../shared/smoke.ts';
import { leftBehind } from '../../shared/raft.ts';
import type { GoodsKind } from '../../shared/raft.ts';
import { BTN, EF, ENEMY_KINDS, PF } from '../../shared/types.ts';
import type { ClassId, ClientMsg, Elem, EnemyKind, Fate, FloorData, FloorRoom, GameEvent, Input, ObjDef, ObjState, RoomInfo, RoomListing, RoomSettings, SelfState, ServerMsg, Slot, SnapEnemy, SnapPet, SnapPlayer, TideState, V2, Mind, TrickId, PuzzleKind } from '../../shared/types.ts';
import { World, bash, newMove, step } from '../../shared/world.ts';
import { lastFate, recordRun } from '../../hub/progress.ts';
import { bedOf, endBedOf } from './audio/bed.ts';
import { createAudio } from './audio/index.ts';
import { keepAudio } from '@hub/core/audio/unlock.ts';
import type { CampView, FxCtx, HudMate, HudSkill, HudState, Tag, Track, TrickView, ViewPlayer } from './contracts.ts';
import { SENSES } from '../../shared/tricks.ts';
import { Controls } from './controls.ts';
import { Early, keepFor, tapsB } from './early.ts';
import type { Cast } from './early.ts';
import { LocalNet } from './local.ts';
import { findUse, GATE, REST, TURNS } from './use.ts';
import { fallText, helpFor } from './fallen.ts';
import { BOSS_UI } from './ui/bosses.ts';
import { createMarks } from './couch/marks.ts';
import { CouchNet } from './couch/net.ts';
import { createCouchScreen } from './couch/screen.ts';
import type { CouchHud } from './couch/screen.ts';
import { RaftCam } from './render/raft-cam.ts';
import { FAR, GroupCam, ZOOM } from './couch/view.ts';
import { setHeroes } from './render/cutaway.ts';
import { LAMP } from './render/stage-lantern.ts';
import { Actors } from './render/actors.ts';
import { loadModels } from './render/assets.ts';
import { Camp } from './render/camp.ts';
import { warmObjs } from './render/stage-batch.ts';
import { Fx } from './render/fx.ts';
import { ROW_NAME } from '../../shared/bamboo.ts';
import { aimTol, rootAt, yardOf } from '../../shared/treant.ts';
import type { Yard } from '../../shared/treant.ts';
import { DEBT, LITTER } from '../../shared/fox.ts';
import { HALL_CAM, TREANT_CAM, facing, hallWatch, frame as shot, lean, treantScout, watch } from './boss-cam.ts';
import type { Keep, Lens } from './boss-cam.ts';
import type { FateView } from './ui/fate.ts';
import type { Sign } from './ui/signs.ts';
import { beatTime, SCENE } from '../../shared/fair-scene.ts';
import { boulderLane, linkOf } from '../../shared/kieu.ts';
import { gripOf } from './kieu-track.ts';
import { foesLeft as leftIn } from './foes-left.ts';
import { Gfx, IsoRig } from './render/gfx.ts';
import { SleepFx } from './render/foes-sleep.ts';
import { TigerFx } from './render/foes-tiger.ts';
import { createJuice } from '@hub/core/juice.ts';
import { CAMP_MOMENTS, MOMENTS } from './feel.ts';
import { Stage } from './render/stage.ts';
import { tipFor } from './tips.ts';
import { createUI } from './ui/index.ts';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const gfx = await Gfx.open(canvas), rig = new IsoRig(), fx = new Fx(), actors = new Actors(), audio = createAudio(), ctl = new Controls(canvas);
const feelOf = { pipe: gfx, camera: gfx.camera, amount: () => ui.prefs.shake, calm: () => ui.prefs.calm };
const juice = createJuice({ ...feelOf, moments: MOMENTS, ear: () => rig.focus, duck: (to, sec) => audio.duck(to, sec) });
const camp = new Camp(fx, createJuice({ ...feelOf, moments: CAMP_MOMENTS, ear: () => rig.focus }));
const sleepFx = new SleepFx(), tigerFx = new TigerFx();
GATE.wait = () => debtWait();
REST.of = (room) => { const k = stage?.bamboo?.knocks.get(room); return k ? { left: Math.max(0, k.ready - net.time), total: k.cd } : null; };
const online = new Net<ClientMsg, ServerMsg>('dungeon'), local = new LocalNet();
const couch = new CouchNet(openPads, { force: new URLSearchParams(location.search).get('thu') ?? undefined }), marks = createMarks(), groupCam = new GroupCam(), raftCam = new RaftCam();
let net: Net<ClientMsg, ServerMsg> | LocalNet | CouchNet = online;
/** input đã ra Húc khiên: phát lại tới đó thì lao lại */
const bashes = new Map<number, number>();
const pred = new Predictor<World, ReturnType<typeof newMove>, Input, PaceIn, { dashed: boolean }>({
  // hệ số tốc độ tuỳ nút đang giữ của từng input, nên tính lại trong mỗi bước
  step: (w, m, i, p) => {
    const o = step(w, m, i, stepOpts({ ...p, b: i.b, wet: !!floor && inWater(floor, tides, m.x, m.z, net.time + net.ping / 2000), hen: isHen(m) }));
    if (bashes.has(i.q)) bash(w, m, bashes.get(i.q)!);
    return o;
  }, dt: DT, snap: 3, start: newMove({ x: 0, z: 0 }), batch: INPUT_BATCH,
});
interface FoeView { id: number; x: number; y: number; z: number; yaw: number; e: SnapEnemy }
const mates = new Remotes<SnapPlayer>({ interp: INTERP, snap: 3 }), foes = new Remotes<FoeView>({ interp: INTERP, snap: 4 });
// thú của Circe và thùng đang hoá lợn
const beasts = new Remotes<{ id: number; x: number; y: number; z: number; yaw: number; e: SnapPet }>({ interp: INTERP, snap: 4 });
const pigCrates = new Map<number, { x: number; z: number; yaw: number }>();
gfx.scene.add(fx.root, actors.root, camp.root, marks.root, sleepFx.root, tigerFx.root);

let me = 0, room: RoomInfo | null = null, self: SelfState | null = null;
let floor: FloorData | null = null, world: World | null = null, stage: Stage | null = null, stageKey = '';
let playing = false, loading: Extract<ServerMsg, { t: 'floor' }> | null = null, held: Extract<ServerMsg, { t: 's' }>[] = [];
const objs = new Map<number, ObjDef>();
/** nước của từng phòng (Giếng Ngập) */
const tides = new Map<number, TideState>();
const aim: V2 = { x: 0, z: 0 };
let hoverFoe = 0, fps = 60, last = performance.now(), here = -1, active: FloorRoom | null = null, bossPhase = 1, foesLeft = 0;

// ───────── Giao diện ─────────
const ui = createUI({
  prefs: (p) => { audio.volume(p); gfx.calm = p.calm; if (p.quality !== quality) gfx.setQuality((quality = p.quality)); if (room) net.send({ t: 'profile', name: p.name, skin: 0 }); },
  solo: (level, chapter) => { net = local; goal = ''; local.open(); pending = { level, chapter }; },
  create: () => { pending = ui.chosen(); enter(null); }, couch: () => openCouch(), join: (code) => enter(code), leave: () => { net.send({ t: 'leave' }); toMenu(); }, refreshRooms: () => void refreshRooms(),
  demo: (s) => { if (camping && room) camp.demo(s); },
  cls: (c) => { save('dungeon.cls', c); sendCls(c); }, peek: (c) => camp.preload(c), settings: (settings) => net.send({ t: 'settings', settings }), ready: (on) => net.send({ t: 'ready', on }),
  start: () => net.send({ t: 'start' }), kick: (id) => net.send({ t: 'kick', id }), chat: (text) => net.send({ t: 'chat', text }),
  pick: (i) => { picked = i; net.send({ t: 'pick', i }); audio.play('pick'); camp.take(i); showDraft(); }, hover: (i) => camp.hover(i), emote: (n) => net.send({ t: 'emote', n }), again: () => net.send({ t: 'again' }), next: () => net.send({ t: 'next' }), resume: () => { local.paused = false; },
  sound: (k) => audio.play(({ hover: 'uiHover', click: 'uiClick', back: 'uiBack', open: 'uiOpen', error: 'uiError' } as const)[k]),
});
const couchUi = createCouchScreen(couch, {
  leave: () => toMenu(), settings: (settings) => couch.send({ t: 'settings', settings }),
  resume: () => { couch.paused = false; }, stop: () => { couch.paused = false; couch.send({ t: 'stop' }); },
});
couch.ctx = () => ({ world, camYaw: rig.yaw, aspect: innerWidth / innerHeight, objs: { [Symbol.iterator]: () => objs.values() }, live: playing, grid: couchGrid() });
couch.onMsg = onMsg;
function couchGrid() { const r = floor?.rooms.find((q) => q.puzzle?.kind === 'seer'), z = r?.puzzle; return r && z?.kind === 'seer' ? { room: r.id, nx: z.nx, nz: z.nz } : null; }
couch.onWhere = (id) => actors.beacon(id);
camp.sky = (k) => gfx.setBiome(k);
camp.tint = (id) => (couch.on ? couch.colorOf(id) : undefined);
/** chơi chung: quái vừa trúng đòn lúc nào, để chỉ khi đó mới hiện máu */
const struck = new Map<number, number>();
let quality = ui.prefs.quality, pending: Partial<RoomSettings> | null = null;
gfx.setQuality(quality); gfx.calm = ui.prefs.calm; audio.volume(ui.prefs);
ctl.busy = () => ui.busy;
// thử mở tiếng ở mọi cử chỉ: điện thoại có khi chặn lần đầu
{ let heard: AudioContext | null = null; keepAudio((gesture) => { if (gesture) heard = audio.unlock(); return heard; }); }
function save(k: string, v: string): void { try { localStorage.setItem(k, v); } catch { /* chế độ riêng tư */ } }
function load(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } }

/** chọn tướng, kèm lần gần nhất mình gặp cọp: chương 4 chốt số phận từ đó */
const sendCls = (c: ClassId) => net.send({ t: 'cls', c, fate: lastFate() });
const info = (id: number) => room?.players.find((p) => p.id === id);
const nameOf = (id: number) => info(id)?.name ?? 'Đồng đội';
const clsOf = (id: number): ClassId => mates.latest.get(id)?.cls ?? info(id)?.cls ?? 'warrior';
const mine = (): SnapPlayer | null => mates.latest.get(me) ?? null;
const ctx: FxCtx = {
  actors, get stage() { return stage!; }, juice, get me() { return me; }, clsOf, people: () => [...mates.latest.values()].filter((q) => !(q.st & PF.GHOST)).map((q) => at(q.id, false)).filter((q) => q !== null),
  // vẽ báo trước sớm hơn một nhịp mạng: bước né bấm bây giờ tới server trễ chừng đó
  now: () => net.time + net.ping / 2000,
  ray: (x, z, dx, dz, max) => world?.ray(x, z, dx, dz, max) ?? max,
  play: (k, at) => audio.play(k, at),
};

// ───────── Dựng cảnh ─────────
/** số khung còn phải vẽ sau màn đen */
let lift = 0;
/** out: chờ cảnh trại diễn xong tới lúc màn đen, gọi khi tầng đã dựng xong */
async function showFloor(f: FloorData, kinds: EnemyKind[], onP: (p: number) => void, out: () => Promise<void>): Promise<boolean> {
  const key = `${f.ch}:${f.n}:${f.seed}:${f.size}`, w = new World(f), next = new Stage(), want = (stageKey = key);
  next.onLand((kind, x, z, hard) => { fx.thud(x, z, hard); if (!hard || kind === 'crate') audio.play('carry', { x, z }, { vol: hard ? 1 : 0.6 }); if (hard && kind === 'crate') juice.fire('heavy', { at: { x, z } }); });
  next.fate = fateNow; next.now = ctx.now; next.onTimber((what, o) => fx.timber(what, o));
  await Promise.all([next.build(f, w, (p) => onP(p * 0.6)), actors.load(kinds, (p) => onP(0.6 + p * 0.4), roomCast(room?.players ?? [])), loadProps()]);
  if (CHAPTERS[f.ch].ends && f.wild) await actors.fangs();
  if (f.smoke) await actors.hens.load();
  await out();
  if (stageKey !== want) { next.dispose(); return false; }
  // trại ẩn trước khi mồi shader: hai cảnh cùng hiện là thừa đèn, ra sai biến thể
  ui.curtain(true); camping = false; camp.show(false);
  dropStage(); clearView();
  stage = next; world = w; floor = f;
  objs.clear(); tides.clear(); for (const o of f.objs) objs.set(o.id, { ...o });
  if (next.bamboo) next.bamboo.onRise = (at, row) => fx.soil(at, row);
  if (next.ball) { next.ball.onDust = (x, z, k) => { fx.dust(x, z, k); if (k === 0.8) audio.play('ballKnock', { x, z }, { vol: 0.8 }); }; next.ball.onBeat = (act) => fairBeat(act); next.ball.king = (id) => foes.at(id, net.view); }
  if (next.den) next.den.onPuff = (x, z) => fx.censer(x, z);
  if (next.kieu) {
    next.kieu.headOf = (id) => actors.head(id, true, v2)?.y ?? 2.1;
    next.kieu.onDust = (x, z, k) => fx.dust(x, z, k);
    next.kieu.onBreak = (x, z) => { fx.thud(x, z, true); fx.dust(x, z, 1); audio.play('timberFall', { x, z }, { vol: 0.6, rate: 1.5 }); juice.fire('heavy', { at: { x, z } }); };
  }
  TURNS.puzzle = f.rooms.find((r) => r.puzzle?.kind === 'turntable')?.id ?? -1;
  if (next.treant) next.treant.onBurst = (x, z, small) => fx.sprout(x, z, small);
  if (next.tide) next.tide.aim = (id) => foes.at(id, net.view);
  sleepFx.floor(f, w);
  const lamp = f.objs.find((o) => o.kind === 'lantern');
  if (lamp) { LAMP.on = true; LAMP.x = lamp.x; LAMP.z = lamp.z; LAMP.r = LANTERN.radius.ground; }
  gfx.scene.add(next.root); gfx.setBiome(f); gfx.darkness(0);
  await gfx.settle({ all: true });
  return stageKey === want;
}
/** đồ chiêu (ngựa, bẫy, thú) theo tướng trong phòng */
const loadProps = () => Promise.all(propsFor(roomCast(room?.players ?? [])).map(loadSolids));
actors.now = ctx.now; actors.onSplash = (x, z) => { fx.splash(x, z); audio.play('spring', { x, z }, { vol: 0.6, rate: 0.7 }); };
actors.relics((id) => (id === me ? self?.boons : info(id)?.boons) ?? []);
function clearView(): void { audio.hush(); LAMP.on = false; lampTo = null; gfx.shaker.clear(); gfx.flare.clear(); marks.set([]); mind = CALM; trick = null; gfx.sight(0, false); gfx.shade('none'); audio.muffle(false); actors.clear(); beasts.clear(); pigCrates.clear(); actors.pets([]); actors.deck = null; raftCam.reset(rig); fx.clear(); sleepFx.clear(); stage?.bamboo?.clear(); stage?.treant?.clear(); learned.clear(); if (bossCam) { rig.distTo = bossCam.dist; bossCam = null; } tigerFx.clear(); endVote(); vote = null; hushAt = 0; mates.clear(); foes.clear(); predicted.clear(); alias.clear(); bashes.clear(); here = -1; active = null; bossPhase = 1; raged = false; told.clear(); lean2.x = lean2.z = 0; }
/** tiếng nền của màn kết đang mở */ let endBed: ReturnType<typeof bedOf> = null;
/** trại trước cổng hầm: nền của menu và sảnh, nạp một lần rồi giữ suốt trang */
let camping = false, campAt: CampView = 'menu', campReady: Promise<void> | null = null, faced = false;
function dropStage(): void { stage?.dispose(); stage?.root.removeFromParent(); stage = null; floor = null; world = null; }
/** bay sang góc này của trại; đang ở trong tầng thì bỏ tầng, trại hiện ra từ màn đen */
function toCamp(v: CampView): void {
  if (camping) { if (v !== campAt) camp.view(v); campAt = v; return; }
  ui.curtain(true); dropStage(); gfx.shaker.clear(); gfx.flare.clear();
  stageKey = ''; camping = true; campAt = v;
  gfx.setBiome('camp'); gfx.darkness(0); camp.show(true); camp.view(v, true);
  if (campReady) lift = 2;
  if (!faced) { faced = true; void faces().then((f) => ui.portraits(f), () => { faced = false; }); }
  campReady ??= camp.load().then(async () => {
    if (camping) { await gfx.settle(); lift = 2; }
    // menu đã hiện: nạp ngầm di vật cho các bệ
    requestAnimationFrame(() => void camp.wantRelics());
    // người chơi còn đang ở menu: dựng trước đồ tương tác, tầng nào cũng cần, để bấm là xuống ngay
    void warmObjs(false);
    void actors.load(['pile', 'minion', 'shooter', 'mimic']);
  });
}
/** chương đã nạp trước đồ */ let warmed: ChapterId | null = null;
/** Ở sảnh, chương đã chọn xong: nạp trước kit.glb nếu tầng sắp xuống có dùng. Nạp ngay từ menu thì ai đổi sang chương trong rừng cũng phải tải thừa, quá trần 4 MB. */
function warmKit(ch: ChapterId): void {
  const at = testEntry(new URLSearchParams(location.search).get('thu') ?? undefined) ?? { chapter: ch, floor: 1 };
  if (warmed === at.chapter) return;
  warmed = at.chapter;
  // vỏ của một tầng không tuỳ hạt, nên hạt nào cũng được
  if (needsKit(buildFloor(at.floor, 1, 1, at.chapter))) void loadModels().then(() => warmObjs(true));
}
/** rời tầng, kể cả tầng còn đang tải dở (nối lại đúng lúc chọn phép thì server gửi tầng rồi gửi luôn vòng chọn) */
function halt(): void { playing = false; loading = null; stageKey = ''; }
function seats(): void {
  if (room) camp.seats(room.players.map((p) => ({ id: p.id, cls: p.cls, ready: draft ? draft.done.includes(p.id) : !!p.ready, // trại cần một chỗ "của mình" để xếp đủ bốn bệ: chơi chung thì giao cho chủ phòng
    me: p.id === (couch.on ? room!.host : me), away: !!p.away })), net === local);
}
function toMenu(): void {
  if (room) history.replaceState(null, '', location.pathname);
  room = null; draft = null; picked = null; playing = false; loading = null; self = null; held = []; settle(); online.close(); local.close(); couch.close(); couchUi.show(false); actors.seats = null; fx.soft = false; struck.clear(); net = online; ui.connected(true);
  stageKey = ''; // tầng đang tải dở thì bỏ
  clearView(); ui.screen('menu'); audio.track('menu'); void refreshRooms(); camp.demo(null); camp.seats([], true); toCamp('menu');
}
// ───────── Chơi chung một màn hình ─────────
/** không có "mình": me = 0, mỗi ghế là một điện thoại */
function openCouch(): void {
  toMenu(); history.replaceState(null, '', '?chung');
  net = couch; me = 0; actors.seats = (id) => couch.colorOf(id); fx.soft = true; couch.open(); couch.send({ t: 'settings', settings: ui.chosen() }); couchUi.show(true); couchLobby();
}
function couchLobby(): void {
  playing = false; loading = null; draft = null; self = null; clearView(); ui.screen('dive'); audio.track('menu'); camp.seats([], false); toCamp('lobby');
}
/** cảnh xuống cầu thang chạy ít nhất chừng này (ms), kẻo tải nhanh thì chỉ loé qua */
const STAIRS = 1700;
/** góc đã quay sẵn cho tầng này */ let spun = 0;
async function beginFloor(m: Extract<ServerMsg, { t: 'floor' }>): Promise<void> {
  fateNow = m.fate; savers = m.savers ?? []; skipped = false; songAt = 0;
  loading = m; playing = false; held = []; self = null; draft = null; picked = null;
  const f = buildFloor(m.n, m.seed, m.size, m.ch), cast = foesOf(f, !m.done.length && m.active === undefined), tip = tipFor(m.ch, m.n, (room?.players.length ?? 1) < 2);
  // tab ẩn thì camera không chạy: không để cảnh trại giữ chân việc tải tầng
  const leap = () => Promise.race([camp.enter(), new Promise<void>((r) => setTimeout(r, 2000))]);
  let built = false, from = 0;
  const stairs = () => { from = performance.now(); camp.depth(0); toCamp('descend'); ui.screen('loading'); };
  const progress = (p: number) => { ui.loading(p, m.n, f.name, tip, f.ch); camp.depth(p); };
  ui.loading(0, m.n, f.name, tip, f.ch);
  // từ sảnh thì lao qua cổng, tải chưa xong mới tới cầu thang; giữa hai tầng thì đi cầu thang luôn
  const gate = camping && (campAt === 'lobby' || campAt === 'menu');
  let dive = Promise.resolve();
  if (gate) { ui.screen('dive'); dive = leap().then(() => { if (loading === m && !built) { ui.curtain(true); lift = 2; stairs(); } }); } else stairs();
  const out = async () => {
    built = true; await dive;
    if (!from || loading !== m) return;
    await new Promise((r) => setTimeout(r, STAIRS - (performance.now() - from)));
    if (loading === m) await leap();
  };
  if (!(await showFloor(f, cast.now, progress, out)) || loading !== m) return;
  for (const s of m.objs) setObj(s, true);
  for (const o of m.extra) addObj(o);
  for (const id of m.done) { stage!.reveal(id, true); stage!.raft?.arrive(id); }
  if (m.done.some((id) => floor!.rooms[id].kind === 'boss')) { gfx.clearUp(true, true); stage!.treant?.kill(); }
  // vào lại giữa phòng: giữ đúng mục tiêu
  active = f.rooms.find((r) => r.id === m.active) ?? null;
  for (const z of m.zones) fx.event(z, ctx);
  actors.fangOn = m.fate === 'slain';
  loading = null; playing = true; lift = 2;
  // di vật tải ngầm sau khi tầng đã hiện, để kịp màn chọn phép
  void camp.wantRelics(); void actors.wantRelics();
  if (cast.later.length) void actors.load(cast.later);
  // Nanh Cọp nằm trong forest.glb: tầng không phải rừng thì chỉ tải khi đã giết cọp
  if (!f.wild && m.fate === 'slain') void actors.fangs();
  if (CHAPTERS[f.ch].ends) void camp.loadEnds(f.n, f.ch); // để màn kết hiện ngay
  ui.screen('game'); ui.announce(`Tầng ${m.n}`, f.name, 'floor'); audio.place(f.look, [calm(), ...f.rooms.flatMap((r) => TRACKS[r.kind] ?? [])]); audio.track(calm());
  // tin tới trong lúc tải: áp trạng thái món đồ, bỏ phần trình diễn đã qua
  const late = held; held = [];
  late.forEach((s, i) => snapshot(s, i < late.length - 1));
  // tầng bè: mở màn nhìn từ đuôi bè về mũi, vì nửa trên màn hình thấy xa hơn, đá và cửa sông tới từ đó. Sang tầng khác thì trả lại
  rig.yawTo -= spun; spun = f.raft && Math.cos(rig.yawTo) * f.raft.dir > 0 ? Math.PI : 0; rig.yawTo += spun;
  if (stage!.kieu) { stage!.kieu.update(0, ctx.now(), net.time, NO_FOES); gfx.dawn(stage!.kieu.track.progress, true); }
  const p = mine(); if (p) rig.snap(p);
  groupCam.reset();
}
function setObj(s: ObjState, snap = false): void {
  const o = objs.get(s[0]); if (!o) return;
  const turned = o.st !== s[1] || o.v !== s[2];
  [, o.st, o.v, o.x, o.z] = s;
  world?.setObj(s); stage?.setObj(s, snap);
  if (o.kind === 'mirror' || o.kind === 'beam' || o.kind === 'crystal') beams();
  // server chỉ gửi trạng thái mới, tiếng và hiệu ứng lúc đổi do máy mình tự phát
  if (turned && !snap) show({ k: 'obj', o });
}
function addObj(o: ObjDef): void { objs.set(o.id, { ...o }); stage?.addObj(o); }
function beams(): void {
  const r = floor?.rooms.find((q) => q.puzzle?.kind === 'mirrors'), p = r?.puzzle;
  if (p?.kind !== 'mirrors' || !world) return fx.beam(null, false);
  const src = objs.get(p.src)!; if (!src.st) return fx.beam(null, false);
  const b = trace(world, src, p.mirrors.map((i) => objs.get(i)!), objs.get(p.crystal)!);
  fx.beam(b.pts, b.lit);
}

// ───────── Vào, rời phòng ─────────
/** đang tạo ('') hoặc đang vào phòng mã này; null = không chờ */
let goal: string | null = null, waitT = 0, quit = false;
function enter(code: string | null, limit = true): void {
  settle(); quit = false; net = online; goal = code ?? ''; ui.joining(code === null ? 'create' : 'join'); online.open(code);
  if (limit) waitT = window.setTimeout(() => { toMenu(); ui.toast('Máy chủ không trả lời, thử lại nhé.', 'bad'); audio.play('uiError'); }, 8000);
}
function settle(): void { goal = null; clearTimeout(waitT); ui.joining(null); }
async function refreshRooms(): Promise<void> {
  try {
    const res = await fetch('/api/rooms', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    const data = (await res.json()) as { lan: string[]; rooms: { game: string; code: string; host: string; players: number; info: Pick<RoomListing, 'floor' | 'phase' | 'chapter'> }[] };
    ui.lan(data.lan); ui.rooms(data.rooms.filter((r) => r.game === 'dungeon').map((r) => ({ ...r.info, code: r.code, host: r.host, players: r.players })));
  } catch { ui.rooms([]); }
}
function onMsg(m: ServerMsg): void {
  switch (m.t) {
    case 'welcome': {
      me = m.id; ui.lan(m.lan);
      if (room) { playing = false; loading = null; clearView(); }
      if (goal === '' && !room) { if (m.resumed) { quit = true; net.send({ t: 'leave' }); } net.send({ t: 'create', settings: pending ?? {} }); pending = null; break; }
      const code = m.resumed ? (room ? undefined : goal) : room?.code ?? goal;
      if (code) net.send({ t: 'join', code });
      break;
    }
    case 'room': {
      // đồ chiêu tải ngầm từ sảnh
      if (m.room) void Promise.all(propsFor(roomCast(m.room.players)).map(loadSolids));
      // người vào giữa trận, bot thế chỗ: có model trước khi snapshot đưa họ ra
      if (m.room?.phase === 'floor') void actors.want(roomCast(m.room.players));
      if (m.room?.phase === 'lobby') warmKit(m.room.settings.chapter);
      if (couch.on) {
        const was = room; room = m.room;
        if (!room || (room.phase === 'lobby' && was && was.phase !== 'lobby')) couchLobby();
        if (room && room.phase !== 'floor') seats();
        break;
      }
      if (!m.room) { if (quit) quit = false; else if (room) toMenu(); break; }
      if (quit) break;
      const was = room; room = m.room;
      if (goal !== null) settle();
      net.follow(room.code);
      if (!was) {
        const c = load('dungeon.cls') as ClassId | null, mine = info(me);
        // phòng gán tạm một tướng: hiện luôn tướng đã chọn, khỏi tải model của tướng tạm. Không đổi tướng cũng gửi, vì tin này mang theo số phận con cọp trong hồ sơ
        if (mine) { if (c && CLASS_IDS.includes(c) && room.phase === 'lobby') mine.cls = c; sendCls(mine.cls); }
      }
      if (net === online) history.replaceState(null, '', `?room=${room.code}`);
      ui.room(room, me, net === local);
      if (room.phase === 'lobby' && was?.phase !== 'lobby') { playing = false; loading = null; clearView(); ui.screen('lobby'); audio.track('menu'); toCamp('lobby'); }
      if (room.phase !== 'floor') seats();
      break;
    }
    case 'floor': void beginFloor(m); break;
    case 's': if (loading) held.push(m); else if (playing) snapshot(m); break;
    case 'draft': {
      const fresh = !draft; draft = m; halt();
      if (picked !== null && !m.done.includes(me)) picked = null;
      if (fresh) { clearView(); void camp.wantRelics(); camp.offer(m.list, m.whisper?.boon ?? null); toCamp('relics'); ui.screen(couch.on ? 'dive' : 'draft'); audio.track('camp'); }
      seats(); if (!couch.on) showDraft(); break;
    }
    case 'seer': stage?.safe(m.room, m.safe); break;
    case 'mind': mind = m.m; break;
    case 'over': halt(); draft = null; clearView(); seats(); camp.outdoors(CHAPTERS[m.chapter].ends ? { chapter: m.chapter, fate: m.fate, floor: m.floor } : null); endBed = CHAPTERS[m.chapter].ends ? endBedOf(m.chapter, m.win, m.fate === 'slain') : null; toCamp(m.win ? 'win' : 'lose'); if (couch.on && room) ui.room(room, room.host, false); ui.screen('over'); ui.over(m, me); audio.play(m.win ? 'win' : 'wipe'); audio.track('menu'); if (!couch.on && !CHAPTERS[m.chapter].hidden) recordRun(m, me); break; // chương còn ẩn chỉ để thử, không ghi vào thành tích
    case 'chat': ui.chat(m.name, m.text, m.id === me); audio.play('chat'); break;
    case 'error': ui.toast(m.msg, 'bad'); audio.play('uiError'); if (!room) { history.replaceState(null, '', location.pathname); toMenu(); } break;
  }
}
let draft: Extract<ServerMsg, { t: 'draft' }> | null = null, picked: number | null = null;
function showDraft(): void { if (draft) ui.draft(draft.list, draft.ends, () => net.time, picked, draft.done.map(nameOf), draft.whisper); }
for (const n of [online, local]) {
  n.onMsg = onMsg;
  n.onState = (up) => { ui.connected(up); if (up) n.send({ t: 'hello', name: ui.prefs.name, skin: 0, token: n.token }); };
  n.onTaken = () => { toMenu(); ui.toast('Phòng này đang mở ở tab khác.', 'info'); };
}

// ───────── Snapshot và sự kiện ─────────
const pace = (s: SnapPlayer | null): PaceIn => ({ cls: s?.cls ?? 'warrior', st: s?.st ?? 0, carry: !!s?.carry, boons: self?.boons ?? [], b: 0, guard: self?.guard ?? 0 });
function snapshot(m: Extract<ServerMsg, { t: 's' }>, silent = false): void {
  if (stage?.ball) stage.ball.heard = m.now;
  for (const o of m.o ?? []) setObj(o, silent);
  lampTo = m.lamp ?? null;
  mates.push(m.now, m.p); foes.push(m.now, m.e.map((e) => ({ id: e[0], x: e[2], y: 0, z: e[3], yaw: e[4], e })));
  beasts.push(m.now, (m.pets ?? []).map((e) => ({ id: e[0], x: e[2], y: 0, z: e[3], yaw: e[4], e })));
  const first = !self; self = m.me; acked = m.ack;
  if (couch.on) { /* không dự đoán: luật chạy ngay trong trang */ } else if (first) pred.reset(m.me.m); else pred.reconcile(m.me.m, m.ack, world!, pace(mine()));
  // trùm ra mắt, quái vừa hiện đã nhảy lên bè: cùng gói tin với sự kiện của nó; dựng hình trước, không thì dáng gầm, ánh chớp và sóng ép không có chỗ đặt nên mất hết
  if (!silent && m.ev?.some((e) => (e.k === 'boss' && e.what === 'intro') || e.k === 'leap')) sync(couch.on ? null : mine());
  for (const e of m.ev ?? []) { if (silent) { if (e.k === 'obj') addObj(e.o); else if (e.k === 'room') onRoom(e, true); else if (e.k === 'tide') onTide(e); else if (e.k === 'fate') onFate(e, true); else if (e.k === 'drift') stage?.drift(e.obj, e.path, e.dur); else if (e.k === 'fell') stage?.fell(e); else if (e.k === 'raft') onRaft(e); else if (e.k === 'bamboo') stage?.bamboo?.warn(e, m.now); else if (e.k === 'fox' && stage?.hall) foxLate(e); else if (e.k === 'kieu' && e.what !== 'roar') stage?.kieu?.event(e, m.now); else if (e.k === 'treant') stage?.treant?.event(e, ctx.now()); else if (e.k === 'ball' || e.k === 'fox') stage?.ball?.event(e, ctx.now()); else if (e.k === 'tiger') actors.event({ ...e, t: e.t ?? m.now }); else if (e.k === 'tele' && e.t1 > net.time) fx.event(e, ctx); } else { if (e.k === 'bamboo') stage?.bamboo?.warn(e, m.now); onEvent(e); } }
  // sau khi xử lý sự kiện: vừa bước vào phòng là đếm theo phòng đó ngay
  foesLeft = active ? leftIn(active, floor!.rooms, m.e) : m.e.length;
  stage?.raft?.push(m.now, active?.id ?? null, m.raft ?? null); stage?.ball?.push(m.now, m.ball ?? null); stage?.kieu?.push(m.now, m.kieu); stage?.hall?.push(m.now, m.kieu);
}
const at = (id: number, foe: boolean): V2 | null => (foe ? foes.at(id, net.view) : id === me && self ? pred.view : mates.at(id, net.view));
/** chiêu và đạn đã diễn trước ở máy mình, theo số thứ tự input */
const predicted = new Set<number>();
/** đạn server → đạn đã vẽ trước của mình */
const alias = new Map<number, number>();
fx.crateAt = (id) => objs.get(id);
function show(e: GameEvent): void { stage?.ball?.event(e, ctx.now()); stage?.kieu?.event(e, ctx.now()); stage?.den?.event(e); stage?.hall?.event(e, ctx.now()); sleepFx.event(e); tigerFx.event(e); actors.event(e); stage?.treant?.event(e, ctx.now()); fx.event(e, ctx); audio.event(e, clsOf, at, me, ctx.now()); ui.event(e, { me, nameOf }); }
function onEvent(e: GameEvent): void {
  // gửi lại cho người vừa vào lại: chỉ dựng lại dáng, tiếng và chữ đã qua rồi
  if (e.k === 'tiger' && e.t !== undefined) return actors.event(e);
  if (e.k === 'fox' && stage?.hall && (e.what === 'phase' || net.time - e.t > 1.2)) return foxLate(e);
  if ((e.k === 'skill' || e.k === 'dash') && e.id === me && predicted.has(e.q)) return;
  if (e.k === 'proj' && e.by === me && predicted.has(e.q)) { if (!alias.has(-e.q)) { alias.set(e.pid, -e.q); alias.set(-e.q, e.pid); return; } }
  if (e.k === 'projEnd' && alias.has(e.pid)) { const p = alias.get(e.pid)!; alias.delete(e.pid); alias.delete(p); return show({ ...e, pid: p }); }
  if (e.k === 'infuse' && alias.has(e.pid)) return show({ ...e, pid: alias.get(e.pid)! });
  show(e);
  switch (e.k) {
    case 'wake': audio.track('wake'); break;
    case 'rage': if (!raged) ui.announce('Tướng Ngủ gọi lính!', 'Trộm được chìa hoặc hạ hắn là xong', 'bad'); raged = true; break;
    case 'trick': trick = e.on ? e.what : trick === e.what ? null : trick; break;
    // cõi khác nằm xa trên bản đồ: chuyển chỗ thì camera nhảy theo ngay, không lướt qua tường
    case 'taken': case 'back': case 'cross': if (e.id === me) { jump = true; mates.clear(); } break;
    case 'obj': addObj(e.o); break;
    case 'hexbox': {
      const o = objs.get(e.obj);
      if (e.on && o) pigCrates.set(e.obj, { x: o.x, z: o.z, yaw: 0 }); else pigCrates.delete(e.obj);
      stage?.hide(e.obj, e.on);
      break;
    }
    case 'tide': onTide(e); break;
    case 'fate': onFate(e, false); break;
    case 'tiger':
      if (e.what === 'fell') { const say = BOSS_UI.tiger!; ui.announce(...say.dead, 'boss', say.face); }
      if (e.what === 'bow') ui.announce('Rừng nợ các ngươi một lần', 'Cọp sẽ mở hang, trong có rương tim', 'good', 'tiger');
      if (e.what === 'die') { actors.fangOn = true; ui.announce('Rừng sẽ nhớ', 'Cả nhóm mang Nanh Cọp, đánh đau hơn cho tới hết lượt', 'boss', 'tiger'); }
      break;
    case 'treant':
      if (e.what === 'open' && e.n !== 4) learned.add(bossPhase);
      // nói lúc nó đi: bảng chữ lớn hiện sớm hơn thì che mất đường chạy và cú vồ. Tim đang hở nên chữ nằm dải dưới, không đè thân trùm
      if (e.what === 'debt' && e.n === 2) ui.announce('Rừng trả nợ.', 'Con cọp các ngươi tha đã xé vỏ cây, tim lộ ra rồi', 'good', 'tiger', true);
      if (e.what === 'debt' && e.n === -2) ui.announce('Rừng đòi nợ.', 'Con cọp các ngươi giết đã đòi đủ', 'boss', 'tiger', true);
      break;
    case 'fox': if (stage?.hall) foxSay(e); break;
    case 'hen': { const q = at(Math.abs(e.id), e.id < 0); if (q) fx.hen(q.x, q.z, !!e.until); if (e.id === me && e.until && !clucked) { clucked = true; ui.toast('Bạn đã hoá gà! Chạy nhanh, quái không nhắm tới, nhưng không đánh được.', 'info'); } break; }
    case 'bamboo': if (active?.puzzle?.kind === 'guide') learned.add(0); break;
    case 'zap': stage?.tide?.zap(e.obj, e.ids, e.dur); break;
    case 'drift': stage?.drift(e.obj, e.path, e.dur); break;
    case 'fell': stage?.fell(e); break;
    case 'raft': if (onRaft(e) === 'heart') wards(); if (e.what === 'stuck') ui.toast('Bè mắc vào bãi bồi, hạ nốt quái rồi cập bến.', 'info'); if (e.what === 'whirl') ui.toast('Nhầm cửa rồi, nước xoáy cuốn bè quay lại.', 'bad'); if (e.what === 'chest') ui.toast('Còn rương chưa mở. Bè rời bến là không quay lại được đâu.', 'info'); break;
    case 'room': onRoom(e, false); break;
    case 'throw': stage?.fly(e.obj, { x: e.fx, z: e.fz }, e, e.dur, actors.heave(e.id, true)); break;
    case 'spike': stage?.spike(e.i); break;
    case 'hit': {
      const p = screen(e.x, 1.5, e.z), own = e.by === me;
      if (couch.on && e.dmg > 0) struck.set(e.id, performance.now());
      if (p && e.dmg > 0) ui.number(p.x, p.y, String(Math.round(e.dmg)), e.blocked ? 'block' : e.crit ? 'crit' : own ? 'mine' : 'dmg'); else if (p && e.blocked && own) ui.number(p.x, p.y, 'Chặn', 'block');
      if (own && e.dmg > 0) { const c = clsOf(me); actors.hitstop({ player: CLASSES[c].melee ? me : undefined, foe: e.id }, e.heavy || e.crit ? 0.08 : 0.04); }
      break;
    }
    case 'react': { if (e.pylon === 'next') break; const p = screen(e.x, 2.4, e.z); if (p) ui.number(p.x, p.y, REACT_TEXT[e.kind], 'react'); break; }
    case 'heal': { const q = at(e.id, false), p = q && screen(q.x, 2, q.z); if (p && e.n >= 3) ui.number(p.x, p.y, `+${Math.round(e.n)}`, 'heal'); break; }
    case 'hurt':
      if (e.id === me && e.dmg > 0) { const p = pred.view; ui.hurt(Math.min(1, e.dmg / 40), e.fx !== undefined && e.fz !== undefined ? Math.atan2(e.fx - p.x, e.fz - p.z) - rig.yaw + Math.PI : null); }
      break;
    case 'down': ui.toast(fallText(e.id, me, [...mates.latest.values()], room?.souls ?? 0, nameOf(e.id), couch.on ? 'nút Cứu' : 'E'), 'bad'); break;
    case 'use': if (objs.get(e.obj)?.kind === 'stairs' && (couch.on || e.id === me) && debtWait() && ctx.now() >= barSaidAt) { barSaidAt = ctx.now() + 4; ui.toast(fateNow === 'saved' ? 'Khoan đã: có tiếng chân cọp trong sương.' : 'Khoan đã: người áo trắng đang với lấy tấm da cọp.', 'info'); } break;
    case 'ghost': if (e.id === me) ui.toast('Bạn đã thành hồn ma: bấm chuột trái thổi cho quái chậm lại, qua phòng là sống lại.', 'info'); break;
    case 'goal': if (active?.puzzle?.kind !== 'putt') ui.toast(e.v ? 'Cầu rơi vào hố cáo: quái được hồi máu.' : here === 0 ? 'Cổng hội đã mở.' : 'Cầu vào hố hội: quái choáng hết, dồn đòn!', e.v ? 'bad' : 'good'); break;
    case 'kieu': onKieu(e); break;
    case 'wipe': stage?.ball?.clear(); stage?.den?.clear(); stage?.hall?.reset(); ui.announce('Cả nhóm gục', `Còn ${e.souls} lửa hồn`, 'bad'); active = null; if (floor?.look === 'sleep') audio.track('sleep'); break;
    case 'mark': { const w = nameOf(e.id); if (e.id !== me) ui.toast(e.e ? `${w}: đánh con này!` : `${w}: lại chỗ này!`, 'info'); break; }
    case 'boss': {
      const kind = floor!.rooms.find((r) => r.boss)!.boss!, say = BOSS_UI[kind]!;
      const announce = ([title, sub]: [string, string], tone: 'boss' | 'good' = 'boss') => ui.announce(title, sub, tone, say.face);
      if (e.what === 'intro') { bossPhase = 1; announce([ENEMIES[kind].name, say.intro]); audio.track('boss'); }
      if (e.what === 'phase') { bossPhase = e.n; const p = say.phases[e.n]; gfx.darkness(p?.dark ? 1 : 0); if (p) announce(p.say); if (p && e.n >= Math.max(...Object.keys(say.phases).map(Number))) audio.track('boss', true); }
      if (e.what === 'split' && say.split) announce(say.split);
      if (e.what === 'dead') { if (bossCam) bossCam.until = performance.now() + 6000; if (kind === 'fox') foxUntil = performance.now() + 11000; gfx.darkness(0); gfx.clearUp(true); announce(say.dead, 'good'); audio.track('explore'); }
      break;
    }
  }
}
/** việc của trận Hồ Tinh đã xảy ra trước khi mình vào lại: dựng lại hình, không diễn lại tiếng và chữ */
function foxLate(e: Extract<GameEvent, { k: 'fox' }>): void { if (e.what === 'phase') bossPhase = e.n; stage!.ball?.event(e, ctx.now()); stage!.hall!.event(e, ctx.now()); }
/** lời của trận Hồ Tinh; mọi câu nằm dải dưới vì lúc đó mắt đang nhìn giữa sân */
function foxSay(e: Extract<GameEvent, { k: 'fox' }>): void {
  if (e.what === 'open' && e.n <= 3) learned.add(e.n);
  if (e.what === 'hide') ui.toast('Tấm da cọp cháy rụng rồi!', 'good');
  if (e.what !== 'debt') return;
  // dòng nhắc trên cùng đã nói phải chạy (`foxGoal`), khỏi chồng thêm lời nhắc lần đầu làm gà
  if (e.n === DEBT.hens) clucked = true;
  if (e.n === DEBT.done && fateNow === 'saved') ui.announce('Rừng trả nợ.', 'Con cọp các ngươi tha đã lao ra chặn nó', 'good', 'tiger', true);
  if (e.n === DEBT.cloak) ui.announce('Cáo mượn oai hùm.', 'Nó khoác tấm da con cọp các ngươi đã giết', 'bad', 'tiger', true);
  if (e.n === DEBT.fang) ui.announce('Nanh Cọp sáng lên', 'Oai rừng thật phá phép của cáo', 'good', 'tiger', true);
  if (e.n === DEBT.bow) ui.announce('Ông Ba Mươi cúi đầu', 'Nợ đã trả xong. Nó về rừng.', 'good', 'tiger', true);
}
/** số lần đã nhắc từng việc của kiệu ở tầng này: nói vài lần đầu, sau đó vầng kiệu và tiếng đã đủ */
const told = new Map<string, number>();
function onKieu(e: Extract<GameEvent, { k: 'kieu' }>): void {
  if (e.what === 'rock') { fx.event({ k: 'tele', tid: -1e6 - e.obj, kind: 'danger', shape: boulderLane(e.len), x: e.x, z: e.z, yaw: e.yaw, t0: e.t, t1: e.t + e.len / KIEU.boulder.speed - 0.4, roll: KIEU.boulder.speed } as GameEvent, ctx); return; }
  if (e.what === 'roar') { ui.toast('Cọp gầm vang trong kiệu: quái bám quanh choáng hết!', 'good'); juice.fire('slam', { at: stage!.kieu!.at, k: 0.8 }); return; }
  const say = active?.puzzle || (e.what !== 'stop' && e.what !== 'back') ? null : gripSay(e.what), n = told.get(say ?? '') ?? 0;
  if (say && n < 2) { told.set(say, n + 1); ui.toast(say, 'bad'); }
}
/** Kiệu đang bị giữ thì đánh con nào: cầm dây trước, rồi con đang bám (dấu vàng treo đúng trên đầu chúng). null = không còn con nào giữ, kiệu chỉ đang trôi nốt. */
function gripSay(mood: 'stop' | 'back'): string | null {
  const at = stage!.kieu!.at, grips = [...foes.latest.values()].map(({ e }) => gripOf(e, at));
  const who = grips.includes('rope') ? 'đánh con đang cầm dây' : grips.includes('cling') ? 'đánh con đang bám kiệu' : null;
  return who && `Kiệu bị ${mood === 'back' ? 'kéo lùi' : 'níu lại'}: ${who}`;
}
/** trả về món vừa vớt được */
function onRaft(e: Extract<GameEvent, { k: 'raft' }>): GoodsKind | null {
  if (e.what === 'end') stage?.raft?.arrive(e.room);
  if (e.what !== 'catch') return null;
  const r = stage?.raft, p = r?.float(e.n);
  if (p) fx.splash(p.x, p.z, 1.3);
  return r?.take(e.n) ?? null;
}
/** giỏ thuốc lên bè: ai còn đứng được thì vừa có thêm giáp, phải thấy ngay trên người mình */
function wards(): void {
  audio.play('shieldUp', null, { vol: 0.9, rate: 1.15 });
  for (const q of mates.latest.values()) {
    const at2 = q.st & (PF.DOWN | PF.GHOST) ? null : at(q.id, false), p = at2 && screen(at2.x, 3.1, at2.z);
    if (at2) fx.ward(at2.x, at2.z);
    if (p) ui.number(p.x, p.y, `+${RAFT.goods.armor[floor!.size - 1]} giáp`, 'block');
  }
}
/** cuộc chọn số phận con cọp; còn giữ sau khi chốt để thanh máu không hiện lại lúc diễn cảnh kết */
let vote: Extract<GameEvent, { k: 'fate' }> | null = null;
/** khoảng cách camera trước khi lại gần con cọp, 0 = không lại gần */
let leanFrom = 0;
/** nhạc lắng suốt lúc chọn: nhắc lại từng giây, chốt xong là tự về */ let hushAt = 0;
function endVote(): void { if (leanFrom) rig.distTo = leanFrom; leanFrom = 0; }
function onFate(e: Extract<GameEvent, { k: 'fate' }>, silent: boolean): void {
  if (silent) tigerFx.event(e);
  vote = e;
  if (!e.fate) { if (!leanFrom) { leanFrom = rig.distTo; rig.distTo = Math.max(18, rig.distTo * 0.8); } return; }
  if (silent) return;
  // rừng im bặt khi giết; cứu thì nhạc về dần
  audio.duck(e.fate === 'slain' ? 0 : 0.5, e.fate === 'slain' ? 6 : 2);
}
function onTide({ k: _, room: r, ...t }: Extract<GameEvent, { k: 'tide' }>): void { tides.set(r, t); stage?.tide?.set(r, t); }
/** trạng thái riêng của mình do server gửi, và trò đang diễn */
const CALM: Mind = { hold: '', obj: -1, sight: 0, until: 0, left: 0 };
let mind: Mind = CALM, trick: TrickId | null = null, jump = false;
const REACT_TEXT = { conduct: 'Lan Sét', freeze: 'Đóng Băng', shatter: 'Vỡ Tan', blaze: 'Bùng Cháy', crit: 'Chí Mạng', rupture: 'Nổ Nọc', resonate: 'Ngân Vỡ', wire: 'Dẫn Dây', slam: 'Đập Rơi' } as const;
function onRoom(e: Extract<GameEvent, { k: 'room' }>, silent: boolean): void {
  const r = floor!.rooms.find((q) => q.id === e.id)!;
  if (e.what === 'enter') { active = r; stage!.reveal(r.id, silent); if (!silent) audio.track(floor!.look === 'sleep' ? 'sleep' : TRACKS[r.kind] ?? 'explore'); }
  if (e.what === 'clear' || e.what === 'solved') { active = null; if (r.boss === 'tiger') { endVote(); gfx.clearUp(true, silent); } if (!silent) { if (r.kind !== 'boss') ui.announce(e.what === 'solved' ? 'Giải xong' : r.sleep ? 'Đã có chìa khoá' : 'Đã dọn sạch phòng', r.name, 'good'); audio.track(calm()); } }
  if (e.what === 'hint' && r.puzzle?.kind === 'fork') stage?.raft?.hint(e.n ?? 1);
  if (e.what === 'hint' && !silent) ui.toast(r.puzzle?.kind === 'fork' && e.n === 2 ? 'Cây trôi đã bịt hai cửa sai, cứ để nước đưa bè vào cửa đúng.' : r.puzzle?.kind === 'shadow' && e.n === 2 ? 'Ổ khoá thứ ba đã mở, giờ chỉ cần đặt đèn gần đúng chỗ.' : r.puzzle?.kind === 'burrow' && e.n! > 2 ? BURROW_NUDGE[e.n as 3] : HINTS[r.puzzle?.kind ?? 'plates'], 'info');
}
const TRACKS: Partial<Record<FloorRoom['kind'], Track>> = { fight: 'fight', puzzle: 'puzzle', boss: 'boss', camp: 'camp', secret: 'explore' };
const HINTS: Record<PuzzleKind, string> = { putt: 'Vệt sáng là đường lăn vào hố: đứng sau quả cầu rồi đánh theo hướng đó.', turntable: 'Mâm có vòng vàng là đang lệch: xoay cho vệt sáng nối liền tới cửa.', burrow: 'Lần theo vết chân gà: đánh lư hương, đứng trong khói cho hoá gà, rồi chui lỗ sang giẫm phiến đá.', ford: 'Đốn cây cho thân gác lên khấc đá làm cầu.', fork: 'Đàn hạc bay về cửa nào thì lái bè sang cửa đó.', guide: 'Vệt vàng là đường hồn sắp bay. Đường đó không dẫn tới miếu thì gõ ống tre đổi lối, hoặc đứng chắn cho hồn quay đầu.', shadow: 'Đặt đèn vào vòng tròn: bóng hai tượng sẽ chỉ đúng ổ khoá.', plates: 'Thiếu người thì khiêng thùng đặt lên phiến đá, cũng tính như một người.', mirrors: 'Tia sáng tới gương thì bật ra vuông góc. Lần theo đường tia mà xoay từng gương.', seer: 'Một người đứng ở bàn thờ sẽ thấy ô an toàn, rồi chỉ đường cho người đi.', sluice: 'Xoay van về phía phiến đá còn trống trước khi thùng trôi tới.', veil: 'Đeo khăn thì thấy cầu và Bóng Ẩn nhưng không thấy quái thường. Người không đeo hãy che chắn cho bạn mình.', realms: 'Phiến đá cõi này mở song sắt cõi kia. Bóng mờ chính là đồng đội ở cõi bên ấy.', lure: 'Gây tiếng động ở chỗ song sắt, ngay trước phiến sáng, rồi nép sang bên. Bắn hay ném đồ qua song cũng được.' };
/** đã giải thích làm gà là gì: một lần mỗi lượt mở trang */ let clucked = false;
/** Chui Lỗ: nhắc đúng lỗi vừa mắc (`NUDGE` ở server/puzzle-burrow.ts) */
const BURROW_NUDGE = { 3: 'Lỗ này chỉ gà mới chui lọt. Lư hương ở gần đây.', 4: 'Khói phun mà chẳng ai đứng trong: lần sau đứng sát lư hương nhé.', 5: 'Chưa qua lỗ đã trở lại làm người: lần sau hoá gà là chạy thẳng tới lỗ nhé.' } as const;
/** đã báo Tướng Ngủ gọi lính ở tầng này */ let raged = false;
/** nhạc lúc không giao tranh */
const calm = (): Track => (floor?.look === 'sleep' ? 'sleep' : 'explore');

// ───────── Điều khiển ─────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), v = new THREE.Vector3(), v2 = new THREE.Vector3();
function screen(x: number, y: number, z: number): { x: number; y: number; in: boolean } | null {
  v.set(x, y, z).project(gfx.camera); if (v.z > 1) return null;
  return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, in: Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.94 };
}
function pick(): void {
  ndc.set((ctl.mx / innerWidth) * 2 - 1, 1 - (ctl.my / innerHeight) * 2); ray.setFromCamera(ndc, gfx.camera);
  hoverFoe = actors.foeAt(ray.ray);
  const f = hoverFoe ? foes.at(hoverFoe, net.view) : null;
  if (f) { aim.x = f.x; aim.z = f.z; return; }
  const o = ray.ray.origin, d = ray.ray.direction, tree = treeAt(o, d);
  if (tree) { aim.x = tree.x; aim.z = tree.z; return; }
  const t = -o.y / d.y;
  aim.x = o.x + d.x * t; aim.z = o.z + d.z * t;
}
/** Cây đứng mà con trỏ đang chỉ vào thân: ngắm vào gốc, chứ tia chạm đất ở phía sau cây thì đòn đánh gần lệch hẳn. */
function treeAt(o: THREE.Vector3, d: THREE.Vector3): ObjDef | null {
  if (!floor?.fell) return null;
  let best: ObjDef | null = null, near = Infinity;
  const flat = Math.hypot(d.x, d.z) || 1e-6;
  for (const q of objs.values()) {
    if (q.kind !== 'tree' || q.st !== 0) continue;
    // chỗ tia đi ngang gần trục thân nhất, và độ cao của tia ở đó
    const t = ((q.x - o.x) * d.x + (q.z - o.z) * d.z) / (flat * flat), y = o.y + d.y * t, off = Math.abs((q.x - o.x) * d.z - (q.z - o.z) * d.x) / flat;
    if (off < 0.5 && y > 0 && y < 3.6 && t < near) { near = t; best = q; }
  }
  return best;
}
const localCd: Record<Slot, number> = { a: 0, b: 0, q: 0, r: 0 };
/** input mang chiêu đã diễn trước, và input cuối server đã xử lý */
const castQ: Record<Slot, number> = { a: 0, b: 0, q: 0, r: 0 };
let acked = 0;
let combo = 0, swungAt = -9, faceUntil = 0, wasB = 0;
/** vừa bấm nhấc món này: quay mặt về nó */
let grab: ObjDef | null = null, grabUntil = 0;
const BIT: Record<Slot, number> = { a: BTN.A, b: BTN.B, q: BTN.Q, r: BTN.R };
/** `localCd` chỉ là đoán: server xử lý xong cú bấm thì theo giờ của server (hồi nhanh nhờ Orpheus, Vật tính từ lúc ném) */
const coolsAt = (s: Slot) => (castQ[s] > acked ? Math.max(localCd[s], self!.cd[s]) : self!.cd[s]);
const ready = (s: Slot) => net.time >= coolsAt(s) - 0.001;
/** Diễn ngay chiêu của mình không đợi server. Cùng điều kiện với server; đoán sai thì chỉ thừa một hiệu ứng. */
function predict(i: Input, s: SnapPlayer): void {
  const pressed = i.b & ~wasB; wasB = i.b;
  if (s.st & (PF.DOWN | PF.STUN | PF.STUCK | PF.SHADE | PF.DOME) || pred.m.stun > 0 || isHen(pred.m)) return;
  // nhún lấy đà ngay, món rời tay khi server báo
  if (s.carry) { if (pressed & BTN.A) { actors.heave(me, false); faceUntil = net.time + 0.45; } return; }
  const c = CLASSES[s.cls], p = pred.m, now = net.time;
  if (s.st & PF.GHOST) return;
  for (const k of ['r', 'q', 'b', 'a'] as const) {
    if (!((k === 'a' ? i.b : pressed) & BIT[k]) || !ready(k)) continue;
    // giơ khiên và dây sáng là trạng thái giữ, đi theo snapshot
    if (k === 'b' && (c.guard || c.tie || c.beat || c.gaze)) continue;
    if (k === 'a' && (c.beat || c.gaze) && i.b & BTN.B) continue;
    if (k === 'a' && c.guard && i.b & BTN.B && self!.guard > 0) continue;
    const d = c.skills[k];
    localCd[k] = now + d.cd * ((k === 'q' || k === 'r') && self!.boons.includes('haste') ? 0.8 : 1); castQ[k] = i.q;
    let n = 0;
    if (k === 'a' && c.combo) { combo = now - swungAt > COMBO_GAP ? 0 : (combo + 1) % c.combo; swungAt = now; n = combo; }
    const el: Elem | undefined = k === 'b' ? undefined : s.el;
    if (d.lunge) { bashes.set(i.q, d.range!); if (bashes.size > 8) bashes.delete(bashes.keys().next().value!); }
    predicted.add(i.q); if (predicted.size > 90) predicted.delete(predicted.values().next().value!);
    faceUntil = now + 0.45;
    show({ k: 'skill', id: me, s: k, n, q: i.q, x: p.x, z: p.z, ax: i.ax, az: i.az, el });
    if (k === 'a' && d.speed) show({ k: 'proj', pid: -i.q, by: me, q: i.q, look: c.shot === 'elem' ? s.el ?? 'fire' : c.shot!, x: p.x, z: p.z, yaw: i.yaw, speed: d.speed, range: d.range ?? 16 });
    break;
  }
}
const TAP: Record<string, number> = { Space: BTN.DASH, ShiftLeft: BTN.DASH, MouseL: BTN.A, MouseR: BTN.B, KeyE: BTN.USE }, CAST: Record<string, Cast> = { MouseR: 'b', KeyQ: 'q', KeyR: 'r' };
let tapped = 0;
const early = new Early();
/** Gửi được cú bấm chiêu đang nhớ chưa. `localCd` là đoán nên chỉ tin tới khi server xử lý xong cú bấm đó, sau thì theo giờ của server: server mà từ chối chiêu, phím không bị khoá oan. Chậm hơn một tick vì giờ trong snapshot đã làm tròn, tới server sớm một chút là mất cú bấm. */
const castable = (k: Cast, s: SnapPlayer) => !(wasB & BIT[k]) && !s.carry && !(s.st & (PF.DOWN | PF.STUN | PF.STUCK | PF.GHOST | PF.SHADE | PF.DOME)) && pred.m.stun <= 0 && !isHen(pred.m) && net.time >= (castQ[k] > acked ? localCd[k] : self!.cd[k]) + DT;
function playInput(dt: number, s: SnapPlayer): void {
  const typing = ui.busy, hits = ctl.take(), mv = ctl.move(rig.yaw), p = pred.view, now = net.time;
  const key = (c: string) => ctl.down.has(c);
  let b = 0;
  if (!typing) {
    if (key('Space') || key('ShiftLeft')) b |= BTN.DASH;
    if (ctl.lmb) b |= BTN.A; if (ctl.rmb && !tapsB(s.cls)) b |= BTN.B; if (key('KeyE')) b |= BTN.USE;
    // gõ nhanh hơn một khung vẫn phải ăn: nhớ nút tới lần gửi input kế tiếp
    for (const h of hits) { const k = CAST[h]; if (k && (k !== 'b' || tapsB(s.cls))) early.press(k, now, keepFor(s.cls, k)); else tapped |= TAP[h] ?? 0; }
    for (const h of hits) if (h === 'KeyG') { net.send({ t: 'mark', x: aim.x, z: aim.z, e: hoverFoe }); }
  } else early.clear();
  if ((b | tapped) & (BTN.A | BTN.B) || early.waiting) faceUntil = Math.max(faceUntil, now + 0.2);
  if (tapped & BTN.USE && near && !s.carry && (near.kind === 'crate' || near.kind === 'oil' || near.kind === 'barrel' || near.kind === 'lantern' || near.kind === 'idol')) { grab = near; grabUntil = now + 0.3; }
  const moving = Math.hypot(mv.x, mv.z) > 0.1 && !typing, toAim = Math.atan2(aim.x - p.x, aim.z - p.z);
  let yaw = pred.m.yaw;
  // đang ra đòn thì quay phắt về điểm ngắm, còn lại quay mượt theo hướng đi
  if (now < faceUntil) yaw = toAim;
  else if (grab && now < grabUntil) yaw = Math.atan2(grab.x - p.x, grab.z - p.z);
  else { let e = ((moving ? Math.atan2(mv.x, mv.z) : toAim) - yaw) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2; yaw += e * Math.min(1, dt * 14); }
  const r1 = (n: number) => Math.round(n * 100) / 100;
  pred.frame(dt, world!, pace(s), (q) => {
    const cast = early.take(now, (k) => castable(k, s));
    const i: Input = { q, b: b | tapped | (cast ? BIT[cast] : 0), mx: typing ? 0 : r1(mv.x), mz: typing ? 0 : r1(mv.z), yaw: Math.round(yaw * 1000) / 1000, ax: r1(aim.x), az: r1(aim.z) };
    tapped = 0; predict(i, s); return i;
  }, (i) => net.send({ t: 'in', i }), (o) => {
    if (o.dashed) { const q = pred['seq'] as number; predicted.add(q); show({ k: 'dash', id: me, q }); }
  });
}
ctl.onKey = (c, up, e) => {
  if (!playing) return;
  if (couch.on) { if (c === 'Escape' && !up) couch.paused = !couch.paused; return; }
  if ((c === 'Space' || c === 'Enter') && !up && fairOn() && !debtWait()) { skipped = true; e.preventDefault(); return; }
  if (c === 'Escape' && !up) { const on = ui.pause(); local.paused = on && net === local; }
  else if (c === 'Enter' && !up && !ui.busy && net === online) { ui.openChat(); e.preventDefault(); }
  else if (c === 'KeyT') { if (up) ui.wheel(false); else if (!ui.busy) ui.wheel(true); }
};

// ───────── HUD ─────────
const skills: HudSkill[] = ([['a', 'Chuột trái'], ['b', 'Chuột phải'], ['q', 'Q'], ['r', 'R']] as const).map(([slot, key]) => ({ slot, key, name: '', left: 0, total: 1, held: false }));
let near: ObjDef | null = null, tagList: Tag[] = [], mateList: HudMate[] = [];
/** mục tiêu của tầng có đèn rước; null = để phần chung lo */
function lampGoal(): string | null {
  const gate = floor!.rooms[0], o = [...objs.values()].find((q) => q.kind === 'lantern')!;
  if (!active) return objs.get(gate.doors[0])!.st !== 1 ? null : o.st === 1 || Math.hypot(o.x - (gate.x0 + gate.x1) / 2, o.z - (gate.z0 + gate.z1) / 2) < 3 ? 'Mang đèn lại gần Bóng Đứng Gác rồi đánh tan nó' : 'Bấm E để nhấc đèn trên bàn thờ';
  if (LAMP.r <= 0) return 'Đèn tắt rồi! Lại gần bấm E để châm';
  if (active.puzzle) return 'Dùng bóng tượng và bóng của bạn che kín ba ổ khoá';
  if (active.boss === 'keeper') {
    const all = [...foes.latest.values()].map(({ e }) => e).filter((e) => ENEMY_KINDS[e[1]] === 'keeper');
    if (all.some((e) => e[6] & EF.STUN)) return 'Hắn đang choáng, đánh ngay!';
    if (all.length > 1) return 'Mang đèn soi: kẻ nào đổ bóng mới là thật';
    return bossPhase === 3 ? 'Đặt đèn xuống làm mồi, đánh lúc hắn cúi nhặt' : 'Mang đèn lại sát hắn rồi đánh, nhớ né sóng chuông';
  }
  const kinds = new Set([...foes.latest.values()].map(({ e }) => ENEMY_KINDS[e[1]]));
  if (kinds.has('longarm')) return `Mang đèn lại gần cho tay Bóng Dài ngắn lại · còn ${foesLeft} quái`;
  if (kinds.has('blower')) return `Đứng chắn giữa Ma Thổi Đèn và đèn · còn ${foesLeft} quái`;
  if (kinds.has('moth')) return `Hạ Thiêu Thân Xương cho đèn sáng rộng trở lại · còn ${foesLeft} quái`;
  return foesLeft ? `Quái chỉ mất máu trong ánh đèn · còn ${foesLeft} quái` : null;
}
/** việc của từng đoạn Mộc Tinh đã làm được lần nào chưa (0: đã gõ tre ở Dắt Hồn Về): chưa thì còn dấu chỉ tại chỗ */
const learned = new Set<number>();
/** chỗ đứng để đốn cây này cho đổ trúng rễ cái: phía bên kia cây, nhìn từ rễ */
function behind(o: V2): V2 { const r = rootAt(yardOf(floor!)!), l = Math.hypot(o.x - r.x, o.z - r.z) || 1; return { x: o.x + ((o.x - r.x) / l) * 1.9, z: o.z + ((o.z - r.z) / l) * 1.9 }; }
/** Mộc Tinh: việc cần làm ngay, và những chỗ phải tới */
function treantGoal(r: FloorRoom): { text: string; at: V2[] } | null {
  const k = [...foes.latest.values()].find(({ e }) => ENEMY_KINDS[e[1]] === 'treant')?.e, side = stage?.treant?.side;
  if (!k) return null;
  if (k[6] & EF.HEART) return { text: 'Tim đang hở: dồn đòn vào thân cây!', at: [] };
  if (bossPhase === 1) {
    const trees = [...objs.values()].filter((o) => o.kind === 'tree' && o.room === r.id), up = trees.filter((o) => o.st === 0);
    if (trees.some((o) => o.st === 1)) return { text: 'Cây sắp đổ: tránh ra!', at: [] };
    if (![...foes.latest.values()].some(({ e }) => ENEMY_KINDS[e[1]] === 'root')) return { text: 'Đánh vào thân, chờ Rễ Cái trồi lên lại', at: [] };
    return up.length ? { text: 'Rễ Cái che tim: đứng sao cho cây nằm giữa bạn và rễ, rồi chém cho cây đổ đè lên rễ', at: learned.has(1) ? [] : up.map((o) => behind(o)) } : { text: 'Đánh vào thân, chờ cây mọc lại', at: [] };
  }
  if (bossPhase === 3) {
    const cat = [...foes.latest.values()].find(({ e }) => ENEMY_KINDS[e[1]] === 'tiger')?.e;
    if (cat) return { text: cat[6] & EF.UNDER ? 'Hồn cọp sắp vồ: chạy khỏi vòng báo' : 'Con cọp các ngươi tha đang lao tới giúp sức', at: [] };
    const y = yardOf(floor!)!, off = k[2] - y.x, side = Math.sign(off);
    if (Math.abs(off) <= aimTol(objs.get(floor!.bamboo!.treant!.brink)?.v ?? 0)) return { text: 'Mũi cọc đã thẳng tim: giữ nguyên, chờ con nước xô bãi vào', at: [] };
    return { text: 'Sang nửa sân có mũi tên lớn: bãi đất trôi theo, đưa mũi cọc thẳng vào tim', at: learned.has(3) ? [] : [0, 6].map((z) => ({ x: y.cx + side * 8.5, z: y.cz + y.f * z })) };
  }
  if (bossPhase !== 2) return null;
  const wall = side && floor!.bamboo!.walls.find((w) => w.room === r.id && (w.x - (r.x0 + r.x1) / 2) * side > 0);
  if (!wall) return { text: 'Đánh vào thân, chờ quả gỗ rung trên cành', at: [] };
  if (objs.get(wall.obj)!.st === 1) return { text: 'Tre đã mọc: tránh khỏi lối lăn, quả gỗ sẽ dội vào thân cây', at: [] };
  return { text: `Quả gỗ sắp lăn: ${couch.on ? 'bấm nút Gõ' : 'bấm E'} ở ống tre cho dãy ${ROW_NAME[wall.row]} mọc`, at: learned.has(2) ? [] : [...objs.values()].filter((o) => o.kind === 'stalk' && o.room === r.id) };
}
/** Hồ Tinh: việc cần làm ngay, và chỗ phải tới */
function foxGoal(): { text: string; at: V2[]; y?: number } | null {
  const k = [...foes.latest.values()].find(({ e }) => ENEMY_KINDS[e[1]] === 'fox')?.e, H = stage?.hall;
  if (!k || !H) return null;
  if (H.step && H.step < DEBT.done) return { text: H.step === DEBT.sing ? 'Nó đang hát, khói tím tràn tới' : H.step === DEBT.fang ? 'Nanh Cọp đang phá phép: sắp trở lại thành người' : 'Đang hoá gà: chạy ra khỏi vùng báo', at: [] };
  if (k[6] & EF.HEN) return { text: 'Nó co lại thành cáo nhỏ: dồn đòn!', at: [] };
  if (k[6] & EF.HEART) return { text: 'Nó đang choáng: dồn đòn!', at: [] };
  const taught = learned.has(bossPhase);
  if (bossPhase === 1) { const b = stage!.ball?.at(H.hall.room.id); return b ? { text: 'Đánh quả tú cầu cho lăn trúng nó', at: taught ? [] : [b] } : { text: 'Đánh nó, chờ nó ném quả tú cầu ra sân', at: [] }; }
  if (bossPhase === 2) return { text: H.mood === LITTER.stop || H.mood === LITTER.back ? 'Bóng giả đang níu kiệu: đánh hai đòn là tan' : H.mood === LITTER.go ? 'Kiệu đang đi: giữ sát nó tới bệ trước ngai' : 'Đứng cạnh kiệu để đưa kiệu tới bệ trước ngai', at: taught ? [] : [H.litter], y: 4.4 };
  const pots = H.hall.pots.map((id) => objs.get(id)!), ready = pots.filter((o) => o.st === 0 && Math.hypot(o.x - k[2], o.z - k[3]) < SMOKE.r + 0.6);
  return { text: ready.length ? 'Nó đứng cạnh lư hương: đánh lư cho khói trùm lên nó' : 'Đánh nó, chờ nó nhảy tới cạnh lư hương còn cháy', at: taught ? [] : ready };
}
function goalText(): string | null {
  if (LAMP.on) return lampGoal();
  // phòng đầu dạy bằng một con lính đứng đúng tầm cây đổ
  if (floor!.fell?.dummy && here === 0 && !active && foesLeft && [...objs.values()].some((o) => o.kind === 'tree' && o.room === 0 && o.st === 0)) return 'Đốn cây cho đổ trúng nó';
  const r = active, B = floor!.ball;
  if (floor!.kieu && (!r || !r.puzzle)) return kieuGoal();
  if (B && !r && here === B.rooms[0] && objs.get(B.gate)?.st === 1) return 'Đánh quả cầu lăn qua hàng lính, vào hố có vòng vàng';
  const D = floor!.smoke;
  if (D && !r && here === D.rooms[0] && objs.get(D.gate)!.st === 1) return 'Đánh vào lư hương cho khói biến lính thành gà';
  // bè chờ: lời nhắc nổi tắt rồi thì dòng này vẫn nói phải làm gì
  if (!r && floor?.raft?.rooms.includes(here) && floor.rooms[here].doors.every((d) => !objs.get(d)!.st) && leftBehind(floor, objs.values(), here)) return 'Còn rương chưa mở · muốn bỏ lại thì bước xuống rồi lên bè lần nữa';
  // phòng dạy chưa tính là trận: nhắc tới lúc tên lính mẫu đã chết
  if (!r) return floor?.bamboo?.dummy && here === floor.bamboo.dummy.room && foesLeft ? `Lính đang đứng trên luống tre: ${couch.on ? 'lại gần ống tre rồi bấm nút Gõ' : 'bấm E ở ống tre'} để kẹp nó` : null;
  if (vote && !vote.fate) return `Cứu hay giết Ông Ba Mươi? Còn ${Math.max(0, Math.ceil(vote.ends - net.time))} giây`;
  const z = r.puzzle;
  if (z?.kind === 'ford') return `Đốn cây gác lên khấc đá làm cầu: ${z.links.filter((l) => objs.get(l.notch)!.st === 1).length}/${z.links.length}`;
  if (z?.kind === 'guide') { const on = z.souls.filter((i) => objs.get(i)!.st !== 2); const row = [...objs.values()].find((o) => o.kind === 'stalk' && o.room === r.id)?.v ?? 0; return `Đưa hồn lạc bay về miếu: ${couch.on ? 'bấm nút Gõ' : 'bấm E'} ở ống tre ${ROW_NAME[row]} để đổi hàng rào chắn lối · ${on.filter((i) => objs.get(i)!.st === 3).length}/${on.length}`; }
  if (z?.kind === 'burrow') return pred.m.hen || [...mates.latest.values()].some((q) => q.st & PF.HEN) ? 'Đang là gà, chui lọt lỗ: chạy qua rồi giẫm phiến đá' : 'Đánh lư hương, đứng trong khói cho hoá gà rồi chui lỗ';
  if (z?.kind === 'putt') return `Đánh quả cầu dội tường cho vào từng hố: ${z.goals.filter((i) => objs.get(i)!.st === 1).length}/${z.goals.length}`;
  if (z?.kind === 'turntable') return z.turns.every((q) => linkOf(q, objs.get(q.obj)!.v) === 'right') ? 'Đường đã liền: đi cạnh kiệu để đưa kiệu qua' : `Đánh mâm đá cho xoay, nối vệt sáng liền tới cửa: ${z.turns.filter((q) => linkOf(q, objs.get(q.obj)!.v) === 'right').length}/${z.turns.length}`;
  if (z?.kind === 'plates') return `Đè đủ ${z.plates.length} phiến đá: ${z.plates.filter((i) => objs.get(i)!.st === 1).length}/${z.plates.length}`;
  if (z?.kind === 'mirrors') return objs.get(z.src)!.st ? 'Xoay gương đưa tia sáng tới pha lê' : 'Cần một người đứng trên phiến đá để bật tia';
  if (z?.kind === 'seer') return room!.players.length > 1 ? 'Một người đứng ở bàn thờ soi đường, người kia đi tới cần gạt' : 'Nhớ đường an toàn lúc nó sáng lên, rồi đi tới cần gạt';
  if (z?.kind === 'veil') return 'Đeo khăn để thấy cầu, rồi băng qua vực tới cần gạt';
  if (z?.kind === 'realms') return `${room!.players.length > 1 ? 'Đè phiến đá mở song cho cõi kia' : 'Đè phiến đá mở song cõi kia, chạm gương để qua'}, gạt cả hai cần: ${z.ends.filter((i) => objs.get(i)!.st === 1).length}/2`;
  if (z?.kind === 'lure') return `Gây tiếng động dụ Mõ Canh giẫm lên phiến sáng: ${z.plates.filter((i) => objs.get(i)!.st === 2).length}/${z.plates.length}`;
  if (r.sleep) {
    if (!r.sleep.groups.some((g) => g.kinds.includes('general'))) return 'Lấy chìa khoá trên giá, tránh tầm mắt Mõ Canh';
    // chìa: 0 còn ở thắt lưng, 1 đã rơi, 3 tướng đã dậy
    const st = [...objs.values()].find((o) => o.kind === 'key' && o.room === r.id)?.st;
    return st === 3 ? 'Hạ Tướng Ngủ để lấy chìa khoá' : st === 1 ? 'Nhặt chìa khoá' : 'Lấy chìa khoá: giữ E cạnh Tướng Ngủ, đừng gây ồn';
  }
  if (z?.kind === 'fork') return stage?.raft?.leg ? raftGoal(stage.raft.leg) : null;
  if (z?.kind === 'sluice') return `Thả thùng xuống rãnh, xoay van đưa thùng tới phiến đá: ${z.plates.filter((i) => objs.get(i)!.st === 1).length}/2`;
  if (r.boss === 'treant') return treantGoal(r)?.text ?? null;
  if (r.boss === 'fox') return foxGoal()?.text ?? null;
  if (r.boss === 'turtle') return tides.get(r.id)?.st === 'flood' ? 'Dụ Cụ Rùa húc vào cột hoặc cửa cống rồi đánh sau lưng' : 'Vòng ra sau lưng Cụ Rùa mà đánh';
  if (r.boss) return null;
  if (stage?.raft?.leg) return raftGoal(stage.raft.leg);
  if (foesLeft && floor?.bamboo?.rooms.some((b) => b.room === r.id)) return `Gõ ống tre lúc quái đứng trên luống để kẹp chúng · còn ${foesLeft}`;
  if (foesLeft && B?.rooms.includes(r.id)) return `Đánh cầu lăn đè quái, đưa cầu vào hố vòng vàng · còn ${foesLeft}`;
  const pylon = floor?.objs.find((o) => o.kind === 'pylon' && o.room === r.id);
  if (pylon && objs.get(pylon.id)!.st === 1) return 'Đánh vào Trụ Sấm để giật quái đang ướt';
  if (pylon && foesLeft) return `Dụ quái xuống rãnh chờ nước lên · còn ${foesLeft}`;
  return foesLeft ? `Còn ${foesLeft} quái` : null;
}
/** Việc của kiệu ngay lúc này; chỗ không còn việc gì thì để trống. */
function kieuGoal(): string | null {
  const k = stage?.kieu, K = floor!.kieu!, left = foesLeft ? ` · còn ${foesLeft} quái` : '';
  if (!k) return null;
  if (!active) {
    // ở trại kiệu không chờ ai đứng cạnh: nói ra, vì phòng đầu vừa dạy ngược lại
    if (floor!.rooms[here]?.kind === 'camp' && k.track.room === here) return 'Nghỉ chân, mở rương · cả nhóm đi tiếp thì kiệu tự theo';
    if (here !== K.rooms[0] || objs.get(K.start.gate)!.st !== 1) return null;
    return k.mood === 'stop' ? 'Còn lính trong vòng sáng thì kiệu không đi được: hạ nó đi' : 'Đứng trong vòng sáng cạnh kiệu cho nó đi tới cổng';
  }
  const held = k.mood === 'stop' || k.mood === 'back' ? gripSay(k.mood) : null;
  if (held) return `${held}${left}`;
  if (k.fork !== null) return `Đánh cọc tiêu đổi đường · đang chọn ${k.fork ? 'đường vòng có rương' : 'đường tắt nhiều quái'}`;
  if (k.gate !== null) return `Giữ quái tránh xa kiệu, chờ cửa hang mở: ${Math.round(k.gate * 100)}%${left}`;
  return k.mood !== 'go' ? `Lại gần kiệu để nó đi tiếp${left}` : `Đi trong ánh đèn kiệu để đỡ đau và hồi máu${left}`;
}
/** đèn giả ở ngã hai đã lên màn hình chưa: chưa thấy mà đã nhắc thì người chơi đi tìm mãi không ra */ let lampSeen = false;
function raftGoal(l: NonNullable<NonNullable<Stage['raft']>['leg']>): string {
  if (l.docking) return 'Bè đang cập bến';
  lampSeen = l.fork === 1 && (lampSeen || l.lamps.some((p) => screen(p.x, 1.4, p.z)?.in));
  if (l.fork !== null) return ['Đứng lên ván sát mạn để lái bè · theo đàn hạc', lampSeen ? 'Đèn có mắt là đèn giả · theo đàn hạc' : 'Theo đàn hạc tới cửa kế tiếp', 'Xem dấu trên hai mạn bè: mỗi bên gạch bỏ một cửa sai'][l.fork] ?? 'Bè đang cập bến';
  return foesLeft ? `Lái bè né đá ngầm, lùa quái đâm vào đá · còn ${foesLeft} quái` : 'Bè đang trôi, quái sắp nhảy lên';
}
function goneList(s: SnapPlayer): TrickView['gone'] {
  const out: TrickView['gone'] = [];
  for (const q of mates.latest.values()) if (q.id !== me && (q.ho || (q.re ?? 0) !== (s.re ?? 0))) out.push({ id: q.id, name: nameOf(q.id), cls: q.cls, ho: q.ho ?? '', re: q.re ?? 0 });
  return out;
}
function gateList(): TrickView['gates'] {
  if (!mind.left) return [];
  return (floor!.pockets.cell?.gates ?? []).flatMap((id) => { const o = objs.get(id), p = o && screen(o.x, 2.6, o.z); return o && p ? [{ obj: id, cue: o.v, st: o.st, x: p.x, y: p.y }] : []; });
}
/** Dắt Hồn Về: miếu, hồn và ống tre gần nhất nằm đâu. Sân rộng hơn khung hình nên lúc bước vào không thấy món nào. `by`: chỗ đứng của mình hay của cả nhóm */
function guideSigns(by: V2): Sign[] {
  const z = active?.puzzle;
  if (z?.kind !== 'guide') return [];
  const list: { o: ObjDef; h: number; name: string }[] = [{ o: objs.get(z.shrine)!, h: 4.2, name: 'Miếu' }];
  for (const i of z.souls) { const o = objs.get(i)!; if (o.st < 2) list.push({ o, h: 2.2, name: 'Hồn lạc' }); }
  // gõ được một lần rồi thì biết ống tre là món nào
  if (!learned.has(0)) {
    const near = [...objs.values()].filter((o) => o.kind === 'stalk' && o.room === active!.id).sort((a, b) => Math.hypot(a.x - by.x, a.z - by.z) - Math.hypot(b.x - by.x, b.z - by.z))[0];
    if (near) list.push({ o: near, h: 2.8, name: 'Ống tre' });
  }
  return signsOf(list);
}
/** Quả cầu và hố hội gần nó nhất: chỉ khi nằm ngoài khung mới có mũi tên, trong khung thì nhìn thấy rồi. */
function ballSigns(by: V2): Sign[] {
  const room = active?.id ?? here, b = stage?.ball?.at(room);
  // ngoài trận thì chỉ phòng dạy còn việc với quả cầu
  if (!b || (room !== active?.id && objs.get(floor!.ball!.gate)?.st !== 1)) return [];
  const list: { o: V2; h: number; name: string }[] = [{ o: b, h: 1, name: 'Quả cầu' }], far = (o: V2) => Math.hypot(o.x - b.x, o.z - b.z) + Math.hypot(o.x - by.x, o.z - by.z) * 0.01;
  const hole = [...objs.values()].filter((o) => o.kind === 'goal' && o.room === room && o.v === 0 && o.st !== 1).sort((p, q) => far(p) - far(q))[0];
  if (hole) list.push({ o: hole, h: 1, name: 'Hố hội' });
  // `signsOf` chừa mép rộng cho HUD; ở đây còn thấy món đồ trên màn hình thì thôi, khỏi dán nhãn lên chính nó
  const out = signsOf(list.filter(({ o, h }) => { const p = screen(o.x, h, o.z); return p && !(p.x > innerWidth * 0.03 && p.x < innerWidth * 0.97 && p.y > innerHeight * 0.05 && p.y < innerHeight * 0.86); }));
  // hai món cùng một phía thì nhãn chồng lên nhau: xếp cái sau lên trên
  if (out.length > 1 && Math.abs(out[0].x - out[1].x) < 170 && Math.abs(out[0].y - out[1].y) < 40) out[1].y = out[0].y - 44;
  return out;
}
/** Ai đang bị hát vào: chỉ con áo trắng, để biết đánh vào đâu. */
function denSigns(): Sign[] {
  const q = stage?.den?.singing, o = q && at(q.id, true);
  return o ? signsOf([{ o, h: 2.4, name: q.who === me ? 'Đánh để ngắt tiếng hát!' : `Đang hát vào ${nameOf(q.who)}` }]) : [];
}
/** Kiệu nằm ngoài khung thì có mũi tên chỉ về nó; ở câu đố thì chỉ thêm mâm đang sai. */
function kieuSigns(): Sign[] {
  const k = stage?.kieu;
  if (!k || (!active && here !== floor!.kieu!.rooms[0])) return [];
  const p = screen(k.at.x, 1.6, k.at.z);
  return p && p.x > innerWidth * 0.04 && p.x < innerWidth * 0.96 && p.y > innerHeight * 0.05 && p.y < innerHeight * 0.86 ? [] : signsOf([{ o: k.at, h: 1.6, name: k.mood === 'go' ? 'Kiệu' : k.mood === 'wait' ? 'Kiệu đang chờ' : 'Kiệu đang bị giữ' }]);
}
function signsOf(list: readonly { o: V2; h: number; name: string }[]): Sign[] {
  const w = innerWidth, h = innerHeight, side = w * 0.07, top = h * 0.17, low = h * 0.24;
  return list.flatMap(({ o, h: up, name }): Sign[] => {
    const p = screen(o.x, up, o.z);
    if (!p) return [];
    if (p.x > side && p.x < w - side && p.y > top && p.y < h - low) return [{ x: p.x, y: p.y, a: null, name }];
    const cx = w / 2, cy = (top + h - low) / 2, dx = p.x - cx, dy = p.y - cy, k = Math.min((w / 2 - side) / Math.abs(dx || 1), ((h - low - top) / 2) / Math.abs(dy || 1));
    // mũi tên nhắm vào chính món đồ: món nằm trong khung mà sát mép thì vẫn chỉ đúng nó
    const x = cx + dx * k, y = cy + dy * k, at = screen(o.x, 0.8, o.z) ?? p;
    return [{ x, y, a: Math.atan2(at.y - y, at.x - x), name }];
  });
}
/** hai ô chọn số phận con cọp; use = món đang đứng gần */
function fateView(use: ObjDef | null): FateView | null {
  if (!vote || vote.fate) return null;
  const n = (f: Fate) => vote!.votes.filter(([, v]) => v === f).length, held = (k: 'bone' | 'blade') => { for (const o of objs.values()) if (o.kind === k) return o.v / 100; return 0; };
  return { near: use?.kind === 'bone' ? 'saved' : use?.kind === 'blade' ? 'slain' : null, hold: { saved: held('bone'), slain: held('blade') }, votes: { saved: n('saved'), slain: n('slain') } };
}
/** thêm nhãn quái vào tagList, trả thanh máu boss */
function foeTags(): HudState['boss'] {
  let boss: HudState['boss'] = null;
  for (const { e } of foes.latest.values()) {
    const kind = ENEMY_KINDS[e[1]];
    // đoạn của Kẻ Dắt Hồn và Mộc Tinh suy từ máu: nạp lại trang giữa trận thì không còn sự kiện chuyển đoạn
    const marks = kind === 'keeper' ? LANTERN.keeper.phases : kind === 'treant' ? TREANT.phases : kind === 'fox' ? FOX.phases : null;
    if (marks) bossPhase = 1 + marks.filter((m) => e[5] / 1000 <= m).length;
    // luật giữ cọp đã quỵ ở 1 máu: máy vừa vào lại không có tin bỏ phiếu thì nhận ra bằng số máu
    if (kind === 'tiger') { if (vote || e[5] <= 1 || e[6] & EF.IMMUNE) continue; bossPhase = 1 + TIGER.phases.filter((m) => e[5] / 1000 <= m).length; }
    if (ENEMIES[kind].boss) { boss = { kind, name: ENEMIES[kind].name, hp: e[5] / 1000, stagger: e[8] / 100, phase: bossPhase, immune: !!(e[6] & EF.IMMUNE) && ((boss as HudState['boss'])?.immune ?? true) }; if (e[6] & EF.STUN) boss.stagger = 1; continue; }
    const h = actors.head(e[0], true, v2), sc = h && screen(h.x, h.y + 0.25, h.z);
    const elite = !!ENEMIES[kind].elite, quiet = couch.on && !elite && performance.now() - (struck.get(e[0]) ?? -1e9) > 2000;
    // trạng thái phản ứng vẫn phải thấy dù thanh máu đã ẩn
    if (sc?.in && !(quiet && !e[6])) tagList.push({ id: e[0], foe: true, x: sc.x, y: sc.y, hp: e[5] / 1000, st: e[6], elite, bare: quiet });
  }
  return boss;
}
const soulsMax = () => soulsOf(floor!.ch, room?.settings.level ?? 1);
function hud(s: SnapPlayer): void {
  const now = net.time, p = pred.view, down = !!(s.st & (PF.DOWN | PF.GHOST | PF.STUCK | PF.SHADE)), c = CLASSES[s.cls];
  for (const k of skills) { const d = c.skills[k.slot]; k.name = d.name; k.total = Math.max(0.01, d.cd); k.left = Math.max(0, coolsAt(k.slot) - now); k.held = !!(k.slot === 'a' ? ctl.lmb : k.slot === 'b' ? ctl.rmb : false); }
  const use = down ? null : findUse(s, p, mates.latest.values(), objs.values(), nameOf);
  near = use?.obj ?? null;
  // lúc chọn số phận con cọp thì hai ô đã nói đủ, không hiện thêm lời đè lên nó
  const fate = fateView(near), prompt: HudState['prompt'] = fate?.near ? null : use && { key: 'E', text: use.wait ? `${use.text}, chờ ${Math.max(1, Math.ceil(use.wait.left))} giây` : use.text, hold: use.wait ? 1 - use.wait.left / use.wait.total : use.hold };
  stage!.highlight(near?.id ?? null);
  tagList = []; mateList = [];
  for (const q of mates.latest.values()) {
    if (q.id === me) continue;
    // người bị giữ hoặc ở cõi khác: vẫn có trong danh sách nhóm, không gắn nhãn trên đầu
    const away = !!q.ho || (q.re ?? 0) !== (s.re ?? 0);
    const h = away ? null : actors.head(q.id, false, v2), sc = h && screen(h.x, h.y + 0.3, h.z), col = CLASSES[q.cls].color;
    if (sc?.in) tagList.push({ id: q.id, foe: false, x: sc.x, y: sc.y, name: nameOf(q.id), hp: q.hp / q.mhp, sh: q.sh / q.mhp, st: q.st, elite: false, color: col });
    let off: HudMate['off'] = null;
    if (sc && !sc.in) { const dx = sc.x - innerWidth / 2, dy = sc.y - innerHeight / 2, k = Math.min((innerWidth / 2 - 48) / Math.abs(dx || 1), (innerHeight / 2 - 90) / Math.abs(dy || 1)); off = { x: innerWidth / 2 + dx * k, y: innerHeight / 2 + dy * k, a: Math.atan2(dx, -dy) }; }
    mateList.push({ id: q.id, name: nameOf(q.id), cls: q.cls, hp: q.hp, mhp: q.mhp, sh: q.sh, st: q.st, down: q.down ?? 0, up: q.up ?? 0, ping: info(q.id)?.ping ?? 0, off });
  }
  ui.tricks({ what: trick, mind, st: s.st, now, gone: goneList(s), gates: gateList() });
  const boss = foeTags();
  ui.tags(tagList);
  const r = floor!.rooms.find((q) => q.id === here);
  ui.hud({
    floor: floor!.n, floors: lastFloor(floor!.ch), room: r?.name ?? floor!.name, souls: room?.souls ?? 0, soulsMax: soulsMax(),
    me: { cls: s.cls, hp: s.hp, mhp: s.mhp, sh: s.sh, st: s.st, guard: self!.guard / 100, el: s.el ?? null, dash: 1 - pred.m.dashCd / MOVE.dashCd, carry: s.carry ?? null, hen: pred.m.hen ?? 0, boons: self!.boons, down: s.down ?? 0, up: s.up ?? 0, help: helpFor(me, mates.latest.values()) },
    skills, mates: mateList, boss, prompt, fate, signs: [...guideSigns(p), ...ballSigns(p), ...kieuSigns(), ...denSigns()], goal: goalText(), ping: net.ping, fps,
  });
}

// ───────── Vòng lặp ─────────
let sleepFeed: SnapEnemy[] = [];
const NO_FOES: SnapEnemy[] = [];
/** đèn rước server báo: [x, z, bán kính] */
let lampTo: [number, number, number] | null = null, drumAt = 0;
/** Đèn vẽ bám số của server cho mượt; mình khiêng thì bám thân mình đang đoán. Trống đám rước xa dần khi rời đèn. */
function lampFrame(dt: number, s: SnapPlayer | null): void {
  if (!LAMP.on) return;
  LAMP.bodies.length = 0;
  for (const q of view) if (q.carry !== 'lantern' && !q.ho && !(q.st & (PF.DOWN | PF.GHOST))) LAMP.bodies.push(q);
  if (!lampTo) return;
  const mineLamp = s?.carry === 'lantern' && !couch.on, [x, z, r] = lampTo, k = damp(14, dt);
  if (mineLamp) { LAMP.x = pred.view.x; LAMP.z = pred.view.z; }
  else if (Math.hypot(x - LAMP.x, z - LAMP.z) > 4) { LAMP.x = x; LAMP.z = z; }
  else { LAMP.x += (x - LAMP.x) * k; LAMP.z += (z - LAMP.z) * k; }
  if ((r > 0) !== (LAMP.r > 0.05)) audio.play(r > 0 ? 'castFire' : 'spring', LAMP, { vol: 0.7, rate: r > 0 ? 0.8 : 1.6 });
  // tắt phụt, sáng lại thì loang ra
  LAMP.r = r > 0 ? LAMP.r + (r - LAMP.r) * damp(9, dt) : 0;
  if (net.time >= drumAt) {
    drumAt = net.time + 1.5;
    const d = s ? Math.hypot(pred.view.x - LAMP.x, pred.view.z - LAMP.z) : 0;
    audio.play('drum', null, { vol: Math.max(0.12, 0.7 - d / 30) });
  }
}
/** phần tâm nhìn đang lệch về phía kiệu */ const lean2: V2 = { x: 0, z: 0 };
const cam: V2 = { x: 0, z: 0 }, view: ViewPlayer[] = [], foeView: SnapEnemy[] = [], a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
function sync(s: SnapPlayer | null): void {
  view.length = foeView.length = 0;
  // ở câu đố hai cõi, đồng đội bên kia hiện thành bóng mờ ở chỗ tương ứng bên này
  const z = active?.puzzle ?? floor!.rooms.find((r) => r.puzzle?.kind === 'realms' && (r.id === here || r.puzzle.twin === here))?.puzzle, realm = s?.re ?? 0;
  for (const id of mates.latest.keys()) {
    if (s && id === me) { const p = pred.view; view.push({ ...s, st: isHen(pred.m) ? s.st | PF.HEN : s.st & ~PF.HEN, x: p.x, z: p.z, yaw: pred.m.yaw }); } else {
      const q = mates.at(id, net.view), l = mates.latest.get(id)!, other = (l.re ?? 0) !== realm;
      if (!q || (other && z?.kind !== 'realms')) continue;
      const k = other && z?.kind === 'realms' ? (realm ? 1 : -1) : 0;
      view.push({ ...l, x: q.x + (k && z?.kind === 'realms' ? k * z.dx : 0), z: q.z + (k && z?.kind === 'realms' ? k * z.dz : 0), yaw: q.yaw, dim: k !== 0 });
    }
  }
  for (const f of foes.latest.values()) { const q = foes.at(f.id, net.view)!, e = f.e; foeView.push([e[0], e[1], q.x, q.z, q.yaw, e[5], e[6], e[7], e[8]]); }
  const pets: Parameters<typeof actors.pets>[0][number][] = [];
  for (const b of beasts.latest.values()) { const q = beasts.at(b.id, net.view)!; pets.push({ id: b.id, kind: b.e[1] ? 'lion' : 'wolf', x: q.x, z: q.z, yaw: q.yaw, bite: !!b.e[5] }); }
  for (const [id, was] of pigCrates) {
    const o = objs.get(id);
    if (!o) continue;
    const dx = o.x - was.x, dz = o.z - was.z;
    if (dx * dx + dz * dz > 1e-4) was.yaw = Math.atan2(dx, dz);
    was.x = o.x; was.z = o.z;
    // mã âm để không trùng quái
    pets.push({ id: -id, kind: 'pig', x: o.x, z: o.z, yaw: was.yaw, bite: false, size: 1.3 });
  }
  stage?.ball?.cast(ctx.now(), view.length ? { x: view.reduce((a, q) => a + q.x, 0) / view.length, z: view.reduce((a, q) => a + q.z, 0) / view.length } : cam, foeView, actors);
  actors.pets(pets); actors.players(view, me); actors.foes(foeView);
  sleepFeed = foeView;
  if (stage?.raft) raftCrew(stage.raft);
}
/** ai đang đứng trên bè, để ván lái sáng; chỉ Kẻ Chống Sào mới giành lái nên chỉ nó làm ván đỏ */
const crew = { people: [] as V2[], foes: [] as V2[], calm: false };
function raftCrew(r: NonNullable<Stage['raft']>): void {
  crew.people.length = crew.foes.length = 0; crew.calm = ui.prefs.calm || lessMotion.matches;
  for (const q of view) if (!(q.st & (PF.DOWN | PF.GHOST | PF.AWAY)) && !q.ho) crew.people.push(q);
  for (const e of foeView) if (ENEMY_KINDS[e[1]] === 'poler' && !(e[6] & (EF.SPAWN | EF.STUN | EF.FROZEN | EF.GROGGY))) crew.foes.push({ x: e[2], z: e[3] });
  r.crew = crew; r.view = net.view - INTERP; actors.deck = r.leg?.x ?? null; actors.bank = r.shift;
}
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
function ties(): void {
  for (const q of view) {
    if (!q.tie) continue;
    actors.hand(q.id, a3);
    if (q.tie > 0) { if (!actors.head(q.tie, false, b3)) continue; b3.y -= 0.7; } else { const o = objs.get(-q.tie); if (!o) continue; b3.set(o.x, 1.2, o.z); }
    fx.tether(q.id, a3, b3);
  }
  for (const o of objs.values()) if ((o.kind === 'crate' || o.kind === 'oil' || o.kind === 'barrel' || o.kind === 'lantern' || o.kind === 'idol') && o.st === 1 && stage!.held(o.id)) { const yaw = actors.hold(o.v, o.kind, a3); if (yaw !== null) stage!.carry(o.id, a3, yaw); }
}
/** Vòng ngắm cho chiêu đặt vùng đang giữ phím hoặc sắp dùng. */
function aimRing(s: SnapPlayer): void {
  const c = CLASSES[s.cls].skills, k = ctl.down.has('KeyR') ? c.r : c.q, sh = k.shape;
  // Heracles đang nâng quái: vòng chỗ rơi
  if (actors.holding(s.id) && c.b.shape?.k === 'circle') return fx.aim({ x: aim.x, z: aim.z, r: c.b.shape.r, ok: true });
  // chiêu lao người (Húc khiên) theo hướng mặt, không cần đường ngắm
  if (s.st & (PF.DOWN | PF.GHOST) || isHen(pred.m) || s.carry || !k.range || k.lunge || (sh?.k !== 'circle' && sh?.k !== 'line')) return fx.aim(null);
  const p = pred.view, ok = ready(k === c.r ? 'r' : 'q');
  if (sh.k === 'line') {
    const yaw = Math.atan2(aim.x - p.x, aim.z - p.z), l = world ? world.ray(p.x, p.z, Math.sin(yaw), Math.cos(yaw), k.range) : k.range;
    return fx.aim({ x: p.x, z: p.z, r: 0, ok, line: { yaw, l, w: sh.w } });
  }
  const d = Math.hypot(aim.x - p.x, aim.z - p.z), f = d > k.range ? k.range / d : 1;
  fx.aim({ x: p.x + (aim.x - p.x) * f, z: p.z + (aim.z - p.z) * f, r: sh.r, ok });
}
/** Kiệu trong trận tính như một người nữa của nhóm để camera luôn giữ nó trong khung; xa quá thì thôi, đã có mũi tên. */
function kieuAnchor(list: readonly V2[]): { id: number; x: number; z: number } | null {
  const k = stage?.kieu;
  if (!k || !list.length || (!active && here !== floor!.kieu!.rooms[0])) return null;
  return list.some((q) => Math.hypot(q.x - k.at.x, q.z - k.at.z) < 20) ? { id: -1, x: k.at.x, z: k.at.z } : null;
}
/** một khung trong tầng khi chơi chung: camera ôm nhóm, ai cũng có vòng, nhãn tên */
/** bảng tên đứng sát nhau thì xếp chồng lên, không đè */
function stack(list: Tag[]): void {
  const w = Math.max(110, innerWidth * 0.07), h = Math.max(36, innerHeight * 0.036);
  list.sort((a, b) => b.y - a.y);
  for (let i = 1; i < list.length; i++) for (let k = 0; k < i; k++) if (Math.abs(list[i].x - list[k].x) < w && Math.abs(list[i].y - list[k].y) < h) { list[i].y = list[k].y - h; k = -1; }
}
/** ai ra ngoài khung quá nửa giây thì có mũi tên ở mép màn chỉ về phía họ */
const outFor = new Map<number, number>();
function offscreen(list: readonly { id: number; x: number; z: number }[], dt: number) {
  const w = innerWidth, h = innerHeight, m = 60;
  return list.flatMap((q) => {
    const p = v2.set(q.x, 1, q.z).project(gfx.camera), out = Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1;
    const t = out ? (outFor.get(q.id) ?? 0) + dt : 0;
    outFor.set(q.id, t);
    if (t < 0.5) return [];
    const x = (p.x * 0.5 + 0.5) * w, y = (0.5 - p.y * 0.5) * h;
    return [{ x: Math.min(w - m, Math.max(m, x)), y: Math.min(h - m, Math.max(m, y)), angle: Math.atan2(y - h / 2, x - w / 2), color: couch.colorOf(q.id) ?? '#ffffff', name: nameOf(q.id) }];
  });
}
/** cỡ nhìn trước trận Mộc Tinh, trả lại khi xong (góc thì `raftCam` giữ); until: đã thắng, còn nhìn cây đổ tới giờ này (performance.now) */
let bossCam: { dist: number; until: number } | null = null;
/** Trận Mộc Tinh: giữ góc nhìn ở phía trước mặt nó. Trả sân của trùm khi camera đang phải lệch về nó. */
function bossView(): Yard | null {
  const y = floor?.bamboo?.treant ? yardOf(floor) : null, on = !!y && (active === y.room || (!!bossCam && performance.now() < bossCam.until));
  if (on && !bossCam) { raftCam.hold(rig); bossCam = { dist: rig.distTo, until: 0 }; rig.distTo = TREANT_CAM.dist; }
  if (!on && bossCam) { if (bossCam.until) raftCam.release(rig); else raftCam.reset(rig); rig.distTo = bossCam.dist; bossCam = null; }
  if (!on) return null;
  rig.yawTo = facing(y!, rig.yawTo);
  return y;
}
/** mép dưới thấp nhất của thanh máu trùm và dòng việc trong trận này (phần của màn hình), đo thưa vì câu dài thì xuống dòng */
let hudLow = 0, hudAt = 0;
function soloLens(): Lens {
  const now = performance.now();
  if (now > hudAt) { hudAt = now + 300; hudLow = Math.max(hudLow, document.querySelector('.dg .hud-top')!.getBoundingClientRect().bottom / innerHeight); }
  return { aspect: innerWidth / innerHeight, top: 0.97 - 2 * hudLow, low: -0.86 };
}
/** mép dưới của hai ô chọn trên màn hình lớn (phần của màn hình) */
const fateLow = () => (vote && !vote.fate ? document.querySelector('.dg .ctop')!.getBoundingClientRect().bottom / innerHeight : 0);
/** lúc chọn số phận con cọp: nó, hai món hai bên và người đứng gần phải nằm gọn dưới hai ô chữ */
function fateShot(at: V2, dist: number, l: Lens, people: readonly V2[]): { x: number; z: number; dist: number } | null {
  const cat = vote && !vote.fate ? [...foes.latest.values()].find(({ e }) => ENEMY_KINDS[e[1]] === 'tiger')?.e : undefined;
  if (!cat) return null;
  const c = { x: cat[2], z: cat[3] }, keep = (p: V2, h: number): Keep[] => [{ x: p.x, z: p.z, h: 0, top: l.top, low: l.low, side: 0.9 }, { x: p.x, z: p.z, h, top: l.top, low: -1, side: 0.9 }];
  const ends = [-2.4, 2.4].map((d) => ({ x: c.x + Math.sin(cat[4]) * d, z: c.z + Math.cos(cat[4]) * d })), picks = [...objs.values()].filter((o) => o.kind === 'bone' || o.kind === 'blade');
  return shot(at, dist, rig.yawTo, l.aspect, [...ends, ...picks].flatMap((p) => keep(p, 1.6)).concat(people.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < 9).flatMap((p) => keep(p, 2.2))));
}
/** Cảnh cuối tầng Hội Cầu Đêm: lùi máy cho thấy cả cảnh lẫn người, tối đa `SCENE.hold` giây; không khoá chân ai. Xong nhịp chính thì bấm phím là trả máy. */
let skipped = false, songAt = 0, fateNow: Fate | undefined, savers: string[] = [];
const fairOn = (): boolean => { const s = stage?.ball?.scene; return !!s && !skipped && net.time - s.t < Math.min(SCENE.hold, s.dur + 0.5); };
/** bấm E liên tục ở cổng thì bốn giây mới nhắc lại một lần */ let barSaidAt = 0;
/** cổng còn chờ nhịp chính của cảnh bao lâu, cùng một hàm với server; null = mở */
function debtWait(): { left: number; total: number } | null {
  const total = floor?.ball ? beatTime(floor.ball.scene, fateNow) : 0, s = stage?.ball?.scene, left = s ? s.t + total - net.time : total;
  return total && left > 0 ? { left, total } : null;
}
function fairShot(at: V2, dist: number, l: Lens, people: readonly V2[]): { x: number; z: number; dist: number } | null {
  if (!fairOn()) return null;
  const S = floor!.ball!.scene, stall = floor!.ball!.decor.find((d) => d.m === 'tea_stall');
  const spots: V2[] = fateNow === 'saved' ? [...S.path.slice(0, 3), S.kieu] : fateNow === 'slain' ? S.path.slice(0, 2) : stall ? [stall, S.kieu] : [S.kieu];
  return shot(at, dist, rig.yawTo, l.aspect, [...spots.map((p) => ({ ...p, h: 2.4 })), ...people.filter((p) => Math.hypot(p.x - S.kieu.x, p.z - S.kieu.z) < 18).map((p) => ({ ...p, h: 2 }))].map((p) => ({ x: p.x, z: p.z, h: p.h, top: l.top, low: l.low, side: 0.9 })));
}
/** trận Hồ Tinh: cỡ nhìn trước khi vào điện, và còn giữ khung tới giờ nào sau khi hạ xong */
let foxDist = 0, foxUntil = 0;
function foxShot(at: V2, dist: number, l: Lens, people: readonly V2[]): { x: number; z: number; dist: number } | null {
  const H = stage?.hall, on = !!H && (active?.boss === 'fox' || performance.now() < foxUntil);
  if (on && !foxDist) { foxDist = rig.distTo; rig.distTo = Math.max(rig.distTo, HALL_CAM.dist); }
  if (!on) { if (foxDist) { rig.distTo = foxDist; foxDist = 0; } return null; }
  const see = (kind: EnemyKind): V2 | null => { const e = [...foes.latest.values()].find((q) => ENEMY_KINDS[q.e[1]] === kind)?.e; return e ? foes.at(e[0], net.view) ?? { x: e[2], z: e[3] } : null; };
  const king = see('fox'), cat = see('tiger'), ball = bossPhase === 1 ? stage!.ball?.at(H!.hall.room.id) : null, near = people.filter((p) => Math.hypot(p.x - H!.hall.cx, p.z - H!.hall.cz) < 24);
  // khoảnh khắc rèm bung: kiệu phải nằm trong khung từ lúc nó gầm gừ
  const work: V2[] = [...(ball ? [ball] : []), ...(H!.step || bossPhase === 2 ? [H!.litter] : []), // cáo nhỏ chạy rất nhanh: nhìn sẵn ra cửa sau từ lúc nó còn co rúm
    ...(H!.won && king ? [H!.hall.out] : []), ...(cat && (H!.won || H!.staging(ctx.now())) ? [cat] : [])];
  // nó nhảy thì khung giữ sẵn cả chỗ nhảy lẫn chỗ đáp cho tới lúc đáp: máy mà lia theo thì sọc của vùng báo lướt ngang mắt thành nháy
  const span = H!.span(ctx.now()), kings = [...(span ?? []), ...(king && (!span || H!.staging(ctx.now())) ? [king] : [])];
  return shot(at, Math.max(dist, HALL_CAM.dist), rig.yawTo, l.aspect, hallWatch(kings, near, work, l, H!.staging(ctx.now()) ? 2.6 : 0), HALL_CAM.far);
}
/** lời của cảnh, hiện đúng lúc việc đó diễn ra */
function fairBeat(act: 'bow' | 'in' | 'wear' | 'tale'): void {
  const list = savers.length > 1 ? `${savers.slice(0, -1).join(', ')} và ${savers.at(-1)}` : savers[0];
  if (act === 'bow') { ui.announce('Ông Ba Mươi cúi đầu', list ? `Trước ${list}, người từng rút xương cho nó` : 'Nó nhớ ai từng rút xương cho nó', 'good', 'tiger', true); audio.play('roar', stage!.ball!.scene, { vol: 0.5, rate: 0.75 }); }
  if (act === 'in') ui.toast('Cọp nằm im trong kiệu. Nó đi cùng các ngươi.', 'good');
  if (act === 'wear') { ui.announce('Cáo mượn oai hùm', 'Người áo trắng khoác tấm da cọp lên vai, cười', 'bad', 'tiger', true); audio.play('foxLaugh', null, { vol: 0.9 }); }
  if (act === 'tale') ui.announce('Bà hàng nước kể', 'Trong rừng có con cọp hóc xương, đau gầm suốt mấy đêm nay', 'good', 'tiger', true);
}
function couchFrame(dt: number): CouchHud {
  const yard = bossView(), lens: Lens = { aspect: innerWidth / innerHeight, top: 0.93, low: -0.72 };
  sync(null);
  const here3 = view.filter((q) => !q.ho && !q.re), anchors = here3.filter((q) => !(q.st & PF.AWAY));
  const fresh = groupCam.dist;
  const fight = active;
  const lead = kieuAnchor(anchors.length ? anchors : here3);
  groupCam.update(lead ? [...(anchors.length ? anchors : here3), lead] : anchors.length ? anchors : here3, dt, rig.yaw, innerWidth / innerHeight, { foes: fight ? [...foes.latest.values()].filter(({ e }) => !(ENEMY_KINDS[e[1]] === 'tiger' && e[6] & EF.IMMUNE)).map(({ e }) => ({ x: e[2], z: e[3] })) : [], room: fight, zoom: ZOOM[couch.zoom] * (leanFrom ? 0.85 : 1) });
  cam.x = groupCam.x; cam.z = groupCam.z;
  if (couch.skipping && !debtWait()) skipped = true;
  const pick = fateShot(groupCam, groupCam.dist, { ...lens, top: 0.97 - 2 * fateLow() }, here3) ?? foxShot(groupCam, groupCam.dist, lens, here3) ?? fairShot(groupCam, groupCam.dist, lens, here3);
  if (pick) { cam.x = pick.x; cam.z = pick.z; }
  rig.distTo = raftCam.update(stage!.raft?.scout(anchors.length ? anchors : here3, 7.4) ?? stage!.flood?.scout(anchors.length ? anchors : here3, lens) ?? (yard && treantScout(yard, bossPhase, floor!.bamboo!.treant!.trees.map((id) => floor!.objs[id]), anchors.length ? anchors : here3, lens)), rig, cam, pick?.dist ?? groupCam.dist, FAR, dt);
  if (jump || !fresh) { jump = false; rig.snap(cam); }
  gfx.sight(0, false); gfx.shade('none'); audio.muffle(false);
  rig.update(gfx.camera, cam, dt);
  for (const q of here3) { const r = floor!.rooms.find((o) => q.x >= o.x0 && q.x <= o.x1 && q.z >= o.z0 && q.z <= o.z1); if (r) { here = r.id; stage!.reveal(r.id); } }
  lampFrame(dt, null); actors.update(dt, net.time, gfx.camera); ties(); fx.aim(null);
  audio.listener(cam, rig.yaw); stage!.highlight(null);
  stage!.update(dt, net.time, cam, gfx.camera);
  setHeroes(here3, gfx.camera);
  const seats = new Map([...couch.seats.values()].map((x) => [x.id, x]));
  marks.set(view.flatMap((q) => {
    const seat = seats.get(q.id);
    return q.ho || !seat ? [] : [{ x: q.x, z: q.z, yaw: q.yaw, color: couch.colorOf(q.id) ?? '#ffffff', ring: seat.ring, target: couch.targetOf(seat) }];
  }));
  tagList = [];
  // tiến độ trộm chìa hiện dưới tên người đứng cạnh, như tiến độ cứu
  let loot: ObjDef | undefined;
  for (const o of objs.values()) if (o.kind === 'key' && o.st === 0 && o.v > 0) loot = o;
  for (const q of view) {
    const h = q.ho ? null : actors.head(q.id, false, v2), sc = h && screen(h.x, h.y + 0.3, h.z);
    const seat = seats.get(q.id), saved = q.st & PF.REVIVING ? view.find((o) => o.st & PF.DOWN && o.up && Math.hypot(o.x - q.x, o.z - q.z) < 3) : undefined;
    const act = seat?.use?.text.replace(/^Giữ để /, '').replace(/^./, (c) => c.toUpperCase());
    if (sc?.in) tagList.push({ act, prog: saved?.up ?? (loot && Math.hypot(loot.x - q.x, loot.z - q.z) <= SLEEP.steal.range ? loot.v / 100 : undefined), id: q.id, foe: false, x: sc.x, y: sc.y, name: nameOf(q.id), hp: q.hp / q.mhp, sh: q.sh / q.mhp, st: q.st, elite: false, color: parseInt((couch.colorOf(q.id) ?? '#ffffff').slice(1), 16), bare: q.hp >= q.mhp && !q.sh });
  }
  stack(tagList);
  const arrows = offscreen(view.filter((q) => !q.ho && !q.re), dt);
  const boss = foeTags();
  ui.tags(tagList);
  const r = floor!.rooms.find((q) => q.id === here);
  return { arrows, now: net.time, floor: `Tầng ${floor!.n}/${lastFloor(floor!.ch)} · ${r?.name ?? floor!.name}`, souls: room?.souls ?? 0, soulsMax: soulsMax(), goal: couch.seeing ? `${couch.seeing} đang thấy đường, nghe ${couch.seeing} chỉ` : goalText()?.replace('giữ E', 'giữ nút') ?? null, fate: fateView(null), signs: [...guideSigns(groupCam), ...ballSigns(groupCam), ...kieuSigns()], boss, players: [...mates.latest.values()] };
}
function frame(t: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  if (dt <= 0) return;
  fps += (1 / dt - fps) * 0.05; gfx.adapt(); local.tick(dt); couch.tick(dt);
  let couchHud: CouchHud | null = null;
  const s = mine();
  rig.yawTo -= ctl.takeDrag() * 0.0065 + ((ctl.down.has('KeyZ') ? 1 : 0) - (ctl.down.has('KeyC') ? 1 : 0)) * dt * 2.2 * (ui.busy ? 0 : 1);
  if (playing && stage && world && self && s) {
    rig.distTo = Math.min(38, Math.max(18, rig.distTo + ctl.takeWheel() * 1.6));
    if (!local.paused) { pick(); playInput(dt, s); }
    const p = pred.view, dx = aim.x - p.x, dz = aim.z - p.z, l = Math.hypot(dx, dz) || 1, lead = Math.min(1.8, l * 0.14);
    cam.x = p.x + (dx / l) * lead; cam.z = p.z + (dz / l) * lead;
    // kéo tâm nhìn về phía kiệu, trượt chậm để không lắc theo nó; ở xa thì thôi, mũi tên chỉ đường
    const near2 = kieuAnchor([p]), kx = near2 ? near2.x - p.x : 0, kz = near2 ? near2.z - p.z : 0, kl = Math.hypot(kx, kz), pull = near2 ? Math.min(3.6, kl * 0.4) * Math.min(1, (20 - kl) / 5) / (kl || 1) : 0;
    lean2.x += (kx * pull - lean2.x) * damp(2.2, dt); lean2.z += (kz * pull - lean2.z) * damp(2.2, dt); cam.x += lean2.x; cam.z += lean2.z;
    const yard = bossView();
    let wide = 0;
    // tự lăn gần lại thì thôi, còn không thì lùi vừa đủ cho HUD khỏi che mặt trùm
    if (yard) { lean(yard, cam); if (rig.distTo >= TREANT_CAM.dist) { const v = shot(cam, rig.distTo, rig.yawTo, innerWidth / innerHeight, watch(yard, [p], soloLens())); cam.x = v.x; cam.z = v.z; wide = v.dist; } } else if (vote && !vote.fate) { const v = fateShot(cam, rig.distTo, soloLens(), [p]); if (v) { cam.x = v.x; cam.z = v.z; wide = v.dist; } } else { if (active?.boss !== 'fox') hudLow = 0; const v = foxShot(cam, rig.distTo, soloLens(), [p]) ?? fairShot(cam, rig.distTo, soloLens(), [p]); if (v) { cam.x = v.x; cam.z = v.z; wide = v.dist; } }
    if (jump) { jump = false; rig.snap(p); cam.x = p.x; cam.z = p.z; }
    gfx.sight(mind.sight || (s.st & PF.BLIND ? SENSES.sight : 0), mind.hold === 'led' || mind.hold === 'coffin');
    gfx.shade(s.st & PF.VEIL ? 'veil' : active?.kind === 'twin' || floor!.rooms.find((r) => r.id === here)?.kind === 'twin' ? 'twin' : s.st & PF.EYE ? 'eye' : 'none');
    audio.muffle(!!(s.st & PF.DEAF));
    sync(s);
    // mức xa gần người chơi đã lăn phải còn nguyên lúc rời ngã ba
    const zoom = rig.distTo; rig.distTo = raftCam.update(stage.raft?.scout([p], 5, 0.5) ?? stage.flood?.scout([p], soloLens()) ?? null, rig, cam, Math.max(zoom, wide), 38, dt); rig.update(gfx.camera, cam, dt); rig.distTo = zoom;
    const r = floor!.rooms.find((q) => p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1);
    if (r && r.id !== here) { here = r.id; stage.reveal(r.id); }
    lampFrame(dt, s); actors.update(dt, net.time, gfx.camera); ties(); aimRing(s);
    audio.listener(p, rig.yaw); hud(s);
    audio.walk(couch.on || s.st & (PF.DOWN | PF.GHOST | PF.STUN) || pred.m.dash > 0 ? null : p);
    stage.update(dt, net.time, p, gfx.camera);
  } else if (couch.on && playing && stage && world && mates.latest.size) {
    ctl.take();
    const wheel = Math.sign(ctl.takeWheel());
    if (wheel) couch.setZoom(couch.zoom + wheel);
    couchHud = couchFrame(dt);
  } else {
    ctl.take(); ctl.takeWheel();
    if (camping) { camp.update(dt, t / 1000, gfx.camera); gfx.airOut(camp.far, true); actors.update(dt, t / 1000, gfx.camera); if (room && !couch.on) ui.seats(camp.marks()); if (draft) ui.relics(camp.relicMarks()); }
  }
  audio.place(!camping && floor ? floor.look : null);
  audio.bed(!camping ? floor && bedOf(floor.look, actors.fangOn, gfx.cleared) : campAt === 'win' || campAt === 'lose' ? endBed : null);
  if (couch.on) { if (!couchHud) ui.tags([]); couchUi.frame(couchHud); }
  if (vote && !vote.fate && net.time >= hushAt) { hushAt = net.time + 1; audio.duck(0.2, 1.5); }
  // đang biên dịch shader của tầng: giữ nguyên khung đen
  if (loading && !camping) return;
  if (!stage && !camping) return;
  fx.update(dt, ctx.now(), gfx.camera, gfx.pixelRatio);
  if (!camping) gfx.airOut(floor?.rooms[here]?.boss === 'tiger' ? TIGER.airy : 0);
  sleepFx.update(dt, camping ? NO_FOES : sleepFeed); tigerFx.update(dt, camping ? NO_FOES : sleepFeed, view, actors);
  if (!camping && stage?.den) stage.den.update(dt, ctx.now(), active?.id ?? null, (id, foe, out) => !!actors.head(id, foe, out) && (out.y -= foe ? 0.5 : 0.6, true));
  if (!camping && stage?.ball) { stage.ball.update(dt, ctx.now(), net.time); const at = stage.ball.singing; if (at && net.time >= songAt) { songAt = net.time + 6; audio.play('whiteSong', at, { vol: 0.8 }); } }
  if (!camping && stage?.kieu) { stage.kieu.update(dt, ctx.now(), net.time, sleepFeed); gfx.dawn(stage.kieu.track.progress); }
  if (!camping) { stage?.bamboo?.update(dt, ctx.now(), net.time, sleepFeed); stage?.treant?.update(dt, ctx.now(), sleepFeed, rig.yaw); stage?.treant?.point(active?.boss === 'treant' ? treantGoal(active)?.at ?? [] : [], ctx.now()); }
  if (!camping && stage?.hall) { const go = active?.boss === 'fox' ? foxGoal() : null; stage.hall.cat = [...foes.latest.values()].find(({ e }) => ENEMY_KINDS[e[1]] === 'tiger')?.e[0] ?? 0; stage.hall.update(dt, ctx.now(), net.time, actors); stage.hall.point(go?.at ?? [], ctx.now(), go?.y); }
  gfx.render(dt, camping ? camp.focus : rig.focus, camping ? camp.dist : rig.dist);
  // hai khung đầu của cảnh mới còn khựng vì shader: vẽ sau màn đen rồi mới mở
  if (lift && !--lift) ui.curtain(false);
}
addEventListener('resize', () => gfx.resize()); gfx.resize();
document.addEventListener('visibilitychange', () => { last = performance.now(); });
visit('dungeon');
const linked = new URLSearchParams(location.search).get('room')?.toUpperCase();
toMenu(); if (linked) enter(linked, false); else if (new URLSearchParams(location.search).has('chung')) openCouch();
requestAnimationFrame(frame);
// Móc cho máy chơi thử
Object.assign(window, { __game: { couch, camp, get camping() { return camping; }, pred, mates, foes, objs, gfx, rig, ctl, actors, fx, local, aim, get net() { return net; }, get room() { return room; }, get self() { return self; }, get me() { return me; }, get stage() { return stage; }, get floor() { return floor; }, get world() { return world; }, get playing() { return playing; }, get active() { return active; }, get draft() { return draft; }, get fps() { return fps; } } });
