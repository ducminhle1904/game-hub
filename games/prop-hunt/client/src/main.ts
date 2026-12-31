// Nối dây: mạng ↔ dự đoán ↔ cảnh 3D ↔ UI ↔ âm thanh.
import * as THREE from 'three';
import { F } from '../../shared/types.ts';
import type { Ability, Act, ClientMsg, Decoy, GameEvent, Input, RoomInfo, RoomListing, SelfState, ServerMsg, SnapPlayer, Team, V3 } from '../../shared/types.ts';
import { ABILITIES, DT, EMOTES, FX, HUMAN, HUNTER_ABILITIES, INTERP, INTERP_MAX, PICKUPS, PROP_ABILITIES, TAUNTS, WEAPONS } from '../../shared/config.ts';
import { bodyOf, isOccluder, labelOf, sizeOf } from '../../shared/catalog.ts';
import { isSoft, traceStill } from '../../shared/flight.ts';
import { World, hitOf, hitSolid, newMove, rayBox, solidsOfModel, step } from '../../shared/world.ts';
import { aimShot, aimedAt, inReach as canReach } from '../../shared/aim.ts';
import type { Cast, Key } from '../../shared/aim.ts';
import type { Solid, StepOpts, StepOut } from '../../shared/world.ts';
import { buildMap, mapById } from '../../shared/maps/index.ts';
import type { HudState, SoundKey, UIApi } from './contracts.ts';
import { createUI } from './ui/index.ts';
import { createJuice, RECOIL } from '@hub/core/juice.ts';
import { MOMENTS } from './feel.ts';
import { createAudio } from './audio/index.ts';
import { Net } from '@hub/core/net/client.ts';
import { Predictor, Remotes } from '@hub/core/net/predict.ts';
import { Controls } from './controls.ts';
import { visit } from '@hub/core/profile.ts';
import { setupPhone } from '@hub/core/input/phone.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { rankTaps } from './touch-logic.ts';
import { catchUp } from './late.ts';
import type { Late } from './late.ts';
import { recordMatch } from '../../hub/progress.ts';
import { Gfx, IsoRig } from './render/gfx.ts';
import { Stage } from './render/stage.ts';
import { AmbientFx } from './render/ambient.ts';
import { Actor, TEAM_COLOR, ghostProps, propMesh } from './render/actors.ts';
import { Fx } from './render/fx.ts';
import { loadChar, loadModels, modelMesh } from './render/assets.ts';
import { U } from './render/materials.ts';

const canvas = document.getElementById('view') as HTMLCanvasElement;
const gfx = new Gfx(canvas), rig = new IsoRig(), fx = new Fx(), net = new Net<ClientMsg, ServerMsg>('prop-hunt'), pred = new Predictor({ step, dt: DT, snap: 3, start: newMove({ x: 0, y: 0, z: 0 }), batch: 3 }), remotes = new Remotes<SnapPlayer>({ interp: INTERP, max: INTERP_MAX, snap: 3 }), ctl = new Controls(canvas), audio = createAudio();
gfx.scene.add(fx.root);
Actor.guest = (put) => gfx.guest(put);

let me = 0, room: RoomInfo | null = null, self: SelfState | null = null;
let stage: Stage | null = null, world: World | null = null, ambient: AmbientFx | null = null, stageKey = '', playing = false;
const actors = new Map<number, Actor>(), decoys = new Map<number, { d: Decoy; o: THREE.Group }>(), broken = new Set<number>(), used = new Map<number, 0 | 1>();
let lastRound: Extract<ServerMsg, { t: 'round' }> | null = null;
/** việc tới khi vòng mới chưa chơi được: cảnh còn nạp, hoặc danh sách phòng chưa sang vòng này nên chưa biết phe */ let late: Late[] | null = null;
let locked = false, lockYaw = 0, weapon = 0, nextFire = 0, specId = 0, whistleAt = 0, deadAt = 0, aim: V3 = { x: 0, y: 0, z: 0 }, hoverProp = -1, hoverUse = -1, xrayUntil = 0;
const stepDist = new Map<number, number>();
const v3 = (x: number, y: number, z: number): V3 => ({ x, y, z });
// input đang gộp đi trước, để server nhận đúng thứ tự
const act = (a: Act) => { const i = pred.take(); if (i.length) net.send({ t: 'in', i }); net.send({ t: 'act', a }); };
const player = (id: number) => room?.players.find((p) => p.id === id);
const nameOf = (id: number) => player(id)?.name ?? '???';
const myTeam = (): Team => player(me)?.team ?? 'spec';

const ui: UIApi = createUI(document.getElementById('ui')!, {
  ctl,
  prefs: (p) => { audio.volumes(p.master, p.music, p.sfx); if (p.quality !== quality || p.auto !== auto) gfx.setQuality((quality = p.quality), !p.auto); auto = p.auto; net.send({ t: 'profile', name: p.name, skin: p.skin }); },
  refreshRooms: () => void refreshRooms(), create: () => enter(null), join: (code) => enter(code),
  leave: () => { net.send({ t: 'leave' }); toMenu(); }, settings: (settings) => net.send({ t: 'settings', settings }), ready: (on) => net.send({ t: 'ready', on }),
  start: () => net.send({ t: 'start' }), stop: () => net.send({ t: 'stop' }), kick: (id) => net.send({ t: 'kick', id }), chat: (text) => net.send({ t: 'chat', text }),
  taunt: (n) => act({ k: 'taunt', n }), emote: (n) => act({ k: 'emote', n }), resume: () => {},
  scoreboard: (on) => ui.scoreboard(on), wheel: () => { if (playing && !ui.busy && alive()) ui.wheel(true); }, pause: () => { if (playing) ui.pause(); }, openChat: () => { if (playing && !ui.busy) ui.openChat(); },
  sound: (k) => audio.play(({ hover: 'uiHover', click: 'uiClick', back: 'uiBack', open: 'uiOpen', error: 'uiError' } as const)[k]),
});
let quality = ui.prefs.quality, auto = ui.prefs.auto;
gfx.setQuality(quality); audio.volumes(ui.prefs.master, ui.prefs.music, ui.prefs.sfx);
ctl.busy = () => ui.busy;
const phone = setupPhone();
const sfx = (k: SoundKey, p?: V3 | null, o?: { vol?: number; rate?: number; range?: number }) => audio.play(k, p ?? null, o);

