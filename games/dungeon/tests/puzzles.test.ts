import { describe, expect, it } from 'vitest';
import { CLASS_IDS, PUZZLE } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import type { ClassId, PuzzleKind } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { setupRun } from '../tools/run.ts';

const FLOOR: Partial<Record<PuzzleKind, number>> = { plates: 1, seer: 2, mirrors: 2 };
const team = (size: number, k: number): ClassId[] => Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i) % 4]);

/** Vào thẳng phòng câu đố: coi các phòng trước đã xong. */
export function atPuzzle(kind: PuzzleKind, classes: ClassId[], seed: number) {
  // nửa số hạt ra câu đố thay thế: dò tới hạt có đúng loại cần
  while (!buildFloor(FLOOR[kind]!, seed, classes.length).rooms.some((x) => x.puzzle?.kind === kind)) seed += 1000;
  const t = setupRun(classes, seed), { g } = t;
  g.enterFloor(FLOOR[kind]!);
  const r = g.floor.rooms.find((x) => x.puzzle?.kind === kind)!;
  for (const x of g.floor.rooms) if (x.id < r.id) g.done.add(x.id);
  const z = r.puzzle!;
  const az = z.kind === 'seer' ? (z.dir === 1 ? r.z0 + 1.8 : r.z1 - 1.8) : (r.z0 + r.z1) / 2;
  t.bots.forEach((b, i) => { b.p.m = newMove({ x: (r.x0 + r.x1) / 2 - 1.5 + i, z: az }); });
  const until = (sec: number) => { for (let i = 0; i < sec * 60 && !g.done.has(r.id); i++) t.tick(); return g.done.has(r.id); };
  return { ...t, r, until };
}

describe.each(['plates', 'mirrors', 'seer'] as const)('%s giải được', (kind) => {
  it.each([1, 2, 3, 4])('%i người, 20 seed', (size) => {
    const failed: number[] = [];
    for (let seed = 1; seed <= 20; seed++) if (!atPuzzle(kind, team(size, seed), seed).until(PUZZLE.hint[0] - 5)) failed.push(seed);
    expect(failed).toEqual([]);
  });
  it('một người rớt mạng giữa chừng không làm kẹt', () => {
    for (const size of [2, 3, 4]) for (let gone = 0; gone < size; gone++) {
      const t = atPuzzle(kind, team(size, size), 5);
      t.until(1.5);
      t.bots[gone].p.awaySince = t.clock.now;
      expect(t.until(120), `${size} người, mất người ${gone}`).toBe(true);
    }
  });
});

describe('nhìn hộ', () => {
  it('ô sai thì chông bật, lùi lại; dũng sĩ giơ khiên không mất máu; gợi ý lần hai cho cả nhóm thấy', () => {
    for (const blocking of [false, true]) {
      const t = atPuzzle('seer', ['warrior', 'mage'], 3), [w] = t.bots, z = t.r.puzzle as any;
      t.tick();
      const puzzles = t.g.parts.list[2] as any;
      const bad = [...Array(z.nx * z.nz).keys()].find((i) => !puzzles.safe.includes(i))!;
      const at = { x: z.x0 + ((bad % z.nx) + 0.5) * z.size, z: z.z0 + (Math.floor(bad / z.nx) + 0.5) * z.size };
      const before = { ...w.p.m };
      w.p.m.x = at.x; w.p.m.z = at.z; w.p.blocking = blocking;
      puzzles.tick();
      expect(Math.hypot(w.p.m.x - before.x, w.p.m.z - before.z)).toBeLessThan(0.5);
      expect(w.p.hp < w.p.mhp).toBe(!blocking);
    }
    const t = atPuzzle('seer', ['warrior', 'mage'], 3);
    t.tick();
    t.clock.now += PUZZLE.hint[0]; t.tick();
    t.clock.now += PUZZLE.hint[1]; t.tick();
    expect(t.events.filter((e) => e.k === 'room' && e.what === 'hint').map((e: any) => e.n)).toEqual([1, 2]);
    expect(t.bots.map((b) => b.p.seer)).toEqual([true, true]);
  });
  it('trị liệu soi ô quanh mình cho cả nhóm', () => {
    const t = atPuzzle('seer', ['warrior', 'healer'], 3), [w, h] = t.bots, z = t.r.puzzle as any;
    t.tick();
    h.p.m = newMove({ x: z.x0 + 5, z: z.dir === 1 ? z.z0 - 0.6 : z.z0 + z.nz * z.size + 0.6 });
    (t.g.parts.list[2] as any).tick();
    expect(w.p.seer).toBe(true);
  });
});
