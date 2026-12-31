// Đường Về: nối mạng, dự đoán bản thân, nội suy người khác, ngắm bắn, đổi nơi, đoạn phim, bản lưu.
import * as THREE from 'three';
import { createJuice, RECOIL } from '@hub/core/juice.ts';
import { clamp } from '@hub/core/math.ts';
import { Net } from '@hub/core/net/client.ts';
import { Predictor, Remotes } from '@hub/core/net/predict.ts';
import { loadProfile, saveProfile, visit } from '@hub/core/profile.ts';
import { parseSave } from '../../server/protocol.ts';
import { BATCH, BODY, CORE, DT, GUN, INTERP, SHIP, VITALS } from '../../shared/config.ts';
import { LOADS, SITES } from '../../shared/data.ts';
import { buildMap, CAMP_R } from '../../shared/map.ts';
import type { MapData } from '../../shared/map.ts';
import { buildShip } from '../../shared/ship.ts';
import { goal } from '../../shared/story.ts';
import { BTN, F } from '../../shared/types.ts';
import type { CampState, ClientMsg, Input, MoveState, RoomInfo, SaveData, SelfState, ServerMsg, Setup, SnapFoe, SnapLoad, SnapPlayer, Stats, V3 } from '../../shared/types.ts';
import type { UseTarget } from '../../shared/use.ts';
import { newMove, World } from '../../shared/world.ts';
import type { StepOut } from '../../shared/world.ts';
import { createAudio } from './audio/index.ts';
import { CREW } from './contracts.ts';
import type { Sky } from './contracts.ts';
import { Controls } from './controls.ts';
import { createAmbient, createEvents } from './events.ts';
import { bent, MOMENTS } from './feel.ts';
import { LocalNet } from './local.ts';
import { aimAngles, aimDir, aimPoint, aiming, applyWorld, hudOf, Mate, mergeSaves, Predict, readSaves, shotPath, skyOf, targetOf, usePlayers } from './play.ts';
import type { Seen } from './play.ts';
import { Rig } from './render/gfx.ts';
import { createUI } from './ui/index.ts';
import { createViews } from './views.ts';

const SAVES = 'homebound.saves';
const DEV = !!(import.meta as { env?: { DEV?: boolean } }).env?.DEV;
const canvas = document.getElementById('view') as HTMLCanvasElement;
const audio = createAudio(), views = createViews(canvas), ctl = new Controls(canvas);
const { gfx, stage, camp, props, deck, cine, actors, fx } = views;

const ui = createUI(document.getElementById('ui')!, {
  solo: (save) => enter('solo', { solo: true, ...(save && { save }) }), create: (save) => enter(null, save ? { save } : {}), join: (code) => enter(code),
  leave: () => { net.send({ t: 'leave' }); toMenu(); },
  resume: () => { local.paused = false; ui.pause(false); ctl.lock(); },
  prefs: (p) => { audio.volumes(p.master, p.music, p.sfx); gfx.setQuality(p.quality); if (room) net.send({ t: 'profile', name: p.name, skin: p.crew }); },
  sound: (k) => audio.play(k),
  spot: (s) => { views.spot(s); ui.at(s); },
  craft: (i) => { flush(); net.send({ t: 'craft', i }); },
  item: (i) => useItem(i),
  toss: (k, n) => { flush(); net.send({ t: 'toss', k, n }); },
  skip: () => skip(),
});
gfx.setQuality(ui.prefs.quality);
audio.volumes(ui.prefs.master, ui.prefs.music, ui.prefs.sfx);

// ── bản lưu ──
let saves: SaveData[] = [], saveWarned = false;
try { saves = readSaves(localStorage.getItem(SAVES), parseSave); } catch { /* bị chặn bộ nhớ */ }
function keep(s: SaveData): void {
  saves = mergeSaves(saves, s);
  try { localStorage.setItem(SAVES, JSON.stringify(saves)); }
  catch { if (!saveWarned) ui.toast('Không lưu được: bộ nhớ trình duyệt đã đầy hoặc bị chặn', 'bad'); saveWarned = true; }
}

