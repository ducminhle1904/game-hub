// Luật kiệu của Đèo Rước Dâu: luôn nằm trên tuyến, không lùi quá mốc, hai nhánh đều tới đích, câu đố mâm đá không ngõ cụt, đá lăn đúng vùng báo, người gục hay rớt mạng không giữ chân kiệu.
import { describe, expect, it } from 'vitest';
import { gripOf } from '../client/src/kieu-track.ts';
import { Kieu } from '../server/kieu.ts';
import type { Game } from '../server/game.ts';
import type { Foe } from '../server/sim.ts';
import type { Player } from '../server/player.ts';
import { DT, FOX, KIEU, LEVEL, MOVE } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { boulderLane, linkOf, nearest, notchOf, routeOf, trackOf } from '../shared/kieu.ts';
import type { TurnDef } from '../shared/kieu.ts';
import { inShape } from '../shared/shapes.ts';
import type { ClassId, EnemyKind, GameEvent, SnapEnemy } from '../shared/types.ts';
import { setupRun } from '../tools/run.ts';

const ruleOf = (g: Game) => g.parts.list.find((p): p is Kieu => p instanceof Kieu)!;
const put = (p: Player, x: number, z: number) => { p.m.x = x; p.m.z = z; p.m.vx = p.m.vz = p.m.kx = p.m.kz = 0; };
/** tầng 2 chương 4, kiệu ở đầu chặng của phòng `name`, cả nhóm đứng cạnh kiệu; `waves` = false thì phòng không tự thả quái */
function pass(name: string, { seed = 3, classes = ['warrior'] as ClassId[], fate = 'none', waves = false } = {}) {
  const t = setupRun(classes, seed, 1, `c4:2:${fate}`, false, 4), g = t.g, rule = ruleOf(g), r = g.floor.rooms.find((q) => q.name === name)!, players = g.players(), events: GameEvent[] = [], emit = g.ev;
  g.ev = (e) => { events.push(e); emit.call(g, e); };
  for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
  rule.enter(g.floor.kieu!.legs.findIndex((l) => l.room === r.id));
  // đợt trống: phòng vẫn là phòng đánh mà không có con nào ra
  if (r.waves && !waves) r.waves = [{}, {}];
  const near = (i = 0) => put(players[i], rule.o.x + Math.sign((r.x0 + r.x1) / 2 - rule.o.x || 1) * 0.5, rule.o.z + Math.sign((r.z0 + r.z1) / 2 - rule.o.z) * (i ? 1.5 : 1));
  players.forEach((_, i) => near(i));
  const tick = (sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { t.clock.now += DT; g.tick(); each?.(); } };
  tick(DT);
  const foe = (kind: EnemyKind, dx = 2, dz = 0): Foe => { const f = g.spawn(kind, rule.o.x + dx, rule.o.z + dz, r.id); f.ai.hold = true; f.spawn = 0; return f; };
  return { t, g, rule, r, players, events, tick, near, foe };
}
type Scene = ReturnType<typeof pass>;
/** người bám theo kiệu từng nhịp */
const walk = (s: Scene, sec: number, each?: () => void) => s.tick(sec, () => { s.near(); each?.(); });

