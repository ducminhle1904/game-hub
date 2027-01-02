// ?trick=objs|veil: dựng các món mới của trò tách người cạnh chỗ xuất hiện (&st=0|1|2, &ev=knock|crackOpen|snuff|guide).
// ?ch=3&n=2&raft=<0|1|2>[&dist=m][&off=m][&go=m/giây][&end=m][&hint=1|2][&red][&calm]: bè của chặng đó đang trôi, người đứng giữa bè.
// ?ch=4&n=2&kieu=<chặng 0..9>[&dist=m][&go=m/giây][&mood=go|stop|back][&route=0|1][&open=0..100][&fate=saved|slain]: kiệu ở đúng chỗ đó, người đứng cạnh. dev.rope(), dev.rock(), dev.kieu('roar') bật từng chuyện.
// Trang xem thử cảnh: ?n=1&seed=7&size=2[&ch=2|3][&q=high][&shot]. WASD đi, Space lướt, chuột phải xoay, lăn chuột zoom, phím 1..9 đổi trạng thái món đồ.
import * as THREE from 'three';
import { CHAPTER_IDS } from '../../shared/chapters.ts';
import { buildFloor } from '../../shared/floors/index.ts';
import { newMove, step, World } from '../../shared/world.ts';
import { BAMBOO, DT, FELL, KIEU, SMOKE } from '../../shared/config.ts';
import { bandOf } from '../../shared/bamboo.ts';
import { potRest } from '../../shared/smoke.ts';
import { crushZone, fellYaw } from '../../shared/fell.ts';
import { BTN, EF, ENEMY_KINDS, type EnemyKind, type Fate, type ObjKind, type ObjState, type GameEvent, type FloorData, type SnapEnemy } from '../../shared/types.ts';
import { Fx } from './render/fx.ts';
import type { FxCtx } from './contracts.ts';
import { createJuice } from '@hub/core/juice.ts';
import { MOMENTS } from './feel.ts';
import { trace } from '../../shared/beam.ts';
import { boulderLane } from '../../shared/kieu.ts';
import { course, midOf } from '../../shared/raft.ts';
import { Gfx, HOT, IsoRig } from './render/gfx.ts';
import { Stage } from './render/stage.ts';
import { setHeroes } from './render/cutaway.ts';
import type { Quality } from './contracts.ts';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement, hud = document.getElementById('ui')!;
const gfx = await Gfx.open(canvas), rig = new IsoRig(), stage = new Stage();
const quality = (q.get('q') ?? 'high') as Quality;
gfx.setQuality(quality);
gfx.scene.add(stage.root);

const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.2, 6, 16), new THREE.MeshStandardMaterial({ color: 0x4f8fe0, roughness: 0.5 }));
body.castShadow = true;
const nose = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.35), new THREE.MeshStandardMaterial({ color: 0xffe0a0 }));
nose.position.set(0, 0.45, 0.45); body.add(nose); gfx.scene.add(body);

let floor = buildFloor(+(q.get('n') ?? 1), +(q.get('seed') ?? 7), +(q.get('size') ?? 2), CHAPTER_IDS.find((c) => String(c) === q.get('ch')) ?? 1);
let world = new World(floor), move = newMove(floor.spawn[0], Math.PI);
let state = new Map<number, ObjState>();
const seen = new Set<number>();