// ── mạng ──
const online = new Net<ClientMsg, ServerMsg>('homebound'), local = new LocalNet();
let net: Net<ClientMsg, ServerMsg> | LocalNet = online;
let room: RoomInfo | null = null, me = 0;
/** việc định làm sau khi chào server: chuỗi rỗng = tạo phòng, mã = vào phòng, null = không */ let intent: string | null = null;
let setup: Setup = {};

// ── nơi đang đứng ──
/** bản đồ và va chạm có ngay khi nhận tin `map`; cảnh dựng sau */
let map: MapData | null = null, world!: World, rig!: Rig;
interface Snap { now: number; self: SelfState; p: SnapPlayer[]; c: SnapLoad[] }
let snap: Snap | null = null, campState: CampState | null = null, placed = false, ready = false, playing = false, cineOn = false, synced = false;
/** màn kết đang chờ đoạn phim bay xong */ let ending: { stats: Stats; day: number } | null = null;

const ambient = createAmbient(views, audio);
const predict = new Predict();
const pred = new Predictor<World, MoveState, Input, Predict, StepOut>({ step: (w, m, i, p) => p.step(w, m, i), dt: DT, snap: 1.5, batch: BATCH, start: newMove({ x: 0, z: 0 }) });
const mates = new Remotes<SnapPlayer>({ interp: INTERP, snap: 4 }), foes = new Remotes<SnapFoe>({ interp: INTERP, snap: 4 });
const loads = new Remotes<SnapLoad & { id: number; yaw: number }>({ interp: INTERP, snap: 4 });
let buttons = 0, sent = -1, held = 0, cool = 0, en = VITALS.max, blocked = false;
let aimTo: V3 = { x: 0, y: 0, z: 0 }, aim = { yaw: 0, pit: 0, dist: 1 }, target: UseTarget | null = null;
/** input đã bắn mà server chưa trả lời: trừ pin trước */ let shots: number[] = [];
const mate = new Mate();
/** đồ nặng đang vẽ, theo LOADS */
const drawn: SnapLoad[] = LOADS.map((_, k) => ({ k, x: 0, y: -50, z: 0, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0 }));
const docked = [false, false, false, false];
/** máy thử: ghi đè phím và chuột */
let bot: { b: number; mx: number; mz: number; at?: V3 | null; yaw?: number; pitch?: number; aim?: { yaw: number; pit: number } } | null = null;
/** sai số dự đoán theo việc đang làm, cho máy thử */
const errors: Record<string, { n: number; sum: number; max: number }> = {};

const nameOf = (id: number) => room?.players.find((p) => p.id === id)?.name ?? 'bạn';
const crewOf = (id: number) => (room?.players.find((p) => p.id === id)?.skin ?? 0) % CREW.length;
const cast = () => actors.cast(new Map(room?.players.map((p) => [p.id, p.skin % CREW.length])));
const seen = (): Seen => ({ me, self: snap!.self, players: snap!.p, loads: snap!.c, camp: campState!, cine: cineOn });
/** quên mọi thứ của nơi cũ: dự đoán, nội suy, hiệu ứng đang chờ */
function forget(): void {
  snap = null; campState = null; placed = false; ready = false; synced = false; playing = false; shots = []; sent = -1; held = 0; cool = 0; mate.id = 0; target = null;
  predict.reset(); mates.clear(); foes.clear(); loads.clear(); actors.clear(); gfx.shaker.clear(); gfx.flare.clear(); docked.fill(false); onEvent?.clear();
}
function reset(): void { forget(); map = null; cineOn = false; ending = null; bot = null; }
function toMenu(): void {
  // gõ sai mã phòng thì vẫn đang ở menu: giữ nguyên góc máy và mã đã gõ
  const away = !!map;
  net.close(); local.paused = false; net = online; intent = null; room = null; reset();
  ctl.unlock(); ui.room(null, 0); ui.joining(null); ui.saves(saves); ui.screen('menu'); ui.pause(false); ui.connected(true); ui.fade(0); ui.tags([]);
  if (away) { ui.at('deck'); views.enterMenu(); }
  history.replaceState(null, '', location.pathname);
}
/** 'solo', null = tạo phòng, còn lại là mã phòng */
function enter(code: string | null, s: Setup = {}): void {
  reset();
  net.close();
  setup = s;
  if (code === 'solo') { net = local; intent = ''; } else { net = online; intent = code ?? ''; ui.joining(code ? 'join' : 'create'); }
  wire(net);
  net.open(code === 'solo' ? null : code);
}
function wire(n: Net<ClientMsg, ServerMsg> | LocalNet): void {
  n.onState = (up) => { if (net !== n) return; ui.connected(up); if (up) n.send({ t: 'hello', name: ui.prefs.name, skin: ui.prefs.crew, token: n.token }); };
  n.onMsg = (m) => { if (net === n) onMsg(m); };
  n.onTaken = () => { if (net !== n) return; toMenu(); ui.toast('Bạn đã vào trận ở tab khác', 'bad'); };
}

