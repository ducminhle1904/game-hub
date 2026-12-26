// Ba trùm có đòn riêng (kỳ lân, cua, rùa): cân bằng bằng bot và từng luật của freeze, heat, turn.
import { describe, expect, it } from 'vitest';
import { createGiant, type Giant, type GiantInput } from '../src/sim/giant.ts';
import { GIANTS, type GiantAction } from '../shared/coop.ts';
import type { IsleId } from '../src/contracts.ts';
import { mulberry32 } from './bots.ts';

const DT = 1 / 20;
const ISLES_NEW: IsleId[] = ['frost', 'ember', 'ruins'];
const SPOT = { x: 0, z: -38 };

/** Bot khá nhìn trễ 0.3 s và thỉnh thoảng lỡ nhịp; bot bừa cứ cuốn, không nhấp, không ghì. */
function play(isle: IsleId, kind: 'skilled' | 'naive', n: number, seed: number) {
  const g = createGiant(SPOT, mulberry32(seed), n, isle), rng = mulberry32(seed + 99);
  const inputs = new Map<number, GiantInput>(), taps = new Map<number, number>(), acts = new Set<GiantAction>();
  const seen: { action: GiantAction; target: number; dir: number; t: number }[] = [];
  let t = 0, snaps = 0, view = { action: 'roll' as GiantAction, target: 0, dir: 0 };
  for (let id = 1; id <= n; id++) g.join(id);
  for (; t < 160; t += DT) {
    const s = g.state;
    seen.push({ action: s.warn && s.warn.k > 0.7 ? s.warn.action : s.action, target: s.target, dir: s.dir, t });
    while (seen.length && seen[0].t <= t - 0.3) view = seen.shift()!;
    for (const l of s.lines) {
      const a = view.action, mine = view.target === l.id;
      const hold = a === 'dive' || (a === 'lunge' && mine) || (a === 'freeze' && mine) || (a === 'heat' && !mine) || l.tension > 0.85;
      // đập băng: khoảng 6 nhịp mỗi giây
      if (kind === 'skilled' && a === 'freeze' && !mine && rng() < 6 * DT) taps.set(l.id, (taps.get(l.id) ?? 0) + 1);
      inputs.set(l.id, { reel: kind === 'naive' || (!hold && rng() > 0.03), lower: false, steer: kind === 'skilled' && a === 'turn' ? view.dir : 0, taps: taps.get(l.id) ?? 0 });
    }
    if (s.action !== 'roll') acts.add(s.action);
    for (const e of g.step(DT, inputs)) {
      if (e.k === 'snap') { snaps++; g.join(e.id); }
      if (e.k === 'win' || e.k === 'gone') return { k: e.k, t, snaps, phase: s.phase, acts };
    }
  }
  return { k: 'stuck', t, snaps, phase: g.state.phase, acts };
}

describe.each(ISLES_NEW)('trùm đảo %s', (isle) => {
  it('đòn riêng luôn ra trong hai đòn đầu, và không đòn nào lặp liền', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const g = createGiant(SPOT, mulberry32(seed), 2, isle), seen: GiantAction[] = [];
      g.join(1); g.join(2);
      for (let was = false; seen.length < 5 && g.state.left > 0; was = !!g.state.warn) {
        for (const e of g.step(DT, new Map())) if (e.k === 'snap') g.join(e.id);
        if (g.state.warn && !was) seen.push(g.state.warn.action);
      }
      expect(seen.slice(0, 2), `seed ${seed}`).toContain(GIANTS[isle].acts.at(-1));
      expect(seen.some((a, i) => a === seen[i - 1]), `seed ${seed}: ${seen}`).toBe(false);
    }
  });
  it('bot khá, 2–4 người: thắng trong 45–90 s, trận nào cũng gặp đòn riêng; cuốn bừa đứt dây liên tục', () => {
    for (const n of [2, 3, 4]) {
      const times: number[] = [];
      let dropped = 0, clean = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const good = play(isle, 'skilled', n, seed), bad = play(isle, 'naive', n, seed);
        expect(good, `${n} người, seed ${seed}`).toMatchObject({ k: 'win', phase: 2 });
        expect([...good.acts], `${n} người, seed ${seed}`).toContain(GIANTS[isle].acts.at(-1));
        times.push(good.t); clean += good.snaps; dropped += bad.snaps;
        expect(bad.snaps).toBeGreaterThanOrEqual(2);
      }
      expect(dropped).toBeGreaterThan(clean * 3);
      expect(dropped / 20 / n).toBeGreaterThanOrEqual(3);
      times.sort((a, b) => a - b);
      console.log(`${isle} ${n} người: ${times[0].toFixed(0)}–${times.at(-1)!.toFixed(0)}s, bot khá đứt ${clean}, bot bừa ${dropped}`);
      expect(times[0]).toBeGreaterThanOrEqual(45);
      expect(times.at(-1)!).toBeLessThanOrEqual(90);
    }
  });
});

