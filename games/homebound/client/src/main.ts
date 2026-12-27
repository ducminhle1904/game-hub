// Đường Về: nối mạng, dự đoán bản thân, nội suy người khác, ngắm bắn, camera, giao diện và âm thanh.
import * as THREE from 'three';
import { clamp, damp, smooth } from '@hub/core/math.ts';
import { Net } from '@hub/core/net/client.ts';
import { Predictor, Remotes } from '@hub/core/net/predict.ts';
import { loadProfile, saveProfile, visit } from '@hub/core/profile.ts';
import { BATCH, BODY, CORE, DOWN, DT, GUN, INTERP, VITALS } from '../../shared/config.ts';
import { buildMap, CAMP_R, PATH } from '../../shared/map.ts';
import type { MapData } from '../../shared/map.ts';
import { BTN, F } from '../../shared/types.ts';
import type { ClientMsg, GameEvent, Input, MoveState, RoomInfo, ServerMsg, SnapCore, SnapFoe, SnapPlayer, V3 } from '../../shared/types.ts';
import { newMove, World } from '../../shared/world.ts';
import { createAudio } from './audio/index.ts';
import { CREW } from './contracts.ts';
import type { ActorsApi, Frame, FxApi, Tag } from './contracts.ts';
import { Controls } from './controls.ts';
import { LocalNet } from './local.ts';
import { aimAngles, aimPoint, aiming, bearing, modeFor, nightAt, predictUse, shotPath, stepPlanned, task } from './play.ts';
import type { Plan } from './play.ts';
import { bendPoint } from './render/bend.ts';
import { Actors } from './render/actors.ts';
import { Fx } from './render/fx.ts';
import { Gfx, Rig } from './render/gfx.ts';
import { Stage } from './render/stage.ts';
import { createUI } from './ui/index.ts';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const audio = createAudio(), gfx = new Gfx(canvas), stage = new Stage(), ctl = new Controls(canvas);
const actors: ActorsApi = new Actors(), fx: FxApi = new Fx();
const ui = createUI(document.getElementById('ui')!, {
  solo: () => enter('solo'), create: () => enter(null), join: (code) => enter(code), leave: () => { net.send({ t: 'leave' }); toMenu(); },
  resume: () => { local.paused = false; ui.pause(false); ctl.lock(); }, again: () => net.send({ t: 'again' }),
  prefs: (p) => { audio.volumes(p.master, p.music, p.sfx); gfx.setQuality(p.quality); if (room) net.send({ t: 'profile', name: p.name, skin: p.crew }); },
  sound: (k) => audio.play(k),
});
gfx.scene.add(stage.root, actors.root, fx.root);
gfx.setQuality(ui.prefs.quality);
audio.volumes(ui.prefs.master, ui.prefs.music, ui.prefs.sfx);

// ── mạng ──
const menuSeed = Math.floor(Math.random() * 0x7fffffff);
const online = new Net<ClientMsg, ServerMsg>('homebound'), local = new LocalNet(menuSeed);
let net: Net<ClientMsg, ServerMsg> | LocalNet = online;
let room: RoomInfo | null = null, me = 0, born = 0;
/** việc định làm sau khi chào server: chuỗi rỗng = tạo phòng, mã = vào phòng, null = không */ let intent: string | null = null;

// ── cảnh ──
let map!: MapData, world!: World, rig!: Rig, built = -1, building: Promise<void> = Promise.resolve(), ready = false, playing = false;
async function build(seed: number, progress: (k: number) => void): Promise<void> {
  if (seed === built) return;
  built = seed;
  const m = buildMap(seed);
  await stage.build(m, progress);
  map = m; world = new World(m);
  actors.ground(m.height);
  const yaw = rig?.yaw;
  rig = new Rig(m);
  if (yaw !== undefined) rig.yaw = yaw;
  await gfx.renderer.compileAsync(gfx.scene, gfx.camera);
}

