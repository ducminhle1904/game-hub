// Luật quả cầu của Hội Cầu Đêm: không ra ngoài sân, không kẹt, không đè người oan, vùng báo trùng đường lăn, mọi máy thấy cùng chỗ, câu đố Đưa Cầu không ngõ cụt, cảnh cuối tầng.
import { describe, expect, it } from 'vitest';
import { rng } from '@hub/core/math.ts';
import { BallTrack } from '../client/src/ball-track.ts';
import { Balls } from '../server/ball.ts';
import type { Play } from '../server/ball.ts';
import { makeDungeon } from '../server/def.ts';
import type { Game } from '../server/game.ts';
import { useKey } from '../server/items.ts';
import { Player } from '../server/player.ts';
import { falls, goalsOf, hotLane, pitchOf, puttShot, puttYaw, shotsOf, speedOf, trace } from '../shared/ball.ts';
import type { PuttDef } from '../shared/ball.ts';
import { BALL, CLASS_IDS, CLASSES, DT, MOVE, PUZZLE } from '../shared/config.ts';
import { beatTime, SCENE, sceneTime, scenePose } from '../shared/fair-scene.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { inShape } from '../shared/shapes.ts';
import { BTN, EF } from '../shared/types.ts';
import type { ClassId, Fate, GameEvent, ServerMsg } from '../shared/types.ts';
import { setupRun } from '../tools/run.ts';

const ruleOf = (g: Game) => g.parts.list.find((p): p is Balls => p instanceof Balls)!;
/** tầng 1 chương 4, người đứng trong phòng `name`; mọi phòng coi như đã xong nên không tự thả quái */
function fair(seed = 3, name = 'Sân Cầu', classes: ClassId[] = ['warrior'], fate = 'none') {
  const t = setupRun(classes, seed, 1, `c4:1:${fate}`, false, 4), g = t.g, rule = ruleOf(g), r = g.floor.rooms.find((q) => q.name === name)!, players = g.players(), events: GameEvent[] = [], emit = g.ev;
  g.ev = (e) => { events.push(e); emit.call(g, e); };
  t.clock.now += DT; g.tick();
  for (const f of [...g.foes.values()]) g.foes.delete(f.id);
  for (const q of g.floor.rooms) if (q !== r || !q.puzzle) g.done.add(q.id);
  const c = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, put = (p: Player, x: number, z: number) => { p.m.x = x; p.m.z = z; p.m.vx = p.m.vz = p.m.kx = p.m.kz = 0; };
  players.forEach((p, i) => put(p, r.x0 + 1 + i, r.z0 + 1));
  const tick = (sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec / DT); i++) { t.clock.now += DT; g.tick(); each?.(); } };
  tick(DT);
  return { t, g, rule, r, c, players, events, tick, put, ball: rule.of(r.id)! };
}
const hit = (s: ReturnType<typeof fair>, yaw: number, heavy = false) => s.rule.struck(s.ball.o, s.players[0], undefined, { from: s.ball, yaw, heavy });

