// Trang thử nhân vật và hiệu ứng: sàn trống, đèn kiểu hầm mộ, mỗi cảnh một kịch bản theo giờ.
// ?scene=heroes|foes|king|skills|elements|reacts|tele|crowd  ?shot&at=giây: chạy tới đúng lúc đó rồi đứng yên.
// ?scene=models: model chương 3, tham số ở dev-models.ts. ?scene=models4: model chương 4, tham số ở dev-models4.ts.
import * as THREE from 'three';
import { ENEMY_KINDS, ACT, EF, PF } from '../../shared/types.ts';
import { CLASSES, CLASS_IDS, HERCULES, INTERP, LEAP, MEDUSA, ORPHEUS } from '../../shared/config.ts';
import { leapAt } from '../../shared/leap.ts';
import type { ClassId, Elem, EnemyKind, FloorData, GameEvent, ReactKind, Shape, SnapEnemy, SnapPlayer, TeleKind } from '../../shared/types.ts';
import type { FxCtx, StageApi } from './contracts.ts';
import { createJuice } from '@hub/core/juice.ts';
import { MOMENTS } from './feel.ts';
import { Actors } from './render/actors.ts';
import { Beasts, BEAST_CAP, type Beast, type BeastView } from './render/beasts3.ts';
import { Hens, type HenView } from './render/hens.ts';
import { SleepFx } from './render/foes-sleep.ts';
import { TigerFx } from './render/foes-tiger.ts';
import { World } from '../../shared/world.ts';
import { Fx } from './render/fx.ts';
import { Gfx } from './render/gfx.ts';
import { U } from './render/cutaway.ts';
import { loadSolids } from './render/assets.ts';
import { glow, MAT } from './render/materials.ts';

const q = new URLSearchParams(location.search);
const scene3 = q.get('scene') ?? 'heroes', shot = q.has('shot'), at = +(q.get('at') ?? 1);
if (shot) document.body.classList.add('shot');
/** thú bốn chân và mọi clip trong file của nó: `scene=beast&k=tiger&clip=roar`; `scene=hunt&k=&v=` cho đi vòng với tốc độ v (m/s), `&gait=stalk` đổi dáng đi. Cáo: `&tails=6` số đuôi, `&cloak` khoác da cọp, `&small` dạng cáo nhỏ, `&vs=tiger` đặt thêm một con bên cạnh. `scene=cloak`: người áo trắng và Hồ Tinh khoác da, con cọp đứng cạnh để so; `scene=hens`: gà, `&row` đi ngang màn hình */
const BEASTS = { tiger: ['idle', 'walk', 'run', 'stalk', 'pounce', 'land', 'swipe', 'roar', 'stun', 'pant', 'hit', 'collapse', 'wait', 'bow', 'die'], boar: ['idle', 'walk', 'run', 'paw', 'charge', 'gore', 'hit', 'stun', 'die'],
  fox: ['idle', 'walk', 'run', 'stalk', 'pounce', 'land', 'sweep', 'toss', 'sing', 'stun', 'fall', 'down', 'rise', 'peek', 'cower', 'flee', 'hit', 'die'], vixen: ['idle', 'walk', 'run', 'hop', 'spit', 'hit', 'stun', 'flee', 'die'] };
const LOOPS = /^(idle|walk|run|stalk|stun|pant|wait|charge|sing|down|peek|cower|flee)$/;
const nav = document.getElementById('nav')!, stats = document.getElementById('stats')!;
for (const s of ['heroes', 'foes', 'king&phase=1', 'king&phase=2', 'king&phase=3', 'skills&s=a', 'skills&s=b', 'skills&s=q', 'skills&s=r', 'elements&el=fire', 'elements&el=ice', 'elements&el=shock', 'reacts&r=conduct', 'reacts&r=freeze', 'reacts&r=shatter', 'reacts&r=blaze', 'reacts&r=crit', 'epic&k=heracles', 'epic&k=medusa', 'epic&k=orpheus', 'epic&k=reacts', 'tele', 'crowd', 'sleep', 'keeper&ev=bell', 'keeper&ev=taken', 'keeper&ev=back', 'people', 'led', 'skins', 'events&ev=unmask', 'events&ev=swap', 'events&ev=puff', 'events&ev=cloth', 'events&ev=cross', 'events&ev=gate', 'events&ev=cue', 'dark&sight=3.6', 'dark&sight=1.7&black', 'dark&shade=twin', 'dark&shade=veil', 'dark&shade=eye', 'models&set=river', 'models&set=village', 'models&set=treant', 'models&set=gear', ...Object.entries(BEASTS).flatMap(([k, list]) => list.map((c) => `beast&k=${k}&clip=${c}`)), 'hunt&k=tiger&v=2', 'hunt&k=tiger&v=6', 'hunt&k=boar&v=3.4', 'hunt&k=boar&v=10', 'hunt&k=fox&v=4.9', 'hunt&k=fox&v=4&gait=flee&small', 'hunt&k=vixen&v=4.2', 'cloak', 'hens', 'hens&row', 'pounce', 'pounce&k=fox', 'solids&f=forest', 'h2&m=ha', 'h2&m=hb', 'h2&m=hq', 'h2&m=hr', 'h2&m=oa', 'h2&m=ob', 'h2&m=oq', 'h2&m=or', 'h2&m=ma', 'h2&m=mb', 'h2&m=mq', 'h2&m=mr', 'h2&m=worst', 'h3&m=pa', 'h3&m=pb', 'h3&m=pq', 'h3&m=pr', 'h3&m=oa', 'h3&m=ob', 'h3&m=oq', 'h3&m=or', 'h3&m=ca', 'h3&m=cb', 'h3&m=cq', 'h3&m=cr', 'h3&m=apple', 'h3&m=worst', 'h3&m=worst&mix', 'beasts3', 'beasts3&row&v=2']) {
  const a = document.createElement('a'); a.href = `?scene=${s}`; a.textContent = s.replace('&', ' '); nav.append(a);
}

