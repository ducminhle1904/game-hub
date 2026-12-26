// Bắn thử hàng loạt trên cả 8 bản đồ: trỏ từ camera như người chơi, hỏi aimShot như giao diện, rồi bắn thật qua fire() của server.
// npx tsx tools/aimsim.ts [số cú trỏ mỗi map, mặc định 3000] [hạt giống]
import { MAPS, buildMap } from '../shared/maps/index.ts';
import { World, hitOf, rayBox } from '../shared/world.ts';
import type { Solid } from '../shared/world.ts';
import { aimShot, aimedAt } from '../shared/aim.ts';
import type { Cast, Key } from '../shared/aim.ts';
import type { V3 } from '../shared/types.ts';
import { DT, HUMAN } from '../shared/config.ts';
import { rng } from '@hub/core/math.ts';
import { fire, stepProjectiles } from '../server/combat.ts';
import { hunt } from '../tests/server-fixture.ts';
import { isOccluder } from '../shared/catalog.ts';

type Kind = 'real' | 'decoy' | 'player';
const RAD = Math.PI / 180, PITCH = 0.86;
export function simulate(id: string, shots: number, seed: number) {
  const R = rng(seed), t = hunt(2), g = t.game, h = t.players[0], prop = t.players[1];
  g.map = buildMap(id, seed); g.world = new World(g.map); g.decoys = []; g.broken.clear(); prop.alive = false;
  const map = g.map, W = g.world, boxes = map.placed.map((p, i) => hitOf(p.m, p.x, p.y, p.z, p.r * RAD, p.s, i));
  const soft = map.placed.map((p) => !p.solid && (p.prop || !!p.fragile || !!p.explosive));
  g.soft = boxes.filter((_, i) => soft[i]); g.hits = boxes.filter((_, i) => map.placed[i].prop);
  const things: [Key, Solid][] = g.hits.map((s) => ['r' + s.ref, s]);
  const cast: Cast = (o, d, max) => { const r = W.raycast(o, d, max); let k = r.t, key = r.solid?.kind === 'p' ? 'r' + r.solid.ref : undefined; for (const s of g.soft) { const q = rayBox(o, d, s, k); if (q < k) { k = q; key = 'r' + s.ref; } } return { t: k, key }; };
  const out = { n: 0, blocked: 0, ok: 0, bad: [] as { on: string; how: string; off: number; feet: V3; aim: V3 }[] };
  /** Bắn thật qua fire(). kind: món on là đồ thật, hay bị thay bằng mồi nhử, người giả dạng ở đúng chỗ đó. */
  function shoot(kind: Kind, on: number, w: number, feet: V3, aim: V3): { hit: boolean; at?: V3 } {
    const q = map.placed[on], yaw = q.r * RAD;
    if (kind !== 'real') { g.broken.add(on); W.setOn('p', on, false); }
    if (kind === 'decoy') g.decoys = [{ id: 999, m: q.m, x: q.x, y: q.y, z: q.z, yaw, owner: prop.id }];
    if (kind === 'player') { prop.alive = true; prop.d = q.m; prop.hp = 1e6; Object.assign(prop.m, { x: q.x, y: q.y, z: q.z, yaw }); prop.history = []; }
    Object.assign(h.m, feet); h.history = []; h.hp = 1e6; h.w = w; h.ammo[w] = 4; h.nextFire = 0; h.reloadEnd = 0; g.events = []; g.projs = [];
    const now = g.now; fire(g, h, w, aim, now);
    for (let i = 0; g.projs.length && i < 200; i++) { t.clock.now += DT; stepProjectiles(g); }
    const ev = g.events, shot = ev.find((e) => e.e === 'shot'), boom = ev.find((e) => e.e === 'boom' && e.kind === 'orb');
    const hit = ev.some((e) => (kind === 'real' ? (e.e === 'break' && e.i === on) || (e.e === 'penalty' && e.prop === on) : kind === 'decoy' ? e.e === 'decoyGone' : e.e === 'hit' && e.id === prop.id));
    for (const i of g.broken) W.setOn('p', i, true);
    g.broken.clear(); g.decoys = []; prop.alive = false; prop.d = null; g.events = []; t.clock.now = now;
    return { hit, at: shot?.e === 'shot' ? shot.hits[0] : boom?.e === 'boom' ? boom : undefined };
  }
  const b = map.bounds;
  while (out.n < shots) {
    const x = b.x0 + R() * (b.x1 - b.x0), z = b.z0 + R() * (b.z1 - b.z0), y = W.groundAt(x, z, 0.3, 3); if (!W.isFree(x, y + 0.02, z, HUMAN)) continue;
    const yaw = R() * Math.PI * 2, dist = 28 + R() * 20, cp = Math.cos(PITCH), o = { x: x + Math.sin(yaw) * cp * dist, y: y + 1 + Math.sin(PITCH) * dist, z: z + Math.cos(yaw) * cp * dist };
    const near = things.filter(([, s]) => Math.hypot(s.x - x, s.z - z) < 14); if (!near.length) continue;
    for (let k = 0; k < 6 && out.n < shots; k++) {
      // trỏ quanh một món gần đó, cả giữa lẫn mép
      const s = near[Math.floor(R() * near.length)][1], w = Math.max(s.hx, s.hz) * 2.2, px = s.x + (R() - 0.5) * w, py = s.y0 + R() * (s.y1 - s.y0) * 1.1, pz = s.z + (R() - 0.5) * w;
      const l = Math.hypot(px - o.x, py - o.y, pz - o.z), d = { x: (px - o.x) / l, y: (py - o.y) / l, z: (pz - o.z) / l }, me = Math.hypot(o.x - x, o.y - y, o.z - z);
      const cut = (q: Solid) => { if (!(q.kind === 'p' ? isOccluder(map.placed[q.ref].m) : q.kind === 'w' && q.y1 - q.y0 > 2)) return false; const c = rayBox(o, d, q, 400); return c < me - 1 && Math.hypot(o.x + d.x * c - x, o.z + d.z * c - z) < 9.2; };
      let far = W.raycast(o, d, 400, cut).t, on = -1;
      for (const q of g.hits) { const c = rayBox(o, d, q, far + 0.02); if (c <= far + 1e-9) { far = Math.min(far, c); on = q.ref; } }
      if (on < 0) continue;
      const aim = { x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far }, feet = { x, y, z };
      out.n++;
      const aimed = aimedAt(things, aim);
      // Hai món lồng nhau có mặt trùng khít ở đúng điểm này: món đang trỏ là món aimedAt chọn
      if (aimed !== 'r' + on && aimed && Math.abs(rayBox(o, d, boxes[+aimed.slice(1)], far + 1e-6) - far) < 1e-6) on = +aimed.slice(1);
      const shot = aimShot(feet, aim, cast, aimed, aimed === undefined ? undefined : boxes[+aimed.slice(1)]);
      if (shot.blocked) { out.blocked++; continue; }
      const real = shoot('real', on, 2, feet, aim), want = shot.hit, off = (p: V3 | undefined) => (p ? Math.hypot(p.x - want.x, p.y - want.y, p.z - want.z) : Infinity);
      if (real.hit && off(real.at) < 1e-3) out.ok++;
      else out.bad.push({ on: `${map.placed[on].m}#${on}`, how: 'nỏ', off: off(real.at), feet, aim });
      // Mồi nhử và người giả dạng đặt đúng chỗ món đó thì phải trúng y như đồ thật; cầu phép chậm nên thử thưa hơn
      for (const [kind, w, how] of [['decoy', 2, 'mồi nhử'], ['player', 2, 'người giả dạng'], ...(out.n % 10 ? [] : [['real', 3, 'cầu phép']])] as [Kind, number, string][]) {
        const r = shoot(kind, on, w, feet, aim); if (!r.hit || off(r.at) > 1e-3) out.bad.push({ on: `${map.placed[on].m}#${on}`, how, off: off(r.at), feet, aim });
      }
    }
  }
  return out;
}
if (process.argv[1]?.endsWith('aimsim.ts')) {
  const n = +(process.argv[2] ?? 3000), seed = +(process.argv[3] ?? 1); let bad = 0;
  for (const m of MAPS) {
    const r = simulate(m.id, n, seed); bad += r.bad.length;
    console.log(`${m.id.padEnd(11)} trỏ ${r.n}  báo chắn ${r.blocked}  trúng đúng ${r.ok}  sai ${r.bad.length} ${[...new Set(r.bad.map((x) => x.how))].map((k) => `${k} ${r.bad.filter((x) => x.how === k).length}`).join(', ')}`);
    if (process.env.SHOW) for (const x of r.bad.slice(0, +process.env.SHOW)) console.log('   ', JSON.stringify(x));
  }
  console.log(bad ? `✗ ${bad} cú sai` : '✓ 0 cú sai'); process.exitCode = bad ? 1 : 0;
}