describe('quả cầu', () => {
  it('đánh bừa và Đô Vật đá bừa, 200 hạt: không ra ngoài sân, không nằm kẹt quá 10 giây, chỉ làm đau người khi đang đỏ và chỉ trong vùng đã báo', () => {
    let hurt = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = fair(seed, seed % 2 ? 'Sân Cầu' : 'Trận Chung Kết', ['warrior', 'mage']), b = s.ball, p = b.pitch, rand = rng(seed * 31);
      const boss = s.g.spawn('wrestler', s.r.x0 + 1, s.r.z1 - 1, s.r.id);
      boss.ai.hold = true;
      let next = 0, lane: { x: number; z: number; yaw: number; shape: ReturnType<typeof hotLane>['shape'] } | null = null;
      const hp = () => s.players.map((q) => { q.hp = Math.max(q.hp, 60); return q.stats.taken; });
      let was = hp();
      s.tick(14, () => {
        const hot = !!b.hot, now = hp();
        expect(b.x >= p.x0 - 1e-9 && b.x <= p.x1 + 1e-9 && b.z >= p.z0 - 1e-9 && b.z <= p.z1 + 1e-9, `hạt ${seed}: (${b.x}, ${b.z})`).toBe(true);
        now.forEach((v, i) => {
          if (v <= was[i]) return;
          hurt++;
          const q = s.players[i];
          expect(lane && inShape(lane.shape, lane.x, lane.z, lane.yaw, q.m.x, q.m.z, MOVE.radius + 0.25), `hạt ${seed}: trúng ngoài vùng báo`).toBe(true);
        });
        was = now;
        if (!hot) lane = null;
        // người chạy theo cầu cho dễ bị đè; dời sau khi đã xét đòn của nhịp này
        for (const q of s.players) if (rand() < 0.05) s.put(q, Math.min(p.x1, Math.max(p.x0, b.x + b.vx * 0.3 + rand() - 0.5)), Math.min(p.z1, Math.max(p.z0, b.z + b.vz * 0.3 + rand() - 0.5)));
        if (b.back || s.g.now < next || speedOf(b) > 6) return;
        next = s.g.now + rand() * 1.6;
        const yaw = rand() * 6.283;
        if (rand() < 0.3 && !speedOf(b)) { lane = { x: b.x, z: b.z, yaw, shape: hotLane(p, b.goals, b, yaw).shape }; s.rule.kick(b, boss, yaw); } else hit(s, yaw, rand() < 0.3);
      });
      // thả tay: nằm ở góc thì tự lăn ra
      for (let i = 0; i < 2; i++) { hit(s, rand() * 6.283, true); s.tick(4); }
      let stuck = 0;
      s.tick(11, () => { stuck = !b.back && cornered(b) && !speedOf(b) ? stuck + DT : 0; expect(stuck, `hạt ${seed} kẹt ở (${b.x}, ${b.z})`).toBeLessThan(10); });
    }
    expect(hurt).toBeGreaterThan(50);
  }, 120_000);
  /** sát vách */
  const cornered = (b: Play) => b.x < b.pitch.x0 + 0.3 || b.x > b.pitch.x1 - 0.3 || b.z < b.pitch.z0 + 0.3 || b.z > b.pitch.z1 - 0.3;

  it('đòn nặng đẩy gấp đôi trong trần 14 m/giây; đi chạm thì lăn chậm hơn mức đè quái', () => {
    const s = fair();
    hit(s, 0); expect(speedOf(s.ball)).toBeCloseTo(BALL.push);
    s.rule.serve(s.ball); hit(s, 1, true); expect(speedOf(s.ball)).toBe(BALL.max);
    s.rule.serve(s.ball);
    const p = s.players[0]; s.put(p, s.ball.x - BALL.r - MOVE.radius + 0.1, s.ball.z); p.m.vx = MOVE.speed;
    s.tick(DT); expect(speedOf(s.ball)).toBeGreaterThan(1); expect(speedOf(s.ball)).toBeLessThan(BALL.hit.from);
  });
  it.each(CLASS_IDS)('%s đánh được cầu bằng đòn thường', (cls) => {
    const s = fair(3, 'Sân Cầu', [cls]), p = s.players[0], b = s.ball, far = CLASSES[cls].melee ? 1.6 : 4;
    s.put(p, b.x, b.z - far); let q = 1e6;
    const t = s.t, was = { x: b.x, z: b.z };
    for (let i = 0; i < 90 && Math.hypot(b.x - was.x, b.z - was.z) < 0.5; i++) { s.t.room.handle(p, { t: 'in', i: [{ q: ++q, mx: 0, mz: 0, yaw: 0, b: BTN.A, ax: b.x, az: b.z }] }); t.clock.now += DT; s.g.tick(); }
    expect(b.z - was.z).toBeGreaterThan(0.3);
  });
  it('lăn nhanh thì lính thường trúng là chết và văng, lăn chậm thì không sao; quái to làm nó chậm lại', () => {
    const s = fair(), b = s.ball, f = s.g.spawn('minion', b.x, b.z + 2, s.r.id); f.ai.hold = true; f.spawn = 0;
    b.vz = BALL.hit.from - 1; s.tick(0.5); expect(f.hp).toBe(f.mhp);
    s.rule.serve(b); hit(s, 0); s.tick(0.4); expect([f.dead, s.rule.byBall.has(f)]).toEqual([true, true]);
    s.rule.serve(b); const big = s.g.spawn('wrestler', b.x, b.z + 2, s.r.id); big.ai.hold = true; big.spawn = 0;
    hit(s, 0); s.tick(0.3); expect(speedOf(b)).toBeLessThan(BALL.push * 0.6);
  });
  it('hố hội: quái choáng, ăn đòn gấp 1,6, hết giờ thì thôi; hố cáo: quái hồi máu; sáu giây sau quả mới lăn ra từ giữa sân', () => {
    const s = fair(), b = s.ball, f = s.g.spawn('guard', s.c.x + 6, s.c.z - 6, s.r.id), G = BALL.goal; f.ai.hold = true; f.spawn = 0;
    const into = (v: 0 | 1) => { const g = b.goals.find((q) => q.v === v)!; Object.assign(b, { x: g.x, z: g.z - 1.3, vx: 0, vz: 3 }); s.tick(0.2); };
    into(0); expect([b.o.st, f.frail, f.stun > s.g.now + G.stun - 0.5]).toEqual([1, G.mul, true]);
    s.tick(G.stun); expect(f.frail).toBeUndefined();
    s.tick(G.back - G.stun); expect([b.o.st, b.x, b.z]).toEqual([0, b.home.x, b.home.z]);
    f.hp = f.mhp * 0.5; into(1); expect(f.hp / f.mhp).toBeCloseTo(0.5 + G.heal);
  });
});