// ───────── Dựng / đổi cảnh ─────────
/** Lượt nạp đang chạy, mỗi lúc một lượt: lượt mới thay lượt cũ, lượt cũ nạp xong thì bỏ. */
type Loading = { key: string; onP?: (p: number) => void; done: Promise<void> };
let loading: Loading | null = null;
/** Xong khi cảnh cần đã dựng, hoặc khi lượt này bị lượt khác thay. */
function showStage(id: string, seed: number, onP?: (p: number) => void): Promise<void> {
  const key = `${id}:${seed}`;
  if (stageKey === key) { loading = null; return Promise.resolve(); } // đang đứng ở cảnh này: bỏ lượt nạp dở, không để nó đè lên
  if (loading?.key === key) { loading.onP = onP; return loading.done; } // nối lại lúc đang nạp: chờ chung, đừng coi như đã xong
  const mine: Loading = { key, onP, done: Promise.resolve() }; loading = mine;
  return mine.done = buildStage(id, seed, mine).finally(() => { if (loading === mine) loading = null; });
}
async function buildStage(id: string, seed: number, mine: Loading): Promise<void> {
  const map = buildMap(id, seed), next = new Stage(map);
  await Promise.all([next.build((p) => mine.onP?.(p * 0.9)), loadModels(['gear/smokebomb'])]);
  if (loading !== mine) { next.dispose(); return; }
  stage?.dispose(); ambient?.dispose(); ambient = null; clearWorld();
  stage = next; world = new World(map); stageKey = mine.key; loading = null;
  const w = world, soft = map.placed.flatMap((p, i) => (isSoft(p) ? [hitOf(p.m, p.x, p.y, p.z, (p.r * Math.PI) / 180, p.s, i)] : []));
  fx.cast = (o, d, len) => traceStill(w, soft, broken, [...decoys.values()].map((q) => q.d), o, d, len);
  gfx.scene.add(next.root); gfx.setEnv(map.env);
  if (map.env.ambient !== 'none') { ambient = new AmbientFx(map.env.ambient); gfx.scene.add(ambient.points); }
  for (const it of map.interact) setUse(it.id, it.init, true);
  gfx.guest(fx.warmGroup()); gfx.guest(ghostProps(new Set(map.placed.filter((p) => p.prop).map((p) => p.m))));
  // vào trận thì chờ đủ mọi thứ; cảnh nền của menu, sảnh chỉ chờ phần đang thấy
  await gfx.settle({ all: lastRound !== null, progress: (k) => mine.onP?.(0.9 + k * 0.1) });
}
function clearWorld(): void {
  for (const a of actors.values()) a.dispose(); actors.clear(); for (const d of decoys.values()) d.o.removeFromParent(); decoys.clear();
  fx.clear(); gfx.shaker.clear(); gfx.flare.clear(); audio.stopLoops(); remotes.clear(); broken.clear(); used.clear(); stepDist.clear(); hover(-1);
}
function setUse(id: number, st: 0 | 1, instant: boolean): void {
  if (!stage || !world) return; const it = stage.map.interact.find((i) => i.id === id); if (!it) return;
  used.set(id, st); stage.setUse(id, st, instant); world.setInteract(id, st);
  if (it.fx) fx.setLoop(id, st ? it.fx.kind : null, v3(it.x + it.fx.dx, it.y + it.fx.dy, it.z + it.fx.dz));
  const LOOP = ['radio', 'stove', 'tap', 'engine', 'computer', 'organ', 'alarm', 'blender'];
  if (it.sound && LOOP.includes(it.sound) && (it.kind === 'toggle' || it.kind === 'sound')) audio.loop('i' + id, st ? (it.sound as SoundKey) : null, it);
}
function addDecoy(d: Decoy): void { if (decoys.has(d.id)) return; const o = new THREE.Group(); decoys.set(d.id, { d, o }); void loadModels([d.m]).then(() => { o.add(propMesh(d.m, d.tint)); }); o.position.set(d.x, d.y, d.z); o.rotation.y = d.yaw; gfx.scene.add(o); }
function toMenu(): void { if (room) history.replaceState(null, '', location.pathname); room = null;playing = false; lastRound = null; self = null; clearWorld(); ui.screen('menu'); audio.music('menu'); audio.intensity(0); hangUp(); void refreshRooms(); void showStage('apartment', 7); }

async function beginRound(m: Extract<ServerMsg, { t: 'round' }>): Promise<void> {
  lastRound = m; late = []; playing = false; locked = false; chosen = -1; weapon = 0; specId = 0; deadAt = 0; whistleAt = 0; self = null; remotes.clear();
  const e = mapById(m.map); ui.screen('loading'); ui.loading(0, e.name); audio.music(null);
  if (stageKey === `${m.map}:${m.seed}`) stageKey = '';
  await showStage(m.map, m.seed, (p) => ui.loading(p, e.name));
  if (lastRound !== m || !stage) return;
  for (const [id, st] of m.used) setUse(id, st, true);
  for (const i of m.broken) breakProp(i, true);
  m.decoys.forEach(addDecoy); m.traps.forEach((t) => fx.addTrap(t, myTeam() === 'hunter')); m.pickups.forEach((p) => fx.addPickup(p));
  ui.loading(1, e.name); net.send({ t: 'loaded', round: m.round }); audio.music(stage.map.env.music); audio.intensity(0);
  playing = true; ui.screen('game'); rig.distTo = rig.dist = 40; settleLate();
}
function settleLate(): void {
  if (!late || !playing || !room || room.phase === 'lobby' || room.round !== lastRound?.round) return;
  const { apply, say } = catchUp(late, room.phase, net.time); late = null;
  for (const { e, at } of apply) switch (e.e) {
    case 'decoy': addDecoy(e.decoy); break;
    case 'decoyGone': decoys.get(e.id)?.o.removeFromParent(); decoys.delete(e.id); break;
    case 'trap': fx.addTrap(e.trap, myTeam() === 'hunter'); break;
    case 'trapGone': fx.removeTrap(e.id); break;
    case 'pickup': fx.addPickup(e.pickup); break;
    case 'pickupGone': fx.removePickup(e.id); if (e.by === me && e.kind === 'xray') xrayUntil = at + 5; break;
    case 'use': setUse(e.id, e.st, true); break;
    case 'break': breakProp(e.i, true); break;
    case 'kill': killFeed(e); if (e.id === me) deadAt = at; break;
    case 'respawn': if (e.id === me) deadAt = 0; break;
    case 'whistle': whistleAt = nextWhistle(at); break;
    case 'announce': tension(e.k); break;
  }
  if (say) announce(say.k, say.n);
}
function breakProp(i: number, silent: boolean): void {
  if (broken.has(i) || !stage || !world) return; broken.add(i); stage.breakProp(i); world.setOn('p', i, false);
  if (silent) return; const p = stage.map.placed[i]; fx.debris(p.m, p, sizeOf(p.m), 18);
  sfx(/bottle|jar|plate|bowl|glass|lamp|candle/.test(p.m) ? 'breakGlass' : /Can|bucket|pot|cargo|trash|dumpster/.test(p.m) ? 'breakMetal' : /pumpkin|sack|pillow|cactus|food/.test(p.m) ? 'breakSoft' : 'breakWood', p);
}

