import { describe, expect, it } from 'vitest';
import { CLASS_IDS, PUZZLE, SOULS } from '../shared/config.ts';
import { VEIL } from '../shared/tricks.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { PF } from '../shared/types.ts';
import type { ClassId, Puzzle } from '../shared/types.ts';
import { newMove, World } from '../shared/world.ts';
import { setupRun } from '../tools/run.ts';

const FLOOR = { veil: 2, realms: 1 } as const;
type Kind = keyof typeof FLOOR;
const team = (size: number, k: number): ClassId[] => Array.from({ length: size }, (_, i) => CLASS_IDS[(k + i) % 4]);

/** Vào thẳng phòng: coi các phòng trước đã xong, người đứng ở khoang đầu. */
function atRoom(kind: Kind, classes: ClassId[], seed: number) {
  while (!buildFloor(FLOOR[kind], seed, classes.length).rooms.some((x) => x.puzzle?.kind === kind)) seed += 1000;
  const t = setupRun(classes, seed, 1, kind), { g } = t;
  g.enterFloor(FLOOR[kind]);
  const r = g.floor.rooms.find((x) => x.puzzle?.kind === kind)!;
  for (const x of g.floor.rooms) if (x.id < r.id) g.done.add(x.id);
  const z = r.puzzle!;
  const e = z.kind === 'veil' ? -z.dir : z.kind === 'realms' ? Math.sign(g.obj(z.steps[1].grate).z - g.obj(z.steps[3].grate).z) : 1;
  t.bots.forEach((b, i) => { b.p.m = newMove({ x: (r.x0 + r.x1) / 2 - 1.5 + i, z: (r.z0 + r.z1) / 2 + e * (z.kind === 'veil' ? (r.z1 - r.z0) / 2 - 1.8 : 5) }); });
  const until = (sec: number, stop: () => boolean = () => false) => { for (let i = 0; i < sec * 60 && !g.done.has(r.id) && !stop() && g.running; i++) t.tick(); return g.done.has(r.id); };
  const part = () => g.parts.list.find((p) => p.constructor.name === (kind === 'veil' ? 'VeilPuzzle' : 'RealmsPuzzle')) as any;
  return { ...t, r, until, part };
}
type T = ReturnType<typeof atRoom>;
/** xong hay huỷ đều không để lại gì */
function clean({ g, r }: T) {
  for (const p of g.players()) {
    expect(p.realm, 'còn ở cõi kia').toBe(0);
    expect(p.fx & PF.VEIL).toBe(0);
    expect(p.seer).toBe(false);
    expect(p.mind.hold).toBe('');
  }
  expect([...g.foes.values()].filter((f) => !f.dead && f.room === r.id)).toEqual([]);
}

describe.each(['veil', 'realms'] as const)('%s', (kind) => {
  it.each([1, 2, 4])('bot %i người, 20 lượt không kẹt', (size) => {
    const failed: string[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const t = atRoom(kind, team(size, seed), seed);
      if (!t.until(PUZZLE.hint[0])) failed.push(`${seed}: hạt ${t.g.seed}, lửa ${t.g.souls}`);
      else clean(t);
    }
    expect(failed).toEqual([]);
  });
  it('3 người giải được', () => {
    const t = atRoom(kind, team(3, 1), 3);
    expect(t.until(PUZZLE.hint[0])).toBe(true);
    clean(t);
  });
  it('rớt mạng giữa chừng không kẹt', () => {
    for (const size of [2, 3, 4]) for (let gone = 0; gone < size; gone++) {
      const t = atRoom(kind, team(size, size), 5);
      t.until(3);
      t.bots[gone].p.awaySince = t.clock.now;
      expect(t.until(200), `${size} người, mất người ${gone}`).toBe(true);
    }
  });
  it('gục giữa chừng không kẹt', () => {
    for (const size of [2, 4]) for (let gone = 0; gone < size; gone++) {
      const t = atRoom(kind, team(size, size), 7);
      t.until(3);
      const p = t.bots[gone].p;
      p.invulnUntil = 0; t.g.hurtPlayer(p, 9999, { pure: true });
      expect(p.life).toBe('down');
      expect(t.until(200), `${size} người, gục người ${gone}`).toBe(true);
      clean(t);
    }
  });
  it('cả nhóm gục: đặt lại sạch rồi chơi lại được', () => {
    for (const size of [1, 4]) {
      const t = atRoom(kind, team(size, 2), 9), { g, r } = t;
      t.until(3);
      expect(g.active?.id).toBe(r.id);
      for (const p of g.players()) { p.invulnUntil = 0; g.hurtPlayer(p, 9999, { pure: true }); }
      t.until(4, () => g.souls < SOULS.start && !g.active);
      expect(g.souls).toBe(SOULS.start - 1);
      clean(t);
      const z = r.puzzle as Puzzle;
      if (z.kind === 'realms') {
        expect(z.steps.map((a) => g.obj(a.grate).st)).toEqual([1, 1, 1, 1]);
        expect(z.glass.map((id) => g.obj(id).st)).toEqual([2, 2]);
      } else if (z.kind === 'veil') expect(g.obj(z.cloth).st).toBe(0);
      expect(t.until(200)).toBe(true);
    }
  });
});

