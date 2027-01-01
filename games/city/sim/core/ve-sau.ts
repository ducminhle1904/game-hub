// Vế sau của lời hai vế: một chuyện trong sổ, kể ngắn từ phía một người, đứng một mình vẫn hiểu. Câu lấy từ khoá `ngan` của cau-ke.json (luật đọc ở world/cau/DOC.md).
import type { Ev, World } from './types.ts';
import { DAY } from './types.ts';
import { roleFor } from '../era/era.ts';
import { eraOf, venue } from './world.ts';
import { span } from './narrate.ts';
import BOOK from './cau-ke.json' with { type: 'json' };

/** `gio`: nói đúng lúc xảy ra; `ngay`: chỉ nói tới ngày, vì giờ ghi trong sổ không có nghĩa với người xem; `dao`: dạo này; `khong`: không mốc */
export type Moc = 'gio' | 'ngay' | 'dao' | 'khong';
interface Short { if?: Record<string, true | string[] | { over: number }>; moc: Moc; /** gọi người kia bằng tên, không thêm "vợ là" */ ten?: boolean; v: Record<string, string[]> }
const J = BOOK as unknown as { same: Record<string, string>; ngan: Record<string, Short[]> };
const pick = (e: Ev): number => (Math.imul(e.id + 1, 2654435761) >>> 0) >>> 9;
const block = (w: World, e: Ev): Short | undefined => { const f: Record<string, unknown> = { n: e.n, who: e.who, slave: e.k === 'born' && e.who[1] >= 0 && w.people[e.who[1]].bound >= 0 }; return J.ngan[J.same[e.k] ?? e.k]?.find((b) => !b.if || Object.entries(b.if).every(([k, c]) => (c === true ? f[k] === true : 'over' in c ? (f[k] as unknown[]).filter((i) => (i as number) >= 0).length > c.over : c.includes(f[k] as string)))); };
export const mocOf = (w: World, e: Ev): Moc | undefined => block(w, e)?.moc;
/** những ai kể được chuyện này từ phía mình */
export const tellers = (w: World, e: Ev): number[] => { const b = block(w, e); return b ? Object.keys(b.v).filter((r) => r !== '-' && e.who[+r] >= 0 && b.v[r].some((s) => full(e, s))).map((r) => e.who[+r]) : []; };
const full = (e: Ev, s: string): boolean => [...s.matchAll(/\{(\d)\}/g)].every((m) => e.who[+m[1]] >= 0);
/** `me`: số hiệu người đang được theo. `call(i, ten)`: gọi người i. null: chuyện này không kể được từ phía người đó */
export function sayShort(w: World, e: Ev, me: number, call: (i: number, ten: boolean) => string): { moc: Moc; text: string } | null {
  const b = block(w, e), r = b && Object.keys(b.v).find((k) => k !== '-' && e.who[+k] === me); if (!b || r === undefined) return null; const L = b.v[r].filter((s) => full(e, s)); if (!L.length) return null;
  const E = eraOf(w), sick = e.k === 'ill' || e.k === 'plague' || e.k === 'outbreak', v: Record<string, string> = { Q: e.at >= 0 ? w.places[e.at].name : '', n: sick ? (E.ills.find((x) => x.id === e.n)?.name ?? e.n) : e.k === 'hire' ? roleFor(E, e.n, w.people[e.who[0]].sex) : e.k === 'open' && e.at >= 0 ? w.places[e.at].name : (venue(w, e.n)?.name ?? e.n), t: span(e.x * DAY), xe: E.ride.verb };
  return { moc: b.moc, text: L[pick(e) % L.length].replace(/\{(\w+)\}/g, (m, k: string, at: number, all: string) => (/\d/.test(k) ? call(e.who[+k], b.ten === true || /* "khách quen mới là chồng là ông Frank" */ / là $/.test(all.slice(0, at))) : (v[k] ?? m))) };
}
