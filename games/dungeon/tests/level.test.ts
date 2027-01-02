// Độ khó theo mức: số quái, trần, quãng nghỉ, thời gian báo đòn.
import { describe, expect, it } from 'vitest';
import { CHAPTER_HARD, CLASS_IDS, DT, ENEMIES, LEVEL, SCALE } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import type { EnemyKind, FloorRoom } from '../shared/types.ts';
import { waveList } from '../server/encounters.ts';
import { setupRun } from '../tools/run.ts';

type Level = 0 | 1 | 2;
/** bắt đầu đánh phòng giao tranh đầu tiên bằng quái thật, người chơi đứng yên bất tử */
function fight(size: number, level: Level, waves?: FloorRoom['waves']) {
  const t = setupRun(CLASS_IDS.slice(0, size), 1000, level), g = t.g;
  const r = g.floor.rooms.find((q) => q.kind === 'fight')!;
  if (waves) r.waves = waves;
  for (const p of g.players()) { p.m.x = (r.x0 + r.x1) / 2; p.m.z = (r.z0 + r.z1) / 2; p.invulnUntil = Infinity; }
  // một tick khoá phòng, một tick thả đợt đầu
  t.room.tick();
  t.room.tick();
  const tick = () => { t.clock.now += DT; t.room.tick(); };
  const alive = () => [...g.foes.values()].filter((f) => !f.dead && f.room === r.id);
  return { g, r, tick, alive };
}

describe('độ khó theo mức', () => {
  it.each([[0, [75, 107, 175, 214]], [1, [107, 175, 278, 385]], [2, [107, 175, 278, 385]]] as const)('mức %i: tổng quái do đợt thả mỗi lượt đúng bảng', (level, want) => {
    const total = (size: number) => [1, 2, 3].flatMap((n) => buildFloor(n, 1, size).rooms).flatMap((r) => r.waves ?? []).reduce((a, w) => a + waveList(w, size, level).length, 0);
    expect([1, 2, 3, 4].map(total)).toEqual(want);
  });
  it.each([[1, 1], [2, 2], [3, 2], [4, 3]])('%i người: mỗi đợt tối đa %i đồ tể', (size, max) => {
    for (const level of [0, 1, 2] as const) expect(waveList({ brute: 4 }, size, level).length).toBeLessThanOrEqual(max);
    expect(waveList({ brute: 4 }, size, 1)).toHaveLength(max);
  });
  it.each([[1, 5], [2, 7], [3, 9], [4, 12]])('mức Dễ, %i người: không quá %i quái của đợt còn sống', (size, cap) => {
    const t = fight(size, 0, [{ minion: 30 }]);
    for (let i = 0; i < 60; i++) t.tick();
    expect(t.alive()).toHaveLength(cap);
    t.alive()[0].dead = true;
    t.tick();
    expect(t.alive()).toHaveLength(cap);
  });
  it.each([[0, 1], [1, 0]] as const)('mức %i: nghỉ %i giây trước đợt sau, đợt đầu ra ngay', (level, rest) => {
    const t = fight(1, level, [{ minion: 1 }, { shooter: 1 }]);
    expect(t.alive()).toHaveLength(1);
    for (const f of t.alive()) f.dead = true;
    let waited = 0;
    while (!t.alive().length && waited < 3) { t.tick(); waited += DT; }
    expect(waited).toBeCloseTo(rest + DT, 1);
  });
  it.each([0, 1, 2] as const)('mức %i: mọi đòn báo trước từ 0,5 giây, đồng hồ hoạt ảnh khớp vòng báo', (level) => {
    for (const kind of ['minion', 'shooter', 'guard', 'caster', 'skull', 'brute'] as EnemyKind[]) {
      const t = fight(1, level, [{}]), p = t.g.players()[0];
      const f = t.g.spawn(kind, p.m.x, p.m.z + (kind === 'skull' ? 1.2 : 3), t.r.id);
      const durs: number[] = [];
      t.g.ev = ((old) => (e) => { if (e.k === 'eatk' && e.id === f.id) durs.push(e.dur); old(e); })(t.g.ev.bind(t.g));
      for (let i = 0; i < 600 && !t.g.teles.length; i++) t.tick();
      const [x] = t.g.teles;
      expect(x.o.delay, kind).toBeGreaterThanOrEqual(0.5);
      expect(durs[0], kind).toBeCloseTo(x.o.delay);
      if (kind === 'minion') expect(x.o.delay).toBeCloseTo(ENEMIES.minion.windup * (level ? 1 : 1.2));
    }
  });
  it.each([[0, [1, 2, 3, 4]], [1, [2, 3, 5, 7]], [2, [2, 3, 5, 7]]] as const)('mức %i: vua gọi lính theo cỡ nhóm, mưa xương gồng theo mức', (level, want) => {
    for (const size of [1, 2, 3, 4]) {
      const t = setupRun(CLASS_IDS.slice(0, size), 1, level), g = t.g;
      g.enterFloor(3);
      const r = g.floor.rooms.find((q) => q.kind === 'boss')!;
      for (const q of g.floor.rooms) if (q.id < r.id) g.done.add(q.id);
      g.players().forEach((p, i) => { p.m.x = (r.x0 + r.x1) / 2 - 1.5 + i; p.m.z = (r.z0 + r.z1) / 2 + 6; });
      const eatk: { n: number; dur: number }[] = [];
      let before = 0, called = -1;
      const old = g.ev.bind(g);
      g.ev = (e) => {
        if (e.k === 'eatk' && g.foes.get(e.id)?.kind === 'king') { eatk.push({ n: e.n, dur: e.dur }); if (e.n === 3 && called < 0) called = g.foes.size - before; }
        old(e);
      };
      for (let i = 0; i < 60 * 60; i++) {
        for (const p of g.players()) p.invulnUntil = Infinity;
        before = g.foes.size; t.clock.now += DT; t.room.tick();
      }
      expect(called, `${size} người`).toBe(want[size - 1]);
      const rain = eatk.find((e) => e.n === 6);
      if (size >= 3) expect(rain!.dur).toBeCloseTo(1.3 * (level ? 1 : 1.2));
    }
  });
  it.each([[0, 1.3, 1.6], [1, 1, 1]] as const)('mức %i: hồi chiêu quái nhân %f, vua nhân %f', (level, cd, bossCd) => {
    const t = fight(1, level, [{}]);
    expect(t.g.spawn('minion', 0, 0, t.r.id).ai.haste).toBeCloseTo(cd);
    expect(t.g.spawn('king', 0, 0, t.r.id).ai.haste).toBeCloseTo(bossCd);
  });
});

