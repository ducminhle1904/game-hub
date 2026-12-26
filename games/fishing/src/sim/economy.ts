import type { BaitId, Catch, FishAgent, IsleId, Quality, Quest, RodId, SaveData, SpeciesId, Weather } from '../contracts.ts';
import { BAITS, RODS, SPECIES } from './data.ts';
import { ISLE_IDS } from './island.ts';

export const BUCKET_MAX = 12;
export const BOAT_PRICE = 170;
export const CHART_PRICE: Record<IsleId, number> = { bay: 0, frost: 130, ember: 420, ruins: 800 };
const KINDS: Quest['kind'][] = ['catch', 'size', 'weight', 'night', 'rain', 'value'];
const WEATHERS: Weather[] = ['clear', 'cloudy', 'rain', 'storm', 'fog'];

/** `touch`: máy cảm ứng bắt đầu ở đồ hoạ Vừa, máy tính ở Cao; cả hai tự đổi theo máy. */
export const newSave = (touch = false): SaveData => ({
  v: 3, tutored: false, ended: false, isle: 'bay', boat: false, charts: ['bay'], quests: [], questsDone: 0, giants: 0, crew: 0, hour: 17, day: 0, weather: 'clear',
  coins: 0, rod: 'bamboo', rods: ['bamboo'], bait: 'worm', baits: { worm: 0, shrimp: 0, lure: 0, spinner: 0, glow: 0 },
  bucket: [], log: {}, taught: [], settings: { sound: 0.8, music: 0.6, sens: 1, quality: touch ? 'medium' : 'high', auto: true, shake: true },
});

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown, d: number, lo = 0, hi = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const has = <T extends string>(rec: Record<T, unknown>, k: unknown): k is T => typeof k === 'string' && Object.hasOwn(rec, k);

export function loadSave(raw: string | null): SaveData {
  const s = newSave();
  let o: Record<string, unknown>;
  try { o = obj(JSON.parse(raw ?? 'null')); } catch { return s; }
  s.coins = Math.floor(num(o.coins, 0));
  for (const r of arr(o.rods)) if (has(RODS, r) && !s.rods.includes(r)) s.rods.push(r);
  if (has(RODS, o.rod) && s.rods.includes(o.rod)) s.rod = o.rod;
  const baits = obj(o.baits);
  for (const id of Object.keys(BAITS) as BaitId[]) if (id !== 'worm') s.baits[id] = Math.floor(num(baits[id], 0, 0, 999));
  // Save v1 không có các trường dưới đây: giữ mặc định
  s.boat = o.boat === true;
  for (const id of arr(o.charts)) if (ISLE_IDS.includes(id as IsleId) && !s.charts.includes(id as IsleId)) s.charts.push(id as IsleId);
  if (s.charts.includes(o.isle as IsleId)) s.isle = o.isle as IsleId;
  s.questsDone = Math.floor(num(o.questsDone, 0));
  s.giants = Math.floor(num(o.giants, 0));
  s.crew = Math.floor(num(o.crew, 0));
  s.hour = num(o.hour, s.hour, 0, 24) % 24;
  s.day = Math.floor(num(o.day, 0));
  if (WEATHERS.includes(o.weather as Weather)) s.weather = o.weather as Weather;
  for (const item of arr(o.quests)) {
    const q = obj(item);
    if (!KINDS.includes(q.kind as Quest['kind']) || (q.species !== null && !has(SPECIES, q.species)) || s.quests.length >= 3) continue;
    const goal = Math.floor(num(q.goal, 1, 1, 4));
    s.quests.push({
      kind: q.kind as Quest['kind'], species: q.species as SpeciesId | null, isle: ISLE_IDS.includes(q.isle as IsleId) ? (q.isle as IsleId) : null,
      min: num(q.min, 0), goal, have: Math.floor(num(q.have, 0, 0, goal)), reward: Math.floor(num(q.reward, 0, 0, 5000)),
    });
  }
  if (has(BAITS, o.bait) && (o.bait === 'worm' || s.baits[o.bait] > 0)) s.bait = o.bait;
  for (const item of arr(o.bucket)) {
    const c = obj(item);
    if (!has(SPECIES, c.species) || s.bucket.length >= BUCKET_MAX) continue;
    const sp = SPECIES[c.species], cm = num(c.cm, sp.cm[0], sp.cm[0], sp.cm[1]);
    s.bucket.push({ species: c.species, cm, kg: num(c.kg, kgOf(c.species, cm)), value: valueOf(c.species, cm) });
  }
  for (const [k, v] of Object.entries(obj(o.log))) {
    if (!has(SPECIES, k)) continue;
    const n = Math.floor(num(obj(v).n, 0));
    if (n > 0) s.log[k] = { n, bestCm: num(obj(v).bestCm, 0, 0, SPECIES[k].cm[1]) };
  }
  s.taught = arr(o.taught).filter((t): t is string => typeof t === 'string');
  const st = obj(o.settings), d = s.settings;
  d.sound = num(st.sound, d.sound, 0, 1);
  d.music = num(st.music, d.music, 0, 1);
  d.sens = num(st.sens, d.sens, 0.1, 3);
  if (st.quality === 'low' || st.quality === 'medium' || st.quality === 'high') d.quality = st.quality as Quality;
  // Save cũ: người đã tự hạ chất lượng thì không tự đổi nữa; người đã chơi thì khỏi hướng dẫn
  d.auto = typeof st.auto === 'boolean' ? st.auto : d.quality === 'high';
  d.shake = st.shake !== false;
  s.tutored = o.tutored === true || Object.keys(s.log).length > 0 || s.taught.length > 0;
  s.ended = o.ended === true;
  return s;
}