// ───────── Vào / rời phòng ─────────
/** mã phòng đang thử vào lại; quit = đang bỏ phòng cũ mà server còn giữ chỗ */
let rejoin = '', held = false, quit = false;
/** đang tạo ('') hoặc đang vào phòng mã này; null = không chờ gì */
let goal: string | null = null, waitT = 0;
/** Chỉ mở socket khi tạo hoặc vào phòng. limit = bao lâu không xong thì báo lỗi; vào bằng link thì cứ chờ. */
function enter(code: string | null, limit = true): void {
  settle(); quit = false; goal = code ?? ''; ui.joining(code === null ? 'create' : 'join'); net.open(code);
  if (limit) waitT = window.setTimeout(() => { toMenu(); ui.toast('Máy chủ không trả lời, thử lại nhé.', 'bad'); sfx('uiError'); }, 8000);
}
function settle(): void { goal = null; clearTimeout(waitT); ui.joining(null); }
function hangUp(): void { settle(); net.close(); ui.connected(true); }
/** Danh sách phòng hỏi bằng http; hỏi không được thì coi như chưa có phòng. */
async function refreshRooms(): Promise<void> {
  try {
    const res = await fetch('/api/rooms', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    const data = (await res.json()) as { lan: string[]; rooms: { game: string; code: string; host: string; players: number; info: Pick<RoomListing, 'map' | 'mode' | 'phase'> }[] };
    ui.lan(data.lan);
    ui.rooms(data.rooms.filter((r) => r.game === 'prop-hunt').map((r) => ({ ...r.info, code: r.code, host: r.host, players: r.players })));
  } catch { ui.rooms([]); }
}

// ───────── Tin nhắn từ server ─────────
net.onState = (up) => { ui.connected(up); if (up) net.send({ t: 'hello', name: ui.prefs.name, skin: ui.prefs.skin, token: net.token }); };
net.onTaken = () => dispatchEvent(new Event('ph:taken'));
net.onMsg = (m) => {
  switch (m.t) {
    case 'welcome': {
      me = m.id; ui.lan(m.lan);
      // Vào lại: bỏ hết trạng thái trận cũ, server sẽ gửi lại
      if (room) { playing = false; lastRound = null; self = null; clearWorld(); }
      if (goal === '' && !room) { if (m.resumed) { quit = true; net.send({ t: 'leave' }); } net.send({ t: 'create' }); break; }
      // resumed: chỉ vào phòng khác khi vừa mở link của phòng đó
      const code = m.resumed ? (room ? undefined : goal) : room?.code ?? goal;
      if (code) { rejoin = code; held = m.resumed; net.send({ t: 'join', code }); }
      break;
    }
    case 'room': {
      if (!m.room) { if (quit) quit = false; else if (room) toMenu(); break; }
      if (quit) break;
      settle(); net.follow(m.room.code);
      const was = room; room = m.room; ui.room(room, me);
      if (rejoin === room.code) rejoin = '';
      // ends đứng yên suốt lúc tổng kết: cùng mã + mốc = cùng một trận, nối lại hay F5 không cộng hai lần
      if (room.phase === 'matchEnd') recordMatch(`${room.code}:${Math.round(room.ends)}`, me, room.players);
      history.replaceState(null, '', `?room=${room.code}`);
      if (room.phase === 'lobby') { if (!was || was.phase !== 'lobby') { playing = false; lastRound = null; clearWorld(); ui.screen('lobby'); audio.music('menu'); audio.intensity(0); } void showStage(room.settings.map, 1); }
      if (was?.phase === 'hide' && room.phase === 'hunt') whistleAt = net.time + room.settings.whistle;
      settleLate();
      break;
    }
    case 'round': void beginRound(m); break;
    case 's': {
      if (!playing || !world) break;
      remotes.push(m.now, m.p, net.view); const mine = remotes.latest.get(me);
      if (m.me) { const first = !self; self = m.me; if (mine) { if (first || mine.f & F.DEAD) pred.reset(m.me.m); else pred.reconcile(m.me.m, m.ack, world, opts(mine)); weapon = mine.w; } }
      break;
    }
    case 'ev': if (late) for (const e of m.l) late.push({ e, at: net.time }); else if (playing) for (const e of m.l) onEvent(e); break;
    case 'chat': ui.chat(m.name, m.text, m.id === me); sfx('chat'); break;
    case 'error': {
      let msg = m.msg;
      // Không vào lại được: về menu, không đứng hình
      if (rejoin) { msg = `Không vào được phòng ${rejoin}: ${m.msg}`; rejoin = ''; if (held) { ui.toast(msg, 'bad'); break; } history.replaceState(null, '', location.pathname); if (room) toMenu(); }
      ui.toast(msg, 'bad'); sfx('uiError');
      if (!room) hangUp();
      break;
    }
    case 'deny': ui.toast(m.why, 'bad'); sfx('uiError'); break;
  }
};

const posOf = (id: number): V3 | null => { if (id === me && self && alive()) return pred.view; const s = remotes.at(id, net.view); return s ? v3(s.x, s.y, s.z) : null; };
const alive = (): boolean => { const s = remotes.latest.get(me); return !!s && !(s.f & F.DEAD) && myTeam() !== 'spec'; };
const chest = (p: V3): V3 => v3(p.x, p.y + 1, p.z);
const nextWhistle = (at: number) => at + (room && room.ends - at < 30 ? 8 : room?.settings.whistle ?? 25);
function killFeed(e: Extract<GameEvent, { e: 'kill' }>): void {
  const v = player(e.id), k = player(e.by);
  if (v) ui.feed({ killer: k && k.id !== v.id ? k.name : null, victim: v.name, how: e.how, killerTeam: k?.team ?? 'spec', victimTeam: v.team });
}
function onEvent(e: GameEvent): void {
  const isMe = (id: number) => id === me;
  switch (e.e) {
    case 'shot': {
      const a = actors.get(e.id), y = a?.s.yaw ?? 0, from = v3(e.from.x + Math.sin(y) * 0.9, e.from.y, e.from.z + Math.cos(y) * 0.9), W = WEAPONS[e.w];
      a?.shoot(e.w); sfx(W.id as SoundKey, e.from, { rate: 0.95 + Math.random() * 0.1 }); fx.spark(from, 5, 0xffd890, 3, 0.14, 0.18, 0); fx.smoke(from, 2, 0xffffff, 0.3, 1.2, 0.3);
      juice.fire(isMe(e.id) ? 'shot' : 'shotFar', isMe(e.id) ? { at: from, dir: RECOIL, k: [0.35, 0.7, 1, 0.5][e.w] } : { at: from });
      let first = true;
      const trail = (p: V3, q: V3) => fx.tracer(p, q, e.w === 2 ? 0xfff2b0 : 0xffc86a, e.w === 2 ? 0.1 : 0.05, e.w === 2 ? 190 : 120);
      if (e.via) trail(from, e.via);
      for (const h of e.hits) {
        trail(e.via ?? from, h); if (h.k === 'none') continue;
        fx.spark(h, e.w === 2 ? 12 : 5, h.k === 'player' ? 0xff5a6e : h.k === 'prop' ? 0xffffff : 0xffd890, 4, 0.12, 0.3); fx.smoke(h, 2, 0xe9dcc8, 0.28, 1.4, 0.35);
        if (first) { sfx(h.k === 'world' ? 'hitWorld' : h.k === 'player' ? 'hitPlayer' : 'hitProp', h, { rate: 0.9 + Math.random() * 0.2 }); first = false; }
        if (h.k === 'prop' && stage) { const i = placedAt(h); if (i >= 0) stage.shake(i, h.x - from.x, h.z - from.z); }
      }
      break;
    }
    case 'proj': fx.proj(e.pid, e.kind, e, v3(e.vx, e.vy, e.vz), e.turn); if (e.kind === 'orb') { actors.get(e.id)?.shoot(3); sfx('orb', e); } else { actors.get(e.id)?.act('Throw', 0.6, 2); sfx('throw', e); } break;
    case 'boom': {
      fx.projEnd(e.pid);
      if (e.kind === 'flash') { fx.blastRing(e, e.r, 0xffffff, 0.5); fx.flash(e, 2.5); fx.smoke(e, 14, 0xffffff, 1.3, 7, 0.5, 0.4); fx.spark(e, 30, 0xffffff, 12, 0.22, 0.55); } else fx.explosion(e, e.r, e.kind === 'orb' ? 0xb78bff : 0xff9a4a);
      sfx(({ orb: 'orbBoom', grenade: 'grenadeBoom', flash: 'flashBoom', barrel: 'barrelBoom' } as const)[e.kind], e, { range: 45 }); juice.fire(e.kind === 'flash' ? 'stun' : e.kind === 'orb' ? 'orb' : 'boom', { at: e, r: e.kind === 'grenade' || e.kind === 'barrel' ? e.r : undefined });
      break;
    }
    case 'hit':
      if (isMe(e.by)) { ui.hitmarker(e.dmg, e.kill); sfx(e.kill ? 'killmark' : 'hitmark'); }
      if (isMe(e.id)) { const s = posOf(e.by), p = pred.view; ui.hurt(e.dmg, s && e.by !== me ? Math.atan2(s.x - p.x, s.z - p.z) - rig.yaw + Math.PI : null); sfx('hurt');
        const d = s && e.by !== me ? Math.hypot(p.x - s.x, p.z - s.z) : 0; juice.fire('hurt', { dir: s && d > 0.01 ? { x: (p.x - s.x) / d, z: (p.z - s.z) / d } : null }); }
      actors.get(e.id)?.act('Hit_A', 0.3, 2); break;
    case 'kill': {
      const v = player(e.id), p = posOf(e.id); killFeed(e);
      if (p) { fx.smoke(p, 18, 0xf4eefc, 1, 5, 0.9); fx.spark(chest(p), 24, v?.team === 'prop' ? 0x2fe0bd : 0xff6a52, 8, 0.2, 0.7); fx.symbol(v3(p.x, p.y + 1.6, p.z), '✕', '#FF6A52', 1.6); sfx('death', p); }
      if (isMe(e.id)) { deadAt = net.time; locked = false; juice.fire('dead'); }
      break;
    }
    case 'penalty': fx.symbol(v3(e.x, e.y + 0.6, e.z), `-${e.dmg}`, '#FF6A52', 1.2); if (isMe(e.id)) { sfx('penalty'); ui.hurt(e.dmg, null); } if (e.prop >= 0) stage?.shake(e.prop, Math.random() - 0.5, Math.random() - 0.5); break;
    case 'morph': { const a = actors.get(e.id); a?.morphPop(); if (!hidden(e.id)) { fx.smoke(e, 12, 0xfff3dc, 0.75, 3.2, 0.5); fx.spark(chest(e), 8, 0x2fe0bd, 4, 0.13, 0.4); } sfx(e.d ? 'morph' : 'unmorph', e, { range: 14 }); if (isMe(e.id)) { locked = false; chosen = -1; } break; }
    case 'decoy': addDecoy(e.decoy); dust(e.decoy.owner, e.decoy, 8, 0xfff3dc, 0.6, 2.4, 0.45); sfx('decoy', e.decoy, { range: 14 }); break;
    case 'decoyGone': { const d = decoys.get(e.id); if (d) { d.o.removeFromParent(); decoys.delete(e.id); if (e.broke) { fx.debris(d.d.m, d.d, sizeOf(d.d.m), 14); fx.symbol(v3(d.d.x, d.d.y + 1.4, d.d.z), '?', '#FFC53D', 1.5); sfx('decoyBreak', d.d); } } break; }
    case 'trap': fx.addTrap(e.trap, myTeam() === 'hunter'); if (myTeam() === 'hunter') sfx('trapSet', e.trap); break;
    case 'trapGone': fx.removeTrap(e.id); if (e.victim) { const p = posOf(e.victim); if (p) { sfx('trapSnap', p, { range: 40 }); fx.ring(p, 2.4, 0xff6a52); fx.symbol(v3(p.x, p.y + 1.8, p.z), '!', '#FF6A52', 1.8); } } break;
    case 'pickup': fx.addPickup(e.pickup); sfx('pickupSpawn', e.pickup); break;
    case 'pickupGone': fx.removePickup(e.id); { const p = posOf(e.by); if (p) sfx('pickup', p); } if (isMe(e.by)) { ui.toast(PICKUPS[e.kind].name, 'good'); if (e.kind === 'xray') xrayUntil = net.time + 5; } break;
    case 'taunt': fx.symbol(v3(e.x, e.y + 1.6, e.z), '♪', '#FFC53D', 1.4); fx.symbol(v3(e.x, e.y + 1.9, e.z), '♫', '#6EC6FF', 1.1); fx.ring(e, 2.6, 0xffc53d, 0.7); sfx(`taunt${Math.min(7, Math.max(0, e.k % TAUNTS.length))}` as SoundKey, e, { range: 42 }); break;
    case 'whistle': for (const p of e.at) { fx.ring(p, 4, 0xffc53d, 1.1); fx.ring(p, 2.4, 0xffe9a8, 0.8); fx.symbol(v3(p.x, p.y + 1.8, p.z), '♪', '#FFC53D', 1.5); sfx('whistle', p, { range: 46, rate: 0.92 + Math.random() * 0.18 }); } whistleAt = nextWhistle(net.time); break;
    case 'emote': { const n = ['Cheer', 'Interact', 'Sit_Floor_Down', 'Lie_Down'][e.k % EMOTES.length]; actors.get(e.id)?.act(n, e.k > 1 ? 3 : 1.6, 1, true); break; }
    case 'ability': {
      const K: Partial<Record<Ability, SoundKey>> = { cloak: 'cloak', swap: 'swap', shield: 'shield', rally: 'rally', drone: 'drone', random: 'morph' }; const s = K[e.k]; if (s) sfx(s, e);
      if (e.k === 'shield') { fx.ring(e, 1.8, 0xffa05c, 0.5); dust(e.id, e, 8, 0xb9b0a4, 0.7, 2, 0.6); } else if (e.k === 'cloak') fx.spark(chest(e), 16, 0xb79bff, 4, 0.14, 0.6, -2); else if (e.k === 'rally') { fx.ring(e, FX.rally.r, 0xffc53d, 0.7); actors.get(e.id)?.act('Cheer', 0.9, 1.6); } else if (e.k === 'drone') { const c = e.aim ?? e; fx.ring(c, FX.drone.r, 0x6ec6ff, 0.9); fx.ring(c, FX.drone.r, 0x6ec6ff, 0.9, true); fx.symbol(v3(c.x, c.y + 2, c.z), '♪', '#6EC6FF', 1.6); }
      break;
    }
    case 'scan': fx.ring(e, e.r, 0xff8a6a, 0.9); fx.ring(e, e.r, 0xff6a52, 0.7, true); fx.ring(e, e.r * 0.6, 0xffc53d, 0.6); sfx('scan', e); if (e.found.length && (isMe(e.id) || myTeam() === 'hunter')) { sfx('scanHit', e); for (const p of e.found) fx.symbol(v3(p.x, p.y + 2, p.z), '!', '#FF6A52', 1.8); } break;
    case 'swing': { const a = actors.get(e.id); if (a) { a.swing(); fx.swipe(e, a.s.yaw); } sfx('swing', e); break; }
    case 'use': { const it = stage?.map.interact.find((i) => i.id === e.id); setUse(e.id, e.st, false); if (it?.sound && it.kind !== 'teleport') sfx(it.sound as SoundKey, it, { rate: it.kind === 'door' && !e.st ? 0.9 : 1 }); actors.get(e.by)?.act('Interact', 0.5, 2.2); break; }
    case 'break': breakProp(e.i, false); break;
    case 'warp': for (const p of [e.from, e.to]) { fx.ring(p, 1.8, 0x8f7bff, 0.5); fx.spark(chest(p), 20, 0x9f8bff, 5, 0.16, 0.6, -3); sfx('warp', p); } if (isMe(e.id)) rig.snap(new THREE.Vector3(e.to.x, e.to.y + 1, e.to.z)); break;
    case 'respawn': { const p = posOf(e.id); if (p) { fx.ring(p, 2, 0xffc53d); fx.spark(chest(p), 16, 0xffc53d, 5, 0.16, 0.6, -2); } if (isMe(e.id)) deadAt = 0; break; }
    case 'knock': { const p = posOf(e.id); if (p) { fx.symbol(v3(p.x, p.y + 1.8, p.z), '✦', '#FFC53D', 1.4); sfx('horn', p); } if (isMe(e.id)) { const y = actors.get(e.id)?.s.yaw ?? 0; juice.fire('knock', { dir: { x: -Math.sin(y), z: -Math.cos(y) } }); } break; }
    case 'dash': if (!isMe(e.id)) dashFx(e.id, posOf(e.id)); break;
    case 'jump': if (!isMe(e.id)) { const p = posOf(e.id); if (p) sfx(e.pad ? 'pad' : 'jump', p, { vol: 0.6 }); } break;
    case 'announce': announce(e.k, e.n); break;
    case 'haunt': stage?.shake(e.i, Math.random() - 0.5, Math.random() - 0.5, 1.8); sfx('knock', e, { range: 34 }); break; // không nói ai ám
  }
}
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
fx.calm = reducedMotion.matches;
reducedMotion.addEventListener('change', () => { fx.calm = reducedMotion.matches; });
const juice = createJuice({ pipe: gfx, camera: gfx.camera, moments: MOMENTS, ear: () => rig.focus, amount: () => (ui.prefs.shake ? 1 : 0), calm: () => reducedMotion.matches, duck: (to, sec) => audio.duck(to, sec) });
/** Người tàng hình không tung khói bụi, với mọi người xem; tiếng thì giữ vì là phần của luật. */
const hidden = (id: number) => !!(((remotes.latest.get(id)?.f ?? 0) | (actors.get(id)?.s.f ?? 0)) & F.CLOAK);
const dust = (id: number, ...a: Parameters<Fx['smoke']>) => { if (!hidden(id)) fx.smoke(...a); };
function dashFx(id: number, p: V3 | null): void { if (!p) return; dust(id, p, 8, 0xffffff, 0.5, 2.6, 0.4); sfx('dash', p); }
const tension = (k: string) => { if (k === 'last30') audio.intensity(1); if (k === 'hunt') audio.intensity(0.35); };
function announce(k: Extract<GameEvent, { e: 'announce' }>['k'], n?: number): void {
  const prop = myTeam() === 'prop';
  const T: Record<typeof k, [string, string, 'prop' | 'hunter' | 'neutral', SoundKey]> = {
    hide: [prop ? 'TRỐN THÔI!' : 'CHỜ CHÚT...', prop ? 'Biến thành đồ vật và nấp cho kỹ' : 'Các món đồ đang đi trốn', 'prop', 'cdTick'], hunt: ['ĐI SĂN!', prop ? 'Đứng yên, đừng nhúc nhích' : 'Tìm món đồ biết thở', 'hunter', 'hunt'],
    last30: ['30 GIÂY CUỐI', 'Đồ vật huýt sáo liên tục', 'neutral', 'last30'], last10: ['10 GIÂY!', '', 'neutral', 'cdTick'], lastProp: ['MÓN CUỐI CÙNG', 'Chỉ còn một kẻ giả dạng', 'neutral', 'lastProp'],
    propWin: ['ĐỒ VẬT THẮNG!', 'Giả dạng hoàn hảo', 'prop', prop ? 'roundWin' : 'roundLose'], hunterWin: ['THỢ SĂN THẮNG!', 'Không món nào thoát', 'hunter', prop ? 'roundLose' : 'roundWin'],
    shuffle: ['XÁO TRỘN!', 'Mọi món đồ đổi hình', 'neutral', 'shuffle'], infected: ['BỊ BẮT!', `${n ? nameOf(n) : 'Một món đồ'} giờ là thợ săn`, 'hunter', 'lastProp'],
  };
  const [a, b, c, s] = T[k]; if (k !== 'propWin' && k !== 'hunterWin') ui.announce(a, b, c); sfx(s); tension(k);
}

// ───────── Trỏ chuột vào thế giới ─────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), CUT = 6.2;
function placedAt(p: V3): number { // món đồ gần điểm trúng nhất
  if (!stage) return -1; let best = -1, bd = 0.6;
  stage.map.placed.forEach((o, i) => { if (!o.prop || broken.has(i)) return; const [w, h, d] = sizeOf(o.m), a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), rx = p.x - o.x, rz = p.z - o.z; const q = Math.hypot(Math.max(0, Math.abs(rx * c - rz * s) - w / 2), Math.max(0, Math.abs(p.y - o.y - h / 2) - h / 2), Math.max(0, Math.abs(rx * s + rz * c) - d / 2)); if (q < bd) { bd = q; best = i; } }); return best;
}
let boxes: Solid[] = [], boxesFor: Stage | null = null;
/** Tia từ một điểm trên màn hình tới cảnh tĩnh và đồ thật. my2 = nhân vật cách camera bao xa. */
function screenRay(sx: number, sy: number, my: V3) {
  const map = stage!.map;
  ndc.set((sx / innerWidth) * 2 - 1, 1 - (sy / innerHeight) * 2); ray.setFromCamera(ndc, gfx.camera);
  const o = ray.ray.origin, d = ray.ray.direction, my2 = Math.hypot(o.x - my.x, o.y - my.y, o.z - my.z);
  if (boxesFor !== stage) { boxesFor = stage; boxes = map.placed.map((p, i) => hitOf(p.m, p.x, p.y, p.z, (p.r * Math.PI) / 180, p.s, i)); }
  // Tường đã khoét mờ quanh mình thì tia chuột cũng xuyên qua
  const hitCut = (s: Solid) => { const occ = s.kind === 'p' ? map.placed[s.ref]?.occlude : s.kind === 'w' ? s.y1 - s.y0 > 2 : false; if (!occ) return false; const t = rayBox(o, d, s, 400); return t < my2 - 1 && Math.hypot(o.x + d.x * t - my.x, o.z + d.z * t - my.z) < CUT + 3; };
  const h = world!.raycast(o, d, 400, hitCut); let t = h.t, prop = -1, soft = !h.solid;
  for (let i = 0; i < boxes.length; i++) { if (!map.placed[i].prop || broken.has(i)) continue; const q = rayBox(o, d, boxes[i], t + 0.02); if (q <= t + 0.02) { t = Math.min(t, q); prop = i; soft = false; } }
  return { o, d, my2, t, prop, soft };
}
function pick(my: V3): void {
  if (!stage || !world) return;
  const { o, d, my2, ...r } = screenRay(ctl.mx, ctl.my, my); let { t, prop, soft } = r;
  const asProp = myTeam() === 'prop'; // đồ vật chỉ cần trỏ vào đồ, không để đồng đội hay mồi nhử che mất
  // Đồ giả cao được khoét mờ như đồ thật nên tia chuột cũng xuyên qua như nhau
  const cutAway = (m: string | null, q: number) => !!m && isOccluder(m) && q < my2 - 1 && Math.hypot(o.x + d.x * q - my.x, o.z + d.z * q - my.z) < CUT + 3;
  if (!asProp) for (const [id, a] of actors) { if (id === me || a.s.f & (F.DEAD | F.GHOST)) continue; const b = bodyHit(a.s, id), q = rayBox(o, d, b, t); if (q < t && !cutAway(a.s.d, q)) { t = q; prop = -1; soft = false; } }
  if (!asProp) for (const { d: k } of decoys.values()) { const b = hitOf(k.m, k.x, k.y, k.z, k.yaw, 1, 0), q = rayBox(o, d, b, t); if (q < t && !cutAway(k.m, q)) { t = q; prop = -1; soft = false; } }
  aim = v3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
  if (asProp && prop < 0) prop = placedAt(aim); // trỏ sát bên cũng tính, đỡ phải ngắm món nhỏ
  if (soft && !asProp) { // trỏ xuống sàn: giữ đường đạn ngang ngực thay vì cắm xuống đất
    const k = (aim.y + 0.9 - o.y) / d.y; aim = v3(o.x + d.x * k, aim.y + 0.9, o.z + d.z * k);
  }
  hover(alive() && myTeam() === 'prop' ? prop : -1);
  if (!asProp && alive()) { const all = [...targets()], on = aimedAt(all, aim), shot = aimShot(my, aim, cast, on, all.find(([k]) => k === on)?.[1]); fx.mark(shot.blocked ? shot.hit : null); }
}
const bodyHit = (s: { x: number; y: number; z: number; yaw: number; d: string | null }, id: number): Solid => (s.d ? hitOf(s.d, s.x, s.y, s.z, s.yaw, 1, id) : hitSolid(s.x, s.y, s.z, s.yaw, null, id));
/** Mọi thứ có thể bị ngắm, theo hình đang vẽ; giống targets() phía server. */
function* targets(): Generator<[Key, Solid]> {
  for (const [i, p] of stage!.map.placed.entries()) if (p.prop && !broken.has(i)) yield ['r' + i, boxes[i]];
  for (const { d: k } of decoys.values()) yield ['d' + k.id, hitOf(k.m, k.x, k.y, k.z, k.yaw, 1, 0)];
  for (const [id, a] of actors) if (a.s.team === 'prop' && !(a.s.f & (F.DEAD | F.GHOST))) yield ['p' + id, bodyHit(a.s, id)];
}
/** Giống trace() phía server, theo hình đang vẽ. */
const cast: Cast = (o, d, max) => {
  const h = world!.raycast(o, d, max); let t = h.t, key: Key | undefined = h.solid?.kind === 'p' ? 'r' + h.solid.ref : undefined;
  const hit = (k: Key, s: Solid) => { const q = rayBox(o, d, s, t); if (q < t) { t = q; key = k; } };
  stage!.map.placed.forEach((p, i) => { if (!p.solid && (p.prop || p.fragile || p.explosive) && !broken.has(i)) hit('r' + i, boxes[i]); });
  for (const { d: k } of decoys.values()) hit('d' + k.id, hitOf(k.m, k.x, k.y, k.z, k.yaw, 1, 0));
  for (const [id, a] of actors) if (a.s.team === 'prop' && !(a.s.f & (F.DEAD | F.GHOST))) hit('p' + id, bodyHit(a.s, id));
  return { t, key };
};
let hoverMesh: THREE.Group | null = null; const hoverMat = new THREE.MeshBasicMaterial({ color: 0x2fe0bd, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
function hover(i: number): void {
  if (i < 0) fx.mark(null);
  if (i === hoverProp) return; hoverProp = i; hoverMesh?.removeFromParent(); hoverMesh = null; if (i < 0 || !stage) return;
  const p = stage.map.placed[i]; hoverMesh = modelMesh(p.m); hoverMesh.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = hoverMat; o.castShadow = o.receiveShadow = false; } }); hoverMesh.position.set(p.x, p.y, p.z); hoverMesh.rotation.y = (p.r * Math.PI) / 180; gfx.scene.add(hoverMesh);
}
const inReach = (i: number, p: V3) => canReach(stage!.map.placed[i], p);

