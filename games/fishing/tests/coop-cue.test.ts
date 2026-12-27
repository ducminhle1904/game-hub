import { describe, expect, it } from 'vitest';
import type { GiantAction, GiantState } from '../shared/coop.ts';
import type { FishAction, IsleId } from '../src/contracts.ts';
import { createGiant, type GiantInput } from '../src/sim/giant.ts';
import type { Hand, Hands } from '../src/ui/cue.ts';
import { crateHands, giantHands, helpHands } from '../src/coop/cue.ts';
import { mulberry32 } from './bots.ts';

const ME = 1, OTHER = 2;
const state = (action: GiantState['action'], target: number, o: Partial<GiantState> = {}) =>
  ({ action, target, warn: null, dir: 0, lines: [ME, OTHER].map((id) => ({ id, tension: 0.4, wear: 0 })), ...o }) as GiantState;
const h = (hand: Hand, side: Hands['side'] = 0, soon = false): Hands => ({ hand, side, lower: false, soon });

describe('hai tay lúc kéo chung', () => {
  // [đòn, tay khi đòn nhắm mình, khi nhắm bạn, lúc báo trước nhắm mình, lúc báo trước nhắm bạn]
  const table: [GiantAction, Hand, Hand, Hand, Hand][] = [
    ['freeze', 'free', 'tap', 'free', 'free'], ['heat', 'hold', 'free', 'hold', 'free'], ['turn', 'free', 'free', 'free', 'free'],
    ['lunge', 'free', 'hold', 'free', 'hold'], ['dive', 'free', 'free', 'free', 'free'], ['heave', 'hold', 'hold', 'hold', 'hold'],
    ['tired', 'hold', 'hold', 'hold', 'hold'], ['roll', 'hold', 'hold', 'hold', 'hold'],
  ];
  it.each(table)('trùm %s', (action, mine, other, warnMine, warnOther) => {
    const dir = action === 'turn' ? -1 : 0;
    for (const [target, now, soon] of [[ME, mine, warnMine], [OTHER, other, warnOther]] as const) {
      expect(giantHands(state(action, target, { dir }), ME, 0.4, 'hold')).toEqual(h(now, dir));
      const warn = { action, k: 0.5 } as GiantState['warn'];
      expect(giantHands(state('roll', target, { dir, warn }), ME, 0.4, 'hold')).toEqual(h(soon, dir, true));
    }
  });
  it('một dây thì tự đập băng; ghìm đúng phía; nằm yên thì dây đỏ là thả', () => {
    expect(giantHands(state('freeze', ME, { lines: [{ id: ME, tension: 0.2, wear: 0 }] }), ME, 0.2, 'hold').hand).toBe('tap');
    expect(giantHands(state('turn', 0, { dir: 1 }), ME, 0.2, 'hold').side).toBe(1);
    expect(giantHands(state('roll', 0), ME, 0.8, 'hold').hand).toBe('free');
    expect(giantHands(state('roll', 0), ME, 0.6, 'free').hand).toBe('free');
  });
  it('thùng hàng', () => {
    expect(crateHands({ surge: false, warn: 0 })).toEqual(h('hold'));
    expect(crateHands({ surge: false, warn: 0.5 })).toEqual(h('free', 0, true));
    expect(crateHands({ surge: true, warn: 0 })).toEqual(h('free'));
  });
  it('kéo cùng', () => {
    const table: [FishAction, FishAction | null, number, Hands][] = [
      ['rest', null, 0.4, h('hold')], ['tired', null, 0.4, h('hold')], ['anchor', null, 0.4, h('hold')], ['rest', 'anchor', 0.4, h('hold')],
      ...(['pull', 'dive', 'puff', 'jump', 'thrash'] as const).flatMap((a): [FishAction, FishAction | null, number, Hands][] => [[a, null, 0.4, h('free')], ['rest', a, 0.4, h('free', 0, true)]]),
      ['rest', null, 0.8, h('free')], ['tired', 'pull', 0.8, h('free')],
    ];
    for (const [action, warn, tension, want] of table) expect(helpHands(action, warn, tension), `${action} ${warn} ${tension}`).toEqual(want);
  });
});

/** Cả nhóm chỉ làm đúng theo hai tấm nhắc, chậm 0,35 s, nhấp 5 nhịp mỗi giây. */
function follow(isle: IsleId, n: number, seed: number) {
  const g = createGiant({ x: 0, z: -40 }, mulberry32(seed), n, isle), dt = 1 / 30;
  const bots = Array.from({ length: n }, (_, i) => ({ id: i + 1, prev: 'hold' as Hand, q: [] as (Hands & { t: number })[], seen: null as Hands | null, taps: 0 }));
  const inputs = new Map<number, GiantInput>();
  for (const b of bots) g.join(b.id);
  for (let t = 0; t < 200; t += dt) {
    for (const b of bots) {
      const line = g.state.lines.find((l) => l.id === b.id);
      if (!line) { g.join(b.id); continue; }
      const now = giantHands(g.state, b.id, line.tension, b.prev); b.prev = now.hand;
      b.q.push({ ...now, t });
      while (b.q.length && b.q[0].t <= t - 0.35) b.seen = b.q.shift()!;
      const s = b.seen;
      if (s?.hand === 'tap') b.taps += 5 * dt;
      inputs.set(b.id, { reel: s?.hand === 'hold', lower: false, steer: s?.side ?? 0, taps: Math.floor(b.taps) });
    }
    for (const e of g.step(dt, inputs)) if (e.k === 'win' || e.k === 'gone') return e.k === 'win';
  }
  return false;
}

describe('làm theo lời nhắc là hạ được trùm', () => {
  const cases = (['bay', 'frost', 'ember', 'ruins'] as const).flatMap((isle) => [[isle, 2], [isle, 4]] as const);
  it.each(cases)('%s, %i người', (isle, n) => {
    let win = 0;
    for (let i = 0; i < 20; i++) if (follow(isle, n, 500 + i * 37)) win++;
    expect(win).toBeGreaterThanOrEqual(19);
  });
});