/** Chạy (không ai làm gì) tới khi đòn riêng bắt đầu; dây luôn được vá để trận không dở giữa chừng. */
function until(isle: IsleId, action: GiantAction, n: number, seed = 1) {
  const g = createGiant(SPOT, mulberry32(seed), n, isle), none = new Map<number, GiantInput>();
  for (let id = 1; id <= n; id++) g.join(id);
  while (g.state.action !== action) { g.step(DT, none); for (const l of g.state.lines) l.wear = 0; expect(g.state.left).toBeGreaterThan(0); }
  return g;
}
const line = (g: Giant, id: number) => g.state.lines.find((l) => l.id === id);
const others = (g: Giant) => g.state.lines.map((l) => l.id).filter((id) => id !== g.state.target);
/** Chạy `sec` giây, gom sự kiện. */
function run(g: Giant, sec: number, input: (id: number, i: number) => Partial<GiantInput> = () => ({})) {
  const events: { k: string; id: number }[] = [];
  for (let i = 0; i < Math.round(sec / DT); i++)
    events.push(...g.step(DT, new Map(g.state.lines.map((l) => [l.id, { reel: false, lower: false, ...input(l.id, i) }]))));
  return events;
}

describe('freeze (kỳ lân)', () => {
  it('người bị nhắm cuốn thì căng vọt, buông thì không sao', () => {
    const a = until('frost', 'freeze', 2), who = a.state.target;
    run(a, 0.5, () => ({ reel: true }));
    expect(line(a, who)!.tension).toBeGreaterThan(0.85);
    expect(line(a, others(a)[0])!.tension).toBeLessThan(0.6);
    const b = until('frost', 'freeze', 2);
    run(b, 0.5);
    expect(line(b, b.state.target)!.tension).toBeLessThan(0.4);
  });
  it('2 và 4 người: mỗi người đập 6 nhịp thì vỡ, trùm đuối', () => {
    for (const n of [2, 3, 4]) {
      const g = until('frost', 'freeze', n), who = g.state.target;
      // một nhịp mỗi 0.2 s: sau 5 nhịp chưa vỡ, nhịp thứ 6 thì vỡ
      run(g, 1.05, (id, i) => ({ taps: id === who ? 0 : Math.floor(i / 4) }));
      expect(g.state.action).toBe('freeze');
      expect(g.state.heave).toBeCloseTo(5 / 6);
      run(g, 0.2, (id) => ({ taps: id === who ? 0 : 6 }));
      expect(g.state).toMatchObject({ action: 'tired', target: 0, heave: 0 });
      expect(line(g, who)).toBeTruthy();
    }
  });
  it('không vỡ sau 4.5 s thì đứt dây người bị nhắm', () => {
    const g = until('frost', 'freeze', 3), who = g.state.target;
    expect(run(g, 4.3)).toEqual([]);
    expect(run(g, 0.5)).toEqual([{ k: 'snap', id: who }]);
    expect(g.state.action).toBe('roll');
  });
  it('tối đa 8 nhịp mỗi giây; số đếm nhảy lùi (vào lại phòng) không hỏng', () => {
    const g = until('frost', 'freeze', 2), who = g.state.target;
    run(g, DT, () => ({ taps: 100 }));
    run(g, DT, () => ({ taps: 200 }));
    expect(g.state.heave).toBeCloseTo(3 / 6);
    run(g, DT, () => ({ taps: 0 }));
    expect(g.state.heave).toBeCloseTo(3 / 6);
    run(g, 0.4, (id, i) => ({ taps: id === who ? 0 : i }));
    expect(g.state.action).toBe('tired');
  });
  it('một dây: chính người đó tự nhấp', () => {
    const g = until('frost', 'freeze', 2);
    g.leave(others(g)[0]);
    run(g, 2, (_, i) => ({ reel: i % 4 < 2, taps: Math.floor(i / 4) }));
    expect(g.state.action).toBe('tired');
    expect(g.state.lines.length).toBe(1);
  });
  it('người bị nhắm rời giữa đòn thì đòn tan; rời lúc đang báo trước thì đổi người', () => {
    const g = until('frost', 'freeze', 3);
    g.leave(g.state.target);
    expect(g.state).toMatchObject({ action: 'roll', target: 0, heave: 0 });
    expect(run(g, 1).filter((e) => e.k === 'snap')).toEqual([]);
    const h = createGiant(SPOT, mulberry32(1), 3, 'frost'), none = new Map<number, GiantInput>();
    for (let id = 1; id <= 3; id++) h.join(id);
    while (h.state.warn?.action !== 'freeze') { h.step(DT, none); for (const l of h.state.lines) l.wear = 0; }
    const gone = h.state.target;
    h.leave(gone);
    run(h, 1.1);
    expect(h.state.action).toBe('freeze');
    expect(h.state.target).toBeGreaterThan(0);
    expect(h.state.target).not.toBe(gone);
  });
});