// ── trạng thái trận ──
const pred = new Predictor<World, MoveState, Input, Plan, ReturnType<typeof stepPlanned>>({ step: stepPlanned, dt: DT, snap: 1.5, batch: BATCH, start: newMove({ x: 0, z: 0 }) });
const mates = new Remotes<SnapPlayer>({ interp: INTERP, snap: 4 }), foes = new Remotes<SnapFoe>({ interp: INTERP, snap: 4 });
const cores = new Remotes<SnapCore & { id: number; yaw: number }>({ interp: INTERP, snap: 4 });
const plan: Plan = { opts: { mode: 'free', px: 0, pz: 0 }, next: null };
interface Snap { now: number; ack: number; rev: number; wake: number; p: SnapPlayer[]; c: SnapCore }
let snap: Snap | null = null, placed = false;
let buttons = 0, sent = -1, held = 0, cool = 0, en = VITALS.max, help = 0, aimTo: V3 = { x: 0, y: 0, z: 0 }, blocked = false;
/** input đã bắn mà server chưa trả lời: trừ pin trước */ let shots: number[] = [];
/** q của input vừa tạo */ let seq = 0;
/** lúc còn banner thì không lặp câu đó ở dòng việc tiếp theo */ let bannerUntil = 0;
let myHit = 0, step = 0, breath = 0, creak = 0, mood = 0, docked = false;
/** chỗ bạn khiêng và lõi đang vẽ */
const mate = { x: 0, z: 0, id: 0 }, coreAt = { x: 0, y: 0, z: 0 };
/** máy thử: ghi đè phím và chuột */
let bot: { b: number; mx: number; mz: number; at?: V3 | null; yaw?: number; pitch?: number } | null = null;
/** sai số dự đoán theo việc đang làm, cho máy thử */
const errors: Record<string, { n: number; sum: number; max: number }> = {};

const self = () => snap?.p.find((p) => p.id === me);
/** người khiêng cùng mình; vừa bấm đỡ đầu kia mà snapshot chưa kịp báo thì là người đang cầm */
const partnerId = (c: SnapCore) => (c.a === me ? c.b : c.b === me ? c.a : plan.next?.mode === 'duo' ? c.a : 0);
const nameOf = (id: number) => room?.players.find((p) => p.id === id)?.name ?? 'bạn';
const crewOf = (id: number) => (room?.players.find((p) => p.id === id)?.skin ?? 0) % CREW.length;