describe('kiệu', () => {
  it('có người thì đi, quái bám thì dừng, bỏ mặc cho hai con thì lùi nhưng không quá mốc', () => {
    const s = pass('Dốc Thông'), { rule, g } = s;
    expect(g.active).toBe(s.r);
    walk(s, 9); expect(rule.dist).toBeGreaterThan(KIEU.speed * 8); expect(rule.mark).toBeGreaterThan(0);
    const a = s.foe('minion'); s.tick(DT); const at = rule.dist;
    walk(s, 1); expect(rule.dist).toBe(at);
    s.foe('minion', -2); put(s.players[0], s.r.x0 + 1, s.r.z0 + 1);
    s.tick(30, () => expect(rule.dist).toBeGreaterThanOrEqual(rule.mark));
    expect(rule.dist).toBe(rule.mark);
    for (const f of [...g.foes.values()]) g.foes.delete(f.id);
    void a; walk(s, 1); expect(rule.dist).toBeGreaterThan(rule.mark);
  });
  it('người gục và người rớt mạng không tính là giữ, và không làm kẹt người còn lại', () => {
    const s = pass('Dốc Thông', { classes: ['warrior', 'mage'] }), { rule, players } = s;
    put(players[0], s.r.x0 + 1, s.r.z0 + 1); players[1].life = 'down'; players[1].downUntil = 1e9; const at = rule.dist;
    s.tick(1); expect(rule.dist - at).toBeLessThan(0.2);
    players[1].awaySince = 1; walk(s, 3); expect(rule.dist).toBeGreaterThan(at + KIEU.speed * 2);
  });
  it('bot đi trọn tầng trên 200 hạt: kiệu luôn nằm trên tuyến, không lùi quá mốc; hai nhánh đều tới đích', () => {
    const routes = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const f = buildFloor(2, seed, 1 + (seed % 4), 4), K = f.kieu!;
      K.legs.forEach((l, n) => l.routes.forEach((path, i) => {
        const t = routeOf(f, n, i), from = t.points[0], first = trackOf(l.routes[0]).points[0];
        expect([from.x, from.z], `hạt ${seed} chặng ${n}: các tuyến chung chỗ bắt đầu`).toEqual([first.x, first.z]);
        // chặng sau bắt đầu đúng chỗ chặng trước kết thúc, cho mọi tuyến không phải đường cụt
        const next = K.legs[n + 1]?.routes[0][0], end = path[path.length - 1];
        if (next && !(f.rooms[l.room]?.puzzle && i)) expect(Math.hypot(next.x - end.x, next.z - end.z), `hạt ${seed} chặng ${n} tuyến ${i}`).toBeLessThan(0.01);
      }));
      const F = K.fork, [a, b] = K.legs[F.leg].routes.map((p) => trackOf(p));
      for (let m = 0; m <= F.at; m += 0.5) expect(nearest(b, a.points[a.sum.findIndex((q) => q >= m)]).off, `hạt ${seed}: hai nhánh chung đoạn trước ngã rẽ`).toBeLessThan(0.05);
      routes.add(seed & 1);
    }
    expect(routes.size).toBe(2);
  });
  it.each([0, 1] as const)('ngã rẽ, tuyến %i: cọc chốt khi kiệu tới, kiệu tới đích, rương chỉ có ở đường vòng', (v) => {
    const s = pass('Đèo Gió', { seed: 5 + v }), { rule, g } = s, F = g.floor.kieu!.fork, sign = g.obj(F.turn), chest = g.obj(F.chest);
    expect(chest.st).toBe(2);
    if (v) rule.struck(sign);
    expect(rule.route).toBe(v);
    let worst = 0;
    walk(s, 90, () => { if (g.active === s.r) worst = Math.max(worst, nearest(routeOf(g.floor, rule.leg, v), rule.o).off); });
    expect(g.done.has(s.r.id)).toBe(true); expect(worst).toBeLessThan(0.3);
    expect([sign.st, sign.v, chest.st]).toEqual([1, v, v ? 0 : 2]);
    rule.struck(sign); expect(sign.v).toBe(v);
  });
  it('cả nhóm gục: kiệu, cọc và cửa đá trở lại như đầu phòng', () => {
    const s = pass('Cửa Hang'), { rule, g } = s, gate = g.obj(g.floor.kieu!.gate.stairs);
    walk(s, 45); expect(gate.v).toBeGreaterThan(5);
    rule.reset(s.r); expect([rule.dist, rule.open, gate.v]).toEqual([0, 0, 0]);
  });
  it('Cửa Hang: cửa chỉ mở khi có người giữ mà không bị bám, khoảng 40 giây thì kiệu lọt vào và xong phòng', () => {
    const s = pass('Cửa Hang'), { rule, g } = s, G = g.floor.kieu!.gate;
    for (let i = 0; i < 90 && rule.dist < G.at - 1e-6; i++) walk(s, 1);
    const f = s.foe('minion'), was = rule.open; walk(s, 2); expect(rule.open - was).toBeLessThan(0.01);
    g.foes.delete(f.id);
    let sec = 0; walk(s, 60, () => { if (rule.open < 1 && !g.done.has(s.r.id)) sec += DT; });
    expect(sec).toBeGreaterThan(KIEU.gate.sec - 3); expect(sec).toBeLessThan(KIEU.gate.sec + 1);
    expect(g.done.has(s.r.id)).toBe(true);
  });
  it('đã cứu cọp: từ ba con bám thì cọp gầm, chúng choáng, và phải đợi mới gầm lại; số phận khác thì không', () => {
    for (const fate of ['saved', 'slain', 'none']) {
      const s = pass('Dốc Thông', { fate }), R = FOX.debt.roar, foes = [[2, 0], [-2, 0], [0, 2]].map(([x, z]) => s.foe('minion', x, z));
      // người đứng xa: kiệu không đi, ba con vẫn bám tới lần gầm sau
      put(s.players[0], s.r.x0 + 1, s.r.z0 + 1); s.tick(0.1); const roars = () => s.events.filter((e) => e.k === 'kieu' && e.what === 'roar').length;
      expect(roars(), fate).toBe(fate === 'saved' ? 1 : 0);
      if (fate !== 'saved') continue;
      expect(foes.every((f) => f.stun > s.g.now + R.stun - 0.3)).toBe(true);
      s.tick(R.cd - 1); expect(roars()).toBe(1); s.tick(1.5); expect(roars()).toBe(2);
    }
  });
});