function onMsg(m: ServerMsg): void {
  switch (m.t) {
    case 'welcome': {
      me = m.id;
      const code = intent;
      intent = null;
      if (m.resumed) break;
      if (code === null && room) net.send({ t: 'join', code: room.code }); // nối lại mà server đã quên
      else if (code) net.send({ t: 'join', code });
      else net.send({ t: 'create', settings: setup });
      break;
    }
    case 'room':
      room = m.room;
      if (!room) return;
      net.follow(room.code);
      if (net === online) history.replaceState(null, '', `?room=${room.code}`);
      ui.joining(null);
      ui.room(net === online ? room : null, me);
      cast();
      break;
    case 'map': enterPlace(m.place, m.seed); break;
    case 'w': onCamp(m.s); break;
    case 's': onSnap(m); break;
    case 'ev': if (map) for (const e of m.l) onEvent(e); break;
    case 'save': keep(m.s); break;
    case 'end': ending = { stats: m.stats, day: m.day }; cineOn = false; break;
    case 'error': ui.toast(m.msg, 'bad'); if (!room || m.msg === 'Không tìm thấy phòng') toMenu(); break;
  }
}
/** tin `map` tới lúc nào cũng dựng đúng nơi */
function enterPlace(place: 'ship' | 'reu', seed: number): void {
  forget();
  cineOn = false; ending = null;
  map = place === 'ship' ? buildShip(seed) : buildMap(seed);
  world = new World(map);
  const yaw = rig?.yaw;
  rig = new Rig(map);
  if (yaw !== undefined) rig.yaw = yaw;
  actors.ground(map.height); fx.ground(map.height);
  const here = map, built = place === 'ship' ? views.buildDeck(seed) : views.buildReu(map, (k) => ui.loading(k));
  if (place === 'reu' && views.reuReady !== seed && !cine.active) ui.screen('loading');
  void built.then(() => {
    if (map !== here) return;
    ready = true;
    // dựng sẵn Rêu trong nền khi còn ở tàu để đoạn phim xong là vào ngay
    if (place === 'ship') void views.buildReu(buildMap(seed));
  });
}
function onCamp(s: CampState): void {
  if (!map || s.place !== map.place) return;
  // khiên vừa bị cắn: loé đúng chỗ con đang ra đòn gần mép trại nhất
  if (ready && campState && s.shield < campState.shield) {
    let near: SnapFoe | null = null, best = Infinity;
    for (const f of foes.latest.values()) { const d = Math.abs(Math.hypot(f.x, f.z) - CAMP_R); if (f.st === 3 && d < best) { best = d; near = f; } }
    if (near) { camp.bite(near); audio.play('shieldHit', near); }
  }
  campState = s;
  applyWorld(world, s);
  if (ready) { views.sync(s, !synced); synced = true; }
  ui.camp(s);
}
function onSnap(m: Extract<ServerMsg, { t: 's' }>): void {
  if (!map || !campState) return;
  snap = { now: m.now, self: m.me, p: m.p, c: m.c };
  mates.push(m.now, m.p); foes.push(m.now, m.f); loads.push(m.now, m.c.map((c) => ({ ...c, id: c.k, yaw: 0 })));
  const s = m.p.find((p) => p.id === me);
  shots = shots.filter((q) => q > m.ack);
  if (s) en = Math.max(0, s.en - shots.length * GUN.cost);
  predict.sync(seen(), m.ack);
  mate.apply(predict);
  if (!placed) { placed = true; pred.reset(m.me.m); rig.snap(m.me.m); for (const c of m.c) Object.assign(drawn[c.k], c); return; }
  if (!playing) { pred.reset(m.me.m); return; }
  pred.reconcile(m.me.m, m.ack, world, predict);
  const v = Math.hypot(m.me.m.vx, m.me.m.vz), mode = predict.opts.mode, k = mode === 'duo' || mode === 'drag' || mode === 'crate' ? mode : v > 4.5 ? 'run' : v > 0.5 ? 'walk' : 'still';
  const e = errors[k] ??= { n: 0, sum: 0, max: 0 };
  e.n++; e.sum += pred.lastError; e.max = Math.max(e.max, pred.lastError);
}