function reset(): void {
  snap = null; placed = false; ready = false; playing = false; shots = []; plan.next = null; sent = -1; held = 0; cool = 0; help = 0; docked = false; mate.id = 0; bot = null;
  mates.clear(); foes.clear(); cores.clear(); actors.clear();
}
function toMenu(): void {
  net.close(); local.paused = false; net = online; intent = null; room = null; reset();
  ctl.unlock(); ui.room(null, 0); ui.joining(null); ui.screen('menu'); ui.pause(false); ui.connected(true);
  audio.power(false); audio.mood(0); stage.power(false, true); history.replaceState(null, '', location.pathname);
}
/** 'solo', null = tạo phòng, còn lại là mã phòng */
function enter(code: string | null): void {
  reset();
  net.close();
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
      else net.send({ t: 'create' });
      break;
    }
    case 'room':
      room = m.room;
      if (!room) return;
      net.follow(room.code);
      if (net === online) history.replaceState(null, '', `?room=${room.code}`);
      ui.joining(null);
      ui.room(net === online ? room : null, me);
      actors.cast(new Map(room.players.map((p) => [p.id, p.skin % CREW.length])));
      break;
    case 'map': {
      born = m.born;
      placed = false; ready = false;
      const n = net;
      if (m.seed !== built) ui.screen('loading');
      building = building.then(() => build(m.seed, (k) => ui.loading(k))).then(() => { if (net === n) ready = true; });
      break;
    }
    case 's': onSnap(m); break;
    case 'ev': for (const e of m.l) onEvent(e); break;
    case 'error': ui.toast(m.msg, 'bad'); if (!room || m.msg === 'Không tìm thấy phòng') toMenu(); break;
  }
}
function onSnap(m: Extract<ServerMsg, { t: 's' }>): void {
  const first = !snap;
  snap = { now: m.now, ack: m.ack, rev: m.me.rev, wake: m.me.wake, p: m.p, c: m.c };
  mates.push(m.now, m.p); foes.push(m.now, m.f); cores.push(m.now, [{ ...m.c, id: 0, yaw: 0 }]);
  if (!!m.c.docked !== docked || first) {
    docked = !!m.c.docked;
    stage.power(docked, first); audio.power(docked);
  }
  if (!ready) return;
  shots = shots.filter((q) => q > m.ack);
  const s = m.p.find((p) => p.id === me);
  if (s) en = Math.max(0, s.en - shots.length * GUN.cost);
  const c = m.c, down = m.me.wake > 0, other = m.p.find((p) => p.id === partnerId(c));
  plan.opts = { mode: modeFor(c, me, down), px: other?.x ?? 0, pz: other?.z ?? 0, core: c.docked || (!c.a && !c.b) ? { x: c.x, z: c.z } : null };
  if (plan.next && m.ack > plan.next.q) plan.next = null;
  if (!placed) { placed = true; pred.reset(m.me.m); rig.snap(m.me.m); Object.assign(coreAt, c); return; }
  if (!playing) return;
  pred.reconcile(m.me.m, m.ack, world, plan);
  const v = Math.hypot(m.me.m.vx, m.me.m.vz), k = plan.opts.mode === 'duo' || plan.opts.mode === 'drag' ? 'carry' : v > 4.5 ? 'run' : v > 0.5 ? 'walk' : 'still';
  const e = errors[k] ??= { n: 0, sum: 0, max: 0 };
  e.n++; e.sum += pred.lastError; e.max = Math.max(e.max, pred.lastError);
}
function onEvent(e: GameEvent): void {
  if (!ready) return;
  const foe = (id: number) => foes.latest.get(id);
  const who = (id: number) => (id === me ? pred.view : mates.latest.get(id)) ?? null;
  switch (e.e) {
    case 'shot':
      if (e.id === me) { if (e.hit === 'foe') { myHit = performance.now(); ui.hitmarker(false); } break; }
      fx.bolt(e.from, e.to, e.hit); actors.shoot(e.id); audio.play('shot', e.from);
      break;
    case 'foeHit': { const f = foe(e.id); actors.foeHit(e.id); if (f) { fx.splat({ x: f.x, y: f.y + 0.6, z: f.z }); audio.play('hitFoe', f); } break; }
    case 'foeDie': audio.play('foeDie', foe(e.id)); if (performance.now() - myHit < 150) ui.hitmarker(true); break;
    case 'foeTele': audio.play('foeTele', foe(e.id)); break;
    case 'hurt': {
      actors.hurt(e.id); audio.play('hurt', who(e.id));
      const f = foe(e.foe);
      if (e.id === me) { if (f) ui.hurt(bearing(pred.view, f, rig.yaw)); if (ui.prefs.shake) rig.shake(0.7); }
      break;
    }
    case 'down': audio.play('down', who(e.id)); if (e.id !== me) ui.toast(`${nameOf(e.id)} đã gục${e.why === 'o2' ? ' vì hết oxy' : ''}`, 'bad'); break;
    case 'up': audio.play('up', who(e.id)); if (e.by === me && e.id !== me) ui.toast(`Đã kéo ${nameOf(e.id)} dậy`, 'good'); break;
    case 'wake': if (e.id === me) ui.toast('Bạn tỉnh lại ở trại'); break;
    case 'grab': audio.play('grab', coreAt); if (e.duo && e.id !== me) ui.toast(`${nameOf(e.id)} đỡ đầu kia`, 'good'); break;
    case 'drop': audio.play('drop', coreAt); if (e.why === 'strain') { ui.toast('Tuột tay! Hai người đi cùng nhịp nhé', 'bad'); if (ui.prefs.shake) rig.shake(0.4); } break;
    case 'dock': audio.play('dock'); fx.dock({ x: map.dock.x, y: map.height(map.dock.x, map.dock.z), z: map.dock.z }); ui.banner('Trại đã sáng đèn', 'Lõi lò đã về nhà'); bannerUntil = performance.now() + 4800; break;
    case 'reset': ui.toast('Chơi lại từ đầu'); break;
  }
}

