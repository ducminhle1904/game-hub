// Bảng chuyện: sửa ba chỗ lệch của Sifter. Chỉ đọc sổ, không đổi lịch sử.
//  1. "Lạ" tính theo điều NGƯỜI XEM đã thấy, không theo độ hiếm trong sổ: loại hiếm (ngoại tình 9,4 lần mỗi 10.000 dân mỗi năm) lúc nào cũng hiếm nên lúc nào cũng thắng.
//  2. So chuyện vui với chuyện vui: xếp hạng trong từng ngăn rồi mới chia chỗ. So chung thì nặng nề luôn thắng.
//  3. Đề tài đã kể thì nguội đi, và mỗi bảng tối đa hai chuyện một đề tài.
import type { Ev, World } from './types.ts';
import { YEAR } from './types.ts';
import { KINDS } from './kinds.ts';
import { brief, chain, shape } from './story.ts';
import { CATALOG } from './catalog.ts';

export type Bin = 'vui' | 'cang' | 'buon';
export const QUOTA: Record<Bin, number> = { vui: 5, cang: 3, buon: 2 };
const set = (s: string) => new Set(s.split(' '));
/** kết thật sự làm người ta nhẹ lòng. Không có `freed`: ra tù không phải tin vui, KINDS chấm +0,4 */
export const GLAD = set('born wed date propose makeup forgive adopt sober hero saved spared heal won raise promo teach grad open unit reopen aid keys clear atone found repay gather party together contest back phai-long lam-mai'); for (const r of CATALOG) if (r.v > 0.4) GLAD.add(r.id);
/** đã có những chuyện này thì dù kết yên ổn cũng không gọi là chuyện vui */
const DARK = set('affair exposed brawl murder');
const LOSS = set('die murder ruin divorce evict cripple wrong low broke close left shaped split hooked laid fired broken');
export const THEME: Record<string, string> = {}; for (const [t, s] of Object.entries({
  tinh: 'met date refuse split affair exposed forgive divorce propose wed crush phai-long lam-mai', nha: 'preg born adopt shaped moved grown grad back leave heir school left party', tien: 'broke aid evict repay gather found',
  viec: 'grow fired laid hire quit order lost cut raise strike won broken open close maimed promo teach retire boom slump', toi: 'brawl theft murder arrest jailed freed wrong clear cold confess quarrel foe makeup', nan: 'crash fire spread ruin hero saved out call reach clean nounit storm keys drink',
  benh: 'ill admit heal cripple collapse plague outbreak shut reopen low hooked sober spared die bury', pho: 'tax feast mayor unit rebuilt together contest' })) for (const k of s.split(' ')) THEME[k] = t;
/** chuyện đời thường: đề tài theo cấp của danh mục */
const LEVEL: Record<string, string> = { person: 'tinh', kin: 'nha', school: 'truong', market: 'cho', work: 'viec', ward: 'pho', city: 'pho' }; for (const r of CATALOG) THEME[r.id] ??= LEVEL[r.level] ?? 'pho';

const cut = (w: World, id: number): Ev[] => brief(chain(w, id)).slice(-6);
export const binOf = (w: World, id: number): Bin => { const k = w.log[id].k; return GLAD.has(k) && !cut(w, id).some((e) => DARK.has(e.k)) ? 'vui' : LOSS.has(k) ? 'buon' : 'cang'; };
/** vui mà đi qua một chuyện khó: loại đáng kể nhất */
export const healed = (w: World, id: number): boolean => GLAD.has(w.log[id].k) && cut(w, id).slice(0, -1).some((e) => KINDS[e.k].v <= -0.4 && KINDS[e.k].w >= 30);
/** vui trọn: cả chuỗi không có gì xấu. Không giữ chỗ riêng thì ngăn vui toàn là gặp nạn rồi thoát */
export const pure = (w: World, id: number): boolean => GLAD.has(w.log[id].k) && cut(w, id).every((e) => KINDS[e.k].v > -0.2);
export const PURE = 2;
export const themeOf = (c: Ev[]): string => THEME[c.slice(-4).reduce((a, b) => (KINDS[b.k].w > KINDS[a.k].w ? b : a)).k] ?? 'pho';
/** Không bao giờ đưa lên cho người xem: trẻ dưới 16 bị đánh, bị giết, qua đời, và mọi chuyện mà chuỗi nguyên nhân đi qua một việc như thế. Sổ vẫn ghi đủ.
 *  Bảng chuyện, bảng tin và máy quay tự bay đều phải hỏi hàm này trước khi đưa sự kiện `id` lên */