describe('Đô Vật', () => {
  /** Đô Vật đứng cạnh cầu, người đứng xa; chạy tới lúc hắn bắt đầu gồng */
  const wind = (seed: number) => {
    const s = fair(seed), b = s.ball, f = s.g.spawn('wrestler', b.x - 2, b.z, s.r.id); f.spawn = 0;
    s.put(s.players[0], b.x + 7, b.z + (seed % 5) - 2); s.players[0].hp = s.players[0].mhp = 1e6;
    for (let i = 0; i < 600 && f.ai.aim === undefined; i++) s.tick(DT);
    return { s, b, f };
  };
  it('báo trước ít nhất 0,9 giây và cầu đỏ không lăn ra ngoài vùng báo, 40 hạt', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { s, b, f } = wind(seed);
      expect(f.ai.aim, `hạt ${seed} không gồng`).toBeDefined();
      const tele = s.g.teles.at(-1)!.o, t0 = s.g.now, from = { x: tele.x, z: tele.z, yaw: tele.yaw! };
      s.put(s.players[0], b.x + 7, b.z + 6);
      let began = 0, far = 0;
      s.tick(3, () => { if (!b.hot) return; began ||= s.g.now; far = Math.hypot(b.x - from.x, b.z - from.z); expect(inShape(tele.shape, from.x, from.z, from.yaw, b.x, b.z, 0), `hạt ${seed}`).toBe(true); });
      expect(began - t0, `hạt ${seed}`).toBeGreaterThanOrEqual(0.9);
      // vùng báo cũng không dài hơn đường lăn thật
      expect(tele.shape.k === 'line' && tele.shape.l - BALL.r - far).toBeLessThan(0.5);
    }
  });
  it('đánh cầu đi trong lúc hắn gồng: không có cú đá, hắn ngớ ra', () => {
    const { s, b, f } = wind(2), kicks = s.rule.tally.kicks;
    s.tick(0.4); hit(s, Math.PI); s.tick(DT * 2);
    expect([f.ai.aim, f.stun > s.g.now + 1, s.rule.tally.robbed]).toEqual([undefined, true, 1]);
    s.tick(1.2); expect([s.rule.tally.kicks, !!b.hot]).toEqual([kicks, false]);
  });
});

describe('Kẻ Đeo Mặt Nạ', () => {
  it('đòn nặng làm rơi mặt nạ: bỏ dở cú xoay, từ đó ăn đòn đau hơn', () => {
    const s = fair(), f = s.g.spawn('masker', s.c.x, s.c.z + 3, s.r.id); f.spawn = 0; s.put(s.players[0], s.c.x, s.c.z + 1);
    s.tick(DT * 3); const hard = f.frail!;
    for (let i = 0; i < 400 && f.ai.state !== 'wind'; i++) s.tick(DT);
    s.g.hurtFoe(f, { by: s.players[0], dmg: 1, heavy: true }); s.tick(DT * 2);
    expect([!!(f.ai.efx! & EF.OPEN), f.ai.state]).toEqual([true, 'idle']);
    s.tick(1.2); expect(hard).toBeLessThan(1); expect(f.frail).toBeGreaterThan(1);
  });
  it('hai con múa cặp không bao giờ cùng xoay', () => {
    const s = fair(), two = [-2, 2].map((x) => s.g.spawn('masker', s.c.x + x, s.c.z + 3, s.r.id)); for (const f of two) f.spawn = 0;
    s.put(s.players[0], s.c.x, s.c.z); s.players[0].hp = s.players[0].mhp = 1e6; let spins = 0;
    s.tick(20, () => { const n = two.filter((f) => f.ai.state === 'wind').length; spins = Math.max(spins, n); });
    expect(spins).toBe(1);
  });
});

/** phòng chạy như server thật: mỗi người nhận đúng tin máy họ nhận */
function online(n: number, seed = 5) {
  const clock = { now: 0 }, room = makeDungeon({ force: 'c4:1:none', seed: () => seed }).room('TEST', clock, { chapter: 4 }), got: { at: number; m: ServerMsg; size: number }[][] = [];
  const players = Array.from({ length: n }, (_, i) => { const l: (typeof got)[number] = []; got.push(l); const p = new Player(i + 1, `P${i + 1}`, 0, false, (s) => l.push({ at: clock.now, m: JSON.parse(s), size: s.length })); room.join(p); return p; });
  room.start();
  const g = room.game as Game, rule = ruleOf(g), r = g.floor.rooms.find((q) => q.name === 'Trận Chung Kết')!, tick = () => { clock.now += DT; room.tick(); };
  tick(); for (const f of [...g.foes.values()]) g.foes.delete(f.id);
  for (const q of g.floor.rooms) g.done.add(q.id);
  players.forEach((p, i) => { p.m.x = r.x0 + 1 + i; p.m.z = r.z0 + 1; p.invulnUntil = Infinity; });
  return { clock, room, g, rule, r, ball: rule.of(r.id)!, players, got, tick };
}

