import type { Catch, Env, IsleId, Quest, SaveData, SpeciesId } from '../contracts.ts';
import { BAITS, RODS, SPECIES } from './data.ts';
import { ISLES } from './island.ts';

const RANK = { bamboo: 2, willow: 3, carbon: 4, captain: 5, abyss: 5 } as const;
const KINDS = ['catch', 'catch', 'catch', 'size', 'weight', 'night', 'rain', 'value'] as const;

function make(save: SaveData, rng: () => number): Quest {
  const pickOf = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)];
  const top = Math.max(...save.rods.map((r) => RANK[r] ?? 2)), baits = (Object.keys(BAITS) as (keyof typeof BAITS)[]).filter((b) => b === 'worm' || save.baits[b] > 0);
  const pool = Object.values(SPECIES).filter((s) => !s.legend && s.rarity <= top && RODS[save.rod] && s.isles.some((i) => save.charts.includes(i)) && baits.some((b) => s.taste[b] >= 0.3));
  let kind: Quest['kind'] = pickOf(KINDS);
  const q: Quest = { kind, species: null, isle: null, min: 0, goal: 1, have: 0, reward: 0 };
  const sp = pickOf(pool), isle = pickOf(sp.isles.filter((i) => save.charts.includes(i)));
  let unit = sp.price;
  if (kind === 'night' || kind === 'rain') {
    q.goal = 1 + Math.floor(rng() * 2);
    q.isle = rng() < 0.5 ? isle : null;
    unit = 40;
  } else if (kind === 'catch') {
    q.species = sp.id;
    q.goal = sp.rarity >= 4 ? 1 : 1 + Math.floor(rng() * (sp.rarity >= 3 ? 2 : 4));
    q.isle = rng() < 0.3 ? isle : null;
  } else {
    // Ngưỡng lấy từ một loài làm được: cỡ khoảng giữa
    const cm = Math.round(sp.cm[0] + (sp.cm[1] - sp.cm[0]) * 0.35), kg = sp.kgMax * (cm / sp.cm[1]) ** 3;
    q.isle = isle;
    q.min = kind === 'size' ? cm : kind === 'weight' ? Math.max(0.1, Math.floor(kg * 10) / 10) : Math.round(sp.price * 0.9);
  }
  q.reward = Math.round((8 + unit * q.goal * 0.5) / 5) * 5;
  return q;
}

/** Việc mới không trùng kiểu + loài với việc đang có. */
function fresh(save: SaveData, rng: () => number, skip = -1): Quest {
  let q = make(save, rng);
  for (let n = 0; n < 12 && save.quests.some((o, i) => i !== skip && o.kind === q.kind && o.species === q.species); n++) q = make(save, rng);
  return q;
}

export function refillQuests(save: SaveData, rng: () => number = Math.random): void {
  while (save.quests.length < 3) save.quests.push(fresh(save, rng));
}

const matches = (q: Quest, c: Catch, env: Env, isle: IsleId): boolean =>
  (!q.species || q.species === c.species) && (!q.isle || q.isle === isle) &&
  (q.kind !== 'size' || c.cm >= q.min) && (q.kind !== 'weight' || c.kg >= q.min) && (q.kind !== 'value' || c.value >= q.min) &&
  (q.kind !== 'night' || env.night > 0.5) && (q.kind !== 'rain' || env.weather === 'rain' || env.weather === 'storm');

/** Trả index những việc vừa hoàn thành nhờ con cá này. */
export function onCatchQuests(save: SaveData, c: Catch, env: Env, isle: IsleId): number[] {
  const done: number[] = [];
  save.quests.forEach((q, i) => {
    if (q.have >= q.goal || SPECIES[c.species].legend || !matches(q, c, env, isle)) return;
    if (++q.have >= q.goal) done.push(i);
  });
  return done;
}

/** Trả thưởng việc đã xong và thay việc mới; trả số xu nhận được. */
export function claimQuest(save: SaveData, i: number, rng: () => number = Math.random): number {
  const q = save.quests[i];
  if (!q || q.have < q.goal) return 0;
  save.coins += q.reward;
  save.questsDone++;
  save.quests[i] = fresh(save, rng, i);
  return q.reward;
}

export function questText(q: Quest): string {
  const name = (id: SpeciesId) => SPECIES[id].name.toLocaleLowerCase('vi');
  const what = q.species ? name(q.species) : 'cá';
  const n = `Bắt ${q.goal} `;
  const tail =
    q.kind === 'size' ? ` trên ${q.min} cm` : q.kind === 'weight' ? ` nặng từ ${String(q.min).replace('.', ',')} kg` : q.kind === 'value' ? ` đáng giá từ ${q.min} xu` :
    q.kind === 'night' ? ' về đêm' : q.kind === 'rain' ? ' khi trời mưa' : '';
  return `${n}${what}${tail}${q.isle ? ` ở ${ISLES[q.isle].name}` : ''}`;
}