const juice = createJuice({
  pipe: gfx, camera: gfx.camera, moments: MOMENTS, ear: () => me3, amount: () => (ui.prefs.shake ? 1 : 0),
  calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches, duck: (to, sec) => audio.duck(to, sec),
});

var onEvent = createEvents({
  views, ui, audio, juice,
  get me() { return me; }, get map() { return map!; }, get yaw() { return rig.yaw; },
  who: (id) => (id === me ? (playing ? pred.view : null) : mates.latest.get(id) ?? null),
  foe: (id) => foes.latest.get(id) ?? null,
  name: nameOf,
  load: (k) => drawn[k] ?? null,
  cine: (k) => {
    cineOn = true;
    // phim có máy quay riêng: cú rung, chớp đang dở không được theo sang
    gfx.shaker.clear(); gfx.flare.clear();
    // khoang rơi đúng chỗ khoang ngủ trong trại
    const ground = k === 'crash' ? buildMap(map!.seed) : map!, at = k === 'crash' ? ground.bed : ground.pad;
    cine.play(k, { x: at.x, z: at.z, y: ground.height(at.x, at.z) }, k === 'liftoff' ? camp.ship : null);
    ctl.unlock(); ui.panel(null); ui.screen('cine'); ui.tags([]);
    audio.play(k);
  },
});

function flush(): void { const l = pred.take(); if (l.length) net.send({ t: 'in', i: l }); }
function useItem(i: number): void { if (!playing) return; flush(); net.send({ t: 'item', i, yaw: aim.yaw, pit: aim.pit }); }
/** Enter: đang chiếu phim thì tắt phim (server vẫn đứng yên tới hết giờ); đang trong tàu thì chủ phòng bỏ màn mở đầu */
function skip(): void {
  if (cine.active) {
    for (let i = 0; i < 400 && cine.active; i++) cine.update(0.1, gfx.camera);
    ui.fade(0); ui.screen('game'); ui.toast('Chờ đoạn bay kết thúc'); ctl.lock();
  } else if (map?.place === 'ship' && !cineOn) {
    if (room?.host === me) net.send({ t: 'skip' });
    else ui.toast('Chỉ chủ phòng bỏ qua được màn mở đầu');
  }
}

// ── một khung khi đang chơi ──
const eye = new THREE.Vector3(), fwd = new THREE.Vector3(), muzzle = new THREE.Vector3();
const me3: V3 = { x: 0, y: 0, z: 0 };
const shownFoes: SnapFoe[] = [], shown: SnapPlayer[] = [];
const sky: Sky = { clock: 0.2, night: 0, storm: 0, inside: true };

