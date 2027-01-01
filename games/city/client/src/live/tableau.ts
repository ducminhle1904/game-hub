// Cảnh đang có thật: nhóm người đang cùng làm một việc ở một chỗ, đọc thẳng từ những người đang được vẽ. Câu tả chỉ nói điều nhìn thấy được, có số người đúng như trên hình.
// Máy quay tự đi dùng các cảnh này khi không có chuyện nào đang diễn ra hay vừa xong.
import { ACTS as DOES } from '../../../sim/core/feed.ts';
import { INSIDE, PLACED } from '../sim.ts';
import type { Live } from './folk.ts';
import type { PlaceInfo } from './types.ts';

export interface Tableau { /** nơi và việc: cùng khoá là cùng cảnh */ key: string; kind: string; text: string; x: number; z: number; /** nhà và tầng, -1: ngoài trời */ b: number; floor: number; who: number[]; /** người xa nhất cách giữa nhóm mấy mét */ span: number; score: number }
/** chỗ của một người lúc này: trong thế giới, và tầng mấy nếu ở trong nhà */ export type Stand = { x: number; z: number; floor: number } | null;

const SPREAD = 9, /** việc nào thì từ mấy người mới thành cảnh, đáng xem bao nhiêu */ RULE: Record<string, { min: number; score: number; each: number; kind: string }> = {
  feast: { min: 4, score: 62, each: 0.5, kind: 'hội' }, strike: { min: 4, score: 62, each: 0.5, kind: 'đình công' }, pray: { min: 4, score: 36, each: 0.6, kind: 'lễ' }, drink: { min: 3, score: 32, each: 0.9, kind: 'uống' }, eat: { min: 3, score: 30, each: 1, kind: 'ăn' },
  stroll: { min: 4, score: 30, each: 0.3, kind: 'công viên' }, study: { min: 5, score: 28, each: 0.4, kind: 'học' }, shop: { min: 3, score: 27, each: 0.8, kind: 'mua' }, date: { min: 2, score: 34, each: 0, kind: 'hẹn' }, work: { min: 2, score: 18, each: 0.4, kind: 'làm' }, /** chỉ nhà dân: khuya không còn gì khác thì ngó một nhà đang ngủ */ sleep: { min: 2, score: 15, each: 0.5, kind: 'ngủ' },
};
export const meal = (h: number): string => (h < 4 ? 'ăn khuya' : h < 10.5 ? 'ăn sáng' : h < 14.5 ? 'ăn trưa' : h < 16.5 ? 'ăn' : h < 21.5 ? 'ăn tối' : 'ăn khuya');
function tell(does: string, n: number, kids: number, P: PlaceInfo, h: number): string {
  const at = P.name; switch (does) {
    case 'feast': return `${n} người đang vui hội ở ${at}.`; case 'strike': return `${n} người đang đình công ở ${at}.`; case 'pray': return `${n} người đang dự lễ ở ${at}.`; case 'drink': return `${n} người đang uống ở ${at}.`;
    case 'eat': return P.kind === 'home' ? `${n} người nhà đang ${meal(h)} ở ${at}.` : `${n} người đang ${meal(h)} ở ${at}.`; case 'study': return `${n} học trò đang ngồi học ở ${at}.`; case 'shop': return `${n} người đang mua đồ ở ${at}.`;
    case 'date': { const k = n >> 1; /* hẹn hò đi theo đôi; người lẻ là người đang chờ */ return `${['', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm'][k] ?? k} đôi đang hẹn hò ở ${at}.`; } case 'work': return `${n} người đang làm việc ở ${at}.`; case 'sleep': return `${n} người nhà đang ngủ ở ${at}.`;
    default: return kids >= 3 ? `${n} người đang dạo chơi ở ${at}, có ${kids} đứa trẻ.` : `${n} người đang dạo chơi ở ${at}.`;
  }
}
/** Mọi cảnh lúc này. `stand`: người này đang ở đâu, null là đang đi hay không thấy được. Mỗi nơi, mỗi tầng, mỗi việc một cảnh, tính quanh chỗ đông nhất */
export function tableaux(folk: readonly Live[], places: readonly PlaceInfo[], stand: (p: Live) => Stand, hour: number, /** chỉ xét cảnh này, quanh chỗ máy quay đang nhìn */ only?: string, at?: { x: number; z: number }): Tableau[] {
  const G = new Map<string, { p: Live; s: NonNullable<Stand> }[]>(), out: Tableau[] = [];
  for (const p of folk) { if (p.who < 0 || p.place < 0 || p.does < 0 || (p.state !== INSIDE && p.state !== PLACED)) continue; const d = DOES[p.does]; if (!RULE[d] || (only && !only.startsWith(`${p.place}|${d}|`))) continue; const s = stand(p); if (!s) continue; const k = `${p.place}|${d}|${s.floor}`, l = G.get(k); if (l) l.push({ p, s }); else G.set(k, [{ p, s }]); }
  for (const [key, all] of G) {
    if (only && key !== only) continue; const does = key.split('|')[1], /* đôi hẹn hò phải ngồi cạnh nhau thì nhìn mới ra một đôi */ l = does === 'date' ? all.filter((a) => all.some((b) => b !== a && Math.hypot(b.s.x - a.s.x, b.s.z - a.s.z) < 1.9)) : all, R = RULE[does], P = l.length ? places[l[0].p.place] : null; if (!P || l.length < R.min || (does === 'sleep' && (P.kind !== 'home' || (hour > 6.5 && hour < 21.5)))) continue;
    // chỗ đông nhất: người có nhiều người khác đứng trong tầm nhất
    let best = l, top = 0; if (at) best = l.filter((b) => Math.hypot(b.s.x - at.x, b.s.z - at.z) < SPREAD); else for (const a of l.length > 60 ? l.filter((_, i) => i % 4 === 0) : l) { const near = l.filter((b) => Math.hypot(b.s.x - a.s.x, b.s.z - a.s.z) < SPREAD); if (near.length > top) { top = near.length; best = near; } }
    const n = best.length; if (n < R.min) continue; let x = 0, z = 0; for (const q of best) { x += q.s.x / n; z += q.s.z / n; }
    out.push({ key, kind: R.kind, text: tell(does, n, best.filter((q) => q.p.age < 13).length, P, hour), x, z, b: best[0].p.state === INSIDE ? best[0].p.inside : -1, floor: best[0].s.floor, who: best.map((q) => q.p.who), span: Math.max(...best.map((q) => Math.hypot(q.s.x - x, q.s.z - z))), score: R.score + Math.min(16, n * R.each) + (does === 'eat' && P.kind === 'home' ? 6 : 0) });
  }
  return out;
}