async function load(n = floor.n, seed = floor.seed, size = floor.size): Promise<void> {
  floor = buildFloor(n, seed, size, floor.ch); world = new World(floor); move = newMove(floor.spawn[0], Math.PI);
  state = new Map(floor.objs.map((o) => [o.id, [o.id, o.st, o.v, o.x, o.z]]));
  seen.clear();
  gfx.setBiome(floor);
  await stage.build(floor, world);
  if (stage.bamboo) stage.bamboo.onRise = (at, row) => fx.soil(at, row);
  if (stage.treant) stage.treant.onBurst = (x, z, small) => fx.sprout(x, z, small);
  if (stage.den) stage.den.onPuff = (x, z) => fx.censer(x, z);
  reveal(0, true);
  rig.snap(move);
}
function reveal(id: number, snap = false): void { seen.add(id); stage.reveal(id, snap); }
function set(id: number, st: number, v?: number, snap = false): void {
  const s = state.get(id)!;
  s[1] = st; if (v !== undefined) s[2] = v;
  stage.setObj([...s], snap); world.setObj(s);
}
/** phím số bật tắt theo loại */
const KEYS: ObjKind[][] = [['door'], ['plate', 'altar', 'lever'], ['mirror'], ['beam', 'crystal'], ['brazier'], ['chest', 'stairs'], ['crack'], ['crate', 'oil', 'barrel'], []];
let safe = false;
function toggle(i: number): void {
  if (i === 8) {
    safe = !safe;
    for (const r of floor.rooms) if (r.puzzle?.kind === 'seer') { stage.safe(r.id, safe ? [2, 7, 12, 11, 16, 21, 22, 27, 32] : null); stage.spike(4); stage.spike(13); }
    return;
  }
  for (const o of floor.objs) {
    if (!KEYS[i].includes(o.kind)) continue;
    const s = state.get(o.id)!;
    if (o.kind === 'mirror') set(o.id, 0, (s[2] + 1) % 8);
    else set(o.id, ['crate', 'oil', 'barrel'].includes(o.kind) ? (s[1] ? 0 : 2) : s[1] ? 0 : 1);
  }
}

const down = new Set<string>();
addEventListener('keydown', (e) => { down.add(e.code); const n = /^Digit([1-9])$/.exec(e.code); if (n) toggle(+n[1] - 1); });
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => down.clear());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (e.buttons & 2) rig.yawTo -= e.movementX * 0.006; });
addEventListener('wheel', (e) => { rig.distTo = Math.min(70, Math.max(18, rig.distTo + e.deltaY * 0.02)); });
addEventListener('resize', () => gfx.resize());

// ── Món và câu đố giả cho các trò tách người ──
const fx = new Fx(); gfx.scene.add(fx.root);
const juice = createJuice({ pipe: gfx, camera: gfx.camera, moments: MOMENTS, ear: () => rig.focus, amount: () => 1, calm: () => false });
let now = 0;
stage.now = () => now; stage.onTimber((what, o) => fx.timber(what, o));
/** đốn cây `id` cho đổ về nấc hướng `v`, đúng nhịp của server. broken = chạm đất là nát */
function fell(id: number, v: number, broken = false): void {
  const o = floor.objs[id], e: GameEvent = { k: 'fell', obj: id, v, t0: now, t1: now + FELL.warn, broken };
  set(id, 1, v); stage.fell(e); fx.event(e, ctx);
  fx.event({ k: 'tele', tid: 7000 + id, kind: 'danger', shape: crushZone(floor, o, v), x: o.x, z: o.z, yaw: fellYaw(v), t0: now, t1: now + FELL.warn }, ctx);
  falls.push({ id, v, t1: now + FELL.warn, broken });
}
function hit(id: number, n: number): void { set(id, 0, n); fx.event({ k: 'obj', o: { ...floor.objs[id], st: 0, v: n } }, ctx); }
const falls: { id: number; v: number; t1: number; broken: boolean }[] = [];
function settle(): void {
  for (const q of falls.splice(0)) { if (now < q.t1) { falls.push(q); continue; } set(q.id, q.broken ? 2 : 3, q.v); fx.event({ k: 'teleEnd', tid: 7000 + q.id, hit: true }, ctx); }
}
const ctx: FxCtx = { actors: { head: (_i, _f, out) => out.set(move.x, 2.55, move.z) } as FxCtx['actors'], stage, juice, me: 1, people: () => [], clsOf: () => 'warrior', now: () => now, play: () => {} };
const NEW: ObjKind[] = ['gate', 'coffin', 'candle', 'glass', 'cloth', 'grate'];
async function trick(name: string): Promise<void> {
  const st = +(q.get('st') ?? 0), r = floor.rooms[0], cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  if (name === 'veil') {
    const z = { x0: cx - 4, z0: cz - 4, nx: 4, nz: 4, size: 2 };
    const fake: FloorData = { ...floor, props: floor.props.filter((p) => Math.abs(p.x - cx) > 5 || Math.abs(p.z - cz) > 5), rooms: floor.rooms.map((o, i) => (i ? o : { ...o, puzzle: { kind: 'veil', cloth: -1, lever: -1, dir: 1, ...z } })) };
    await stage.build(fake, world); reveal(0, true);
    stage.safe(r.id, st ? [1, 5, 6, 10, 14] : null);
    move = newMove({ x: cx, z: cz + 5 }, Math.PI);
  } else {
    const at: [number, number][] = [[-4.5, -2], [-1.5, -2.6], [1.5, -2.6], [4.5, -2], [-2.8, 1.4], [2.8, 1.4]];
    NEW.forEach((kind, i) => {
      const id = 900 + i, x = cx + at[i][0], z = cz + at[i][1], o = { id, kind, x, z, r: 0, st, v: 0, room: r.id };
      stage.addObj(o);
      stage.setObj([id, kind === 'gate' || kind === 'candle' || kind === 'glass' ? st : Math.min(st, 1), kind === 'gate' ? +(q.get('v') ?? 0) : 0, x, z], true);
    });
    move = newMove({ x: cx, z: cz + 3 }, Math.PI);
  }
  rig.yawTo = 0; rig.distTo = 24; rig.snap(move);
  const ev = q.get('ev');
  const events: Record<string, GameEvent> = { knock: { k: 'knock', obj: 901, id: 1 }, crackOpen: { k: 'crackOpen', obj: 901, full: true }, snuff: { k: 'snuff', obj: 902, left: 2 }, guide: { k: 'guide', by: 2, id: 1, obj: 900 } };
  if (ev) setTimeout(() => fx.event(events[ev], ctx), +(q.get('delay') ?? 600));
}