function play(dt: number): void {
  const s = snap!, view = net.view, look = ctl.look(), paused = local.paused && net === local, at = map!;
  if (!ui.busy) rig.look(look.dx, look.dy, ui.prefs.sens);
  if (bot?.yaw !== undefined) rig.yaw = bot.yaw;
  if (bot?.pitch !== undefined) rig.pitch = bot.pitch;
  shownFoes.length = 0;
  for (const f of foes.latest.values()) shownFoes.push(foes.at(f.id, view)!);
  const down = s.self.wake > 0, state = seen();

  mate.track(state, predict, pred.m, net.time - s.now + net.ping / 2000, dt);

  // ngắm: điểm tâm màn hình chỉ, rồi yaw và pit tính từ nòng
  gfx.camera.getWorldDirection(fwd); eye.copy(gfx.camera.position);
  aimTo = bot?.at ?? aimPoint(world, eye, fwd, Math.hypot(pred.m.x - eye.x, pred.m.z - eye.z), shownFoes);
  aim = aimAngles(pred.m, aimTo);
  blocked = world.rayGround({ x: pred.m.x, y: pred.m.y + BODY.muzzle, z: pred.m.z }, aimDir(aim.yaw, aim.pit), aim.dist) < aim.dist - 0.4;

  if (!paused) pred.frame(dt, world, predict, (q) => {
    buttons = bot ? bot.b : ctl.buttons();
    const mv = bot ?? ctl.move(rig.yaw), idle = ui.busy && !bot;
    const i: Input = { q, b: idle ? 0 : buttons, mx: mv.mx, mz: mv.mz, yaw: bot?.aim?.yaw ?? aim.yaw, pit: bot?.aim?.pit ?? aim.pit, v: net.view - INTERP };
    predict.begin(i);
    held = i.b;
    return i;
  }, (l) => { if (l.length) net.send({ t: 'in', i: l }); }, (o) => after(o, state, down));

  const v = pred.view, m = pred.m;
  me3.x = v.x; me3.y = v.y; me3.z = v.z;
  const mode = down ? 'down' : predict.mode, aimNow = mode === 'free' && aiming(buttons), speed = Math.hypot(m.vx, m.vz);
  shown.length = 0;
  for (const p of s.p) {
    if (p.id === me) {
      const keepFlags = p.f & (F.HELP | F.WORK | F.DIG | F.BED | F.SEAT | F.CRATE);
      shown.push({ ...p, x: v.x, y: v.y, z: v.z, yaw: m.yaw, pit: aim.pit, vx: m.vx, vz: m.vz, f: keepFlags | (buttons & BTN.RUN && speed > 4 ? F.RUN : 0) | (m.air ? F.AIR : 0) | (aimNow ? F.AIM : 0) | (down ? F.DOWN : 0) | (mode === 'drag' ? F.DRAG : 0) | (mode === 'duo' ? F.DUO : 0) });
    } else {
      const a = mates.at(p.id, view) ?? p;
      shown.push(p.id === mate.id ? { ...a, x: mate.x, z: mate.z, y: at.height(mate.x, mate.z) } : a);
    }
  }
  if (!paused) onEvent.tick(dt);
  drawLoads(view);
  actors.update({ players: shown, foes: shownFoes, loads: at.place === 'reu' ? drawn : [], me }, dt);
  rig.update(gfx.camera, me3, aimNow, dt);
  target = down ? null : targetOf(world, state, m);
  if (at.place === 'reu') {
    props.focus(target && target.k !== 'letgo' ? target.at : null);
    const cell = s.c[3];
    if (cell) stage.turtle(cell.a > 0 || Math.hypot(cell.x - at.loads.cell.x, cell.z - at.loads.cell.z) > 1.5);
  }
  ambient({ dt, speed, me, map: at, m: pred.m, view: pred.view, yaw: rig.yaw, self: s.self, players: shown, loads: s.c, foes: shownFoes });
  hud(state, aimNow);
}
/** sau mỗi input: phím E, bắn ngay tại chỗ, tiếng nhảy và đáp */
function after(o: StepOut, state: Seen, down: boolean): void {
  const b = held, i = lastInput!, pressed = b & ~prevHeld;
  prevHeld = b;
  cool = Math.max(0, cool - DT);
  const did = predict.end(world, state, pred.m, i);
  if (did?.k === 'bench') { ui.panel('bench'); ctl.unlock(); }
  if (did?.k === 'store' && did.label.startsWith('Lấy')) ui.toast('Đã lấy đồ dùng từ kho', 'good');
  if (did?.k === 'load') mate.track(state, predict, pred.m, 0, 0);
  if (b & BTN.FIRE && !down && predict.mode === 'free' && pred.m.stun <= 0 && cool < 1e-6) {
    if (en >= GUN.cost) {
      cool = GUN.every; en -= GUN.cost; shots.push(i.q);
      const path = shotPath(world, pred.m, i.yaw, i.pit, shownFoes);
      actors.shoot(me); fx.bolt(actors.muzzle(me, muzzle), path.to, path.hit, actors.hueAt(path.to)); audio.play('shot');
      juice.fire('shot', { at: bent(muzzle, gfx.camera.position), dir: RECOIL });
    } else if (pressed & BTN.FIRE) audio.play('empty');
  }
  if (o.jumped) audio.play('jump');
  if (o.landed > 3) { audio.play('land'); fx.land(pred.m); }
  // đổi nút thì gửi ngay, không đợi đủ gói
  if (b !== sent) { sent = b; flush(); }
}
let prevHeld = 0, lastInput: Input | null = null;
{ const begin = predict.begin.bind(predict); predict.begin = (i) => { lastInput = i; begin(i); }; }