describe('mức Khó theo chương', () => {
  /** máu một lính mất khi trúng đòn 10 và giây nó phải chờ giữa hai đòn */
  const foe = (size: number, level: Level, chapter: 1 | 2 | 3) => {
    const { g } = setupRun(CLASS_IDS.slice(0, size), 1000, level, undefined, false, chapter);
    const f = g.spawn('minion', 0, 0, g.floor.rooms[0].id); f.spawn = 0;
    const hp = f.hp; g.hurtFoe(f, { by: null, dmg: 10 });
    return { lost: hp - f.hp, wait: f.ai.haste as number };
  };
  it('chương 4, tầng 2 ở Khó: máu quái nhân thêm theo tầng; tầng khác và mức khác thì không', () => {
    const lost = (level: Level, n: number) => { const { g } = setupRun(['warrior'], 1000, level, `c4:${n}:none`, false, 4), f = g.spawn('minion', 0, 0, g.floor.rooms[0].id), hp = f.hp; f.spawn = 0; g.hurtFoe(f, { by: null, dmg: 10 }); return hp - f.hp; };
    expect(lost(2, 1) / lost(2, 2)).toBeCloseTo(CHAPTER_HARD[4].floor![1]);
    expect(lost(1, 1) / lost(1, 2)).toBeCloseTo(1);
  });
  it.each([1, 2, 3, 4])('%i người: máu và hồi chiêu ở Khó theo bảng riêng của chương; Dễ, và Vừa của chương 1 với 2, không nhân gì', (size) => {
    const at = size - 1;
    for (const chapter of [1, 2, 3] as const) for (const level of [0, 1, 2] as const) {
      const own = level === 2 ? CHAPTER_HARD[chapter] : level === 1 && chapter === 3 ? CHAPTER_HARD[3].mid! : { hp: [1, 1, 1, 1], cd: [1, 1, 1, 1] };
      const { lost, wait } = foe(size, level, chapter);
      expect([10 / lost, wait], `chương ${chapter} mức ${level}`).toEqual([expect.closeTo(LEVEL.hp[level] * own.hp[at]), expect.closeTo(SCALE.haste[at] * LEVEL.cd[level] * own.cd[at])]);
    }
  });
});