// ───────── Chạm ─────────
/** món vừa chạm vào, còn viền tới lúc chosenUntil (hoặc tới khi biến hình xong) */
let chosen = -1, chosenUntil = 0;
const corner = new THREE.Vector3();
/** Món đồ người chơi muốn chạm ở (x, y): nới theo px vì món nhỏ chỉ rộng vài px, và phải nhìn thấy được. Chỉ xét đồ thật, như con trỏ chuột của đồ vật. */
function tapProp(x: number, y: number, my: V3, near: (i: number) => boolean): number {
  if (!stage || !world) return -1;
  const { o, d, t, prop } = screenRay(x, y, my), exact = prop >= 0 ? prop : placedAt(v3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t)), map = stage.map, mid = new Map<number, [number, number]>();
  const list = rankTaps(boxes.flatMap((b, i) => {
    if (!map.placed[i].prop || broken.has(i)) return [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let k = 0; k < 8; k++) {
      const lx = k & 1 ? b.hx : -b.hx, lz = k & 2 ? b.hz : -b.hz; corner.set(b.x + lx * b.c + lz * b.s, k & 4 ? b.y1 : b.y0, b.z - lx * b.s + lz * b.c).project(gfx.camera);
      const px = ((corner.x + 1) / 2) * innerWidth, py = ((1 - corner.y) / 2) * innerHeight; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; mid.set(i, [cx, cy]);
    return [{ i, gap: Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, y0 - y, y - y1)), mid: Math.hypot(cx - x, cy - y), near: near(i), exact: i === exact }];
  }));
  return list.find((q) => q.exact || screenRay(...mid.get(q.i)!, my).prop === q.i)?.i ?? -1;
}
/** mũi tên trên sàn khi kéo ô kỹ năng để chọn hướng ném */
const arrow = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-0.22, 0.6], [0.22, 0.6], [0.22, 0.86], [0.6, 0.86], [0, 1], [-0.6, 0.86], [-0.22, 0.86]].map(([x, y]) => new THREE.Vector2(x, y)))).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2fe0bd, transparent: true, opacity: 0.75, depthTest: false, side: THREE.DoubleSide, fog: false }));
arrow.renderOrder = 21; arrow.visible = false; gfx.scene.add(arrow);
/** Đồ vật chơi chạm không có con trỏ: ném theo hướng đang nhìn, hoặc theo hướng đang kéo từ ô kỹ năng (kéo dài thì xa hơn). */
function propAim(p: V3): void {
  const w = ctl.pull && ctl.toWorld(ctl.pull.x, ctl.pull.y, rig.yaw), k = w ? Math.hypot(w.x, w.z) : 0, yaw = w ? Math.atan2(w.x, w.z) : pred.m.yaw, far = w ? 3 + 11 * k : 8;
  aim = v3(p.x + Math.sin(yaw) * far, p.y, p.z + Math.cos(yaw) * far);
  arrow.visible = !!w; if (w) { arrow.position.set(p.x, p.y + 0.12, p.z); arrow.rotation.y = yaw; arrow.scale.set(1.6, 1, far); }
}