/** đồ nặng vẽ theo người đang vẽ, không lấy thẳng từ snapshot, để không rung */
function drawLoads(view: number): void {
  for (const c of snap!.c) {
    const d = drawn[c.k], x = d.x, y = d.y, z = d.z;
    const a = shown.find((p) => p.id === c.a), b = shown.find((p) => p.id === c.b);
    Object.assign(d, c);
    if (a && b) {
      d.x = (a.x + b.x) / 2; d.z = (a.z + b.z) / 2; d.y = Math.max(map!.height(d.x, d.z), (a.y + b.y) / 2) + 0.55;
    } else if (a && a.id === me) {
      const dx = x - a.x, dz = z - a.z, far = Math.hypot(dx, dz), k = far > CORE.trail ? CORE.trail / far : 1;
      const g = world.floor(a.x + dx * k, a.z + dz * k, y), body = { x: a.x + dx * k, z: a.z + dz * k, vx: 0, vz: 0 };
      world.push(body, CORE.r, g);
      d.x = body.x; d.z = body.z; d.y = world.floor(body.x, body.z, g);
    } else {
      const at = loads.at(c.k, view) ?? c;
      d.x = at.x; d.y = at.y; d.z = at.z;
    }
    if (c.k && !!c.docked !== docked[c.k]) camp.docked(c.k, (docked[c.k] = !!c.docked));
    else if (!c.k && !!c.docked !== docked[0]) camp.power((docked[0] = !!c.docked), true);
  }
}

function hud(state: Seen, aimNow: boolean): void {
  ui.hud(hudOf({ w: world, s: state, foes: shownFoes, m: pred.m, now: net.time, yaw: rig.yaw, en, names: nameOf, aiming: aimNow, blocked, target }));
  ui.tags(views.tags(world, shown, me, nameOf, (id) => CREW[crewOf(id)].color));
}

// ── vòng lặp ──
ctl.busy = () => ui.busy;
ctl.onPause = () => { if (!playing) return; ui.pause(true); ctl.unlock(); if (net === local) local.paused = true; };
ctl.onTool = (i) => useItem(i);
ctl.onBag = () => { if (playing && map?.place === 'reu') { ui.panel('bag'); ctl.unlock(); } };
ctl.onSkip = () => skip();
addEventListener('pointermove', (e) => { if (!map) document.body.style.cursor = menuHero(e) >= 0 ? 'pointer' : ''; });
addEventListener('pointerdown', (e) => { const i = menuHero(e); if (i >= 0) { audio.play('uiClick'); ui.pick(i); } });
const menuHero = (e: PointerEvent) => (map || (e.target as HTMLElement).closest('.hb-card, .hb-modal, button') ? -1 : views.hero(e.clientX, e.clientY));
canvas.addEventListener('webglcontextrestored', () => location.reload());
addEventListener('resize', () => gfx.resize());