// ── một khung khi đang chơi ──
const eye = new THREE.Vector3(), fwd = new THREE.Vector3(), muzzle = new THREE.Vector3(), proj = new THREE.Vector3();
const me3: V3 = { x: 0, y: 0, z: 0 };
const shownFoes: SnapFoe[] = [];
function play(dt: number): void {
  const s = snap!, view = net.view, look = ctl.look(), paused = local.paused && net === local;
  if (!ui.busy) rig.look(look.dx, look.dy, ui.prefs.sens);
  if (bot?.yaw !== undefined) rig.yaw = bot.yaw;
  if (bot?.pitch !== undefined) rig.pitch = bot.pitch;
  shownFoes.length = 0;
  for (const f of foes.latest.values()) shownFoes.push(foes.at(f.id, view)!);
  const down = s.wake > 0;

  // người khiêng cùng: vị trí mới nhất đẩy tới hiện tại theo vận tốc
  const c = s.c, partner = s.p.find((p) => p.id === partnerId(c));
  if (partner) {
    const ahead = clamp(net.time - s.now, 0, 0.3), x = partner.x + partner.vx * ahead, z = partner.z + partner.vz * ahead, k = mate.id === partner.id ? damp(14, dt) : 1;
    mate.x += (x - mate.x) * k; mate.z += (z - mate.z) * k; mate.id = partner.id;
    plan.opts.px = mate.x; plan.opts.pz = mate.z;
  } else mate.id = 0;

  // ngắm: điểm tâm màn hình chỉ, rồi yaw và pit tính từ nòng
  gfx.camera.getWorldDirection(fwd); eye.copy(gfx.camera.position);
  aimTo = bot?.at ?? aimPoint(world, eye, fwd, Math.hypot(pred.m.x - eye.x, pred.m.z - eye.z), shownFoes);
  const aim = aimAngles(pred.m, aimTo);
  blocked = world.rayGround({ x: pred.m.x, y: pred.m.y + BODY.muzzle, z: pred.m.z }, { x: Math.sin(aim.yaw) * Math.cos(aim.pit), y: Math.sin(aim.pit), z: Math.cos(aim.yaw) * Math.cos(aim.pit) }, aim.dist) < aim.dist - 0.4;

  if (!paused) pred.frame(dt, world, plan, (q) => {
    buttons = bot ? bot.b : ctl.buttons();
    const mv = bot ?? ctl.move(rig.yaw);
    seq = q;
    return { q, b: ui.busy && !bot ? 0 : buttons, mx: mv.mx, mz: mv.mz, yaw: aim.yaw, pit: aim.pit, v: net.view - INTERP };
  }, (l) => { if (l.length) net.send({ t: 'in', i: l }); }, (o) => {
    const b = buttons, pressed = b & ~held, mode = plan.next?.mode ?? plan.opts.mode, q = seq;
    held = b;
    cool = Math.max(0, cool - DT);
    if (pressed & BTN.USE && !down) {
      const near = s.p.some((p) => p.id !== me && p.f & F.DOWN && Math.hypot(p.x - pred.m.x, p.z - pred.m.z) <= DOWN.range);
      const next = predictUse(s.c, me, pred.m, near);
      if (next) plan.next = { q, mode: next };
      const other = next === 'duo' ? s.p.find((p) => p.id === s.c.a) : undefined;
      if (other) { plan.opts.px = mate.x = other.x; plan.opts.pz = mate.z = other.z; mate.id = other.id; }
    }
    if (b & BTN.FIRE && !down && mode === 'free' && pred.m.stun <= 0 && cool < 1e-6) {
      if (en >= GUN.cost) {
        cool = GUN.every; en -= GUN.cost; shots.push(q);
        const path = shotPath(world, pred.m, aim.yaw, aim.pit, shownFoes);
        actors.shoot(me); fx.bolt(actors.muzzle(me, muzzle), path.to, path.hit); audio.play('shot');
      } else if (pressed & BTN.FIRE) audio.play('empty');
    }
    if (o.jumped) audio.play('jump');
    if (o.landed > 3) { audio.play('land'); fx.land(pred.m); }
    // đổi nút thì gửi ngay, không đợi đủ gói
    if (b !== sent) { sent = b; const l = pred.take(); if (l.length) net.send({ t: 'in', i: l }); }
  });

  const v = pred.view, m = pred.m;
  me3.x = v.x; me3.y = v.y; me3.z = v.z;
  const mode = down ? 'down' : plan.next?.mode ?? plan.opts.mode, aimNow = mode === 'free' && aiming(buttons), speed = Math.hypot(m.vx, m.vz);
  const players: SnapPlayer[] = s.p.map((p) => {
    if (p.id === me) return { ...p, x: v.x, y: v.y, z: v.z, yaw: m.yaw, pit: aim.pit, vx: m.vx, vz: m.vz, f: (buttons & BTN.RUN && speed > 4 ? F.RUN : 0) | (m.air ? F.AIR : 0) | (aimNow ? F.AIM : 0) | (down ? F.DOWN : 0) | (mode === 'drag' ? F.DRAG : 0) | (mode === 'duo' ? F.DUO : 0) | (p.f & F.HELP) };
    const at = mates.at(p.id, view) ?? p;
    return p.id === mate.id ? { ...at, x: mate.x, z: mate.z, y: map.height(mate.x, mate.z) } : at;
  });
  const core = drawCore(s.c, players, view);
  actors.update({ players, foes: shownFoes, core, me }, dt);
  rig.update(gfx.camera, me3, aimNow, dt);
  sounds(dt, s, core, speed, players);
  hud(s, players, down, aimNow, dt);
}
/** lõi vẽ theo người đang vẽ, không lấy thẳng từ snapshot, để không rung */
const drawn: SnapCore = { x: 0, y: 0, z: 0, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0 };
function drawCore(c: SnapCore, players: SnapPlayer[], view: number): SnapCore {
  const a = players.find((p) => p.id === c.a), b = players.find((p) => p.id === c.b);
  Object.assign(drawn, c);
  if (a && b) {
    coreAt.x = (a.x + b.x) / 2; coreAt.z = (a.z + b.z) / 2; coreAt.y = Math.max(map.height(coreAt.x, coreAt.z), (a.y + b.y) / 2) + 0.55;
  } else if (a && a.id === me) {
    const dx = coreAt.x - a.x, dz = coreAt.z - a.z, d = Math.hypot(dx, dz);
    if (d > CORE.trail) { coreAt.x = a.x + (dx / d) * CORE.trail; coreAt.z = a.z + (dz / d) * CORE.trail; }
    const body = { x: coreAt.x, z: coreAt.z, vx: 0, vz: 0 };
    world.push(body, CORE.r, map.height(coreAt.x, coreAt.z));
    coreAt.x = body.x; coreAt.z = body.z; coreAt.y = map.height(coreAt.x, coreAt.z);
  } else Object.assign(coreAt, pick3(cores.at(0, view) ?? c));
  drawn.x = coreAt.x; drawn.y = coreAt.y; drawn.z = coreAt.z;
  return drawn;
}
const pick3 = (p: V3): V3 => ({ x: p.x, y: p.y, z: p.z });