describe('mọi máy thấy quả cầu cùng chỗ', () => {
  it('trễ 0, 75, 150 ms một chiều: hết một nhịp mạng sau cú đánh thì lệch dưới 0,4 m, không lùi; dội tường không tính là lệch', () => {
    const s = online(1), b = s.ball, rand = rng(9), lag = [0, 0.075, 0.15], pitch = pitchOf(s.g.floor, s.r.id), goals = goalsOf(s.g.floor, s.r.id);
    const seat = lag.map((d) => ({ d, track: new BallTrack(pitch, goals, b.x, b.z), read: 0, gone: false })), worst = lag.map(() => 0), after = lag.map(() => 0), fast = { n: 0 };
    let hitAt = -9, newAt = -9, between = 0, back = 0;
    for (let i = 0, next = 0; i < 60 * 120; i++) {
      if (s.clock.now > next && !b.back && speedOf(b) < 7) { next = s.clock.now + 0.8 + rand() * 1.2; s.rule.struck(b.o, s.players[0], undefined, { from: b, yaw: rand() * 6.283, heavy: rand() < 0.7 }); hitAt = s.clock.now; }
      const wasBack = b.back; s.tick();
      if (b.back || wasBack) hitAt = newAt = s.clock.now;
      const now = s.clock.now, live = !b.back && speedOf(b) > 3; if (live && speedOf(b) > 12) fast.n++;
      seat.forEach((c, k) => {
        // đọc tin như BallView: món đồ trước, quả cầu đang lăn sau
        for (; c.read < s.got[0].length && s.got[0][c.read].at + c.d <= now + 1e-9; c.read++) {
          const m = s.got[0][c.read].m; if (m.t !== 's') continue;
          for (const o of m.o ?? []) if (o[0] === b.o.id) { if (o[1] === 1) { c.gone = true; c.track.push(m.now, o[3]!, o[4]!, 0, 0); } else if (c.gone) { c.gone = false; c.track.set(m.now, o[3]!, o[4]!); } else c.track.push(m.now, o[3]!, o[4]!, 0, 0); }
          if (m.ball) c.track.push(m.now, m.ball[0], m.ball[1], m.ball[2], m.ball[3]);
        }
        const x = c.track.x, z = c.track.z; c.track.update(now, DT);
        const v = Math.hypot(c.track.vx, c.track.vz);
        if (v > 0.5 && Math.hypot(c.track.x - x, c.track.z - z) < 3) back = Math.min(back, ((c.track.x - x) * c.track.vx + (c.track.z - z) * c.track.vz) / v);
        if (!live) return;
        const off = Math.hypot(c.track.x - b.x, c.track.z - b.z); if (now - newAt > 0.4) worst[k] = Math.max(worst[k], off);
        // tin 20 Hz: cú đánh tới máy trễ thêm tối đa một nhịp 50 ms, rồi hình trượt về chỗ thật
        if (now - hitAt > c.d + 0.25) after[k] = Math.max(after[k], off);
      });
      if (live && now - hitAt > 0.4) for (const c of seat) between = Math.max(between, Math.hypot(c.track.x - seat[0].track.x, c.track.z - seat[0].track.z));
    }
    console.log('lệch lớn nhất, kể cả ngay sau cú đánh:', worst.map((v) => v.toFixed(2)).join(' '), '· khi đã nhận tin:', after.map((v) => v.toFixed(3)).join(' '), '· giữa các máy:', between.toFixed(3), '· lùi:', back.toFixed(4));
    expect(fast.n).toBeGreaterThan(100);
    for (const v of after) expect(v).toBeLessThan(0.4);
    expect(between).toBeLessThan(0.4);
    expect(back).toBeGreaterThan(-1e-6);
  }, 60_000);
  it('tin `s` có quả cầu đang lăn nặng thêm dưới 1 KB mỗi giây mỗi người; cầu nằm yên thì không thêm gì', () => {
    const s = online(2), run = (sec: number, roll: boolean) => { for (const l of s.got) l.length = 0; for (let i = 0; i < sec * 60; i++) { if (roll && speedOf(s.ball) < 8 && !s.ball.back) s.rule.struck(s.ball.o, s.players[0], undefined, { from: s.ball, yaw: i, heavy: true }); s.tick(); } return s.got[0]; };
    const extra = run(10, true).reduce((a, q) => a + (q.m.t === 's' && q.m.ball ? `,"ball":${JSON.stringify(q.m.ball)}`.length : 0), 0) / 10;
    console.log('thêm', extra.toFixed(0), 'byte mỗi giây');
    expect(extra).toBeGreaterThan(0); expect(extra).toBeLessThan(1000);
    s.ball.vx = s.ball.vz = 0; run(1, false); expect(run(3, false).some((q) => q.m.t === 's' && q.m.ball)).toBe(false);
  });
  it('vào lại lúc cầu đang lăn đỏ: thấy đúng chỗ, đúng màu', () => {
    const s = online(2), b = s.ball, f = s.g.spawn('wrestler', b.x, b.z - 2, s.r.id); f.ai.hold = true;
    s.rule.kick(b, f, 0.3); for (let i = 0; i < 12; i++) s.tick();
    s.got[1].length = 0; s.players[1].resumed(); s.room.resume(s.players[1]);
    for (let i = 0; i < 4; i++) s.tick();
    const m = s.got[1].map((q) => q.m), snap = m.find((q) => q.t === 's' && q.ball) as Extract<ServerMsg, { t: 's' }>, ev = m.flatMap((q) => (q.t === 's' ? q.ev ?? [] : [])).find((e) => e.k === 'ball') as Extract<GameEvent, { k: 'ball' }>;
    expect([ev.hot, Math.hypot(snap.ball![0] - b.x, snap.ball![1] - b.z) < 14 * 0.1]).toEqual([true, true]);
  });
  it('vào lại lúc cầu nằm yên ở chỗ mới hay vừa rơi hố: tin dựng tầng chỉ đúng chỗ đó', () => {
    const s = online(2), b = s.ball, join = () => { s.got[1].length = 0; s.players[1].resumed(); s.room.resume(s.players[1]); return (s.got[1].map((q) => q.m).find((m) => m.t === 'floor') as Extract<ServerMsg, { t: 'floor' }>).objs.find((o) => o[0] === b.o.id)!; };
    s.rule.struck(b.o, s.players[0], undefined, { from: b, yaw: 2 }); for (let i = 0; i < 60 * 5; i++) s.tick();
    let o = join(); expect(speedOf(b)).toBe(0); expect([o[1], Math.abs(o[3]! - b.x) < 0.02, Math.abs(o[4]! - b.z) < 0.02]).toEqual([0, true, true]);
    const g = b.goals.find((q) => q.v === 0)!; Object.assign(b, { x: g.x, z: g.z - 1.3, vx: 0, vz: 3 }); for (let i = 0; i < 20; i++) s.tick();
    o = join(); expect([o[1], Math.hypot(o[3]! - g.x, o[4]! - g.z) < 0.02]).toEqual([1, true]);
  });
});

