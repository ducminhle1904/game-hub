// GỐC của một vấn đề: lẽ gì trong đời từng người, từng nhà làm họ khổ. Đếm từ cảnh thật, không ai dán nhãn.
// Cách chữa chỉ gỡ được đúng gốc của nó (content/index.ts). Hội đồng không thấy bảng này: họ chỉ nghe dân kêu (learn.ts), và có khi nghe lầm.
import type { Household, Person, World } from '../core/types.ts';
import { metres, xy } from '../core/city.ts';
import { clamp } from '../core/hub.ts';
import { curve } from '../core/rand.ts';
import { adult, affOf, age, eraOf, hhOf, living, tagged } from '../core/world.ts';
import { BASE, PIECE } from './era.ts';
import { PROB } from '../content/index.ts';
import { lv } from './state.ts';

export const ROOTS: Record<string, string[]> = { 'few-births': ['lone', 'unwed', 'tight', 'broke', 'busy'], 'slow-roads': ['jam', 'far', 'round'], smoke: ['works', 'cars'], 'high-rent': ['scarce', 'hoard', 'thin'] };

// ---------- ít trẻ ----------
const FERT: [number, number][] = [[17, 0], [20, 1], [30, 1], [36, 0.6], [41, 0.2], [45, 0]];
/** từng lẽ đang giữ người này chưa có thêm con, mỗi lẽ một hệ số: 1 là không vướng */
export const holds = (w: World, p: Person): { unwed: number; tight: number; broke: number; busy: number; tense: number } => {
  const h = hhOf(w, p), pl = w.places[h.home], L = eraOf(w).law, A = h.who.map((i) => w.people[i]), crowd = h.who.length >= pl.cap || A.some((q) => q.id !== p.id && q.id !== p.spouse && adult(w, q) && !p.kids.includes(q.id)), granny = A.some((q) => age(w, q) >= L.retire && q.org < 0), both = p.org >= 0 && (p.spouse < 0 || w.people[p.spouse].org >= 0), gift = w.civ.gives.some((g) => g.when === 'birth') ? 0.35 : 0;
  return { unwed: p.spouse >= 0 ? 1 : 0.3, tight: pl.kind !== 'home' ? 0.35 : crowd ? 0.5 : 1, broke: h.money < 0 ? 0.45 + gift : h.burden > 0.45 ? 0.65 + gift : 1, busy: both && !granny ? 0.5 + 0.5 * (w.civ.n.care ?? 0) : 1, tense: p.stress > 55 ? 0.7 : 1 };
};
/** bỏ năm lẽ trên ra thì mỗi năm người này có bao nhiêu phần trăm có thai. Lõi gieo đúng số này (social.ts), sổ của thành phố ước từ đúng số này */
export const birthRate = (w: World, p: Person): number => {
  const m = p.spouse >= 0 ? p.spouse : p.lover; if (m < 0 || p.preg) return 0; const h = hhOf(w, p), kids = p.kids.filter((k) => living(w.people[k])).length, x = holds(w, p), cost = lv(w, 'childcost', -1, -1, h.id) * (0.7 + 0.3 * w.civ.n.costly);
  return BOOST * eraOf(w).fertility * curve(FERT, age(w, p)) * [1, 0.95, 0.5, 0.22, 0.1, 0.04][Math.min(kids, 5)] * (affOf(p, m) > 10 ? 1 : 0.35) * x.unwed * x.tight * x.broke * x.busy * x.tense * (lv(w, 'fert', -1, -1, h.id) / lv(w, 'fert')) * clamp(1 + (1 - cost) * (0.4 + 0.3 * kids), 0.3, 1.5);
};
/** giữ dân số như trước khi tách năm lẽ: đo ở check/goc-thu.ts */
const BOOST = 1.5;

// ---------- khói ----------
/** nhà này hít khói xưởng và khói xe bao nhiêu, 0..1 mỗi thứ. Xưởng: ở trong vòng 170 m. Xe: đếm xe qua trước cửa mấy hôm nay */
export const smokeOf = (w: World, home: number, ward: number): { works: number; cars: number } => {
  const pl = w.places[home], p = xy(w.map, pl.edge, pl.off); let works = 0;
  for (const id of tagged(w, 'make')) { const q = w.places[id]; if ((PIECE[q.kind]?.smoke ?? 0) < 0.6 || q.org < 0) continue; const s = xy(w.map, q.edge, q.off); if ((p.x - s.x) * (p.x - s.x) + (p.y - s.y) * (p.y - s.y) < 170 * 170) works = Math.max(works, clamp(lv(w, 'soot', ward, q.org), 0, 1.3)); }
  return { works, cars: clamp((w.map.cnt[pl.edge] / w.map.lanes[pl.edge] - 150) / 600, 0, 1) * clamp(lv(w, 'fume', ward), 0, 1.3) };
};

// ---------- đường ----------
/** đường đi so với đường chim bay: thiếu cầu, thiếu lối tắt thì phải vòng */
const bend = (w: World, p: Person): { way: number; air: number } => { const A = w.places[hhOf(w, p).home], B = w.places[w.orgs[p.org].at], a = xy(w.map, A.edge, A.off), b = xy(w.map, B.edge, B.off); return { way: metres(w.map, A, B), air: Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) }; };
/** lẽ nào nặng nhất trong đời người này, với vấn đề này. null: họ không vướng */
export const rootOf = (w: World, p: Person, prob: string): string | null => {
  const h = hhOf(w, p), c = w.civ;
  switch (prob) {
    case 'few-births': { if (!adult(w, p) || age(w, p) > 42) return null; if (p.spouse < 0 && p.lover < 0) return 'lone'; const x = holds(w, p); let b: string | null = null, s = 0.9; for (const k of ROOTS[prob].slice(1)) { const v = x[k as 'tight']; if (v < s) { s = v; b = k; } } return b; }
    case 'slow-roads': { if (p.org < 0 || p.comm < 0) return null; if (h.car >= 0 && (c.n.jam ?? 0) > 0.3) return 'jam'; if (p.comm < PROB[prob].ok * 1.1) return null; const B = bend(w, p); return B.way > 250 && B.way / Math.max(60, B.air) > 1.75 ? 'round' : h.car >= 0 && p.comm > ((1.4 * B.way) / (eraOf(w).ride.v / c.pace)) * BASE.walk ? 'jam' : 'far'; }
    case 'smoke': { const x = c.smoky[h.home] ?? 0, y = c.fumy[h.home] ?? 0; return Math.max(x, y) < 0.25 ? null : x >= y ? 'works' : 'cars'; }
    case 'high-rent': return !adult(w, p) || h.burden < PROB[prob].ok * 1.15 ? null : rentRoot(w, h);
    default: return null;
  }
};
const rentRoot = (w: World, h: Household): string => (h.inc < 0.62 * (w.civ.n.midinc ?? 30) ? 'thin' : (w.civ.n.vacant ?? 0.07) < 0.07 ? 'scarce' : 'hoard');
/** gốc nào đang chiếm bao nhiêu phần những người khổ vì chuyện này. Chỉ phép đo đọc */
export const roots = (w: World, prob: string): Record<string, number> => { const o: Record<string, number> = Object.fromEntries((ROOTS[prob] ?? []).map((k) => [k, 0])); let n = 0; for (const i of w.alive) { const r = rootOf(w, w.people[i], prob); if (r) { o[r]++; n++; } } for (const k in o) o[k] = Math.round((100 * o[k]) / Math.max(1, n)) / 100; return o; };