let last = performance.now(), booted = false, shade = 0;
const walkers: V3[] = [], origin: V3 = { x: 0, y: 0, z: 0 };
function frame(t: number): void {
  requestAnimationFrame(frame);
  const dt = clamp((t - last) / 1000, 0, 0.1), sec = t / 1000;
  last = t;
  if (net === local) local.tick(dt);
  if (booted) {
    let focus = origin;
    skyOf(map ? campState : null, net.time, sky);
    if (!map) { views.menu(ui, sec, dt); }
    else {
      if (!playing && ready && snap && placed && campState && !cine.active) start();
      // đoạn phim chạy cả khi nơi mới chưa kịp báo; cảnh Rêu đã dựng sẵn trong nền
      const clip = cine.active;
      if (clip) { runCine(dt); views.show(cine.space || views.reuReady < 0 ? 'none' : 'reu'); }
      else if (playing) { views.show(map.place); play(dt); }
      actors.root.visible = !cine.active;
      const place = clip ? 'reu' : map.place;
      if (clip) { sky.inside = cine.space; sky.clock = clip === 'liftoff' ? 0.54 : 0.2; sky.night = sky.storm = 0; }
      else { focus = me3; walkers.length = 0; walkers.push(me3); }
      if (place === 'ship') { if (playing) deck.update(sec, dt, net.time, gfx.camera.position, shown); }
      else if (views.reuReady >= 0 && (playing || clip)) {
        stage.update(sec, dt, sky, gfx.camera.position, walkers);
        camp.update(sec, dt, net.time, sky, me3);
        props.update(sec, dt, net.time, sky);
      }
      // đoạn phim bay xong thì hiện màn kết
      if (!cine.active && ending) { ui.fade(0); ui.screen('end'); ui.end(ending.stats, ending.day); ctl.unlock(); ending = null; }
    }
    fx.update(dt, gfx.camera);
    const alarm = map?.place === 'ship' && campState?.ship ? clamp(1 - (campState.ship.until - net.time) / SHIP.sec, 0, 1) : 0;
    audio.ambience({ place: map ? map.place : 'menu', night: sky.night, storm: sky.storm, danger: ambient.danger, alarm, power: docked[0] }, dt);
    gfx.sky(sky);
    gfx.adapt();
    gfx.render(dt, focus);
    if (!cine.active && shade > 0) ui.fade((shade = Math.max(0, shade - dt * 1.5)));
  }
  ui.render(gfx.renderer, dt);
}
function runCine(dt: number): void {
  const done = cine.update(dt, gfx.camera);
  ui.fade(cine.fade);
  if (done && !ending) { ui.screen('game'); ctl.lock(); shade = 1; }
}
function start(): void {
  playing = true; document.body.style.cursor = '';
  pred.reset(snap!.self.m);
  // bắt đầu sau lưng nhân vật, nhìn về phía việc đầu tiên
  const to = goal(campState!, map!, { id: me, m: pred.m, pack: snap!.self.pack, crate: snap!.self.crate }, snap!.c, usePlayers(seen(), pred.m), nameOf).to;
  rig.yaw = pred.m.yaw = to ? Math.atan2(to.x - pred.m.x, to.z - pred.m.z) : 0; rig.pitch = -0.1; rig.snap(pred.m); me3.x = pred.m.x; me3.y = pred.m.y; me3.z = pred.m.z;
  actors.clear(); cast();
  views.show(map!.place);
  views.sync(campState!, true); synced = true;
  camp.power(docked[0] = !!snap!.c[0]?.docked, true);
  for (let k = 1; k < 4; k++) camp.docked(k, (docked[k] = !!snap!.c[k]?.docked));
  shade = 1;
  ui.screen('game'); ctl.lock();
}

visit('homebound');
saveProfile(loadProfile());
ui.screen('loading');
// màn tải cũng cần ui.render mỗi khung
requestAnimationFrame(frame);
await views.warm(Math.floor(Math.random() * 0x7fffffff), (k) => ui.loading(k));
views.enterMenu();
booted = true;
ui.saves(saves);
ui.screen('menu');
const linked = new URLSearchParams(location.search).get('room')?.toUpperCase();
if (linked) enter(linked);

Object.assign(window, { __game: {
  get net() { return net; }, get room() { return room; }, get me() { return me; }, get playing() { return playing; }, get snap() { return snap; }, get camp() { return campState; },
  get map() { return map; }, get world() { return world; }, get rig() { return rig; }, get pos() { return pred.m; }, get saves() { return saves; }, get target() { return target; },
  get blocked() { return blocked; }, get aim() { return aimTo; }, get en() { return en; }, get foes() { return shownFoes; }, get loads() { return drawn; },
  pred, predict, views, gfx, audio, ui, ctl, errors, local, sites: SITES,
  set bot(v: typeof bot) { bot = v; },
  solo: (save: SaveData | null = null) => enter('solo', { solo: true, ...(save && { save }) }),
  create: (save: SaveData | null = null) => enter(null, save ? { save } : {}), join: (code: string) => enter(code), leave: () => { net.send({ t: 'leave' }); toMenu(); },
  item: useItem, craft: (i: number) => net.send({ t: 'craft', i }), skip,
  /** chỉ bản dev: sửa thẳng phòng chơi một mình để nhảy tới một trạng thái */
  get server() { return DEV ? local.room : null; },
} });