it('cả nhóm gục giữa trận: quả cầu về giữa sân, nằm yên, hết đỏ', () => {
  const s = fair(4, 'Sân Cầu'), b = s.ball; s.g.done.delete(s.r.id); s.put(s.players[0], s.c.x, s.c.z + 3); s.tick(0.5);
  expect(s.g.active?.id).toBe(s.r.id);
  hit(s, 1, true); s.tick(0.5); const p = s.players[0]; p.hp = 0; p.life = 'ghost'; s.tick(3.5);
  expect(p.life).toBe('up'); expect([b.x, b.z, speedOf(b), b.hot, b.o.st]).toEqual([b.home.x, b.home.z, 0, null, 0]);
});

it('cả nhóm gục lúc câu đố dở dang: hố đã có cầu trống lại, cầu về chỗ đặt, gợi ý tính lại từ đầu', () => {
  const s = fair(2, 'Đưa Cầu'), b = s.ball, p = s.players[0], z = s.r.puzzle as PuttDef, holes = () => z.goals.map((id) => s.g.obj(id).st);
  s.put(p, s.c.x, s.r.z0 + 2); s.tick(PUZZLE.hint[0] + 0.5);
  hit(s, shotsOf(s.g.floor, s.r.id, z)[0].yaw); s.tick(6); expect([holes(), b.o.v]).toEqual([[1, 0, 0], 1]);
  p.hp = 0; p.life = 'ghost'; s.tick(3.5);
  expect([p.life, holes(), b.o.st, b.o.v, b.x, b.z]).toEqual(['up', [0, 0, 0], 0, 0, b.home.x, b.home.z]);
});

