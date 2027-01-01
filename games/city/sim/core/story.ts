// Chọn chuyện đáng nhìn (story sifting). Chỉ đọc sổ sự kiện, không bao giờ sửa thế giới, nên được phép dùng Math.log.
import type { Ev, World } from './types.ts';
import { KINDS } from './kinds.ts';

/** đi ngược nguyên nhân chính tới gốc, trả về từ gốc tới ngọn */
export const chain = (w: World, id: number, max = 60): Ev[] => { const o: Ev[] = []; for (let e: Ev | undefined = w.log[id]; e && o.length < max; e = e.by.length ? w.log[e.by[0]] : undefined) o.push(e); return o.reverse(); };
/** Bỏ tên riêng, giữ vai. 1: chỉ loại sự kiện. 2: thêm quan hệ giữa hai vai chính. 3: thêm chi tiết và yếu tố đẩy mạnh nhất */
export const sig = (e: Ev, level: 1 | 2 | 3): string => (level === 1 ? e.k : level === 2 ? `${e.k}/${e.kin}` : `${e.k}.${e.n.replace(/[\d:].*/, '')}/${e.kin}/${e.why[0]?.[0] ?? ''}`);
/** gộp các mắt cùng loại đứng liền nhau (bệnh lây qua mười người, cãi nhau mười lần) thành một, giữ mắt cuối: chuyện dài ra không có nghĩa là chuyện khác đi */
export const brief = (c: Ev[]): Ev[] => c.filter((e, i) => i === c.length - 1 || c[i + 1].k !== e.k);
export const shape = (w: World, id: number, level: 1 | 2 | 3, depth = 60): string => brief(chain(w, id)).slice(-depth).map((e) => sig(e, level)).join(' > ');

/** Đếm mẫu đã gặp để biết cái gì lạ (ý của "Select the Unexpected", Kreminski 2022), rồi cộng độ nặng, đảo chiều vui buồn và mạch nhân vật. */
export class Sifter {
  private pair = new Map<string, number>(); private n = 0; private at = 0; private told = new Map<string, number>();
  private key(w: World, e: Ev): string { return `${e.by.length && w.log[e.by[0]] ? sig(w.log[e.by[0]], 1) : ''}>${sig(e, 3)}`; }
  /** cập nhật thống kê tới cuối sổ */
  read(w: World): void { for (; this.at < w.log.length; this.at++) { if (!w.log[this.at]) continue; const k = this.key(w, w.log[this.at]); this.pair.set(k, (this.pair.get(k) ?? 0) + 1); this.n++; } }
  /** số bit bất ngờ của một mắt xích */
  odd(w: World, e: Ev): number { return Math.log2(this.n / (this.pair.get(this.key(w, e)) ?? 1)); }
  score(w: World, id: number): number {
    const c = brief(chain(w, id)).slice(-12), last = c[c.length - 1];
    let s = KINDS[last.k].w, k = 0.6, thread = 0, turn = 0;
    for (let i = c.length - 2; i >= 0; i--, k *= 0.75) s += KINDS[c[i].k].w * k;
    for (let i = 1; i < c.length; i++) { if (c[i].who.some((x) => c[i - 1].who.includes(x))) thread++; if (KINDS[c[i].k].v * KINDS[c[i - 1].k].v < 0) turn++; }
    const odd = c.reduce((m, e) => m + this.odd(w, e), 0) / c.length, tight = c.length > 1 ? thread / (c.length - 1) : 0.3, fresh = new Set(c.map((e) => e.k)).size / c.length;
    return s * fresh * (0.35 + 0.65 * tight) * (0.4 + odd / 14) * (1 + 0.15 * Math.min(turn, 4)) * (1 + 0.1 * Math.min(last.by.length - 1, 3));
  }
  /** chuyện hay nhất trong khoảng, mỗi khung chuyện và mỗi vai chính chỉ được lên một lần để khỏi lặp */
  best(w: World, from: number, to: number, n: number, minW = 30): { id: number; s: number }[] {
    this.read(w);
    const all: { id: number; s: number }[] = [];
    for (const e of w.log) if (e && e.t >= from && e.t < to && KINDS[e.k].w >= minW) all.push({ id: e.id, s: this.score(w, e.id) / (1 + (this.told.get(shape(w, e.id, 1, 4)) ?? 0)) });
    all.sort((a, b) => b.s - a.s);
    const out: typeof all = [], peaks: Record<string, number> = {}, cast = new Set<number>(), forms = new Set<string>();
    for (const x of all) { const f = shape(w, x.id, 1, 3), who = w.log[x.id].who[0] ?? -1; if (forms.has(f) || cast.has(who) || w.log[x.id].who.some((i) => cast.has(i))) continue;
      const peak = brief(chain(w, x.id)).slice(-12).reduce((a, b) => (KINDS[b.k].w > KINDS[a.k].w ? b : a)).k; if ((peaks[peak] ?? 0) >= 2) continue; peaks[peak] = (peaks[peak] ?? 0) + 1; // không để một loại chuyện chiếm hết bảng
      forms.add(f); for (const e of chain(w, x.id, 12)) for (const i of e.who) cast.add(i); out.push(x); const k = shape(w, x.id, 1, 4); this.told.set(k, (this.told.get(k) ?? 0) + 1); if (out.length >= n) break; }
    return out;
  }
}