function sounds(dt: number, s: Snap, core: SnapCore, speed: number, players: SnapPlayer[]): void {
  audio.listener(pred.view, rig.yaw);
  if (!pred.m.air && speed > 0.8 && (step += speed * dt) > (speed > 4.5 ? 1.7 : 1.2)) { step = 0; audio.play('step'); if (speed > 4.5) fx.dust(pred.view, 2); }
  const me0 = self();
  if (me0 && me0.o2 < 30 && s.wake === 0 && (breath -= dt) <= 0) { breath = me0.o2 < 15 ? 1.4 : 2.6; audio.play('breath'); if (me0.o2 < 20) audio.play('lowO2'); }
  if (core.b && core.strain > 0.35 && (creak -= dt) <= 0) { creak = 0.6; audio.play('creak', core, { vol: core.strain }); }
  const chased = shownFoes.some((f) => (f.st === 1 || f.st === 2 || f.st === 3) && players.some((p) => p.id === me && Math.hypot(p.x - f.x, p.z - f.z) < 11));
  mood += ((chased ? 1 : 0) - mood) * damp(chased ? 2 : 0.4, dt);
  audio.mood(mood);
}

const tags: Tag[] = [];
function hud(s: Snap, players: SnapPlayer[], down: boolean, aimNow: boolean, dt: number): void {
  const my = players.find((p) => p.id === me);
  if (!my) return;
  const t = task(s.c, my, players, nameOf, map.core, down);
  help = t.help && buttons & BTN.USE ? Math.min(1, help + dt / DOWN.help) : Math.max(0, help - dt / DOWN.help);
  const to = t.to;
  ui.hud({
    hp: my.hp, o2: my.o2, en: Math.round(en), inCamp: Math.hypot(my.x, my.z) <= CAMP_R, goal: down || performance.now() < bannerUntil ? '' : t.goal,
    goalDir: to ? bearing(my, to, rig.yaw) : 0, goalDist: to ? Math.hypot(to.x - my.x, to.z - my.z) : 0,
    prompt: t.prompt, hold: down ? s.rev : help, aiming: aimNow, strain: s.c.b && (s.c.a === me || s.c.b === me) ? s.c.strain : -1,
    down: down ? Math.max(0.1, s.wake - net.time) : 0,
  });
  tags.length = 0;
  const W = innerWidth, H = innerHeight, cam = gfx.camera.position;
  for (const p of players) {
    if (p.id === me) continue;
    proj.set(p.x, p.y + 2.1, p.z);
    const dx = proj.x - cam.x, dy = proj.y - cam.y, dz = proj.z - cam.z, d = Math.hypot(dx, dy, dz);
    const seen = d < 1 || world.rayGround(cam, { x: dx / d, y: dy / d, z: dz / d }, d) > d - 0.6;
    bendPoint(proj, cam).applyMatrix4(gfx.camera.matrixWorldInverse);
    const behind = proj.z > 0;
    proj.applyMatrix4(gfx.camera.projectionMatrix);
    let x = ((proj.x + 1) / 2) * W, y = ((1 - proj.y) / 2) * H;
    if (behind) { x = proj.x > 0 ? -100 : W + 100; y = H - 100; }
    tags.push({ id: p.id, name: nameOf(p.id), color: CREW[crewOf(p.id)].color, x, y, down: !!(p.f & F.DOWN), seen });
  }
  ui.tags(tags);
  const cross = document.querySelector<HTMLElement>('.hb-cross');
  if (cross) cross.style.opacity = blocked ? '0.35' : '';
}