describe('heat (cua)', () => {
  it('4 nhịp, xoay vòng người, rồi về roll; chỉ người tới nhịp làm mất máu', () => {
    const g = until('ember', 'heat', 3), order = [g.state.target], hp = g.state.hp;
    while (g.state.action === 'heat') {
      run(g, DT, (id) => ({ reel: id === g.state.target }));
      if (g.state.action === 'heat' && g.state.target !== order.at(-1)) order.push(g.state.target);
    }
    expect(order.length).toBe(4);
    expect(new Set(order.slice(0, 3)).size).toBe(3);
    expect(order[3]).toBe(order[0]);
    expect(g.state.hp).toBeLessThan(hp - 0.03);
    expect(g.state.action).toBe('roll');
  });
  it('người khác cuốn thì căng vọt, nhưng đầu nhịp có ân hạn bù trễ', () => {
    const g = until('ember', 'heat', 2), other = others(g)[0];
    run(g, 0.3, () => ({ reel: true }));
    expect(line(g, other)!.tension).toBeLessThan(0.6);
    run(g, 0.9, () => ({ reel: true }));
    expect(line(g, other)!.tension).toBeGreaterThan(0.9);
    expect(line(g, g.state.target)!.tension).toBeLessThan(0.6);
    expect(g.state.heave).toBeCloseTo(1.2 / 1.5, 1);
    // đổi người: người vừa cuốn còn trễ 0.3 s không bị phạt thêm
    const was = g.state.target;
    line(g, was)!.wear = 0;
    run(g, 0.6, (id) => ({ reel: id === was }));
    expect(g.state.target).not.toBe(was);
    expect(line(g, was)!.wear).toBe(0);
  });
  it('một dây: nhịp của mình xen nhịp trống', () => {
    const g = until('ember', 'heat', 2);
    g.leave(others(g)[0]);
    const me = g.state.target, order = [me];
    while (g.state.action === 'heat') { run(g, DT); if (g.state.action === 'heat' && g.state.target !== order.at(-1)) order.push(g.state.target); }
    expect(order).toEqual([me, 0, me, 0]);
  });
  it('người tới nhịp rời đi: nhịp sau vẫn sang người còn lại', () => {
    const g = until('ember', 'heat', 3), gone = g.state.target;
    g.leave(gone);
    expect(g.state).toMatchObject({ action: 'heat', target: 0 });
    run(g, 1.6);
    expect(g.state.target).toBeGreaterThan(0);
    expect(g.state.target).not.toBe(gone);
  });
});

describe('turn (rùa)', () => {
  it('mọi dây ghì đúng phía 1.8 s thì lật: mất máu, đuối; cuốn hay không không quan trọng', () => {
    for (const reel of [false, true]) {
      const g = until('ruins', 'turn', 3), dir = g.state.dir, hp = g.state.hp;
      expect(Math.abs(dir)).toBe(1);
      run(g, 1.7, () => ({ steer: dir, reel }));
      expect(g.state.action).toBe('turn');
      run(g, 0.2, () => ({ steer: dir, reel }));
      expect(g.state).toMatchObject({ action: 'tired', dir: 0, heave: 0 });
      expect(g.state.hp).toBeLessThan(hp);
    }
  });
  it('ghì yếu (0.3) không tính; sai phía thì dây người đó căng vọt; thiếu một người thì tiến độ tụt dần', () => {
    const g = until('ruins', 'turn', 2), dir = g.state.dir;
    run(g, 0.5, () => ({ steer: dir * 0.3 }));
    expect(g.state.heave).toBe(0);
    run(g, 0.9, () => ({ steer: dir }));
    const half = g.state.heave;
    run(g, 0.5, (id) => ({ steer: id === 1 ? dir : 0 }));
    expect(g.state.heave).toBeLessThan(half);
    expect(g.state.heave).toBeGreaterThan(half / 2);
    run(g, 0.6, (id) => ({ steer: id === 1 ? dir : -dir }));
    expect(line(g, 2)!.tension).toBeGreaterThan(0.9);
    expect(line(g, 1)!.tension).toBeLessThan(0.7);
  });
  it('người rời giữa đòn: những dây còn lại vẫn lật được', () => {
    const g = until('ruins', 'turn', 3), dir = g.state.dir;
    g.leave(1);
    run(g, 1.9, () => ({ steer: dir }));
    expect(g.state.action).toBe('tired');
  });
});
