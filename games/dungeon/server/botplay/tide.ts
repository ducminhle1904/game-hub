// Bot chơi Giếng Ngập: đưa thùng theo nước, đánh Trụ Sấm, dụ Cụ Rùa húc cột rồi đánh sau lưng. Trả true là đã lo xong lượt này.
import { CLASSES, TIDE, USE_RANGE } from '../../shared/config.ts';
import { angDiff, yawTo } from '../../shared/shapes.ts';
import { grooveAt, stepAt } from '../../shared/tide.ts';
import { BTN } from '../../shared/types.ts';
import type { FloorRoom, Puzzle, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { Foe } from '../sim.ts';

const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export function play(b: Bot): boolean {
  const g = b.g, p = b.p, r = g.active;
  if (!r || !g.floor.tide || p.life !== 'up' || g.all().some((q) => q.life === 'down' && !q.awaySince)) return false;
  if (r.puzzle?.kind === 'sluice') { if (!b.dodge()) sluice(b, r, r.puzzle); return true; }
  const turtle = [...g.foes.values()].find((f) => f.kind === 'turtle' && !f.dead);
  if (turtle) { boss(b, r, turtle); return true; }
  return pylon(b, r);
}

/** Trụ đã nạp và có quái ướt: người gần trụ nhất đánh hoặc bấm E. */
function pylon(b: Bot, r: FloorRoom): boolean {
  const g = b.g, p = b.p, o = [...g.objs.values()].find((q) => q.kind === 'pylon' && q.room === r.id && q.st === 1);
  if (!o) return false;
  // đợi gom đủ quái ướt, sắp cạn thì có con nào đánh con đó
  const near = [...g.foes.values()].filter((f) => !f.dead && f.room === r.id), wet = near.filter((f) => f.wet > g.now).length;
  if (!wet || (wet < Math.min(3, near.length) && g.tides.get(r.id)!.until - g.now > 2.5)) return false;
  if (b.team().some((q) => q !== p && dist(q.m, o) < dist(p.m, o) - 0.5) || b.dodge()) return false;
  if (!CLASSES[p.cls].melee && dist(p.m, o) < 13 && g.world.los(p.m, o)) { b.face(o.x, o.z); b.tap(BTN.A); return true; }
  if (b.go(o.x, o.z, USE_RANGE - 0.3)) { b.face(o.x, o.z); b.tap(BTN.USE); }
  return true;
}

function sluice(b: Bot, r: FloorRoom, z: Extract<Puzzle, { kind: 'sluice' }>): void {
  const g = b.g, p = b.p, team = b.team(), low = g.floor.tide!.grooves.find((q) => q.room === r.id)!, lz = (low.z0 + low.z1) / 2;
  const plates = z.plates.map((id) => g.obj(id)).sort((a, c) => a.x - c.x), valve = g.obj(z.valve), cx = (r.x0 + r.x1) / 2;
  const south = Math.sign(g.floor.objs.find((o) => o.kind === 'crate' && o.room === r.id)!.z - lz);
  if (team[0] !== p) { b.go(cx - 3 - team.indexOf(p), lz + south * 5, 0.5); return; }
  // van chỉ về phiến còn trống
  if (plates[valve.v].st === 1 && plates[1 - valve.v].st !== 1) {
    if (p.carry < 0) { if (b.go(valve.x, valve.z, USE_RANGE - 0.4)) { b.face(valve.x, valve.z); b.tap(BTN.USE); } return; }
  }
  if (p.carry >= 0) {
    const to = { x: cx - 6, z: lz };
    if (b.go(to.x, lz + south * 1.1, 0.25)) { b.face(to.x, lz); if (Math.abs(angDiff(yawTo(p.m.x, p.m.z, to.x, lz), p.m.yaw)) < 0.3) b.tap(BTN.USE); }
    return;
  }
  const crates = [...g.objs.values()].filter((o) => o.kind === 'crate' && o.room === r.id && o.st === 0 && !plates.some((a) => dist(a, o) < 1));
  // đã có thùng nằm trong rãnh hay đang trôi thì đợi con nước
  const moving = [...g.objs.values()].some((o) => o.kind === 'crate' && o.room === r.id && o.st === 1);
  if (moving || crates.some((o) => grooveAt({ tide: { grooves: [low] } }, o.x, o.z))) { b.go(cx - 4, lz + south * 3.5, 0.4); return; }
  const c = crates.filter((o) => (o.z - lz) * south > 0).sort((a, d) => dist(a, p.m) - dist(d, p.m))[0];
  if (c && b.go(c.x, c.z, 1.6)) { b.face(c.x, c.z); b.tap(BTN.USE); }
}

function boss(b: Bot, r: FloorRoom, k: Foe): void {
  const g = b.g, p = b.p, m = p.m, team = b.team(), melee = !!CLASSES[p.cls].melee;
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  const pillars = g.floor.solids.filter((s) => s.hx === 0.75 && s.hz === 0.75 && s.x > r.x0 && s.x < r.x1 && s.z > r.z0 && s.z < r.z1);
  // sóng quét: chạy tới chỗ nấp gần nhất (sau cột giữa hoặc bệ góc)
  const wave = g.teles.find((t) => t.o.foe === k && t.o.shape.k === 'line' && t.o.shape.w === 14);
  if (wave) {
    const dir = wave.o.yaw === 0 ? 1 : -1;
    const spots = [...pillars.filter((a) => Math.abs(a.z - cz) < 1).map((a) => ({ x: a.x, z: a.z + dir * 1.8 })), ...[-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: cx + i * 9.5, z: cz + j * 6 })))];
    const to = spots.sort((a, c) => dist(a, m) - dist(c, m))[0];
    if (!b.go(to.x, to.z, 0.3) && dist(to, m) > 3) b.tap(BTN.DASH);
    return;
  }
  const d = dist(m, k), stunned = k.stun > g.now || k.groggy > g.now, wet = stepAt(g.tides.get(r.id), g.now) === 'flood';
  const behind = Math.abs(angDiff(yawTo(k.x, k.z, m.x, m.z), k.yaw)) > TIDE.turtle.shell;
  const low = team.reduce((a, q) => (q.hp / q.mhp < a.hp / a.mhp ? q : a), p), frail = low.hp / low.mhp;
  // chiêu không gây sát thương thẳng nên vòng chọn chiêu bên dưới bỏ sót: thú đi cắn, giáp cả nhóm, da sư tử, khúc hồi máu
  const back = () => {
    if (!b.ready('r')) return;
    if (p.cls === 'circe' || (p.cls === 'warrior' && (d < 5 || frail < 0.6)) || (p.cls === 'heracles' && d < 5) || (p.cls === 'orpheus' && frail < 0.55)) b.tap(BTN.R);
  };
  const swing = () => {
    back();
    if (!behind || d > (melee ? 2.4 + k.r : 14)) return;
    b.face(k.x, k.z); b.tap(BTN.A);
    if (CLASSES[p.cls].elem && p.el !== 'fire') b.tap(BTN.B);
    for (const s of ['r', 'q'] as const) if (b.ready(s) && CLASSES[p.cls].skills[s].dmg > 0 && !CLASSES[p.cls].tie) { b.tap(s === 'r' ? BTN.R : BTN.Q); break; }
  };
  if (CLASSES[p.cls].tie) {
    if (b.ready('r') && frail < 0.45) b.tap(BTN.R);
    if (b.ready('q') && frail < 0.8 && dist(low.m, m) < 11) { b.tap(BTN.Q); b.face(low.m.x, low.m.z); return; }
  }
  if (b.dodge()) return;
  // nước ngập: người gần cụ nhất đứng nép sau cột cho cụ húc vào
  const bait = team.every((q) => q === p || dist(q.m, k) >= d - 0.3);
  if (wet && !stunned && bait) {
    const at = pillars.map((a) => { const l = Math.hypot(a.x - k.x, a.z - k.z) || 1; return { x: a.x + ((a.x - k.x) / l) * 1.7, z: a.z + ((a.z - k.z) / l) * 1.7, l }; })
      .filter((a) => a.l > 2.5 && a.l < TIDE.turtle.charge.len && g.world.free(a.x, a.z, 0.5)).sort((a, c) => dist(a, m) - dist(c, m))[0];
    if (at) { if (b.go(at.x, at.z, 0.3)) b.face(k.x, k.z); swing(); return; }
  }
  // vòng ra sau lưng theo từng quãng ngắn, không chạy xuyên qua người cụ
  const keep = melee ? k.r + 1.4 : stunned ? 6 : 7.5, now = yawTo(k.x, k.z, m.x, m.z), want = k.yaw + Math.PI;
  const step = now + Math.max(-0.8, Math.min(0.8, angDiff(want, now)));
  let x = k.x + Math.sin(step) * keep, z = k.z + Math.cos(step) * keep;
  if (!g.world.free(x, z, 0.5)) { x = k.x + Math.sin(step) * (k.r + 1); z = k.z + Math.cos(step) * (k.r + 1); }
  b.go(Math.min(r.x1 - 1, Math.max(r.x0 + 1, x)), Math.min(r.z1 - 1, Math.max(r.z0 + 1, z)), 0.4);
  swing();
}