describe('Đưa Cầu', () => {
  const defs = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => { const f = buildFloor(1, seed, 1, 4), r = f.rooms.find((q) => q.puzzle?.kind === 'putt')!; return { f, r, z: r.puzzle as PuttDef }; });
  it('hố nào cũng có đường vào sau một hay hai lần dội, bề rộng tay từ 2 độ; không hố nào đánh thẳng vào được', () => {
    for (const { f, r, z } of defs) for (const s of shotsOf(f, r.id, z)) {
      expect([3, 4]).toContain(s.points.length);
      expect(Math.max(s.half, BALL.putt.snap) * 2 * (180 / Math.PI)).toBeGreaterThan(2);
      const t = f.objs[z.ball], g = f.objs[s.goal];
      expect(trace(pitchOf(f, r.id), goalsOf(f, r.id), puttShot(t, Math.atan2(g.x - t.x, g.z - t.z))).goal?.id).not.toBe(s.goal);
    }
  });
  it('mọi cú đánh từ mọi trạng thái đều về lại chỗ đặt: 8 trạng thái hố x 360 hướng, không ngõ cụt', () => {
    const { f, r, z } = defs[0], p = pitchOf(f, r.id), goals = goalsOf(f, r.id), shots = shotsOf(f, r.id, z), tee = f.objs[z.ball], go: number[] = [];
    // đường lăn không tuỳ hố nào đã có cầu, nên dò một vòng hướng là đủ cho cả 8 trạng thái
    for (let d = 0; d < 360; d++) { const e = trace(p, goals, puttShot(tee, puttYaw(shots, (d * Math.PI) / 180))); expect(e.sec).toBeLessThan(10); go.push(e.goal ? z.goals.indexOf(e.goal.id) : -1); }
    const reach = (from: number) => { const seen = new Set([from]), q = [from]; while (q.length) { const m = q.pop()!; for (const g of go) { const n = g < 0 ? m : m | (1 << g); if (!seen.has(n)) { seen.add(n); q.push(n); } } } return seen; };
    for (let m = 0; m < 8; m++) expect(reach(m).has(7), `từ trạng thái ${m}`).toBe(true);
  });
  const solve = (sec: number, each: (s: ReturnType<typeof fair>, i: number) => number | null, size = 1) => {
    const s = fair(2, 'Đưa Cầu', CLASS_IDS.slice(0, size)); s.players.forEach((p) => s.put(p, s.c.x, s.r.z0 + 2)); s.tick(0.3);
    let i = 0; s.tick(sec, () => { if (s.ball.o.st === 0 && !speedOf(s.ball) && s.ball.x === s.ball.home.x) { const y = each(s, i); if (y !== null) { i++; hit(s, y); } } });
    return s;
  };
  it('một người đánh ba cú đúng là xong; đánh hỏng thì cầu về chỗ cũ, đánh tiếp được', () => {
    const shots = shotsOf(fair(2, 'Đưa Cầu').g.floor, fair(2, 'Đưa Cầu').r.id, fair(2, 'Đưa Cầu').r.puzzle as PuttDef);
    const s = solve(100, (_s, i) => (i % 2 ? shots[(i - 1) / 2]?.yaw ?? null : 0));
    expect([s.g.done.has(s.r.id), s.ball.o.st]).toEqual([true, 0]);
  });
  it('gợi ý hai lần: lần một chỗ dội, lần hai cả đường; không đánh lung tung lúc cầu đang lăn', () => {
    const s = solve(PUZZLE.hint[1] + 2, () => null);
    expect([s.events.filter((e) => e.k === 'room' && e.what === 'hint').length, s.ball.o.v]).toEqual([2, 2]);
    hit(s, 0); s.tick(0.2); const v = { ...s.ball }; hit(s, 2); expect([s.ball.vx, s.ball.vz]).toEqual([v.vx, v.vz]);
  });
});

describe('bố trí tầng', () => {
  it('mỗi đợt tối đa 6 quái, cả tầng 24 đến 32 con ở một người; hố cách vách, chỗ đặt cầu trống; 30 hạt', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const f = buildFloor(1, seed, 1, 4), sum = (w: object) => Object.values(w).reduce((a: number, b: number) => a + b, 0), waves = f.rooms.flatMap((r) => r.waves ?? []);
      for (const w of waves) expect(sum(w)).toBeLessThanOrEqual(6);
      const all = waves.reduce((a, w) => a + sum(w), f.ball!.row.length); expect(all).toBeGreaterThanOrEqual(24); expect(all).toBeLessThanOrEqual(32);
      for (const id of f.ball!.rooms) { const p = pitchOf(f, id), b = f.objs.find((o) => o.kind === 'ball' && o.room === id)!; expect(goalsOf(f, id).some((g) => falls(b, g))).toBe(false); for (const g of goalsOf(f, id)) expect(g.x > p.x0 && g.x < p.x1 && g.z > p.z0 && g.z < p.z1).toBe(true); }
    }
  });
  it('món cần cho truyện và trại nghỉ luôn có chỗ: giá phơi da, quán nước, quán hàng, giá mặt nạ, trống hội; 100 hạt', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const f = buildFloor(1, seed, 1, 4), inside = (name: string) => { const r = f.rooms.find((q) => q.name === name)!; return f.ball!.decor.filter((d) => d.x > r.x0 && d.x < r.x1 && d.z > r.z0 && d.z < r.z1).map((d) => d.m).sort(); };
      expect(inside('Hàng Quán'), `hạt ${seed}`).toEqual(['drum_big', 'mask_rack', 'stall_food', 'stall_lamp', 'stall_toy']);
      expect(inside('Bến Kiệu'), `hạt ${seed}`).toEqual(['hide_rack', 'tea_stall']);
    }
  });
});