// ── Bè trôi không cần server ──
const ride = { dist: +(q.get('dist') ?? 30), off: +(q.get('off') ?? 0), end: +(q.get('end') ?? 0), v: +(q.get('go') ?? 2), at: 0 };
function raftFrame(dt: number): void {
  const r = stage.raft, id = floor.raft?.rooms[+(q.get('raft') ?? -1)];
  if (!r || id === undefined) return;
  if (!r.leg) { if (!q.has('off')) ride.off = midOf(course(floor, id), ride.dist); r.push(t, id, [ride.dist, ride.off, ride.end]); r.hint(+(q.get('hint') ?? 0)); }
  ride.dist += ride.v * dt; if (ride.end) ride.dist = Math.min(ride.dist, ride.end);
  r.push(t, id, [ride.dist, ride.off, ride.end]);
  r.view = t; r.crew = { people: [move], foes: q.has('red') ? [{ x: move.x + 8, z: move.z }] : [], calm: q.has('calm') };
}

// ── Kiệu không cần server ──
const walk = { dist: +(q.get('dist') ?? 0), v: +(q.get('go') ?? 0) }, puppets: SnapEnemy[] = [];
function kieuFrame(dt: number): void {
  const k = stage.kieu; if (!k || !q.has('kieu')) return;
  walk.dist = Math.min(k.track.len, Math.max(0, walk.dist + walk.v * dt)); k.push(t, [walk.dist, walk.v]); k.update(dt, now, t, puppets);
}
const kieuSay = (what: 'go' | 'stop' | 'back' | 'roar'): void => stage.kieu!.event({ k: 'kieu', what, obj: floor.kieu!.kieu, n: 1 }, now);
const puppet = (kind: EnemyKind, x: number, z: number): SnapEnemy => { const a = stage.kieu!.at, e: SnapEnemy = [900 + puppets.length, ENEMY_KINDS.indexOf(kind), x, z, Math.atan2(a.x - x, a.z - z), 1000, 0, 0, 0]; puppets.push(e); return e; };
/** quăng dây trong `dur` giây, trúng thì kéo lùi, `hold` giây sau thì đứt */
function rope(dur = 0.9, hold = 1.5): void {
  const a = stage.kieu!.at, e = puppet('snatcher', a.x + 5, a.z + 2.5), say = (d: number) => ({ k: 'eatk', id: e[0], n: 1, dur: d }) as GameEvent;
  setTimeout(() => stage.kieu!.event(say(dur), now), 50);
  setTimeout(() => { e[6] = EF.OPEN; walk.v = -0.6; kieuSay('back'); }, dur * 1000); setTimeout(() => { e[6] = 0; walk.v = 1.2; kieuSay('go'); }, (dur + hold) * 1000);
}
/** nhấc đá `up` giây rồi lăn `len` m về phía kiệu */
function rock(up = 1, len = 16): void {
  const a = stage.kieu!.at, e = puppet('roller', a.x + 11, a.z + 4), t0 = now + 0.05;
  setTimeout(() => stage.kieu!.event({ k: 'eatk', id: e[0], n: 1, dur: up } as GameEvent, now), 50);
  const lane = (tid: number, t1: number, roll?: number): void => fx.event({ k: 'tele', tid, kind: 'danger', shape: boulderLane(len), x: e[2], z: e[3], yaw: e[4], t0: now, t1, roll } as GameEvent, ctx);
  lane(8000, t0 + up); setTimeout(() => { fx.event({ k: 'teleEnd', tid: 8000, hit: true }, ctx); lane(8001, now + len / KIEU.boulder.speed - 0.4, KIEU.boulder.speed); }, up * 1000 + 50);
  setTimeout(() => stage.kieu!.event({ k: 'kieu', what: 'rock', obj: e[0], x: e[2], z: e[3], yaw: e[4], t: now, len } as GameEvent, now), up * 1000 + 50);
}
function kieuStart(): void {
  const k = stage.kieu!, leg = +q.get('kieu')!, K = floor.kieu!, route = +(q.get('route') ?? 0);
  k.onDust = (x, z, a) => fx.dust(x, z, a); k.onBreak = (x, z) => { fx.thud(x, z, true); fx.dust(x, z, 1); };
  for (const r of floor.rooms) reveal(r.id, true);
  for (const o of floor.objs) if (o.kind === 'door') set(o.id, 0, undefined, true);
  set(K.kieu, leg, route, true); if (q.has('open')) set(K.gate.stairs, 0, +q.get('open')!, true);
  if (q.has('mood')) kieuSay(q.get('mood') as 'go'); k.push(t, [walk.dist, walk.v]); for (let i = 0; i < 90; i++) k.update(1 / 30, now, t, puppets);
  gfx.dawn(k.track.progress, true); go(k.at.x + 2.6, k.at.z + 1);
}