// ── menu: ba phi hành gia đứng trong trại, camera lượn nhẹ ──
const HERO = { x: -0.5, z: -4.5 };
const still: Frame = { players: [], foes: [], core: { x: 0, y: -50, z: 0, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0 }, me: 0 };
const step3 = [0, 0, 0];
let chosen = -1;
let menuT = 0, fly = 1;
const flyFrom = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 40 };
function menu(dt: number): void {
  menuT += dt;
  const sway = Math.sin(menuT * 0.11) * 0.2, cam = gfx.camera;
  // người đứng lệch phải màn hình, chừa bên trái cho bảng chọn
  const fx0 = Math.sin(sway), fz0 = Math.cos(sway), rx = -fz0, rz = fx0, dist = 6.2;
  const half = Math.tan((40 * Math.PI) / 360) * dist * cam.aspect, centre = half * 0.36;
  const px = HERO.x - fx0 * dist - rx * centre, pz = HERO.z - fz0 * dist - rz * centre, gy = map.height(HERO.x, HERO.z);
  cam.position.set(px, gy + 1.9, pz);
  cam.lookAt(px + fx0 * dist, gy + 1.1, pz + fz0 * dist);
  if (cam.fov !== 40) { cam.fov = 40; cam.updateProjectionMatrix(); }
  still.players.length = 0;
  const gap = Math.min(1.25, half * 0.34);
  for (let i = 0; i < 3; i++) {
    const picked = i === ui.prefs.crew;
    step3[i] += ((picked ? 0.7 : 0) - step3[i]) * damp(6, dt);
    const x = HERO.x + rx * (i - 1) * gap - fx0 * step3[i], z = HERO.z + rz * (i - 1) * gap - fz0 * step3[i];
    still.players.push({ id: i + 1, x, y: map.height(x, z), z, yaw: Math.atan2(px - x, pz - z), pit: 0, vx: 0, vz: 0, f: 0, hp: 100, o2: 100, en: 100 });
  }
  actors.cast(CAST);
  actors.update(still, dt);
  // con vừa chọn vẫy tay chào
  if (chosen !== ui.prefs.crew) actors.wave((chosen = ui.prefs.crew) + 1);
}
const CAST = new Map([[1, 0], [2, 1], [3, 2]]);
/** con phi hành gia dưới con trỏ, -1 = không */
function hovered(e: PointerEvent): number {
  if (!map || playing || (e.target as HTMLElement).closest('.hb-card, .hb-modal')) return -1;
  let best = -1, bd = Infinity;
  for (const p of still.players) {
    proj.set(p.x, p.y + 0.9, p.z);
    bendPoint(proj, gfx.camera.position).project(gfx.camera);
    const x = ((proj.x + 1) / 2) * innerWidth, y = ((1 - proj.y) / 2) * innerHeight;
    const tall = innerHeight * 0.2, d = Math.abs(e.clientX - x);
    if (d < tall * 0.45 && Math.abs(e.clientY - y) < tall && d < bd) { bd = d; best = p.id - 1; }
  }
  return best;
}
addEventListener('pointermove', (e) => { if (!playing) document.body.style.cursor = hovered(e) >= 0 ? 'pointer' : ''; });
addEventListener('pointerdown', (e) => { const i = hovered(e); if (i >= 0) { audio.play('uiClick'); ui.pick(i); } });