it('máy người chơi chỉ đúng những con luật đang tính là giữ kiệu, phân biệt cầm dây với bám', () => {
  const t = setupRun(['warrior'], 5, 1, 'c4:2:none', false, 4), g = t.g, rule = g.parts.list.find((p): p is Kieu => p instanceof Kieu)!, snap = (g as unknown as { snapFoe(f: Foe): SnapEnemy }).snapFoe.bind(g);
  let rope = 0, cling = 0;
  while (g.running && g.n === 2 && g.phase === 'floor' && t.clock.now < 400) {
    for (const p of g.players()) if (p.life === 'up') p.hp = p.mhp;
    t.tick(); t.events.length = 0;
    for (const f of rule.clinging()) { const want = f.ai.rope ? 'rope' : 'cling'; expect(gripOf(snap(f), rule.o), `${f.kind} giây ${g.now.toFixed(1)}`).toBe(want); if (f.ai.rope) rope++; else cling++; }
  }
  expect(rope).toBeGreaterThan(60); expect(cling).toBeGreaterThan(60);
}, 60_000);

describe('Kẻ Lăn Đá', () => {
  it('báo ít nhất 1 giây ở mọi mức; đá chỉ trúng trong vùng đã báo, đè cả quái', () => {
    let hurt = 0, crushed = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = pass('Đèo Gió', { seed }), { g, rule } = s, p = s.players[0], f = g.spawn('roller', (s.r.x0 + s.r.x1) / 2, (s.r.z0 + s.r.z1) / 2, s.r.id); f.spawn = 0;
      p.hp = p.mhp = 1e6; put(p, f.x + 5, f.z + (seed % 7) - 3); if (!g.world.free(p.m.x, p.m.z, MOVE.radius)) continue;
      let lane: { x: number; z: number; yaw: number; len: number } | null = null, told = -1, taken = 0;
      s.tick(7, () => {
        const tele = g.teles.find((q) => q.o.foe === f);
        if (tele && told < 0) { told = g.now; const m = g.spawn('minion', f.x + Math.sin(tele.o.yaw!) * 3, f.z + Math.cos(tele.o.yaw!) * 3, s.r.id); m.ai.hold = true; m.spawn = 0; }
        const k = rule.rocks[0];
        if (k && !lane) { lane = k; expect(g.now - told, `hạt ${seed}`).toBeGreaterThanOrEqual(1); }
        if (p.stats.taken > taken) { taken = p.stats.taken; hurt++; expect(lane && inShape(boulderLane(lane.len), lane.x, lane.z, lane.yaw, p.m.x, p.m.z, MOVE.radius + 0.35), `hạt ${seed}: trúng ngoài vùng báo`).toBeTruthy(); }
      });
      crushed += rule.tally.crushed;
    }
    expect(hurt).toBeGreaterThan(10); expect(crushed).toBeGreaterThan(10);
    expect(Math.min(...LEVEL.windup)).toBeGreaterThanOrEqual(1);
  });
});

describe('Ngã Rẽ Đá', () => {
  const defOf = (s: Scene) => s.r.puzzle as TurnDef;
  const set = (s: Scene, v: readonly number[]) => defOf(s).turns.forEach((t, i) => s.g.setObj(s.g.obj(t.obj), 0, v[i]));
  it('thử hết 64 cách xoay trên bốn kiểu lật: cách nào cũng xoay tiếp được tới đích, sai thì kiệu về trước mâm', () => {
    const flips = new Map<string, number>();
    for (let seed = 1; flips.size < 4 && seed < 60; seed++) { const f = buildFloor(2, seed, 1, 4), a = f.rooms[0], b = f.rooms[f.rooms.length - 1], d = f.kieu!.legs[4].routes[0]; flips.set(`${Math.sign(b.z0 - a.z0)},${Math.sign(d[d.length - 1].x - d[0].x)}`, seed); }
    expect(flips.size).toBe(4);
    for (const seed of flips.values()) for (let n = 0; n < 64; n++) {
      const s = pass('Ngã Rẽ Đá', { seed }), { rule, g } = s, z = defOf(s), v = [n & 3, (n >> 2) & 3, n >> 4];
      for (const t of z.turns) expect(t.right.length, `hạt ${seed}`).toBeGreaterThan(0);
      set(s, v);
      const good = z.turns.every((t, i) => linkOf(t, v[i]) === 'right');
      walk(s, 30);
      expect(g.done.has(s.r.id), `hạt ${seed} nấc ${v}`).toBe(good);
      if (good) continue;
      // còn lại mâm sai đầu tiên: nó phải đang xoay được, kiệu đứng trước nó
      const i = z.turns.findIndex((t, k) => linkOf(t, notchOf(g.obj(z.turns[k].obj).v)) !== 'right'), o = g.obj(z.turns[i].obj);
      expect([o.st, rule.route, rule.dist < z.turns[i].at], `hạt ${seed} nấc ${v}`).toEqual([0, 0, true]);
      for (const t of z.turns) while (linkOf(t, g.obj(t.obj).v) !== 'right') { const q = g.obj(t.obj); g.setObj(q, 0, (notchOf(q.v) + 1) & 3); }
      walk(s, 30); expect(g.done.has(s.r.id), `hạt ${seed} nấc ${v} xoay tiếp`).toBe(true);
    }
  }, 120_000);
});