// ── Cảnh: dùng đúng renderer, đèn và hậu kỳ của game ──
const gfx = await Gfx.open(document.getElementById('c') as HTMLCanvasElement);
gfx.setBiome({ look: (q.get('look') ?? 'crypt') as FloorData['look'] });
addEventListener('resize', () => gfx.resize());
const scene = gfx.scene, camera = gfx.camera;
const bareStage = scene3 === 'models' || scene3 === 'models4';
if (!bareStage) for (const [x, z] of [[-10, -7], [10, -7]]) { const l = new THREE.PointLight(0xff8a3a, 40, 20, 1.6); l.position.set(x, 3, z); scene.add(l); }
{ // sàn đá: ô vuông lệch màu nhẹ
  const geo = new THREE.BoxGeometry(1.96, 0.3, 1.96), mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const floor = new THREE.InstancedMesh(geo, mat, 24 * 20), m = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < floor.count; i++) {
    const x = (i % 24) * 2 - 23, z = Math.floor(i / 24) * 2 - 19, h = Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
    floor.setMatrixAt(i, m.makeTranslation(x, -0.15 - h * 0.03, z)); floor.setColorAt(i, c.setHex(0x4b4458).multiplyScalar(0.8 + h * 0.35));
  }
  floor.receiveShadow = true; if (!bareStage) scene.add(floor);
}
const focus = new THREE.Vector3(0, 0.8, 0);
const juice = createJuice({ pipe: gfx, camera, moments: MOMENTS, ear: () => focus, amount: () => 1, calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
const stage = { boom() {}, reed() {} } as unknown as StageApi;

const actors = new Actors(), fx = new Fx();
scene.add(actors.root, fx.root);
let T = 0;
const classes = new Map<number, ClassId>();
actors.now = () => T;
const ctx: FxCtx = { actors, stage, juice, me: 1, people: () => [], clsOf: (id) => classes.get(id) ?? 'warrior', now: () => T, play: () => {} };
const tigerFx = new TigerFx();
scene.add(tigerFx.root);
const emit = (e: GameEvent) => { tigerFx.event(e); actors.event(e); fx.event(e, ctx); };

// ── Kịch bản ──
const players: SnapPlayer[] = [], foes: SnapEnemy[] = [];
const timeline: [number, () => void][] = [];
let tick: (dt: number) => void = () => {};
const on = (t: number, fn: () => void) => timeline.push([t, fn]);
let dist = 26, pitch = 0.9, yaw = 0;
function hero(cls: ClassId, x: number, z: number, yaw: number, o: Partial<SnapPlayer> = {}): SnapPlayer {
  const p: SnapPlayer = { id: players.length + 1, cls, x, y: 0, z, yaw, hp: 100, mhp: 100, sh: 0, st: 0, ...o };
  classes.set(p.id, cls); players.push(p);
  return p;
}
let foeId = 100;
function foe(kind: EnemyKind, x: number, z: number, yaw = 0, st = 0): SnapEnemy {
  const e: SnapEnemy = [++foeId, ENEMY_KINDS.indexOf(kind), x, z, yaw, 1000, st, ACT.IDLE, 0];
  foes.push(e);
  return e;
}
const skill = (p: SnapPlayer, s: 'a' | 'b' | 'q' | 'r', tx: number, tz: number, n = 0, el?: Elem) => emit({ k: 'skill', id: p.id, s, n, q: 0, x: p.x, z: p.z, ax: tx, az: tz, el: el ?? p.el });
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
let tid = 0, pid = 0, zid = 0;
const tele = (kind: TeleKind, shape: Shape, x: number, z: number, yaw: number, dur: number, el?: Elem) => { emit({ k: 'tele', tid: ++tid, kind, shape, x, z, yaw, t0: T, t1: T + dur, el }); const id = tid; on(T + dur, () => emit({ k: 'teleEnd', tid: id, hit: true })); };
const proj = (by: number, look: 'arrow' | 'charm' | 'light' | 'note' | 'fire' | 'ice' | 'shock' | 'bolt' | 'bone', x: number, z: number, yaw: number, speed = 19, range = 16) => emit({ k: 'proj', pid: ++pid, by, q: 0, look, x, z, yaw, speed, range });
const zone = (kind: 'oil' | 'fire' | 'spring' | 'rain' | 'frost' | 'snare' | 'horse' | 'wine' | 'apple', x: number, z: number, r: number, dur: number) => emit({ k: 'zone', zid: ++zid, kind, x, z, r, until: T + dur });

/** các nút bật của con cáo trên địa chỉ trang */
const foxy = (id: number) => on(0.02, () => { if (q.has('tails')) actors.tails(id, +q.get('tails')!, true); if (q.has('cloak')) actors.cloak(id, 1); });
const sleepFx = new SleepFx();
scene.add(sleepFx.root);
const scenes: Record<string, () => void> = {
  sleep() {
    dist = 24; pitch = 0.95;
    hero('warrior', 0, 5, Math.PI);
    foe('watch', -4, 0, 0.6, EF.CONE); foe('lull', 4, -2, 0); foe('minion', 3, 0, 0, EF.SLEEP); foe('minion', 5.5, -1, 0, EF.SLEEP | EF.STIR);
    const empty = { rooms: [{ sleep: {} }] } as unknown as FloorData;
    sleepFx.floor(empty, new World({ solids: [], objs: [], bounds: { x0: -30, z0: -30, x1: 30, z1: 30 } } as unknown as FloorData));
    tick = (dt) => sleepFx.update(dt, foes);
    (window as unknown as { sleepFx: SleepFx }).sleepFx = sleepFx;
  },
  // cọp (101), Ma Trành (102), người (1, 2): bật từng chiêu bằng dev.emit({ k: 'tiger', what, id, x, z, dur, pid })
  tiger() {
    dist = +(q.get('d') ?? 20); pitch = +(q.get('pitch') ?? 0.9);
    foe('tiger', 0, 0, 0.5, q.has('felled') ? EF.FELLED : 0); foe('tranh', 5.5, -3, -1.1);
    hero('warrior', -3.2, 2.2, 2.2); hero('healer', 2.6, 3.4, -2.6);
    actors.fangOn = q.has('fang'); void actors.fangs();
    tick = (dt) => tigerFx.update(dt, foes, players, actors);
  },
  beast() {
    dist = +(q.get('d') ?? 18); pitch = +(q.get('pitch') ?? 0.9);
    const k = (q.get('k') ?? 'tiger') as keyof typeof BEASTS, clip = q.get('clip') ?? 'idle', yaw = +(q.get('yaw') ?? 0.7);
    const f = foe(k, 0, 0, yaw, q.has('small') ? EF.HEN : 0);
    if (q.has('vs')) foe(q.get('vs') as EnemyKind, +(q.get('vx') ?? 5), 0, yaw);
    foxy(f[0]);
    if (!q.has('alone')) { hero('warrior', -3.4, 2.4, 2.4); hero('archer', 3.6, 1.6, -2.2); }
    const play = () => actors.act(f[0], clip, { loop: LOOPS.test(clip), hold: 0.6, fade: 0.01 });
    on(0.05, play);
    if (!LOOPS.test(clip) && !shot) for (let i = 1; i < 60; i++) on(i * 4.6, play);
  },
  hunt() {
    dist = 24; pitch = 0.95;
    const k = (q.get('k') ?? 'tiger') as EnemyKind, v = +(q.get('v') ?? 3), r = +(q.get('r') ?? 5.5), f = foe(k, -r, 0, 0, q.has('small') ? EF.HEN : 0); foxy(f[0]);
    let gait = q.get('gait') ?? '', a = 0;
    tick = (dt) => { a += (v * dt) / r; f[2] = Math.cos(a) * -r; f[3] = Math.sin(a) * r * 1; f[4] = Math.atan2(Math.sin(a), Math.cos(a)); if (gait) { actors.gait(f[0], gait); gait = ''; } };
  },
  pounce() {
    dist = 26; pitch = 0.9;
    const f = foe((q.get('k') ?? 'tiger') as EnemyKind, -5, -2, 1.3); hero('warrior', 3.5, 0.5, -1.5);
    on(0.3, () => { const t0 = T + 1, l = { id: f[0], tid: 90, fx: -5, fz: -2, x: 3, z: 0.3, t0, t1: t0 + 0.55, up: 2.2 }; emit({ k: 'tele', tid: 90, kind: 'danger', shape: { k: 'circle', r: 2.6 }, x: l.x, z: l.z, yaw: 0, t0: T, t1: l.t1 }); emit({ k: 'eatk', id: f[0], n: 1, dur: l.t1 - T }); emit({ k: 'leap', ...l }); });
    tick = () => { if (T > 1.9 && f[2] < 0) { f[2] = 3; f[3] = 0.3; } };
  },
  solids() {
    // mọi node của một GLB màu đỉnh, phần *_glow vẽ tự sáng: ?f=forest&only=hut,den ; lá và vỏ cây rìa trắng xám, nhân màu tầng: &leaf=7f9a8c&bark=6a625c
    dist = +(q.get('d') ?? 40); pitch = 0.9;
    // trang này không có bản đồ phòng: coi cả sân là phòng đã vào, và dẹp lớp khoét vật che anh hùng
    const seen = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); seen.needsUpdate = true; U.field.value = seen;
    for (const v of [...U.heroes.value, ...U.heroView.value]) v.set(0, 0, 999);
    if (q.has('only')) hero('warrior', +(q.get('hx') ?? -2.6), +(q.get('hz') ?? 2.2), 0.6);
    void loadSolids(q.get('f') ?? 'forest').then((all) => {
      const only = q.get('only')?.split(','), names = [...all.keys()].filter((n) => !/_(glow|top)$/.test(n) && (!only || only.includes(n)));
      const hex = (k: string, d: number) => parseInt(q.get(k) ?? d.toString(16), 16), step = +(q.get('step') ?? 9), cols = Math.min(names.length, Math.ceil(Math.sqrt(names.length * 1.6)));
      names.forEach((n, i) => {
        const g = new THREE.Group();
        for (const part of [n, `${n.replace(/_trunk$/, '')}_top`]) { const geo = all.get(part); if (geo) { const m = new THREE.InstancedMesh(geo, MAT.solid, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, new THREE.Color(part.endsWith('_top') ? hex('leaf', 0x7f9a8c) : /^edge/.test(n) ? hex('bark', 0x6a625c) : 0xffffff)); m.castShadow = m.receiveShadow = true; g.add(m); } }
        const lit = all.get(`${n}_glow`); if (lit) g.add(new THREE.Mesh(lit, glow(+(q.get('glow') ?? 0xffb050), 1.8)));
        // gốc ở giữa (quả cầu) hay ở móc treo (đèn, cờ): nâng lên cho khỏi chìm dưới sàn
        const low = all.get(n)!; low.computeBoundingBox();
        g.position.set(((i % cols) - (cols - 1) / 2) * step, low.boundingBox!.min.y < -0.25 ? -low.boundingBox!.min.y : 0, (Math.floor(i / cols) - (Math.ceil(names.length / cols) - 1) / 2) * step);
        scene.add(g);
      });
    });
  },
  heroes() {
    dist = 15; pitch = 0.62;
    (['warrior', 'mage', 'healer', 'archer'] as const).forEach((c, i) => hero(c, -4.5 + i * 3, 0, 0.15 - i * 0.1, { el: c === 'mage' ? 'fire' : undefined }));
    hero('warrior', 7.5, 0, 0.2, { st: PF.CHARGED });
    // hàng sau: khiên phép, giơ khiên, gục, hồn ma
    hero('mage', -4.5, -3.6, 0.3, { sh: 40, el: 'ice' }); hero('warrior', -1.5, -3.6, 0.3, { st: PF.BLOCK }); hero('archer', 1.5, -3.6, 0.3, { st: PF.DOWN }); hero('healer', 4.5, -3.6, -0.3, { st: PF.GHOST });
  },
  foes() {
    dist = 22; pitch = 0.68;
    (['minion', 'shooter', 'guard', 'caster', 'skull', 'brute', 'pile'] as const).forEach((k, i) => foe(k, -8.4 + i * 2.8 + (k === 'pile' ? 0.6 : 0), 1.5));
    const states = [EF.FROZEN, EF.BURN, EF.WET, EF.OILED, EF.MARKED, EF.STUN, 0];
    states.forEach((st, i) => foe('minion', -8.4 + i * 2.8, -2.8, 0, st));
    (['watch', 'lull', 'general'] as const).forEach((k, i) => foe(k, -5.6 + i * 5.6, 5.5));
    const last = foes[foes.length - 1 - 3];
    on(at - 0.55, () => emit({ k: 'spawn', id: last[0], kind: 'minion', x: last[2], z: last[3], yaw: 0 }));
  },
  king() {
    const phase = +(q.get('phase') ?? 1);
    dist = 25; pitch = 0.75; focus.set(0, 2, 0);
    const p = [hero('warrior', -1.5, 5.5, Math.PI), hero('mage', 3.5, 5, Math.PI - 0.5, { el: 'ice' }), hero('healer', -4.5, 4.5, 2.4), hero('archer', 5.5, 3, -2.2)];
    const king = foe('king', 0, -1, 0);
    foe('minion', -6, 0, 1); foe('minion', 6, -1, -1);
    if (phase === 1) on(at - 0.75, () => { emit({ k: 'eatk', id: king[0], n: 0, dur: 0.9 }); tele('danger', { k: 'cone', r: 6.5, a: 2 }, 0, -1, 0, 0.9); });
    else if (phase === 2) {
      king[6] = EF.IMMUNE;
      on(at - 1.4, () => { emit({ k: 'eatk', id: king[0], n: 4, dur: 1.6 }); tele('spread', { k: 'circle', r: 2 }, p[0].x, p[0].z, 0, 2); tele('spread', { k: 'circle', r: 2 }, p[1].x, p[1].z, 0, 2); tele('stack', { k: 'circle', r: 2.4 }, -4.5, 4.5, 0, 2); });
    } else {
      on(at - 2.4, () => emit({ k: 'boss', id: king[0], what: 'split', n: 3 }));
      on(at - 2.0, () => { foe('pile', -4, -1); foe('pile', 4, 0); foe('pile', 0, -4); });
      if (q.has('join')) { on(at - 0.8, () => { foes.splice(3); emit({ k: 'boss', id: king[0], what: 'join', n: 3 }); }); }
      else on(at - 0.3, () => tele('danger', { k: 'ring', r0: 3, r1: 6 }, 0, -1, 0, 0.8));
    }
  },
  skills() {
    const s = (q.get('s') ?? 'a') as 'a' | 'b' | 'q' | 'r';
    dist = s === 'r' ? 30 : 23; pitch = 0.9;
    const w = hero('warrior', -8, 2.5, 0), m = hero('mage', -2.5, 3.5, 0, { el: 'fire' }), h = hero('healer', 3, 3.5, 0), a = hero('archer', 8.5, 3.5, 0);
    for (const p of [w, m, h, a]) p.yaw = face(p.x, p.z, p.x, -3);
    for (const [x, z] of [[-8.6, 0.6], [-7, 0.4], [-2.5, -3], [3, -2.5], [8, -3]]) foe('minion', x, z, 0);
    if (s === 'a') {
      const n = +(q.get('n') ?? 2);
      on(at - 0.2, () => { skill(w, 'a', w.x, -2, n); skill(m, 'a', m.x, -3); skill(h, 'a', h.x, -3); skill(a, 'a', a.x, -3); proj(2, 'fire', m.x, m.z - 0.5, Math.PI); proj(3, 'light', h.x, h.z - 0.5, Math.PI); proj(4, 'arrow', a.x, a.z - 0.5, Math.PI, 27, 20); });
      on(at - 0.05, () => emit({ k: 'hit', id: foes[0][0], dmg: 13, by: w.id, x: -8.4, z: 0.8, heavy: n === 2 }));
    } else if (s === 'b') {
      // giáo thủ đã nạp đầy khiên (không giơ), Medea đổi nguyên tố, dây rắn
      dist = 17; focus.set(-1, 0, 1); w.st = PF.CHARGED; w.x = -5; w.yaw = 0.5; m.yaw = 0; a.x = 20;
      on(at - 0.15, () => { m.el = 'ice'; skill(m, 'b', m.x, m.z, 0, 'ice'); });
    } else if (s === 'q') {
      on(at - 0.8, () => { skill(m, 'q', -2.5, -3); skill(h, 'q', 3, 0); skill(a, 'b', 8, -3); zone('spring', 3, 0, 3.2, 6); zone('oil', 9.5, -2, 2.8, 9); zone('fire', 6.3, -4.2, 2.2, 9); });
      on(at - 0.15, () => { skill(w, 'q', w.x, -3); skill(a, 'q', 8, -3); });
    } else {
      const lead = +(q.get('lead') ?? 0.45);
      on(at - 0.6 - lead, () => { skill(m, 'r', m.x, -3); tele('ally', { k: 'line', l: 14, w: 3.5 }, m.x, m.z, Math.PI, 0.6, 'fire'); });
      on(at - 1 - lead, () => { skill(h, 'r', h.x, h.z); tele('ally', { k: 'circle', r: 4 }, h.x, h.z, 0, 1, 'shock'); });
      on(at - lead, () => { skill(w, 'r', w.x, w.z); skill(a, 'r', 8, -2); zone('rain', 8, -2, 4.2, 3); });
    }
    on(at - 0.25, () => fx.aim(null));
    let tie = 0;
    tick = () => { if (s === 'a' || s === 'b') { actors.hand(h.id, va); va.y = 1.3; fx.tether(1, va, vb.set(w.x, 1.1, w.z)); tie++; } };
  },
  elements() {
    const el = (q.get('el') ?? 'fire') as Elem;
    dist = 17; pitch = 0.85;
    const m = hero('mage', 0, 6, Math.PI, { el });
    for (const [x, z] of [[-1.6, -0.5], [1.4, 0.4], [0.2, -1.8], [-0.4, 1.4]]) foe('minion', x, z, 0, el === 'ice' ? EF.CHILL : el === 'fire' ? EF.BURN : 0);
    on(at - 0.55 - +(q.get('lead') ?? 0.22), () => skill(m, 'q', 0, 0));
    on(at - 0.2, () => proj(1, el, 0, 5.4, Math.PI, 14));
    on(at - 0.6, () => { proj(1, el, 3, 5, Math.PI - 0.3, 9); proj(-1, 'bolt', -5, 1, 1.3, 8); proj(-1, 'bone', -5, 3, 1.7, 8); });
    if (el === 'fire') zone('fire', -5, -2.5, 2, 9);
    if (el === 'ice') zone('frost', -5, -2.5, 2, 9);
  },
  // bộ chiêu mới: &k=heracles|medusa|orpheus|reacts, &s=a|b|q|r hay tên phản ứng; `go()` chạy lại
  epic() {
    dist = 24; pitch = 0.95;
    const k = (q.get('k') ?? 'heracles') as 'heracles' | 'medusa' | 'orpheus' | 'reacts', s = q.get('s') ?? (k === 'reacts' ? 'rupture' : 'q');
    const me = hero(k === 'reacts' ? 'medusa' : k, 0, 3, Math.PI), fs = ([[0, 0], [-1.6, -0.8], [1.6, -0.8], [0, -2.6], [-2.6, -2], [2.6, -2], [0, -4.6]] as const).map(([x, z]) => foe('minion', x, z, 0));
    const at = (f: SnapEnemy) => ({ id: f[0], x: f[2], z: f[3] }), set = (st: number, list = fs) => { for (const f of list) f[6] = st; };
    go = () => {
      const t = T, def = k === 'reacts' ? null : CLASSES[k].skills[s as 'a'];
      set(0); me.st = 0;
      if (k === 'reacts') {
        const kind = s as ReactKind;
        set({ rupture: EF.VENOM, resonate: EF.FROZEN, wire: 0, slam: 0 }[kind as 'wire'] ?? 0);
        if (kind === 'slam') emit({ k: 'leap', id: fs[0][0], tid: 0, toss: true, fx: 0, fz: 0, x: 0, z: 0, t0: t, t1: t + 0.8, up: 1.7 });
        on(t + 0.4, () => { set(0); emit({ k: 'react', id: fs[0][0], kind, x: 0, z: 0, duo: false, by: me.id, to: fs.slice(1, kind === 'wire' ? 7 : 4).map((f) => ({ x: f[2], z: f[3] })) }); });
      } else if (k === 'heracles') {
        if (s === 'a') { skill(me, 'a', 0, -2, 0); on(t + 0.7, () => { skill(me, 'a', 0, -2, 1); emit({ k: 'leap', id: fs[0][0], tid: 0, toss: true, fx: 0, fz: 0, x: 0, z: 0, t0: T, t1: T + 0.8, up: 1.7 }); }); }
        else if (s === 'q') { skill(me, 'q', 0, -6); emit({ k: 'quake', id: me.id, x: me.x, z: me.z, yaw: Math.PI, l: def!.range!, w: 2.4, speed: HERCULES.quake }); }
        else if (s === 'r') { const r = (def!.shape as { r: number }).r; skill(me, 'r', 0, 0); me.st = PF.DOME; emit({ k: 'dome', id: me.id, x: me.x, z: me.z, r, until: t + def!.dur! }); on(t + def!.dur!, () => { me.st = 0; emit({ k: 'skyfall', id: me.id, x: me.x, z: me.z, r }); }); }
        else skill(me, 'b', 0, 0);
      } else if (k === 'medusa') {
        if (s === 'a') [0, 1, 2].forEach((n) => on(t + n * 0.45, () => skill(me, 'a', 0, -2, n)));
        else if (s === 'q') { skill(me, 'q', 0, 0); emit({ k: 'asps', id: me.id, x: me.x, z: me.z, at: fs.slice(0, 4).map(at), dur: def!.delay! }); on(t + def!.delay!, () => set(EF.VENOM, fs.slice(0, 4))); }
        else if (s === 'r') { skill(me, 'r', me.x, me.z); on(t + MEDUSA.turn, () => { skill(me, 'r', me.x, me.z, 1); set(EF.STONE | EF.FROZEN); }); }
        else { me.st = PF.GAZE; on(t + MEDUSA.need, () => set(EF.STONE | EF.FROZEN, [fs[0], fs[3], fs[6]])); }
      } else if (s === 'a') {
        // một nốt trúng rồi nảy hai lần
        const way = [[me.x, me.z], [0, 0], [-1.6, -0.8], [1.6, -0.8]];
        skill(me, 'a', 0, -2);
        way.slice(1).reduce((when, [x, z], i) => {
          const [ax, az] = way[i], d = Math.hypot(x - ax, z - az), pid = 900 + i;
          on(when, () => emit({ k: 'proj', pid, by: me.id, q: i ? -1 : 0, look: 'note', x: ax, z: az, yaw: face(ax, az, x, z), speed: 20, range: 15 }));
          on(when + d / 20, () => emit({ k: 'projEnd', pid, x, z, hit: true }));
          return when + d / 20 + 0.02;
        }, t);
      }
      else if (s === 'b') { me.st = PF.BEAT; [0, 1, 2, 3].forEach((n) => on(t + (n + 1) * ORPHEUS.beat, () => emit({ k: 'beat', id: me.id, n, x: me.x, z: me.z }))); }
      else if (s === 'q') { skill(me, 'q', 0, -6); emit({ k: 'river', id: me.id, x: me.x, z: me.z, yaw: Math.PI, l: def!.range!, w: 2.4, until: t + ORPHEUS.flow + def!.dur! }); on(t + 0.3, () => { const hit = [fs[0], fs[3], fs[6]]; set(EF.LULL, hit); emit({ k: 'bound', knot: 1, ids: hit.map((f) => f[0]), until: t + ORPHEUS.flow + def!.dur! }); }); }
      else {
        const t0 = t + ORPHEUS.train.delay;
        skill(me, 'r', 0, -3); emit({ k: 'train', id: me.id, t0, until: t0 + ORPHEUS.train.dur });
        // đi một vòng cung cho vết đoàn hồn uốn theo
        for (let i = 1; i <= 60; i++) on(t + i * 0.1, () => { me.x = Math.sin(i / 12) * 4; me.z = 3 - (1 - Math.cos(i / 12)) * 3; me.yaw = Math.atan2(Math.cos(i / 12), -Math.sin(i / 12)); });
      }
    };
    on(0.3, () => go());
    (window as any).go = () => go();
  },
  reacts() {
    const r = (q.get('r') ?? 'conduct') as ReactKind, duo = q.get('duo') !== '0';
    dist = 18; pitch = 0.85;
    hero('warrior', -2.5, 4.5, 2.6); hero('mage', 2.5, 4.5, -2.6, { el: r === 'freeze' ? 'ice' : r === 'blaze' ? 'fire' : 'shock' });
    const st = { conduct: EF.WET, freeze: EF.WET, shatter: EF.FROZEN, blaze: EF.OILED, crit: EF.MARKED, rupture: 0, resonate: EF.FROZEN, wire: 0, slam: 0 }[r];
    const main = foe('guard', 0, 0, 0, st);
    foe('minion', -3, -1, 0.6, st); foe('minion', 3, -0.5, -0.6, st);
    on(at - +(q.get('lead') ?? 0.14), () => { if (r === 'freeze') { main[6] = EF.FROZEN; foes[1][6] = EF.FROZEN; } emit({ k: 'react', id: main[0], kind: r, x: 0, z: 0, duo, by: 2 }); });
  },
  tele() {
    dist = 26; pitch = 1.0;
    hero('warrior', -8, 6, Math.PI);
    on(at - 0.75, () => {
      tele('danger', { k: 'circle', r: 2.4 }, -8.5, -3, 0, 1.1);
      tele('danger', { k: 'cone', r: 4.2, a: 1.7 }, -3, -5, 0, 1.1);
      tele('danger', { k: 'line', l: 7, w: 2 }, 2, -6, 0, 1.1);
      tele('danger', { k: 'ring', r0: 1.6, r1: 3 }, 7.5, -3, 0, 1.1);
      tele('stack', { k: 'circle', r: 2.8 }, -6, 3.5, 0, 1.1);
      tele('spread', { k: 'circle', r: 2.8 }, 0.5, 3.5, 0, 1.1);
      tele('ally', { k: 'circle', r: 2.8 }, 7, 3.5, 0, 1.1);
    });
    foe('minion', -3, -5.4, 0); foe('brute', 2, -6.8, 0);
  },
  crowd() {
    dist = 30; pitch = 0.95; focus.set(0, 0.5, 0);
    const cl = ['warrior', 'mage', 'healer', 'archer'] as const;
    const ps = cl.map((c, i) => hero(c, Math.cos(i * 1.57) * 2.5, Math.sin(i * 1.57) * 2.5, 0, { el: c === 'mage' ? 'fire' : undefined }));
    const kinds: EnemyKind[] = ['minion', 'minion', 'shooter', 'guard', 'caster', 'skull', 'minion', 'brute'];
    const fs = Array.from({ length: 24 }, (_, i) => foe(kinds[i % 8], Math.cos(i / 24 * 6.283) * (6 + (i % 3) * 2), Math.sin(i / 24 * 6.283) * (5 + (i % 3) * 1.6), 0));
    const els: Elem[] = ['fire', 'ice', 'shock'], reacts: ReactKind[] = ['conduct', 'freeze', 'shatter', 'blaze', 'crit'];
    let clock = 0, n = 0;
    tick = (dt) => {
      ps.forEach((p, i) => { const a = T * 0.5 + i * 1.57; p.x = Math.cos(a) * 3; p.z = Math.sin(a) * 2.4; const t = fs[(n + i * 6) % 24]; p.yaw = face(p.x, p.z, t[2], t[3]); });
      fs.forEach((f, i) => {
        const a = i / 24 * 6.283 + T * 0.12, r = 6.5 + (i % 3) * 1.8 + Math.sin(T * 0.8 + i) * 1.4;
        f[2] = Math.cos(a) * r; f[3] = Math.sin(a) * r * 0.75; f[4] = face(f[2], f[3], 0, 0); f[7] = ACT.MOVE;
      });
      if ((clock += dt) < 0.12) return;
      clock = 0; n++;
      const p = ps[n % 4], t = fs[(n * 7) % 24], el = els[n % 3];
      p.el = p.cls === 'mage' ? el : undefined;
      const slot = n % 41 === 0 ? 'r' : n % 11 === 0 ? 'q' : 'a';
      skill(p, slot, t[2], t[3], n % 3);
      if (p.cls !== 'warrior') proj(p.id, p.cls === 'mage' ? el : p.cls === 'healer' ? 'light' : 'arrow', p.x, p.z, p.yaw);
      emit({ k: 'hit', id: t[0], dmg: 12, by: p.id, x: t[2], z: t[3], heavy: n % 6 === 0, el: p.el });
      emit({ k: 'eatk', id: fs[(n * 5) % 24][0], n, dur: 0.7 });
      if (n % 5 === 0) { const f = fs[(n * 3) % 24]; tele('danger', { k: 'circle', r: 1.8 }, f[2], f[3], 0, 0.8); proj(-1, 'bolt', f[2], f[3], f[4], 10); }
      if (n % 9 === 0) emit({ k: 'react', id: t[0], kind: reacts[(n / 9) % 5], x: t[2], z: t[3], duo: n % 18 === 0, by: p.id });
      if (n % 13 === 0) zone(n % 26 ? 'fire' : 'spring', t[2], t[3], 2.4, 3);
      fs[n % 24][6] = [0, EF.BURN, EF.WET, EF.CHILL, EF.MARKED, 0][n % 6];
    };
  },
};
// ── Kẻ Dắt Hồn và các trò tách người ──
scenes.keeper = () => {
  const ev = q.get('ev') ?? 'bell';
  dist = 18; pitch = 0.9; focus.set(0, 1, 0);
  const v = hero('mage', 1.2, 1, -2.2, { el: 'ice' });
  hero('warrior', 4.5, 3, -2.3);
  if (ev === 'bell') on(at - 1.7, () => emit({ k: 'bell', id: v.id, x: -1.6, z: -1.2, t1: T + 2, how: 'cell' }));
  else if (ev === 'taken') { on(0.1, () => emit({ k: 'bell', id: v.id, x: -1.6, z: -1.2, t1: T + 2, how: 'cell' })); on(at - 0.35, () => { v.ho = 'led'; v.id = 1; emit({ k: 'taken', id: v.id, x: v.x, z: v.z }); }); v.id = 1; players[1].id = 2; }
  else on(at - 0.55, () => emit({ k: 'back', id: v.id, x: v.x, z: v.z, how: 'saved' }));
};
scenes.people = () => {
  dist = 17; pitch = 0.75;
  hero('warrior', -6, -1, 0, { st: 0 });
  hero('mage', -4, -1, 0, { st: PF.VEIL });
  hero('healer', -3, 2.5, 0, { st: PF.VEIL });
  hero('healer', -2, -1, 0, { st: PF.BLIND | PF.MUTE | PF.DEAF });
  hero('archer', 0, -1, 0, { st: PF.DREAM });
  hero('warrior', 2, -1, 0, { st: PF.FAKE });
  hero('mage', 4, -1, 0, { ho: 'glass' });
  const d = hero('healer', 6, -1, 0); (d as SnapPlayer & { dim?: boolean }).dim = true;
  hero('archer', -1, 2.5, 0, { ho: 'coffin' }); // người khác không được thấy
  hero('archer', 2, 2.5, 0);
};
scenes.led = () => { dist = 14; pitch = 0.85; hero('warrior', 0, 0, 2.6, { ho: 'led' }); gfx.sight(0, true); };
scenes.skins = () => { dist = 13; pitch = 0.7; foe('minion', -2.6, 0); foe('mimic', 0, 0); foe('lurker', 2.6, 0); };
scenes.events = () => {
  const ev = q.get('ev') ?? 'unmask';
  dist = 17; pitch = 0.9;
  const a = hero('warrior', -3, 1, 1.2), b = hero('healer', 3, 0, -1.2);
  const list: Record<string, GameEvent> = {
    unmask: { k: 'unmask', id: 0, pid: 2, x: 0, z: -1, by: 1 }, swap: { k: 'swap', a: a.id, b: b.id }, puff: { k: 'puff', id: 0, x: 0, z: -1 },
    cloth: { k: 'cloth', id: a.id, on: true }, cross: { k: 'cross', id: a.id, realm: 1, x: 0, z: -1 }, gate: { k: 'gate', id: a.id, ok: false, left: 2 }, cue: { k: 'cue', n: +(q.get('n') ?? 0), x: 0, z: -1, led: false, obj: 0 },
  };
  if (ev === 'unmask') foe('mimic', 0, -1);
  on(at - +(q.get('lead') ?? 0.25), () => emit(list[ev]));
};
scenes.dark = () => {
  dist = 22; pitch = 0.9;
  const shade = q.get('shade') as 'twin' | 'veil' | 'eye' | null, r = +(q.get('sight') ?? 0);
  if (shade) gfx.shade(shade);
  gfx.sight(r, q.has('black'));
  hero('warrior', 0, 0, Math.PI);
  for (const [x, z] of [[-2, -1.5], [2.5, -2], [-7, -3], [7, 1]]) foe('minion', x, z, 0);
  foe('lurker', 1.5, 1.5, 3.5);
  on(at - 0.6, () => { tele('danger', { k: 'circle', r: 1.6 }, -2, 1, 0, 1.2); zone('spring', 4, 3, 1.8, 9); if (q.has('cue')) emit({ k: 'cue', n: 0, x: 0, z: 0, led: true, obj: 0 }); });
};
// tia câu đố, vòng ngắm, quái chết tan biến
scenes.misc = () => {
  dist = 17; pitch = 0.85;
  hero('mage', 0, 5, Math.PI, { el: 'shock' });
  fx.beam([{ x: -7, z: -3 }, { x: 0, z: -3 }, { x: 0, z: 1 }, { x: 7, z: 1 }], true);
  on(0.1, () => fx.aim({ x: -4, z: 2.5, r: 2.2, ok: true }));
  for (let i = 0; i < 4; i++) foe(i < 2 ? 'minion' : 'guard', -4.5 + i * 3, -0.8, 0);
  on(at - 1.05, () => { for (let i = 0; i < 3; i++) emit({ k: 'hit', id: foes[i][0], dmg: 40, by: 1, x: foes[i][2], z: foes[i][3], kill: true, heavy: true }); foes.splice(0, 2); });
  on(at - 0.75, () => foes.splice(0, 1));
};
// ── Heracles, Orpheus, Medusa: dựng cảnh đứng sẵn, `dev.go()` (hoặc giờ `at` khi có ?shot) tung chiêu ──
let go = () => {};
scenes.h2 = () => {
  // bs: trùm bị nhìn · two: hai Orpheus cùng có bóng · far: bóng ở 11 m
  const m2 = q.get('m');
  if (m2 === 'bs') {
    dist = 22; pitch = 0.85; focus.set(0, 1.5, -2);
    const me = hero('medusa', 0, 3, Math.PI); foe('king', 0, -2.5, 0); foe('minion', -1.4, -0.6, 0); foe('brute', 1.9, -0.8, 0);
    go = () => { me.st = PF.GAZE; };
    if (shot) on(0.3, go); (window as any).go = () => go(); return;
  }
  if (m2 === 'two' || m2 === 'far') {
    dist = 30; pitch = 1.05; focus.set(0, 0, -2);
    const o1 = hero('orpheus', m2 === 'far' ? 0 : -6, 5, Math.PI), o2 = m2 === 'two' ? hero('orpheus', 6, 5, Math.PI) : null;
    const s1 = hero('warrior', m2 === 'far' ? 0 : -6, m2 === 'far' ? -6 : 0, 0), s2 = m2 === 'two' ? hero('archer', 6, 0, 0) : null;
    go = () => { skill(o1, 'r', o1.x, -3); s1.st = PF.SHADE; if (o2 && s2) { skill(o2, 'r', o2.x, -3); s2.st = PF.SHADE; } };
    if (shot) on(0.3, go); (window as any).go = () => go(); return;
  }
  const m = q.get('m') ?? 'ha';
  dist = 17; pitch = 0.85; focus.set(0, 0.8, -1);
  if (m[0] === 'h') {
    const h = hero('heracles', 0, 1.5, Math.PI);
    const f = [foe('minion', -0.9, -0.6, 0), foe('minion', 0.9, -0.5, 0), foe('guard', 0.1, -1.8, 0)];
    if (m === 'ha') go = () => { skill(h, 'a', 0, -2, 0); on(T + 0.75, () => skill(h, 'a', 0, -2, 1)); };
    else if (m === 'hb') go = () => {
      const t = f[1]; t[6] = EF.HELD; t[2] = h.x; t[3] = h.z; skill(h, 'b', 0, -2, 0);
      // đi vài bước để thấy dáng giơ tay vẫn giữ
      let walk = 0; tick = (dt) => { if (t[6] & EF.HELD && walk < 0.9) { walk += dt; h.x -= dt * 2; t[2] = h.x; } };
      on(T + 1.3, () => { const to = { x: 2.5, z: -3.5 }, fx0 = h.x; h.yaw = face(h.x, h.z, to.x, to.z); t[6] = 0;
        emit({ k: 'leap', id: t[0], tid: 0, fx: fx0, fz: h.z, x: to.x, z: to.z, t0: T, t1: T + 0.5, up: 2.4 });
        emit({ k: 'skill', id: h.id, s: 'b', n: 1, q: -1, x: fx0, z: h.z, ax: to.x, az: to.z });
        on(T + 0.6, () => { t[2] = to.x; t[3] = to.z; }); });
    };
    else if (m === 'hq') go = () => { if (q.get('maul')) actors.relics(() => ['maul']); skill(h, 'q', h.x, h.z); };
    else go = () => { skill(h, 'r', h.x, h.z); h.st = PF.LION; on(T + 2, () => { h.st = 0; }); };
  } else if (m[0] === 'o') {
    const o = hero('orpheus', 0, 2.5, Math.PI), w = hero('warrior', -2.6, 2, Math.PI), a = hero('archer', 2.4, 3.6, Math.PI);
    const f = [foe('minion', -1.2, -1.8, 0), foe('minion', 1.5, -2.2, 0), foe('guard', 0, -3.4, 0)];
    if (m === 'oa') go = () => { skill(o, 'a', f[0][2], f[0][3]); proj(o.id, 'note', o.x, o.z, face(o.x, o.z, -1.2, -1.8), 13, 5); on(T + 0.36, () => { emit({ k: 'projEnd', pid, x: -1.2, z: -1.8, hit: true }); emit({ k: 'proj', pid: ++pid, by: o.id, q: -1, look: 'note', x: -1.2, z: -1.8, yaw: face(-1.2, -1.8, 1.5, -2.2), speed: 9, range: 2.7 }); }); };
    else if (m === 'ob') go = () => { o.st = PF.BEAT; skill(o, 'b', o.x, -3); };
    else if (m === 'oq') go = () => { skill(o, 'q', 0, -3); for (const x of f) on(T + (Math.hypot(x[2] - o.x, x[3] - o.z) / 7) * 0.8, () => { x[6] = EF.LULL; }); };
    else go = () => {
      w.st = PF.SHADE; a.st = PF.SHADE; w.x = -2; w.z = 3.6; a.x = 2; a.z = 4; o.z = 1; dist = 18; focus.z = 0.5;
      skill(o, 'r', o.x, -3);
      // Orpheus ngoảnh lại nhìn bóng sau một giây rưỡi
      on(T + 1.6, () => { o.yaw = face(o.x, o.z, w.x, w.z); });
    };
  } else {
    const me = hero('medusa', 0, 2, Math.PI);
    const f = [foe('minion', -0.6, -0.8, 0), foe('minion', 0.7, -1.2, 0), foe('guard', 0, -2.6, 0)];
    if (m === 'ma') go = () => { skill(me, 'a', 0, -2); on(T + 0.12, () => { f[0][6] = f[1][6] = EF.VENOM; }); };
    else if (m === 'mb') go = () => { me.st = PF.GAZE; on(T + 1.0, () => { for (const x of f) x[6] = EF.STONE | EF.FROZEN; }); on(T + 1.9, () => emit({ k: 'hit', id: f[0][0], dmg: 30, by: me.id, x: f[0][2], z: f[0][3], heavy: true })); };
    else if (m === 'mq') go = () => { skill(me, 'q', 0, -2); emit({ k: 'asps', id: me.id, x: me.x, z: me.z, at: f.map((x) => ({ id: x[0], x: x[2], z: x[3] })), dur: 0.8 }); for (const x of f) x[6] = EF.VENOM; };
    else if (m === 'mr') go = () => { skill(me, 'r', me.x, me.z); on(T + 0.45, () => { for (const x of f) x[6] = EF.STONE | EF.FROZEN; }); };
    else {
      // tệ nhất: bốn tướng mới và cũ, 24 quái cùng trạng thái
      players.length = foes.length = 0; dist = 30; pitch = 0.95;
      const cl = (q.get('old') ? ['warrior', 'mage', 'healer', 'archer'] : ['heracles', 'orpheus', 'medusa', 'medusa']) as ClassId[];
      const ps = cl.map((c, i) => hero(c, Math.cos(i * 1.57) * 2.5, Math.sin(i * 1.57) * 2.5 + 1, i * 1.57));
      const all = Array.from({ length: 24 }, (_, i) => foe('minion', Math.cos(i / 24 * 6.283) * (5 + (i % 3) * 1.5), Math.sin(i / 24 * 6.283) * (4 + (i % 3) * 1.5) + 1));
      go = () => {
        if (q.get('old')) return;
        ps[0].st = PF.LION; ps[1].st = PF.BEAT; ps[2].st = PF.GAZE; ps[3].st = PF.SHADE;
        all.forEach((x, i) => { x[6] = [EF.VENOM, EF.LULL, EF.STONE | EF.FROZEN][i % 3]; });
        skill(ps[0], 'q', 0, 0); skill(ps[1], 'q', 0, -3); skill(ps[2], 'r', 0, 0); skill(ps[3], 'a', 0, -3);
      };
    }
  }
  if (shot) on(0.3, go);
  (window as any).go = () => go();
};
scenes.h3 = () => {
  const m = q.get('m') ?? 'pa';
  dist = 17; pitch = 0.85; focus.set(0, 0.8, -1);
  type Pet = { id: number; kind: 'pig' | 'wolf' | 'lion'; x: number; z: number; yaw: number; bite: boolean; size?: number };
  let pets: Pet[] = [], run = (_dt: number) => {};
  tick = (dt) => { run(dt); actors.pets(pets); };
  const cls = (m === 'apple' ? 'archer' : m[0] === 'p' ? 'perseus' : m[0] === 'o' ? 'odysseus' : 'circe') as ClassId;
  const ring = (id: Shape) => (id.k === 'circle' ? id.r : 2);
  if (m === 'w' || m === 'w4') {
    // đòn thường: `&c=<tướng>&el=`; `w4`: bốn người đánh liên tục vào 12 quái, `&c=a,b,c,d`
    const list = (q.get('c') ?? 'warrior').split(',') as ClassId[], el = (q.get('el') ?? 'fire') as Elem;
    dist = m === 'w' ? 13 : 22; focus.set(0, 0.8, m === 'w' ? -0.1 : -0.6); if (m === 'w') yaw = 1.15; if (q.has('far')) { dist = 27; yaw = 0.78; }
    const ps = list.map((c, i) => hero(c, m === 'w' ? 0 : (i - 1.5) * 2.6, 1, Math.PI, CLASSES[c].elem ? { el } : {}));
    const all = m === 'w' ? [foe('minion', 0, -1.1, 0)] : Array.from({ length: 12 }, (_, i) => foe('minion', ((i % 4) - 1.5) * 2.6, -1 - Math.floor(i / 4) * 1.1, 0));
    const swing = (p: SnapPlayer, i: number, n: number) => {
      const f = all[m === 'w' ? 0 : i], c = CLASSES[p.cls];
      skill(p, 'a', f[2], f[3], n, p.el);
      const land = () => emit({ k: 'hit', id: f[0], dmg: 20, by: p.id, x: f[2], z: f[3], el: p.el });
      if (!c.shot) return on(T + 0.06, land);
      const look = c.shot === 'elem' ? el : c.shot, d = Math.hypot(f[2] - p.x, f[3] - p.z), speed = c.skills.a.speed!;
      proj(p.id, look, p.x, p.z, face(p.x, p.z, f[2], f[3]), speed, d);
      const id = pid;
      on(T + d / speed, () => { emit({ k: 'projEnd', pid: id, x: f[2], z: f[3], hit: true }); land(); });
    };
    go = () => {
      if (m === 'w') return swing(ps[0], 0, 0);
      ps.forEach((p, i) => { let n = 0; const again = () => { swing(p, i, n++); on(T + CLASSES[p.cls].skills.a.cd, again); }; again(); });
    };
  } else if (m === 'worst') {
    // tệ nhất: bốn Circe, 24 quái hoá lợn, 12 sói, 4 sư tử; `&mix` trộn ba tướng đợt 3
    dist = 30; pitch = 0.95;
    const cl = (q.has('mix') ? ['perseus', 'odysseus', 'circe', 'perseus'] : ['circe', 'circe', 'circe', 'circe']) as ClassId[];
    const ps = cl.map((c, i) => hero(c, Math.cos(i * 1.57) * 2.5, Math.sin(i * 1.57) * 2.5 + 1, i * 1.57));
    const all = Array.from({ length: 24 }, (_, i) => foe('minion', Math.cos((i / 24) * 6.283) * (5 + (i % 3) * 1.5), Math.sin((i / 24) * 6.283) * (4 + (i % 3) * 1.5) + 1));
    go = () => {
      all.forEach((x, i) => { x[6] = q.has('mix') ? [EF.SNARE, EF.LURED, EF.PIG][i % 3] : EF.PIG; });
      pets = Array.from({ length: 16 }, (_, i) => ({ id: 500 + i, kind: i < 4 ? 'lion' : 'wolf', x: Math.cos(i * 0.39) * 4, z: Math.sin(i * 0.39) * 4 + 1, yaw: i, bite: i % 3 === 0 }));
      if (q.has('mix')) { ps[0].st = PF.HIDDEN; ps[3].st = PF.MIRROR; zone('snare', -3, 0, 1.15, 5); zone('horse', 3, -1, 1, 3); zone('wine', 0, -4, 2.2, 5); }
      else { zone('wine', -3, 0, 2.2, 5); zone('wine', 3, 1, 2.2, 5); ps.forEach((p, i) => skill(p, i % 2 ? 'b' : 'r', p.x, p.z - 3)); }
    };
  } else {
    const h = hero(cls, 0, 2, Math.PI);
    const f = [foe('minion', -0.7, -1, 0), foe('minion', 0.9, -1.4, 0), foe('brute', 0, -3, 0)];
    if (m === 'pa') { for (const x of f) x[3] += 1.4; go = () => { skill(h, 'a', 0, -1, 0); on(T + 0.45, () => skill(h, 'a', 0, -1, 1)); on(T + 0.9, () => skill(h, 'a', 0, -1, 2)); }; }
    else if (m === 'pb') go = () => { h.st = PF.HIDDEN; skill(h, 'b', 0, -2); on(T + 1.5, () => { h.z = 0.4; skill(h, 'a', 0, -2); h.st = 0; emit({ k: 'hit', id: f[0][0], dmg: 40, by: h.id, x: f[0][2], z: f[0][3] }); }); };
    else if (m === 'pq') go = () => {
      h.st = PF.MIRROR; skill(h, 'q', 0, -2); proj(-1, 'bolt', 0, -4, 0, 10, 6);
      const old = pid; on(T + 0.4, () => { emit({ k: 'projEnd', pid: old, x: 0, z: 1, hit: false }); emit({ k: 'proj', pid: ++pid, by: h.id, q: 0, look: 'bolt', x: 0, z: 1, yaw: Math.PI, speed: 10, range: 6 }); });
      f[0][2] = 0.5; f[0][3] = 0.4; on(T + 1.1, () => { f[0][6] = EF.STUN; f[0][3] = -0.3; });
    };
    else if (m === 'pr') go = () => { h.st = PF.SKY; skill(h, 'r', 0, -2); on(T, () => tele('ally', { k: 'circle', r: ring(CLASSES.perseus.skills.r.shape!) }, 0, -2, 0, CLASSES.perseus.skills.r.dur!)); let u = 0; run = (dt) => { if (h.st & PF.SKY) { u += dt; h.z = 2 - 4 * Math.min(1, u / 0.7); if (u >= 0.7) h.st = 0; } }; };
    else if (m === 'oa') go = () => { skill(h, 'a', 0, -3); proj(h.id, 'arrow', h.x, h.z, Math.PI, 20, 8); on(T + 0.15, () => emit({ k: 'hit', id: f[1][0], dmg: 30, by: h.id, x: 0.2, z: -1.2 })); };
    else if (m === 'ob') go = () => { skill(h, 'b', 0, -2); on(T + 0.4, () => zone('oil', 0, -1.5, 1.8, 2.5)); };
    else if (m === 'oq') go = () => { skill(h, 'q', 0, 0); zone('snare', 0, 0, 1.15, 9); const id = zid; on(T + 1.6, () => { emit({ k: 'zoneEnd', zid: id }); f[0][2] = 0; f[0][3] = 0; f[0][6] = EF.SNARE; }); };
    else if (m === 'or') go = () => { skill(h, 'r', 0, -2); emit({ k: 'zone', zid: ++zid, kind: 'horse', x: 0, z: -2, r: 1, until: T + 3, yaw: Math.PI }); const id = zid; for (const x of f) x[6] = EF.LURED; on(T + 3, () => { emit({ k: 'zoneEnd', zid: id }); for (const x of f) x[6] = 0; }); };
    else if (m === 'ca') go = () => { skill(h, 'a', 0, -1); proj(h.id, 'charm', h.x, h.z, face(h.x, h.z, -0.7, -1), 12, 3.4); };
    else if (m === 'cb') go = () => { skill(h, 'b', 0, -1.5); zone('wine', 0, -1.5, 2, 4); };
    else if (m === 'cq') go = () => { skill(h, 'q', 0, -1.6); on(T + 0.2, () => { for (const x of f) x[6] = EF.PIG; }); on(T + 2.4, () => { for (const x of f) x[6] = 0; }); };
    else if (m === 'cr') go = () => {
      // sói chạy trên đất; sư tử đứng chờ, `vo()` bắn sự kiện vồ rồi dời nó như server
      skill(h, 'r', h.x, h.z); let u = 0, v = -1;
      pets = [-1, 0, 1].map((k) => ({ id: 500 + k, kind: k ? 'wolf' : 'lion', x: k ? 2.4 + k : -3, z: k ? 1.2 : 1.6, yaw: Math.PI, bite: false }) as Pet);
      (window as any).vo = () => { v = 0; emit({ k: 'pounce', x: -3, z: 1.6, tx: 0, tz: -1.4, dur: 0.5 }); };
      run = (dt) => { u += dt; if (v >= 0) v += dt; for (const p of pets) { if (p.kind === 'lion') { if (v >= 0) { const k = 0.79 * Math.min(1, v / 0.5); p.x = -3 + 3 * k; p.z = 1.6 - 3 * k; p.yaw = Math.atan2(3, -3); } p.bite = v > 0.5; } else if (p.z > -0.4) p.z -= dt * 2.4; else p.bite = true; } if (u > 4) pets = []; };
    };
    else go = () => { skill(h, 'b', 0, -2); zone('apple', 0, -2, 5, 3); on(T + 0.3, () => { for (const x of f) x[6] = EF.LURED; }); };
  }
  if (shot) on(0.3, go);
  (window as any).go = () => go();
};
// tấm da cọp phủ xuống người áo trắng rồi đứng yên; `&k=` giữ ở một mốc
scenes.cloak = () => {
  dist = +(q.get('d') ?? 17); pitch = +(q.get('pitch') ?? 0.85);
  const s = foe('singer', -3.6, 1.4, +(q.get('yaw') ?? 0.5)), f = foe('fox', 1.2, -0.4, +(q.get('yaw') ?? 0.5)); if (!q.has('alone')) foe('tiger', 6, -0.4, +(q.get('yaw') ?? 0.5));
  tick = () => { const k = q.has('k') ? +q.get('k')! : Math.min(1, Math.max(0, ((T % 4) - 0.4) / 1.1)); actors.cloak(s[0], k); actors.cloak(f[0], k); };
};
const va = new THREE.Vector3(), vb = new THREE.Vector3();

/** cú nhảy như server phát: con quái `id` từ chỗ đang đứng bổ xuống (x,z), vị trí snapshot đi sau INTERP; `cut` = giây bị ngắt */
function leap(id: number, x: number, z: number, cut?: number): void {
  const f = foes.find((e) => e[0] === id)!, l = { fx: f[2], fz: f[3], x, z, t0: T + LEAP.crouch, t1: T + LEAP.delay, up: Math.min(LEAP.maxUp, LEAP.up + Math.hypot(x - f[2], z - f[3]) * LEAP.perM) };
  const n = ++tid, born = T;
  f[4] = face(f[2], f[3], x, z);
  emit({ k: 'tele', tid: n, kind: 'danger', shape: { k: 'circle', r: 3 }, x, z, yaw: 0, t0: T, t1: l.t1 });
  emit({ k: 'eatk', id, n: 2, dur: LEAP.delay });
  emit({ k: 'leap', id, tid: n, ...l });
  const end = born + (cut ?? LEAP.delay), trail = () => { const at = leapAt(l, Math.min(end, T - INTERP)); f[2] = at.x; f[3] = at.z; if (T - INTERP < end) on(T + 1e-6, trail); };
  on(T, trail);
  on(end, () => emit({ k: 'teleEnd', tid: n, hit: cut === undefined }));
}
function step(dt: number): void {
  T += dt;
  for (let i = 0; i < timeline.length; i++) if (timeline[i][0] <= T) { const [, fn] = timeline.splice(i--, 1)[0]; fn(); }
  tick(dt);
  actors.players(players, 1); actors.foes(foes);
  U.me.value.set(players[0]?.x ?? 0, 1, players[0]?.z ?? 0);
  camera.position.set(focus.x + Math.sin(yaw) * Math.cos(pitch) * dist, focus.y + Math.sin(pitch) * dist, focus.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(focus);
  camera.updateMatrixWorld();
  actors.update(dt, T, camera);
  fx.update(dt, T, camera, gfx.pixelRatio);
}

const times: number[] = [];
let last = 0;
function loop(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  if (last) { times.push(now - last); if (times.length > 600) times.shift(); }
  last = now;
  step(dt); gfx.render(dt, focus, dist);
  if (scene3 === 'crowd') {
    const i = gfx.renderer.info.render, avg = times.reduce((a, b) => a + b, 0) / (times.length || 1);
    stats.textContent = `${(1000 / avg).toFixed(0)} fps  ${avg.toFixed(1)} ms  ${i.calls} draw call  ${(i.triangles / 1000).toFixed(0)}k tam giác`;
  }
  requestAnimationFrame(loop);
}

// thú của Circe: đủ sức chứa đi vòng; `&row` mỗi loài một con đi thẳng ngang màn hình với tốc độ v
const beasts = new Beasts(), hens = new Hens();
scenes.beasts3 = () => {
  const list: BeastView[] = [], row = q.has('row'), v = +(q.get('v') ?? 2.5);
  (Object.keys(BEAST_CAP) as Beast[]).forEach((kind, k) => {
    for (let i = 0; i < (row ? 1 : BEAST_CAP[kind]); i++) list.push({ id: k * 100 + i, kind, x: 0, z: 0, yaw: 0, bite: false });
  });
  scene.add(beasts.root);
  if (row) { dist = 11; pitch = 0.75; }
  tick = (dt) => {
    list.forEach((b, i) => {
      if (row) { b.x = ((T * v + 4) % 10) - 5; b.z = (i - 1) * 1.8; b.yaw = Math.PI / 2; return; }
      const r = 2.5 + (i % 5) * 1.3, a = (i * 2.4) + (T * v) / r;
      b.x = Math.sin(a) * r; b.z = Math.cos(a) * r; b.yaw = a + Math.PI / 2; b.bite = (T + i * 0.31) % 2 < 0.3;
    });
    beasts.update(list, dt);
  };
};
// gà: bốn con mang màu ghế, số còn lại là quái; `&row` bốn dáng đi ngang màn hình với tốc độ v
scenes.hens = () => {
  const row = q.has('row'), v = +(q.get('v') ?? 3.4), seats = [0x4aa8ff, 0xffb347, 0x6fe08a, 0xff7ac0], list: HenView[] = Array.from({ length: row ? 4 : 12 }, (_, i) => ({ id: i + 1, x: 0, z: 0, yaw: 0, tint: i < 4 ? seats[i] : undefined, size: i < 4 || row ? 1 : 1 + (i % 3) * 0.15 }));
  scene.add(hens.root); if (row) { dist = 12; pitch = 0.75; } else { dist = +(q.get('d') ?? 22); pitch = 0.9; hero('warrior', 0, 1.2, Math.PI); foe('minion', 2, -0.6, 0); }
  tick = (dt) => {
    list.forEach((h, i) => {
      if (row) { const on = i % 2 === 0; h.x = on ? ((T * v + i * 2) % 11) - 5.5 : -1.5 + i; h.z = (i - 1.5) * 1.7; h.yaw = Math.PI / 2 - (on ? 0 : 1); h.flap = i === 3; return; }
      const r = 3 + (i % 4) * 1.5, a = i * 2.1 + (T * v) / r, on = i % 5 !== 4;
      h.x = Math.sin(on ? a : i) * r; h.z = Math.cos(on ? a : i) * r; h.yaw = (on ? a : i) + Math.PI / 2; h.flap = i % 6 === 1;
    });
    hens.update(list, dt);
  };
};
await Promise.all([actors.load(ENEMY_KINDS, undefined, CLASS_IDS), beasts.load(), hens.load()]);
if (scene3 === 'models') {
  const { showModels, dressModels } = await import('./dev-models.ts'), root = new THREE.Group();
  scene.add(root);
  ({ yaw, dist, pitch } = await showModels({ q, gfx, focus, root, hero, foe, tele }));
  if (q.get('set') === 'gear') on(0.1, () => void dressModels(actors.root));
} else if (scene3 === 'models4') {
  const { showModels4, dressModels4 } = await import('./dev-models4.ts'), root = new THREE.Group();
  scene.add(root);
  ({ yaw, dist, pitch } = await showModels4({ q, gfx, focus, root, hero, foe }));
  if (q.get('set') === 'gear') on(0.1, () => void dressModels4(actors.root, q.get('mask')));
} else (scenes[scene3] ?? scenes.heroes)();
(window as any).dev = {
  actors, fx, juice, emit, leap, tele, scene, gfx, focus, renderer: gfx.renderer,
  info: () => ({ ...gfx.renderer.info.render, programs: gfx.renderer.info.programs?.length }),
  times,
  /** chạy n khung liền, mỗi khung chờ GPU xong: trả thời gian thật từng khung */
  bench(n: number, firstUse = false) {
    const gl = gfx.renderer.getContext(), px = new Uint8Array(4), out: number[] = [], i = gfx.renderer.info.render;
    let calls = 0, tris = 0, js = 0;
    const before = gfx.renderer.info.programs?.length, slow: string[] = [];
    if (firstUse) everything();
    for (let f = 0; f < n; f++) {
      const a = performance.now();
      step(1 / 60);
      const b = performance.now();
      gfx.render(1 / 60, focus, dist); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const d = performance.now() - a;
      out.push(d); js += b - a; calls = Math.max(calls, i.calls); tris = Math.max(tris, i.triangles);
      if (d > 25) slow.push(`khung ${f}: ${d.toFixed(1)}`);
    }
    out.sort((a, b) => a - b);
    times.length = 0; last = 0; // thời gian chạy phép đo không tính vào fps
    return { avg: out.reduce((a, b) => a + b, 0) / n, p95: out[Math.floor(n * 0.95)], max: out[n - 1], js: js / n, calls, tris, programs: [before, gfx.renderer.info.programs?.length], slow: slow.slice(0, 8) };
  },
};
/** mọi chiêu, phản ứng, sự kiện một lượt, cách nhau vài khung */
function everything(): void {
  const all: (() => void)[] = [];
  for (const p of players) for (const s of ['a', 'b', 'q', 'r'] as const) for (const el of p.cls === 'mage' ? (['fire', 'ice', 'shock'] as const) : [undefined]) all.push(() => skill(p, s, 0, -3, 2, el));
  for (const k of ['conduct', 'freeze', 'shatter', 'blaze', 'crit'] as const) all.push(() => emit({ k: 'react', id: 0, kind: k, x: 1, z: 0, duo: true, by: 1 }));
  for (const k of ['oil', 'fire', 'spring', 'rain', 'frost'] as const) all.push(() => zone(k, 3, 2, 2.5, 2));
  for (const k of ['arrow', 'light', 'fire', 'ice', 'shock', 'bolt', 'bone'] as const) all.push(() => proj(k === 'bolt' || k === 'bone' ? -1 : 1, k, 0, 3, Math.PI));
  for (const k of ['danger', 'stack', 'spread', 'ally'] as const) all.push(() => tele(k, { k: 'circle', r: 2 }, -3, 2, 0, 0.6));
  all.push(() => { const k = foe('king', 0, -4); tick = () => {}; on(T + 0.2, () => { for (const what of ['intro', 'split', 'join', 'dead'] as const) emit({ k: 'boss', id: k[0], what, n: 1 }); }); });
  all.push(() => { const f = foe('skull', 2, -2); f[7] = ACT.WINDUP; emit({ k: 'boom', x: 2, z: -2, r: 3 }); foe('pile', -2, -2); foe('minion', 4, 0, 0, EF.FROZEN | EF.BURN | EF.MARKED | EF.STUN); });
  all.forEach((fn, i) => on(T + i * 0.07, fn));
}
if (shot) {
  // mồi shader trước, không thì khung chụp thiếu vật
  step(1 / 60); await gfx.settle({ all: true });
  for (let i = 0; i < Math.round(at * 60); i++) { step(1 / 60); if (i % 2 === 0) gfx.render(1 / 30, focus, dist); }
  step(1 / 240); gfx.render(1 / 240, focus, dist);
  // shader biên dịch xong sau vài khung: công cụ chụp gọi vẽ lại đúng khoảnh khắc này
  (window as any).redraw = () => gfx.render(1 / 240, focus, dist);
  document.title = 'ready';
} else requestAnimationFrame(loop);
