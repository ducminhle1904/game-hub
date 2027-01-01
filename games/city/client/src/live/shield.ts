// Trẻ dưới 16 bị đánh hay qua đời thì không lên bảng chuyện, không có dấu trên phố, máy quay không có lối tới. Lõi đã tự chặn (`hidden`); file này là lớp thứ hai,
// lo thêm hai việc lõi không làm: mọi chuyện có tên em đã mất, và cách hiện một mắt như vậy trong bảng Vì sao.
// Xét theo tuổi lúc xảy ra, không theo chữ trong câu. Sổ của lõi giữ nguyên.
import { chain } from '../../../sim/core/story.ts';
import { YEAR, type Ev, type World } from '../../../sim/core/types.ts';

const KID = 16, /** việc của vụ án: kể ra là kể luôn ai bị hại */ CASE = new Set(['arrest', 'jailed', 'freed', 'wrong', 'clear', 'cold', 'confess', 'atone']);
const child = (w: World, i: number, t: number): boolean => i >= 0 && (t - w.people[i].born) / YEAR < KID;
/** em này đã mất khi chưa đủ 16 */ export const lost = (w: World, i: number): boolean => i >= 0 && w.people[i].died >= 0 && child(w, i, w.people[i].died);
/** chính sự kiện này là chuyện đó */
export const grim = (w: World, e: Ev): boolean => (e.k === 'die' && e.who.some((i) => child(w, i, e.t))) || ((e.k === 'brawl' || e.k === 'murder') && e.who.slice(0, 2).some((i) => child(w, i, e.t)));
/** không được lên bảng: chuyện đó, chuyện do nó mà ra ngay, và mọi chuyện có tên em đã mất */
export const barred = (w: World, e: Ev): boolean => grim(w, e) || e.who.some((i) => lost(w, i)) || e.by.some((b) => w.log[b] && grim(w, w.log[b])) || (CASE.has(e.k) && chain(w, e.id).some((x) => grim(w, x)));
/** một câu duy nhất trong chuỗi Vì sao */
export const plain = (w: World, e: Ev): string => { const i = e.who.find((k) => child(w, k, e.t)) ?? e.who[0]; return e.k === 'die' ? `${w.people[i].name} qua đời.` : `${w.people[i].name} gặp chuyện không may.`; };
/** chuỗi đi qua chuyện đó thì chỉ giữ một mắt cho nó: bỏ bệnh, tai nạn của chính em ấy, giữ những mắt của người khác */
export function quiet(w: World, c: Ev[]): Ev[] { const kids = new Set(c.filter((e) => grim(w, e)).flatMap((e) => e.who.slice(0, 2).filter((i) => child(w, i, e.t)))); return kids.size ? c.filter((e, i) => i === c.length - 1 || grim(w, e) || !e.who.some((k) => kids.has(k))) : c; }