/** Save nằm theo origin: ai chơi ở địa chỉ cũ mang tiến độ sang bằng `#save=<JSON đã mã hoá>`. Đã có save ở đây thì giữ, dữ liệu hỏng thì bỏ. */
export function importSave(hash: string, stored: string | null): { write: string | null; clear: boolean } {
  if (!hash.startsWith('#save=')) return { write: null, clear: false };
  if (stored !== null) return { write: null, clear: true };
  try {
    const raw = decodeURIComponent(hash.slice(6));
    // loadSave nhận mọi thứ và trả save mới: phải tự loại rác, không thì save trắng chiếm chỗ lần chuyển sau
    return { write: typeof obj(JSON.parse(raw)).coins === 'number' ? JSON.stringify(loadSave(raw)) : null, clear: true };
  } catch { return { write: null, clear: true }; }
}

export const kgOf = (species: SpeciesId, cm: number): number => SPECIES[species].kgMax * (cm / SPECIES[species].cm[1]) ** 3;
export function valueOf(species: SpeciesId, cm: number): number {
  const sp = SPECIES[species];
  return Math.max(1, Math.round(sp.price * (cm / ((sp.cm[0] + sp.cm[1]) / 2)) ** 1.5));
}
export const makeCatch = (f: FishAgent): Catch => ({ species: f.species, cm: f.cm, kg: f.kg, value: valueOf(f.species, f.cm) });

/** Xô đầy thì chỉ ghi sổ, không thêm vào xô. */
export function addCatch(save: SaveData, c: Catch): { isNew: boolean; isRecord: boolean } {
  const e = save.log[c.species], isNew = !e, isRecord = !!e && c.cm > e.bestCm;
  save.log[c.species] = { n: (e?.n ?? 0) + 1, bestCm: Math.max(e?.bestCm ?? 0, c.cm) };
  if (save.bucket.length < BUCKET_MAX) save.bucket.push(c);
  return { isNew, isRecord };
}
export function sell(save: SaveData, index: number | 'all'): number {
  const sold = index === 'all' ? save.bucket.splice(0) : Number.isInteger(index) && index >= 0 ? save.bucket.splice(index, 1) : [];
  const total = sold.reduce((s, c) => s + c.value, 0);
  save.coins += total;
  return total;
}
export function buyRod(save: SaveData, id: RodId): boolean {
  if (save.rods.includes(id) || save.coins < RODS[id].price) return false;
  save.coins -= RODS[id].price;
  save.rods.push(id);
  save.rod = id;
  return true;
}
export function useRod(save: SaveData, id: RodId): boolean {
  if (!save.rods.includes(id)) return false;
  save.rod = id;
  return true;
}
export function buyBait(save: SaveData, id: BaitId, n = 1): boolean {
  const cost = BAITS[id].price * n;
  if (!BAITS[id].price || !Number.isInteger(n) || n <= 0 || save.coins < cost) return false;
  save.coins -= cost;
  save.baits[id] += n;
  return true;
}
export function useBait(save: SaveData, id: BaitId): boolean {
  if (id !== 'worm' && save.baits[id] <= 0) return false;
  save.bait = id;
  return true;
}
export function buyBoat(save: SaveData): boolean {
  if (save.boat || save.coins < BOAT_PRICE) return false;
  save.coins -= BOAT_PRICE;
  save.boat = true;
  return true;
}
/** Hải đồ chỉ dùng được khi đã có thuyền. */
export function buyChart(save: SaveData, id: IsleId): boolean {
  if (!save.boat || save.charts.includes(id) || save.coins < CHART_PRICE[id]) return false;
  save.coins -= CHART_PRICE[id];
  save.charts.push(id);
  return true;
}
/** Tiêu một mồi đang dùng; hết thì quay về giun. */
export function spendBait(save: SaveData): boolean {
  const id = save.bait;
  if (id === 'worm') return true;
  const ok = save.baits[id] > 0;
  if (ok) save.baits[id]--;
  if (save.baits[id] <= 0) save.bait = 'worm';
  return ok;
}
