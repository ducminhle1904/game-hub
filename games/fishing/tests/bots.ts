import type { FightInput, RodId, SpeciesId, FishAgent, FishAction, Fight } from '../src/contracts.ts';
import { RODS, SPECIES } from '../src/sim/data.ts';
import { createFight } from '../src/sim/fight.ts';
import { kgOf } from '../src/sim/economy.ts';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export type BotKind = 'naive' | 'casual' | 'skilled';
interface Seen { t: number; tension: number; action: FishAction; warn: FishAction | null; pull: number }

/** Bot nhìn trạng thái trễ `delay` giây. */
export function makeBot(kind: BotKind, rng: () => number) {
  const delay = kind === 'skilled' ? 0.2 : 0.35, q: Seen[] = [];
  let t = 0, seen: Seen | null = null, lastPull = 0, correct = true, easing = false, beat = 0, press = 0.4;
  return (f: Fight, dt: number): FightInput => {
    if (kind === 'naive') return { reel: true, steer: 0, lower: false };
    t += dt;
    q.push({ t, tension: f.tension, action: f.action, warn: f.warn?.action ?? null, pull: f.pull });
    while (q.length && q[0].t <= t - delay) seen = q.shift()!;
    if (!seen) return { reel: true, steer: 0, lower: false };
    const side = Math.sign(seen.pull);
    if (side !== lastPull) { lastPull = side; correct = kind === 'skilled' || rng() < 0.6; }
    const a = kind === 'skilled' ? seen.warn ?? seen.action : seen.action;
    if (seen.tension > 0.75) easing = true;
    else if (seen.tension < (kind === 'skilled' ? 0.6 : 0.55)) easing = false;
    const holdOff = a === 'puff' || a === 'dive' || (kind === 'skilled' ? a === 'jump' || (a === 'pull' && seen.tension > 0.55) : false);
    // Bám đáy: nhấp cuốn từng nhịp. Lắc đầu: bật tắt guồng quanh giữa dải an toàn
    // Bot thường hay lỡ tay giữ guồng quá lâu
    if (a === 'anchor') {
      if ((beat += dt) >= press + 0.3) { beat = 0; press = kind === 'skilled' ? 0.4 : 0.25 + rng() * 0.75; }
      return { reel: beat < press, steer: 0, lower: false };
    }
    beat = 0;
    if (a === 'thrash') return { reel: seen.tension < 0.45, steer: 0, lower: false };
    // Bot giỏi để ý thanh dây chùng: cuốn bù trước khi sổng
    if (kind === 'skilled' && f.slack > 0.5 && seen.tension < 0.5) return { reel: true, steer: correct ? -side : side, lower: a === 'jump' };
    return { reel: !easing && !holdOff, steer: correct ? -side : side, lower: a === 'jump' };
  };
}

export function runFight(species: SpeciesId, rodId: RodId, kind: BotKind, seed: number, dt = 1 / 60) {
  const rng = mulberry32(seed), sp = SPECIES[species];
  const cm = sp.cm[0] + (sp.cm[1] - sp.cm[0]) * rng() ** 1.6;
  // Đứng cuối cầu, cá ở ngoài khơi 12 m
  const fish: FishAgent = { id: 1, species, cm, kg: kgOf(species, cm), x: 0, z: -40, y: -1, heading: 0, speed: 0, state: 'hooked', by: 1 };
  const fight = createFight(fish, { x: 0, z: -28 }, RODS[rodId], rng);
  const bot = makeBot(kind, mulberry32(seed + 7));
  let t = 0;
  while (!fight.result && t < 240) { fight.step(dt, bot(fight, dt)); t += dt; }
  return { result: fight.result, time: t };
}

export function stats(species: SpeciesId, rod: RodId, kind: BotKind, n = 200, dt = 1 / 60) {
  let win = 0, snap = 0, esc = 0;
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const r = runFight(species, rod, kind, 1000 + i * 31, dt);
    if (r.result === 'landed') { win++; times.push(r.time); } else if (r.result === 'snapped') snap++; else esc++;
  }
  times.sort((a, b) => a - b);
  return { win: win / n, snap: snap / n, esc: esc / n, median: times[times.length >> 1] ?? 0 };
}