export const hidden = (w: World, id: number): boolean => barred(w, chain(w, id).flatMap((e) => [e, ...e.by.slice(1).map((b) => w.log[b])]).filter(Boolean));
const barred = (w: World, c: Ev[]): boolean => c.some((e) => (e.k === 'die' && e.x < 16) || (e.k === 'bury' && age16(w, e, 0)) || ((e.k === 'brawl' || e.k === 'murder') && (age16(w, e, 0) || age16(w, e, 1))));
const age16 = (w: World, e: Ev, k: number): boolean => e.who[k] >= 0 && (e.t - w.people[e.who[k]].born) / YEAR < 16;

export class Board {
  private seen = new Map<string, number>(); private theme = new Map<string, number>(); private told = new Set<number>();
  base(w: World, id: number): number {
    const c = cut(w, id), n = c.length; let s = Math.min(70, KINDS[c[n - 1].k].w), k = 0.6, same = 0;
    for (let i = n - 2; i >= 0; i--, k *= 0.7) s += Math.min(70, KINDS[c[i].k].w) * k;
    for (let i = 1; i < n; i++) if (c[i].who.some((x) => c[i - 1].who.includes(x))) same++;
    const tight = n > 1 ? same / (n - 1) : 0.3, kinds = new Set(c.map((e) => e.k)).size / n;
    return s * kinds * (0.35 + 0.65 * tight) * (healed(w, id) ? 1.35 : 1) * (n >= 3 ? 1 : n === 2 ? 0.8 : 0.5);
  }
  best(w: World, from: number, to: number, n = 10): { id: number; bin: Bin; theme: string }[] {
    const by: Record<Bin, { id: number; s: number; theme: string; pairs: string[] }[]> = { vui: [], cang: [], buon: [] };
    for (const e of w.log) { if (!e) continue; const K = KINDS[e.k]; if (e.t < from || e.t >= to || K.w < (GLAD.has(e.k) ? 22 : 30) || this.told.has(e.id)) continue;
      const c = cut(w, e.id); if (hidden(w, e.id)) continue;
      const pairs = c.slice(1).map((x, i) => `${c[i].k}>${x.k}`), th = themeOf(c), old = pairs.reduce((m, p) => m + (this.seen.get(p) ?? 0), 0) / Math.max(1, pairs.length);
      by[binOf(w, e.id)].push({ id: e.id, theme: th, pairs, s: this.base(w, e.id) / (1 + 0.8 * old) / (1 + 0.5 * (this.theme.get(th) ?? 0)) }); }
    const out: { id: number; bin: Bin; theme: string }[] = [], cast = new Set<number>(), forms = new Set<string>(), themes: Record<string, number> = {}, used = new Set<number>(); let love = 0, cell = 0;
    const take = (b: Bin, want: number, wide: boolean, only = false): number => { let got = 0; for (const x of by[b].sort((p, q) => q.s - p.s)) { if (got >= want) break; if (used.has(x.id) || (only && !pure(w, x.id))) continue;
      const c = cut(w, x.id), f = shape(w, x.id, 1, 3), aff = c.some((e) => e.k === 'affair' || e.k === 'exposed'), jail = c.some((e) => e.k === 'jailed' || e.k === 'wrong');
      if (forms.has(f) || (themes[x.theme] ?? 0) >= (wide ? 3 : 2) || (aff && love >= 1) || (jail && cell >= 2) || c.slice(-4).some((e) => e.who.slice(0, 2).some((i) => cast.has(i)))) continue;
      used.add(x.id); forms.add(f); themes[x.theme] = (themes[x.theme] ?? 0) + 1; if (aff) love++; if (jail) cell++; for (const e of c) for (const i of e.who.slice(0, 3)) cast.add(i); out.push({ id: x.id, bin: b, theme: x.theme }); for (const p of x.pairs) this.seen.set(p, (this.seen.get(p) ?? 0) + 1); this.told.add(x.id); got++; } return got; };
    const p0 = take('vui', Math.round((PURE * n) / 10), true, true); take('vui', Math.round((QUOTA.vui * n) / 10) - p0, false);
    for (const b of ['cang', 'buon'] as Bin[]) take(b, Math.round((QUOTA[b] * n) / 10), false);
    for (const b of ['cang', 'vui'] as Bin[]) if (out.length < n) take(b, n - out.length, true); // thiếu thì bù bằng chuyện căng hay vui, không bù bằng chuyện buồn
    for (const [k, v] of this.theme) this.theme.set(k, v * 0.6); for (const [k, v] of this.seen) this.seen.set(k, v * 0.8); for (const x of out) this.theme.set(x.theme, (this.theme.get(x.theme) ?? 0) + 1);
    return out;
  }
}
