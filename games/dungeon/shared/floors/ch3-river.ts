// Chương 3, tầng 2, Sông Bạch Hạc: ba chặng bè (câu đố ba ngã, khúc lặng, khúc xiết), giữa các chặng là đất liền. Luật bè ở server/raft.ts.
import { CARGO } from '../raft.ts';
import { mid, spawnAt } from './rooms.ts';
import type { Plan } from './rooms.ts';
import type { Kit, Room } from './kit.ts';

export function river(k: Kit): Plan {
  const start = k.room('start', 'Bến Bè', -2, 0, 3, 3);
  const fork = k.room('puzzle', 'Ngã Ba Hạc', -3, -6, 5, 4, 0, { puzzle: 'fork' });
  const calm = k.room('fight', 'Khúc Lặng', -3, -12, 5, 4);
  const camp = k.room('camp', 'Bãi Cát', -3, -17, 4, 3);
  const rapid = k.room('fight', 'Khúc Xiết', -3, -23, 5, 4);
  const exit = k.room('exit', 'Bến Làng', -3, -28, 4, 3);
  for (const r of [fork, calm, rapid]) deck(k, r);
  // lối mòn thẳng: đầu nào chạm bè thì có cửa
  const trail = (z: number, doors: [boolean, boolean]) => k.trail([0, -1, -2, -3].map((d) => [-1, z + d] as const), doors);
  trail(0, [false, true]); trail(-6, [true, true]); trail(-12, [true, false]); trail(-17, [false, true]); trail(-23, [true, false]);
  fork.puzzle = { kind: 'fork' };
  calm.waves = [{ minion: 4, frog: 1 }, { guard: 1, shooter: 2 }, { caster: 1, minion: 3 }, { guard: 2, frog: 1, minion: 1 }];
  rapid.waves = [{ minion: 4, shooter: 1 }, { guard: 2, poler: 1 }, { brute: 1, caster: 1 }, { frog: 1, shooter: 2, minion: 2 }, { brute: 1, guard: 1, minion: 2 }];
  // tới mốc sông mà quân số còn dưới nửa thì đợt sau nhảy lên
  calm.early = rapid.early = [0.6, 0.85];
  camp.gift = exit.gift = true;
  return { name: 'Sông Bạch Hạc', spawn: spawnAt(start), themes: [], shell: 'forest', raft: { rooms: [fork.id, calm.id, rapid.id], slow: calm.id } };
}
/** Mặt bè: hai đống hàng che đạn (client vẽ ở stage-raft.ts), còn lại để trống. */
function deck(k: Kit, r: Room): void {
  const c = mid(r);
  r.own = r.deck = true;
  for (const [x, z] of CARGO) k.solids.push({ x: c.x + x, z: c.z + z, hx: 0.75, hz: 0.75, r: 0 });
  if (r.kind === 'fight') r.spots = [-1, 1].flatMap((x) => [-4, 0, 4].map((z) => ({ x: c.x + x * 6, z: c.z + z })));
}