// ── vòng lặp ──
ctl.busy = () => ui.busy;
ctl.onPause = () => { if (!playing) return; ui.pause(true); ctl.unlock(); if (net === local) local.paused = true; };
canvas.addEventListener('webglcontextrestored', () => location.reload());
addEventListener('resize', () => gfx.resize());
let last = performance.now();
const walkers: V3[] = [], focus: V3 = { x: 0, y: 0, z: 0 };
function frame(t: number): void {
  requestAnimationFrame(frame);
  const dt = clamp((t - last) / 1000, 0, 0.1);
  last = t;
  if (net === local) local.tick(dt);
  if (!playing && ready && snap && placed) start();
  if (playing) play(dt);
  else if (map) menu(dt);
  if (map) {
    const night = playing ? nightAt(net.time - born) : 0.15;
    walkers.length = 0;
    if (playing) { walkers.push(pred.view); focus.x = pred.view.x; focus.y = pred.view.y; focus.z = pred.view.z; }
    else { for (const p of still.players) walkers.push(p); focus.x = HERO.x; focus.y = map.height(HERO.x, HERO.z); focus.z = HERO.z; }
    if (fly < 1 && playing) {
      fly = Math.min(1, fly + dt / 1.4);
      const k = smooth(0, 1, fly), cam = gfx.camera, fov = cam.fov;
      cam.position.lerpVectors(flyFrom.pos, cam.position, k);
      cam.quaternion.slerpQuaternions(flyFrom.quat, cam.quaternion, k);
      cam.fov = flyFrom.fov + (fov - flyFrom.fov) * k; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    }
    gfx.night(night);
    stage.update(t / 1000, dt, night, walkers);
    fx.update(dt, gfx.camera);
    gfx.adapt();
    gfx.render(dt, focus);
  }
  ui.render(gfx.renderer, dt);
}
function start(): void {
  playing = true; fly = 0; chosen = -1; document.body.style.cursor = '';
  flyFrom.pos.copy(gfx.camera.position); flyFrom.quat.copy(gfx.camera.quaternion); flyFrom.fov = gfx.camera.fov;
  rig.yaw = Math.PI * 0.75; rig.pitch = -0.1; rig.snap(pred.m);
  actors.clear(); actors.cast(new Map(room?.players.map((p) => [p.id, p.skin % CREW.length])));
  ui.screen('game'); ctl.lock();
}

visit('homebound');
saveProfile(loadProfile());
ui.screen('loading');
// màn tải cũng cần ui.render mỗi khung
requestAnimationFrame(frame);
await (building = Promise.all([actors.load(), build(menuSeed, (k) => ui.loading(k))]).then(() => actors.ground(map.height)));
ui.screen('menu');
const linked = new URLSearchParams(location.search).get('room')?.toUpperCase();
if (linked) enter(linked);

Object.assign(window, { __game: {
  get net() { return net; }, get room() { return room; }, get me() { return me; }, get playing() { return playing; }, get snap() { return snap; }, get map() { return map; }, get world() { return world; }, get rig() { return rig; },
  get blocked() { return blocked; }, get aim() { return aimTo; }, get en() { return en; }, get foes() { return shownFoes; }, get core() { return drawn; },
  path: PATH, pred, gfx, stage, actors, fx, audio, ui, ctl, errors, local,
  set bot(v: typeof bot) { bot = v; },
  solo: () => enter('solo'), create: () => enter(null), join: (code: string) => enter(code), again: () => net.send({ t: 'again' }),
} });