/** quái giả đang bị kẹp, để xem tre chụm */
const pinned: SnapEnemy[] = [];
let last = performance.now(), acc = 0, fps = 60, seq = 0, t = 0, ms = 0;
const stats = { calls: 0, triangles: 0, fps: 0, ms: 0 };
function frame(stamp: number): void {
  const dt = Math.min(0.05, (stamp - last) / 1000); last = stamp; t += dt; acc += dt;
  const start = performance.now();
  while (acc >= DT) {
    acc -= DT;
    const f = (down.has('KeyW') ? 1 : 0) - (down.has('KeyS') ? 1 : 0), r = (down.has('KeyD') ? 1 : 0) - (down.has('KeyA') ? 1 : 0);
    const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw), mx = -s * f + c * r, mz = -c * f - s * r;
    step(world, move, { q: seq++, mx, mz, yaw: f || r ? Math.atan2(mx, mz) : move.yaw, b: down.has('Space') ? BTN.DASH : 0, ax: 0, az: 0 }, { pace: 1, locked: false, noDash: false, dashCd: 1 });
  }
  body.position.set(move.x, 1.05, move.z); body.rotation.y = move.yaw;
  for (const r of floor.rooms) if (!seen.has(r.id) && move.x > r.x0 - 1 && move.x < r.x1 + 1 && move.z > r.z0 - 1 && move.z < r.z1 + 1) reveal(r.id);
  raftFrame(dt); kieuFrame(dt);
  rig.update(gfx.camera, move, dt);
  now += dt; settle();
  setHeroes([move], gfx.camera); stage.update(dt, t, move, gfx.camera);
  stage.bamboo?.update(dt, now, now, pinned); stage.treant?.update(dt, now, pinned, rig.yaw); stage.den?.update(dt, now, floor.rooms.find((r) => r.puzzle?.kind === 'burrow')?.id ?? null, () => false); smokes(); fx.update(dt, now, gfx.camera, gfx.pixelRatio);
  gfx.render(dt, rig.focus, rig.dist);
  ms += (performance.now() - start - ms) * 0.05;
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  const info = gfx.renderer.info;
  Object.assign(stats, { calls: info.render.calls, triangles: info.render.triangles, fps: Math.round(fps), ms: +ms.toFixed(2) });
  if (!q.has('shot')) hud.textContent = `${stats.fps} fps · ${stats.ms} ms CPU · ${stats.calls} draw · ${(stats.triangles / 1000).toFixed(0)}k tam giác · tầng ${floor.n} "${floor.name}" · WASD, chuột phải xoay, 1-9 đổi đồ`;
  requestAnimationFrame(frame);
}