// ── chuyện vừa xong: có nhìn ra được trên hình không ──
export const PAIR = new Set(['propose', 'together', 'makeup', 'date', 'wed', 'met', 'friend', 'forgive', 'repay', 'quarrel', 'foe', 'split', 'refuse', 'divorce', 'exposed', 'tra-no', 'do-dau', 'doan-tu', 'bat-tay', 'adopt', 'born']), CROWD = new Set(['feast', 'party', 'gather', 'com-ca-ngo', 'le-nha-ben', 'hop-mat-ho', 'strike', 'tiec-bat-ngo', 'tiec-nghi-huu']);
const DOING: Record<string, string[]> = { hire: ['work'], promo: ['work'], raise: ['work'], 'thanh-tho-gioi': ['work'], 'thuong-mua': ['work'], open: ['work'], grad: ['study'], teach: ['study', 'work'], 'hoc-gioi': ['study'], 'hoc-bong': ['study'], 'lop-toi': ['study'], ill: ['patient'], admit: ['patient'], heal: ['patient', 'work'], jailed: ['jail'], arrest: ['jail'], drink: ['drink'], hooked: ['drink'] };
/** Chuyện đã xong này còn khớp với hình không: những người chính phải còn ở đúng nơi xảy ra, và đang ở cạnh nhau hay đang làm đúng việc câu kể nói. Loại chuyện mà hình không diễn được thì luôn là không. */
export function shows(n: { kind: string; at: number; who: readonly number[] }, of: (id: number) => Live | null, count: (place: number) => number): boolean {
  if (n.at < 0) return false; const main = n.who.slice(0, 2).map(of), here = (p: Live | null | undefined): boolean => !!p && p.place === n.at && (p.state === INSIDE || p.state === PLACED) && p.tail < 0;
  if (PAIR.has(n.kind)) return main.length > 1 && main.every(here); if (CROWD.has(n.kind)) return here(main[0]) && count(n.at) >= 4 && /* vừa rủ nhau mà chưa ai ngừng tay thì chưa có gì để xem */ (n.kind !== 'strike' || DOES[main[0]!.does] === 'strike'); const D = DOING[n.kind]; return !!D && here(main[0]) && D.includes(DOES[main[0]!.does]);
}