describe('cổng torii', () => {
  it('Cổng Hội có một, Bến Kiệu có ba, luôn ở cạnh xa camera (camera nhìn từ +x, +z): ở cạnh gần thì bị hạ hoặc che sân; 60 hạt đủ bốn kiểu lật', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const f = buildFloor(1, seed, 1, 4), decor = f.ball!.decor, far = (m: string, room: number) => { const r = f.rooms[room], g = decor.filter((d) => d.m.startsWith(m)); for (const d of g) expect(d.x < r.x0 || d.z < r.z0, `hạt ${seed} ${m}`).toBe(true); return g.length; };
      expect([far('fair_gate', 0), far('torii', f.ball!.scene.room)], `hạt ${seed}`).toEqual([1, 3]);
    }
  });
});

describe('cảnh cuối tầng', () => {
  const S = buildFloor(1, 3, 1, 4).ball!.scene, crowd = { x: S.path[1].x, z: S.path[1].z + 5 };
  const acts = (fate: Fate | undefined) => { const out: string[] = []; for (let t = 0; t < 12; t += DT) { const p = scenePose(S, fate, t, crowd); if (p && out.at(-1) !== p.act) out.push(p.act); } return out; };
  it('ba đường đúng bảng, không đường nào giữ camera quá 8 giây', () => {
    expect([acts('saved'), acts('slain'), acts(undefined)]).toEqual([['walk', 'turn', 'bow', 'walk', 'board', 'in'], ['walk', 'take', 'wear', 'gone'], []]);
    expect(SCENE.hold).toBeLessThanOrEqual(8);
    expect(sceneTime(S, 'saved')).toBeLessThanOrEqual(9);
  });
  it.each(['saved', 'slain'] as const)('%s: đi liền một đường, không nhảy chỗ; chân bước đúng tốc độ thân', (fate) => {
    let was = scenePose(S, fate, 0, crowd)!;
    for (let t = DT; t < sceneTime(S, fate) - DT; t += DT) { const p = scenePose(S, fate, t, crowd)!, d = Math.hypot(p.x - was.x, p.z - was.z) / DT; expect(d, `giây ${t.toFixed(2)}`).toBeLessThan(7); if (p.act === 'walk' && was.act === 'walk') expect(d).toBeCloseTo(p.v, 1); was = p; }
  });
  it('saved: người đứng hướng nào thì cọp cũng quay từ từ cho chân bước kịp, lúc cúi có đứng yên nhìn về phía người', () => {
    for (let a = 0; a < 12; a++) for (const seed of [1, 2, 4, 6]) {
      const B = buildFloor(1, seed, 1, 4).ball!.scene, at = { x: B.path[1].x + Math.sin(a * Math.PI / 6) * 5, z: B.path[1].z + Math.cos(a * Math.PI / 6) * 5 }, turn = (p: number, q: number) => Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q)));
      let was = scenePose(B, 'saved', 0, at)!, still = 0;
      for (let t = DT; t < sceneTime(B, 'saved'); t += DT) { const p = scenePose(B, 'saved', t, at)!, w = turn(p.yaw, was.yaw) / DT; expect(w, `hướng ${a * 30} giây ${t.toFixed(2)}`).toBeLessThan(1.8); if (p.act === 'bow' && w < 0.01) still += DT; was = p; }
      expect(still).toBeGreaterThan(0.8);
    }
  });
  it.each(['saved', 'slain', 'none'] as const)('%s: bắt đầu một lần khi có người vào Bến Kiệu, người vào lại nhận đúng giờ bắt đầu, không chặn ai đi', (fate) => {
    const s = fair(3, 'Bến Kiệu', ['warrior', 'mage'], fate), told: string[] = [], evTo = s.g.evTo; s.tick(1);
    const scenes = s.events.filter((e) => e.k === 'fox' && e.what === 'scene') as Extract<GameEvent, { k: 'fox' }>[];
    expect(scenes.map((e) => e.n)).toEqual([{ saved: 1, slain: 2, none: 0 }[fate]]);
    s.tick(2); s.g.evTo = (p, e) => { if (e.k === 'fox') told.push(`${p.id} ${e.what} ${e.t}`); evTo.call(s.g, p, e); };
    for (const part of s.g.parts.list) part.resync?.(s.players[1]);
    expect(told).toEqual([`2 scene ${scenes[0].t}`]);
    expect(s.players.every((p) => !p.held && p.life === 'up')).toBe(true);
  });
  /** đứng ngay cổng xuống tầng và bấm E liên tục; trả về số giây tới lúc sang được (null = không sang) */
  const rush = (s: ReturnType<typeof fair>, sec: number, each: (t: number) => void = () => {}) => {
    const gate = s.g.floor.objs.find((o) => o.kind === 'stairs')!, from = s.g.now; let out: number | null = null;
    s.tick(sec, () => { if (out !== null) return; const t = s.g.now - from; each(t); const p = s.players[0]; if (p.life === 'up') { s.put(p, gate.x, gate.z + 1.2); useKey(s.g, p); } if (s.g.phase !== 'floor') out = t; });
    return out as number | null;
  };
  it.each(['saved', 'slain'] as const)('%s: chạy trước đồng đội tới cổng bấm E liên tục cũng phải xem hết nhịp chính, xong là mở ngay chứ không bắt xem hết cảnh', (fate) => {
    for (const team of [['warrior'], ['warrior', 'mage', 'healer', 'archer']] as ClassId[][]) {
      const s = fair(3, 'Sân Cầu', team, fate), S = s.g.floor.ball!.scene, out = rush(s, 12);
      const beat = s.events.find((e) => e.k === 'fox' && e.what === 'scene') as Extract<GameEvent, { k: 'fox' }>;
      expect(scenePose(S, fate, beatTime(S, fate) - 0.01, s.c)?.act).toBe(fate === 'saved' ? 'bow' : 'wear');
      expect(out!).toBeGreaterThanOrEqual(beatTime(S, fate) - 2 * DT);
      expect(out!).toBeLessThan(beatTime(S, fate) + 0.3); expect(out!).toBeLessThan(sceneTime(S, fate)); expect(beat).toBeDefined();
    }
  });
  it('chưa từng gặp cọp: cổng không chờ gì', () => { expect(rush(fair(3, 'Sân Cầu', ['warrior'], 'none'), 2)).toBeLessThan(0.2); });
  it('gục rồi được cứu, rớt mạng rồi vào lại giữa cảnh: cổng vẫn mở đúng giờ', () => {
    const s = fair(3, 'Bến Kiệu', ['warrior', 'mage'], 'saved'), [p, q] = s.players, beat = beatTime(s.g.floor.ball!.scene, 'saved');
    const out = rush(s, 12, (t) => {
      if (t < beat * 0.3) return;
      if (t < beat * 0.6) { if (p.life === 'up') { p.hp = 0; p.life = 'down'; p.downUntil = s.g.now + 20; } s.g.resend(q); return; }
      if (p.life !== 'up') s.g.standUp(p, 0.5, q);
    });
    expect(out!).toBeGreaterThan(beat - 1); expect(out!).toBeLessThan(beat + 0.3);
  });
  it('lượt đã lưu, tiếp tục từ đầu tầng: vẫn chờ nhịp chính rồi mở', () => {
    const s = fair(3, 'Sân Cầu', ['warrior'], 'saved'); s.g.resumeRun(1, 3, 2, false, 4, 0, [], 'saved', ['Mận']);
    for (const q of s.g.floor.rooms) s.g.done.add(q.id);
    const beat = beatTime(s.g.floor.ball!.scene, 'saved'), out = rush(s, 12);
    expect(out!).toBeGreaterThan(beat - 0.2); expect(out!).toBeLessThan(beat + 0.3);
  });
  it('bot đi trọn tầng, đủ ba số phận và bốn cỡ nhóm: không lượt nào kẹt ở cổng', () => {
    for (const fate of ['saved', 'slain', 'none'] as const) for (const size of [1, 4]) {
      const t = setupRun(CLASS_IDS.slice(0, size), 40 + size, 0, `c4:1:${fate}`, false, 4), g = t.g;
      while (g.running && g.n === 1 && g.phase === 'floor' && t.clock.now < 500) { for (const p of g.players()) if (p.life === 'up') p.hp = p.mhp; t.tick(); t.events.length = 0; }
      expect(g.phase, `${fate} ${size} người`).toBe('draft');
    }
  }, 60_000);
  it('người áo trắng không phải quái: hát ở rìa phòng, có người tới gần thì tan, không ai mất máu', () => {
    const s = fair(3, 'Sân Cầu'); s.put(s.players[0], s.c.x, s.c.z); s.tick(4);
    const song = s.events.find((e) => e.k === 'fox' && e.what === 'sing') as Extract<GameEvent, { k: 'fox' }>; expect(song).toBeDefined(); expect(s.g.foes.size).toBe(0);
    s.put(s.players[0], song.x + (s.c.x > song.x ? 2 : -2), song.z); s.tick(0.1);
    expect(s.events.some((e) => e.k === 'fox' && e.what === 'hush')).toBe(true); expect(s.players[0].stats.taken).toBe(0);
  });
});