/** gõ tre của một phòng như server: báo trước, rồi đổi cả hai dãy trong một nhịp */
function knock(room: number): void {
  const walls = floor.bamboo!.walls.filter((w) => w.room === room), up = walls.find((w) => state.get(w.obj)![1] === 1)?.row ?? 1, row = (1 - up) as 0 | 1, posts = floor.objs.filter((o) => o.kind === 'stalk' && o.room === room);
  stage.bamboo!.warn({ k: 'bamboo', room, row, dur: BAMBOO.warn, cd: BAMBOO.cd, id: 1 }, now);
  for (const w of walls) if (w.row === row) fx.event({ k: 'tele', tid: 5000 + w.obj, kind: 'danger', ...bandOf(w), t0: now, t1: now + BAMBOO.warn }, ctx);
  for (const o of posts) set(o.id, 3, row);
  setTimeout(() => { for (const w of walls) { set(w.obj, w.row === row ? 1 : 0); fx.event({ k: 'teleEnd', tid: 5000 + w.obj, hit: true }, ctx); } for (const o of posts) set(o.id, 3, up); }, BAMBOO.warn * 1000);
  setTimeout(() => { for (const o of posts) set(o.id, 1, up); }, BAMBOO.cd * 1000);
}
/** đánh lư hương như server: sắp phun, phun, hồi; bỏ trống thì mọi lư trong tầng */
const pots: { id: number; st: number; at: number }[] = [];
function puff(id?: number): void { for (const o of floor.objs) if (o.kind === 'censer' && (id === undefined || o.id === id)) { set(o.id, 1, now + SMOKE.delay); pots.push({ id: o.id, st: 4, at: now + SMOKE.delay }, { id: o.id, st: 3, at: now + SMOKE.delay + SMOKE.stay }, { id: o.id, st: 0, at: now + SMOKE.delay + SMOKE.stay + potRest(floor.size) }); } }
function smokes(): void { for (const q of pots.splice(0)) { if (now < q.at) pots.push(q); else set(q.id, q.st, q.at + (q.st === 4 ? SMOKE.stay : potRest(floor.size))); } }
/** đặt người tại (x,z), xoay camera, mở sáng phòng quanh đó */
function go(x: number, z: number, yaw = rig.yawTo, dist = rig.distTo): void {
  move = newMove({ x, z }, move.yaw); rig.yawTo = yaw; rig.distTo = dist; rig.snap(move);
}
function beam() { const p = floor.rooms.find((r) => r.puzzle?.kind === 'mirrors')?.puzzle; return p?.kind === 'mirrors' ? trace(world, floor.objs[p.src], p.mirrors.map((i) => floor.objs[i]), floor.objs[p.crystal]) : null; }
Object.assign(window, { dev: { ride, walk, rope, rock, kieu: kieuSay, puppets, get now() { return now; }, get move() { return move; }, get floor() { return floor; }, gfx, rig, stage, stats, load, go, set, toggle, reveal, knock, puff, pinned, hot: HOT, beam, body, fx, fell, hit, emit: (e: GameEvent) => { stage.treant?.event(e, now); fx.event(e, ctx); } } });

if (q.has('fate')) stage.fate = q.get('fate') as Fate;
await load();
if (q.has('trick')) await trick(q.get('trick')!);
if (q.has('raft') && floor.raft) { const r = floor.rooms[floor.raft.rooms[+q.get('raft')!]]; go((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); reveal(r.id, true); }
if (q.has('kieu') && floor.kieu) kieuStart();
requestAnimationFrame(() => { requestAnimationFrame((now) => { last = now; frame(now); if (q.has('shot')) setTimeout(() => { document.title = 'ready'; }, 700); }); });