// ───────── Vòng lặp ─────────
function opts(s: SnapPlayer): StepOpts {
  const hunter = myTeam() === 'hunter'; let extra: Solid[] | undefined;
  if (hunter) { extra = []; for (const r of remotes.latest.values()) if (r.id !== me && r.d && !(r.f & (F.DEAD | F.SOFT))) extra.push(...solidsOfModel(r.d, r.x, r.y, r.z, r.yaw, 1, 'p', r.id)); for (const { d } of decoys.values()) if (!d.soft) extra.push(...solidsOfModel(d.m, d.x, d.y, d.z, d.yaw, 1, 'p', 0)); }
  return { body: bodyOf(s.d), hunter, extra, frozen: hunter && room?.phase === 'hide' };
}
function localStep(o: StepOut): void {
  const p = pred.m; if (o.dashed) { dashFx(me, p); actors.get(me)?.act('Dodge_Forward', 0.25, 1.6); } if (o.padded) { sfx('pad', p); fx.ring(p, 1.8, 0x5cf2c0, 0.4); } else if (o.jumped) { sfx('jump', p, { vol: 0.7 }); dust(me, p, 3, 0xffffff, 0.35, 1.4, 0.3); }
  if (o.landed > 7) { sfx('land', p, { vol: Math.min(1, o.landed / 16) }); dust(me, p, 5, 0xf3e6d2, 0.45, 2, 0.4); }
}
/** lời báo ngắn chiếm chỗ gợi ý, không xếp chồng như toast */
let note: { key: string; text: string; until: number } | null = null;
/** vì sao kỹ năng chưa dùng được, null = gửi lên server */
function refusal(a: Ability, s: SnapPlayer): string | null {
  const d = ABILITIES[a], left = (self?.cd[a] ?? 0) - net.time;
  if (d.uses && !(self?.uses[a]! > 0)) return `${d.name} đã hết lượt`;
  if (left > 0) return `${d.name} còn ${Math.ceil(left)} giây`;
  if (a === 'decoy' && !s.d) return 'Biến hình trước rồi mới thả mồi nhử được';
  if (a === 'swap') {
    const p = pred.view, own = [...decoys.values()].map((x) => x.d).filter((x) => x.owner === me).sort((x, y) => Math.hypot(x.x - p.x, x.z - p.z) - Math.hypot(y.x - p.x, y.z - p.z))[0];
    if (!own) return 'Chưa có mồi nhử để hoán đổi';
    if (!world!.isFree(own.x, own.y + 0.02, own.z, bodyOf(s.d))) return 'Chỗ mồi nhử quá chật để đổi vào';
  }
  return null;
}
function playInput(dt: number, s: SnapPlayer): void {
  const hits = ctl.take(), hunter = myTeam() === 'hunter', live = room?.phase === 'hunt' || (room?.phase === 'hide' && !hunter), wheel = ctl.takeWheel(), p = pred.view;
  if (locked && !hunter && Math.abs(wheel) > 0) lockYaw += wheel * (Math.PI / 12); else rig.distTo = Math.min(52, Math.max(22, rig.distTo + wheel * 2.4));
  const mv = ctl.move(rig.yaw), moving = Math.hypot(mv.x, mv.z) > 0.1;
  let yaw = pred.m.yaw; const turn = (to: number, k: number) => { let e = (to - yaw) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2; yaw += e * Math.min(1, dt * k); };
  if (hunter) turn(Math.atan2(aim.x - p.x, aim.z - p.z), 26); else if (locked) turn(lockYaw, 20); else if (moving) turn(Math.atan2(mv.x, mv.z), 14);
  const typing = ui.busy;
  pred.frame(dt, world!, opts(s), (q): Input => ({ q, b: typing ? 0 : ctl.buttons(moving), mx: typing ? 0 : mv.x, mz: typing ? 0 : mv.z, yaw }), (i) => net.send({ t: 'in', i }), localStep);
  // Đồ tương tác gần nhất
  hoverUse = -1; let bd = Infinity; for (const it of stage!.map.interact) { const q = Math.hypot(it.x - p.x, it.z - p.z); if (q < it.reach && Math.abs(it.y - p.y) < 3 && q < bd && !it.locked) { bd = q; hoverUse = it.id; } }
  const tap = ctl.takeTap();
  if (typing || !live) return;
  if (!hunter && isTouch()) propAim(p); // kéo rồi thả gọn trong một khung vẫn ném đúng hướng
  if (tap && !hunter) {
    chosen = tapProp(tap.x, tap.y, p, (i) => inReach(i, p)); chosenUntil = net.time + 6;
    if (chosen >= 0) { if (inReach(chosen, p)) act({ k: 'morph', i: chosen }); else ui.toast('Xa quá, lại gần hơn', 'bad'); }
  }
  for (const h of hits) {
    if (h === 'KeyE' && hoverUse >= 0) act({ k: 'use', id: hoverUse });
    if (hunter) {
      if (h === 'KeyR') act({ k: 'reload' }); const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(h); if (n >= 0) { weapon = n; act({ k: 'weapon', w: n }); }
    } else {
      if (h === 'LMB' && hoverProp >= 0) { if (inReach(hoverProp, p)) act({ k: 'morph', i: hoverProp }); else ui.toast('Xa quá, lại gần hơn', 'bad'); }
      if (h === 'KeyZ' && s.d) { locked = !locked; lockYaw = Math.round(pred.m.yaw / (Math.PI / 12)) * (Math.PI / 12); act({ k: 'lock', on: locked }); sfx('lock'); }
    }
    for (const a of hunter ? HUNTER_ABILITIES : PROP_ABILITIES) if (a !== 'taunt' && h === 'Key' + ABILITIES[a].key) { const why = refusal(a, s); if (why) { note = { key: ABILITIES[a].key, text: why, until: net.time + 2 }; sfx('uiError'); } else act({ k: 'ability', a, aim }); }
  }
  if (hits.includes('KeyF')) ctl.pull = null; // hướng ném chỉ dùng cho lần này
  if (hunter && ctl.fire && net.time >= nextFire && self) {
    const W = WEAPONS[weapon], fresh = hits.includes('LMB');
    if (W.auto || fresh) { if (self.ammo[weapon] > 0 && self.reload <= 0) { act({ k: 'fire', w: weapon, aim, at: net.view - remotes.delay }); nextFire = net.time + W.rate; } else if (fresh) { sfx('empty'); act({ k: 'reload' }); } }
  }
}
ctl.onKey = (c, e) => {
  if (!playing) return;
  if (c === 'Escape') ui.pause(); else if (c === 'Tab') { e.preventDefault(); ui.scoreboard(true); } else if (c === '-Tab') ui.scoreboard(false);
  else if (c === 'Enter' && !ui.busy) { ui.openChat(); e.preventDefault(); } else if (c === 'KeyT' && !ui.busy && alive()) ui.wheel(true); else if (c === '-KeyT') ui.wheel(false);
};
function syncActors(dt: number): void {
  const now = net.time, team = alive() || myTeam() !== 'spec' ? myTeam() : 'spec', over = room?.phase === 'roundEnd' || room?.phase === 'matchEnd';
  for (const id of actors.keys()) if (!remotes.latest.has(id)) { actors.get(id)!.dispose(); actors.delete(id); }
  for (const id of remotes.latest.keys()) {
    const pl = player(id), live = id === me && alive() && self, s = live ? remotes.latest.get(id)! : remotes.at(id, net.view); if (!s || !pl) continue;
    const st = { ...s, team: pl.team, skin: pl.skin, name: pl.name }; if (live) Object.assign(st, pred.view, { yaw: pred.m.yaw });
    if (now < xrayUntil && pl.team !== team) st.f |= F.REVEAL;
    let a = actors.get(id); if (!a) { actors.set(id, (a = new Actor(st))); gfx.scene.add(a.root); }
    const mv = Math.hypot(st.x - a.s.x, st.z - a.s.z); a.s = st; a.update(dt, now, over ? 'spec' : team, id === me, !!over);
    if (st.f & F.GROUND && !(st.f & F.DEAD) && mv < 2) { const k = (stepDist.get(id) ?? 0) + mv; if (k > 2.1) { stepDist.set(id, 0); const env = stage!.map.env.step; sfx(st.d ? 'stepCarpet' : (`step${env[0].toUpperCase()}${env.slice(1)}` as SoundKey), st, { vol: st.d ? 0.35 : id === me ? 0.4 : 0.7, range: st.d ? 12 : 24, rate: 0.9 + Math.random() * 0.2 }); if (st.f & F.SPRINT) dust(id, st, 2, 0xf3e6d2, 0.32, 1, 0.35); } else stepDist.set(id, k); }
  }
}
const target = new THREE.Vector3(), hudAb: HudState['abilities'] = [];
let fps = 60, last = performance.now();
function hud(s: SnapPlayer | null): void {
  if (!room) return; const now = net.time, team = myTeam(), hunter = team === 'hunter', live = alive(), list = hunter ? HUNTER_ABILITIES : PROP_ABILITIES, W = WEAPONS[weapon];
  if (hudAb.length !== list.length || hudAb[0]?.id !== list[0]) { hudAb.length = 0; for (const id of list) { const d = ABILITIES[id]; hudAb.push({ id, key: d.key, name: d.name, desc: d.desc, left: 0, total: d.cd, uses: -1 }); } }
  for (const a of hudAb) { a.left = Math.max(0, (self?.cd[a.id] ?? 0) - now); a.uses = ABILITIES[a.id].uses ? self?.uses[a.id] ?? 0 : -1; }
  let prompt: HudState['prompt'] = null; const p = pred.view;
  const on = room.phase === 'hide' || room.phase === 'hunt', touch = isTouch(), use = on && live && hoverUse >= 0 && stage ? stage.map.interact.find((i) => i.id === hoverUse)!.label : null;
  if (on && live && note && note.until > net.time) prompt = { key: note.key, text: note.text, ok: false };
  else if (on && live && !hunter && hoverProp >= 0 && stage) { const ok = inReach(hoverProp, p); prompt = { key: touch ? '' : 'Chuột trái', text: ok ? `${touch ? 'Chạm lại để biến' : 'Biến'} thành ${labelOf(stage.map.placed[hoverProp].m)}` : 'Lại gần hơn để biến hình', ok }; }
  else if (use !== null && !touch) prompt = { key: 'E', text: use, ok: true };
  else if (on && live && !hunter && s && !s.d) prompt = touch ? { key: '', text: 'Chạm vào món đồ gần bạn để biến hình', ok: true } : { key: 'Chuột trái', text: 'Trỏ vào món đồ gần bạn rồi bấm chuột trái để biến hình', ok: true };
  const ps = room.players.filter((q) => q.team === 'prop');
  ui.hud({
    phase: room.phase, timeLeft: room.ends ? Math.max(0, room.ends - now) : 0, round: room.round, rounds: room.settings.rounds, mode: room.settings.mode, team, alive: live, hp: s?.hp ?? 0, mhp: s?.mhp ?? 100,
    disguise: s?.d ? labelOf(s.d) : null, locked, weapon, ammo: self?.ammo ?? [], reload: self && self.reload > 0 ? Math.min(1, Math.max(0.01, 1 - self.reload / W.reload)) : 0, stamina: pred.m.stamina, dashLeft: pred.m.dashCd,
    abilities: hudAb, propsLeft: ps.filter((q) => q.alive).length, propsTotal: ps.length, huntersLeft: room.players.filter((q) => q.team === 'hunter' && q.alive).length, prompt, use, spectating: !live && specId ? nameOf(specId) : null, ghost: ghost() ? { cd: Math.max(0, (self?.haunt ?? 0) - now) } : null,
    blind: hunter && room.phase === 'hide', respawn: !live && hunter && deadAt ? Math.max(0, deadAt + 6 - now) : 0, whistleIn: room.phase === 'hunt' && whistleAt > now ? whistleAt - now : 0, ping: net.ping, fps,
  });
}
let stunShown = 0;
/** đồ vật đã bị hạ còn ám được đồ (lây nhiễm thì đang chờ hồi sinh) */
const ghost = (): boolean => !alive() && myTeam() === 'prop' && room?.phase === 'hunt' && room.settings.mode !== 'infection';
let askT = 0;
/** Để Tự động thì đổi mức theo máy, xét 2 giây một lần. */
function autoQuality(dt: number): void {
  if (!ui.prefs.auto || (askT += dt) < 2) return;
  askT = 0; const q = gfx.suggest(); if (q) { gfx.setQuality((quality = q)); ui.autoQuality(q); }
}
function frame(t: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (t - last) / 1000); last = t; if (dt <= 0) return; fps += (1 / dt - fps) * 0.05; U.time.value += dt; gfx.adapt(); autoQuality(dt); phone.playing(!!room && room.phase !== 'lobby');
  const mine = remotes.latest.get(me) ?? null, live = playing && alive() && !!self && !!world;
  remotes.tick(dt); // một độ lùi cho cả khung: phát bắn và hình vẽ cùng mốc
  ctl.poll(dt); rig.yawTo -= ctl.takeDrag() * 0.0065; rig.distTo = Math.min(52, Math.max(22, rig.distTo / ctl.takeZoom()));
  if (playing && stage && world) {
    if (live) { playInput(dt, mine!); const p = pred.view; target.set(p.x, p.y + 1, p.z); const l = Math.min(1, Math.hypot(aim.x - p.x, aim.z - p.z) / 14) * 2.2, a = Math.atan2(aim.x - p.x, aim.z - p.z); if (myTeam() === 'hunter') target.add(new THREE.Vector3(Math.sin(a) * l, 0, Math.cos(a) * l)); }
    else { // theo dõi người còn sống, bấm chuột để đổi
      const c = [...remotes.latest.values()].filter((s) => !(s.f & (F.DEAD | F.GHOST)) && s.id !== me); const hits = ctl.take(); if (hits.includes('LMB') || !c.some((s) => s.id === specId)) specId = c.length ? c[(c.findIndex((s) => s.id === specId) + 1) % c.length].id : 0;
      const s = specId ? remotes.at(specId, net.view) : mine; if (s) target.set(s.x, s.y + 1, s.z); ctl.takeWheel();
      if (hits.includes('KeyF') && !ui.busy && ghost() && hoverProp >= 0) act({ k: 'haunt', i: hoverProp });
      const tap = ctl.takeTap(); if (tap && ghost()) { chosen = tapProp(tap.x, tap.y, target, () => true); chosenUntil = net.time + 3; if (chosen >= 0 && (self?.haunt ?? 0) <= net.time) act({ k: 'haunt', i: chosen }); }
    }
    syncActors(dt);
    if (mine && live) { const st = mine.f & F.STUN && self!.m.stun > 1.2 ? 1 : 0; if (st && !stunShown && myTeam() === 'hunter') ui.flash(self!.m.stun); stunShown = st; }
    rig.pitch = 0.86; rig.update(gfx.camera, target, dt);
    if (chosen >= 0 && (net.time > chosenUntil || broken.has(chosen))) chosen = -1;
    arrow.visible = false;
    if (isTouch() && myTeam() !== 'hunter') { if (live) propAim(pred.view); hover(live || ghost() ? chosen : -1); }
    else if (live) pick(pred.view);
    else if (ghost()) { // pick() tự tắt viền của người đã chết: cất viền đi, lấy điểm trỏ rồi viền lại
      const i = hoverProp, o = hoverMesh; hoverProp = -1; hoverMesh = null; pick(target); hoverProp = i; hoverMesh = o; hover(placedAt(aim));
    } else hover(-1);
    if (hoverMesh) hoverMat.opacity = !live || inReach(hoverProp, pred.view) ? 0.3 + 0.14 * Math.sin(t * 0.008) : 0.1;
    // Khoét mờ quanh nhân vật đang theo dõi
    const v = new THREE.Vector3(target.x, target.y, target.z).applyMatrix4(gfx.camera.matrixWorldInverse); U.cut.value.set(v.x, v.y, v.z, CUT); U.cutY.value = target.y - 0.2;
    audio.listener(target, rig.yaw); hud(mine);
  } else { // sảnh: camera lượn quanh mô hình
    ctl.take(); ctl.takeWheel(); ctl.takeTap(); arrow.visible = false; rig.yawTo += dt * 0.07; rig.distTo = 92; rig.pitch = 0.72; target.set(0, 0, 0); rig.update(gfx.camera, target, dt, 3); U.cut.value.w = 0; gfx.camera.far = 260; gfx.camera.updateProjectionMatrix();
  }
  if (!stage) return;
  stage.update(dt, net.time, rig.focus); fx.update(dt, U.time.value); ambient?.update(rig.focus, gfx.camera, gfx.h * gfx.pixelRatio * 0.5);
  gfx.render(dt, rig.focus, rig.dist);
}
void TEAM_COLOR; void HUMAN;
addEventListener('resize', () => gfx.resize()); gfx.resize();
document.addEventListener('visibilitychange', () => { last = performance.now(); });
visit('prop-hunt');
const linked = new URLSearchParams(location.search).get('room')?.toUpperCase();
toMenu(); if (linked) enter(linked, false); requestAnimationFrame(frame);
for (const s of ['Knight', 'Skeleton_Minion']) void loadChar(s);
// Móc cho kiểm thử tự động
Object.assign(window, { __game: { net, create: () => enter(null), join: (c: string) => enter(c), pred, remotes, gfx, rig, ctl, actors, get room() { return room; }, get self() { return self; }, get me() { return me; }, get stage() { return stage; }, get playing() { return playing; }, get fps() { return fps; }, get aim() { return aim; }, act } });