describe('vực tối', () => {
  it('bước vào vực thì mất máu và về mép; cởi khăn trên vực thì khăn về mép', () => {
    const t = atRoom('veil', ['warrior', 'mage'], 3), { g } = t, z = t.r.puzzle as Extract<Puzzle, { kind: 'veil' }>;
    t.tick();
    const [a] = t.bots, part = t.part(), cloth = g.obj(z.cloth);
    const bad = [...Array(z.nx * z.nz).keys()].find((i) => !part.safe.includes(i))!;
    a.p.m.x = z.x0 + ((bad % z.nx) + 0.5) * z.size; a.p.m.z = z.z0 + (Math.floor(bad / z.nx) + 0.5) * z.size;
    const hp = a.p.hp;
    part.tick();
    expect(a.p.hp).toBeLessThan(hp);
    expect(hp - a.p.hp).toBeLessThanOrEqual(VEIL.fallDmg);
    expect(a.p.m.z < z.z0 || a.p.m.z > z.z0 + z.nz * z.size).toBe(true);
    a.p.m = newMove(cloth);
    part.use(a.p, cloth);
    expect([cloth.st, cloth.v, a.p.fx & PF.VEIL, a.p.seer]).toEqual([1, a.p.id, PF.VEIL, true]);
    // bấm hai lần liền tay hay mạng trễ: lần sau bị bỏ qua
    part.use(a.p, cloth);
    expect(cloth.st).toBe(1);
    t.clock.now += 0.7;
    a.p.m = newMove({ x: z.x0 + 3, z: z.z0 + 3 });
    part.use(a.p, cloth);
    expect([cloth.st, a.p.fx & PF.VEIL, a.p.seer]).toEqual([0, 0, false]);
    expect(cloth.z < z.z0 || cloth.z > z.z0 + z.nz * z.size).toBe(true);
  });
  it('phòng không quá 8 quái', () => {
    const t = atRoom('veil', ['warrior'], 3);
    t.tick();
    let most = 0;
    for (let i = 0; i < 20; i++) { t.clock.now += VEIL.every; t.part().tick(); most = Math.max(most, t.g.foes.size); }
    expect(most).toBe(8);
  });
});

describe('hai cõi', () => {
  it('nửa nhóm làm tròn xuống sang cõi âm', () => {
    for (const size of [1, 2, 3, 4]) {
      const t = atRoom('realms', team(size, 1), 2);
      t.tick();
      expect(t.g.players().filter((p) => p.realm).length).toBe(Math.floor(size / 2));
      expect(t.events.filter((e) => e.k === 'cross').length).toBeLessThanOrEqual(Math.floor(size / 2));
    }
  });
  it('bot lỡ ôm bình dầu vào phòng thì bỏ ra rồi vẫn gạt được cần', () => {
    const t = atRoom('realms', ['heracles', 'medusa'], 1), [b] = t.bots, o = t.g.addObj({ kind: 'oil', x: b.p.m.x, z: b.p.m.z, r: 0, st: 1, v: b.p.id, room: t.r.id });
    b.p.carry = o.id;
    expect(t.until(PUZZLE.hint[0])).toBe(true);
  });
  it('chạm gương hai lần liền tay chỉ qua một lần', () => {
    const t = atRoom('realms', ['warrior'], 2), { g } = t, z = t.r.puzzle as Extract<Puzzle, { kind: 'realms' }>, [{ p }] = t.bots;
    t.tick();
    const glass = g.obj(z.glass[0]);
    t.part().use(p, glass); t.part().use(p, glass);
    expect(p.realm).toBe(g.realmOf(z.twin));
    t.clock.now += 0.7;
    t.part().use(p, g.obj(z.glass[1]));
    expect(p.realm).toBe(0);
  });
  it('song sắt đóng thì chặn, mở thì qua được', () => {
    const t = atRoom('realms', ['warrior'], 2), { g } = t, z = t.r.puzzle as Extract<Puzzle, { kind: 'realms' }>;
    const o = g.obj(z.steps[0].grate);
    expect(g.world.free(o.x, o.z, 0.4)).toBe(false);
    g.setObj(o, 0);
    expect(g.world.free(o.x, o.z, 0.4)).toBe(true);
    expect(new World(g.floor).free(o.x, o.z, 0.4)).toBe(false);
  });
});
