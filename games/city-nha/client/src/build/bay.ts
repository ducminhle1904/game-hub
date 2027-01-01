// Đồ bày thêm cho phòng lớn còn thưa: bệnh viện, văn phòng, lớp học, siêu thị, và vài dấu hiệu của thời tương lai trong nhà ở.
// Không thuộc bản đồ: không có số hiệu, không ai ngồi, đứng, nằm ở đó. Chỗ đặt tính từ sàn trống: tránh mọi đoạn `nav` đang dùng, mọi `Spot`, mọi món của bản đồ, cửa, lỗ thang.
// Cùng nhà, cùng tầng, cùng thời thì luôn ra cùng cách bày; mức đồ hoạ thấp chỉ bớt món ở cuối danh sách, không dời món nào.
import type { Building, CityMap, Item } from '../map/types.ts';
import { halfOf } from '../map/route.ts';
import type { Kho, Thoi } from './do.ts';

/** `half`, `at`: như `Item` của bản đồ nhưng đã tính theo hộp bao thật; `cao`: cao tới đâu; `thu`: thứ tự bỏ khi thiếu chỗ, số nhỏ giữ trước */
export interface Bay { ten: string; at: readonly [number, number, number]; yaw: number; room: number; /** x0 x1 y0 y1 trong hệ của nhà */ o: readonly [number, number, number, number]; cao: number; thu: number }
/** nửa bề rộng lối đi chừa quanh đường người đi, và quanh chỗ của một người (mét) */
export const LOI = 0.42, CHO = 0.45;
type O = readonly [number, number, number, number];
/** cách chọn chỗ: `t` sát tường nơi trống nhất, `g` góc, `s` giữa sàn nơi trống nhất; sau dấu hai chấm: sát tường hay giữa sàn, gần món nào nhất */
type Cach = string;
const THUC: Record<string, readonly (readonly [string, Cach][])[]> = {
  benh: [
    [['phong_c', 't:bed'], ['cho_c', 't'], ['soi_', 't'], ['sach_c', 't'], ['phong_c', 't:bed'], ['cui_c', 't'], ['gio_c', 't'], ['cho_c', 't']],
    [['day_s', 't:bed'], ['lo_s', 's'], ['kinh_s', 't'], ['phong_c', 's'], ['lan_s', 't:bed'], ['tiep_c_', 's'], ['can_s', 't'], ['day_s', 's'], ['cay_s', 's'], ['cho_c', 't'], ['phong_c', 's'], ['lan_s', 's']],
    [['day_s', 't:bed'], ['tiep_c_', 's'], ['kinh_s', 't'], ['phong_c', 's'], ['lan_s', 't:bed'], ['day_s', 's'], ['can_s', 't'], ['cay_s', 's'], ['cho_c', 't'], ['phong_c', 's'], ['lan_s', 's']],
    [['day_m', 't:bed'], ['tiep_m_', 's'], ['kinh_m', 't'], ['phong_m', 's'], ['lan_m', 't:bed'], ['day_m', 's'], ['cho_m', 't'], ['ngan_m', 's'], ['cay_m', 's'], ['tra_m', 's:xcho'], ['phong_m', 's'], ['rac_m', 't:xcho'], ['lan_m', 's']],
    [['day_f', 't:bed'], ['cay_f', 's'], ['hien_f', 's'], ['vuon_f', 't'], ['ngan_f', 's'], ['kinh_f', 't'], ['rb_f', 's'], ['cho_f', 't'], ['tra_f', 's:xcho'], ['day_f', 's'], ['ngan_f', 's'], ['cay_f', 's']],
  ],
  giay: [
    [['sach_c', 't'], ['cho_c', 't'], ['ruong_', 't'], ['cui_c', 't'], ['gio_c', 't'], ['phong_c', 't']],
    [['lo_s', 's'], ['treo_s', 'g'], ['hoso_s', 's'], ['cau_s', 't'], ['cho_c', 't'], ['cay_s', 's'], ['hoso_s', 't'], ['sach_s', 't'], ['cho_c', 's'], ['cay_s', 'g'], ['hoso_s', 's']],
    [['treo_s', 'g'], ['hoso_s', 's'], ['cau_s', 't'], ['cho_c', 't'], ['cay_s', 's'], ['hoso_s', 't'], ['sach_s', 't'], ['cho_c', 's'], ['cay_s', 'g'], ['hoso_s', 's']],
    [['in_m', 's'], ['cay_m', 's'], ['ngan_m', 's'], ['bang_l', 's'], ['cho_m', 't'], ['tra_m', 's:xcho'], ['hoso_m', 's'], ['nuoc_m', 't'], ['cay_m', 'g'], ['ngan_m', 's'], ['rac_m', 's:desk'], ['hoso_m', 't']],
    [['rb_f', 's:desk'], ['ngan_f', 's'], ['hien_f', 's:desk'], ['cay_f', 's'], ['cho_f', 's'], ['tra_f', 's:xcho'], ['ngan_f', 's'], ['vuon_f', 't'], ['cay_f', 'g'], ['ngan_f', 's']],
  ],
  lop: [
    [['sach_c', 't'], ['soi_', 't'], ['cui_c', 't'], ['cho_c', 't'], ['sach_c', 't'], ['gio_c', 't']],
    [['lo_s', 's'], ['moc_s', 't'], ['dan_s', 't'], ['sach_s', 't'], ['cau_s', 't'], ['cay_s', 'g'], ['sach_s', 't'], ['rac_s', 's:desk']],
    [['moc_s', 't'], ['dan_s', 't'], ['sach_s', 't'], ['cau_s', 't'], ['cay_s', 'g'], ['sach_s', 't'], ['rac_s', 's:desk']],
    [['sach_m', 't'], ['moc_m', 't'], ['cay_m', 'g'], ['bang_l', 't'], ['sach_m', 't'], ['rac_m', 't'], ['tra_m', 's'], ['moc_m', 't']],
    [['vuon_f', 't'], ['hien_f', 't'], ['sach_f', 't'], ['rb_f', 's'], ['cay_f', 'g'], ['ngan_f', 't'], ['sach_f', 't'], ['cho_f', 't']],
  ],
  cho: [
    [['dao_c', 's'], ['gio_c', 't'], ['dao_c', 's'], ['gio_c', 't'], ['dao_c', 's']],
    [['dao_s', 's'], ['gio_c', 't'], ['lo_s', 's'], ['dao_s', 's'], ['cay_s', 'g'], ['dao_s', 's']],
    [['dao_s', 's'], ['gio_c', 't'], ['dao_s', 's'], ['cay_s', 'g'], ['dao_s', 's']],
    [['dao_m', 's'], ['xe_day', 't'], ['hoa_m', 't'], ['gio_m', 't:counter'], ['dao_m', 's'], ['ban_m', 't'], ['dao_m', 's'], ['gio_m', 't'], ['cay_m', 'g']],
    [['dao_f', 's'], ['rb_f', 's'], ['vuon_f', 't'], ['dao_f', 's'], ['cay_f', 'g'], ['hien_f', 's'], ['dao_f', 's']],
  ],
  sanh: [
    [['cho_c', 't'], ['sach_c', 't'], ['gio_c', 't']], [['cho_c', 't'], ['tiep_c_', 's'], ['treo_s', 'g'], ['cay_s', 'g'], ['lo_s', 't'], ['cho_c', 's'], ['cay_s', 's']], [['cho_c', 't'], ['tiep_c_', 's'], ['treo_s', 'g'], ['cay_s', 'g'], ['cho_c', 's'], ['cay_s', 's']],
    [['cho_m', 't'], ['tiep_m_', 's'], ['cay_m', 'g'], ['tra_m', 's:xcho'], ['nuoc_m', 't'], ['ngan_m', 's'], ['cho_m', 's'], ['rac_m', 't'], ['ban_m', 't'], ['cay_m', 's']], [['cho_f', 't'], ['tiep_f_', 's'], ['cay_f', 's'], ['tra_f', 's:xcho'], ['hien_f', 's'], ['ngan_f', 's'], ['rb_f', 's'], ['cho_f', 's'], ['vuon_f', 't']],
  ],
  nha: [
    [['ruong_', 't'], ['gio_c', 't'], ['cui_c', 't'], ['sach_c', 't']],
    [['dan_s', 't'], ['cay_s', 'g'], ['sach_s', 't'], ['treo_s', 'g']],
    [['sach_s', 't'], ['cay_s', 'g'], ['den_d_', 'g'], ['treo_s', 'g']],
    [['cay_m', 'g'], ['sach_m', 't'], ['den_m_', 'g'], ['tu_n_', 't']],
    [['rb_f', 's'], ['vuon_f', 't'], ['cay_f', 'g'], ['ngan_f', 't']],
  ],
  an: [[], [], [], [], [['vuon_f', 't'], ['rb_f', 's'], ['cay_f', 'g'], ['vuon_f', 't'], ['hien_f', 't']]],
};
const loai = (nha: string, phong: string): string => (phong === 'ward' ? 'benh' : phong === 'class' ? 'lop' : nha === 'office' && phong === 'office' ? 'giay' : nha === 'market' && phong === 'counter' ? 'cho' : phong === 'hall' && ['hospital', 'office', 'school'].includes(nha) ? 'sanh' : ['home', 'flats'].includes(nha) && phong === 'living' ? 'nha' : ['eatery', 'tavern', 'inn'].includes(nha) && phong === 'dining' ? 'an' : '');
/** món đi kèm từng bàn giấy, lần lượt theo thứ tự bàn: `truoc` song song trước mặt bàn, `ben` cạnh bàn */
const BAN: readonly (readonly (readonly [string, 'truoc' | 'ben'])[])[] = [[], [['hoso_s', 'ben'], ['rac_s', 'ben'], ['cay_s', 'ben'], ['rac_s', 'ben']], [['hoso_s', 'ben'], ['rac_s', 'ben'], ['cay_s', 'ben'], ['rac_s', 'ben']], [['ngan_m', 'truoc'], ['hoso_m', 'ben'], ['ngan_m', 'truoc'], ['cay_m', 'ben'], ['ngan_m', 'truoc'], ['rac_m', 'ben']], [['ngan_f', 'truoc'], ['cay_f', 'ben'], ['ngan_f', 'truoc'], ['ngan_f', 'ben']]];
/** tầng này có phòng nào thuộc loại được bày thêm không */ export const coBay = (M: CityMap, b: Building, floor: number, thoi: number): boolean => b.rooms.some((i) => { const R = M.rooms[i], k = R.floor === floor ? loai(b.kind, R.kind) : ''; return k !== '' && THUC[k][thoi].length > 0; });
/** tên món trong kho: món riêng của bước này có chữ x đứng đầu, món mượn của bản đồ ghi gạch dưới ở cuối */
const monOf = (t: string): string => (t.endsWith('_') ? t.slice(0, -1) : `x${t}`);
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const xaO = (o: O, x: number, y: number) => Math.hypot(Math.max(o[0] - x, 0, x - o[1]), Math.max(o[2] - y, 0, y - o[3])), xaOO = (a: O, b: O) => Math.hypot(Math.max(a[0] - b[1], 0, b[0] - a[1]), Math.max(a[2] - b[3], 0, b[2] - a[3]));
/** đoạn thẳng a b cách ô chữ nhật bao nhiêu */
export function xaDoan(o: O, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay; let t0 = 0, t1 = 1, cat = true; for (const [p, q] of [[-dx, ax - o[0]], [dx, o[1] - ax], [-dy, ay - o[2]], [dy, o[3] - ay]]) { if (Math.abs(p) < 1e-9) { if (q < 0) cat = false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } } if (cat && t0 <= t1) return 0;
  let m = Math.min(xaO(o, ax, ay), xaO(o, bx, by)); const L = dx * dx + dy * dy || 1; for (const x of [o[0], o[1]]) for (const y of [o[2], o[3]]) { const k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / L)); m = Math.min(m, Math.hypot(ax + dx * k - x, ay + dy * k - y)); } return m;
}
/** hộp bao của một món khi đặt ở `at`, quay `yaw` (bội của 90 độ): mặt trước nhìn về (sin yaw, -cos yaw) */
export const oOf = (b: readonly number[], x: number, y: number, yaw: number): O => { const c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw)), X = [b[0], b[1]].flatMap((u) => [b[4], b[5]].map((v) => c * u + s * v)), Y = [b[0], b[1]].flatMap((u) => [b[4], b[5]].map((v) => s * u - c * v)); return [x + Math.min(...X), x + Math.max(...X), y + Math.min(...Y), y + Math.max(...Y)]; };
/** mọi đoạn đường người đi trên một tầng: chỉ các nút có chỗ nào đó trỏ tới */
export function loiDi(M: CityMap, b: Building, floor: number): [number, number, number, number][] {
  const nav = b.nav ?? [], dung = new Set<number>(), out: [number, number, number, number][] = [], h = floor * b.rise; for (const i of b.spots) { const s = M.spots[i]; if (s.gone) continue; for (let n = s.nav; n > 0 && !dung.has(n); n = nav[n].up) dung.add(n); }
  for (const n of dung) { const p = nav[n], q = nav[p.up]; if (!q) continue; if (Math.abs(p.at[2] - h) < 0.3 || Math.abs(q.at[2] - h) < 0.3) out.push([p.at[0], p.at[1], q.at[0], q.at[1]]); } return out;
}

/** `cua`: ô cửa sổ [cạnh 0 trước 1 phải 2 sau 3 trái, giữa theo trục ngang, nửa rộng]; `mon`: tên hình của từng món bản đồ; `cam`: chỗ cấm thêm (rèm giữa hai giường) */
export function bay(M: CityMap, b: Building, floor: number, thoi: Thoi, kho: Kho, items: readonly Item[], mon: ReadonlyMap<number, string>, cua: readonly { s: number; x: number; r: number }[], cam: readonly O[] = []): Bay[] {
  const rooms = b.rooms.map((i) => M.rooms[i]).filter((R) => R.floor === floor && loai(b.kind, R.kind)), out: Bay[] = []; if (!rooms.length) return out;
  const duong = loiDi(M, b, floor), cho = b.spots.map((i) => M.spots[i]).filter((s) => !s.gone && M.rooms[s.room]?.floor === floor).map((s) => s.at), vat: { o: O; ten: string; m: number; I?: Item }[] = [];
  const them = (I: Item, tang: boolean) => { const q = I.model.startsWith('stair') ? (I.model === 'stairU' ? [0.8, 1.5] : [0.7, 0.7]) : I.model === 'lift' ? [0.8, 0.8] : null, k = kho.mon[mon.get(I.id) ?? ''], h = halfOf(I), L: O[] = []; if (q) L.push(oOf([-q[0], q[0], 0, 0, -q[1], q[1]], I.at[0], I.at[1], Math.round(I.yaw / 1.5708) * 1.5708)); if (k && !q) L.push(oOf(k.b, I.at[0], I.at[1], Math.round(I.yaw / 1.5708) * 1.5708)); if (h && !q) L.push([I.at[0] - h[0], I.at[0] + h[0], I.at[1] - h[1], I.at[1] + h[1]]); if (!L.length) return; const o: O = [Math.min(...L.map((v) => v[0])), Math.max(...L.map((v) => v[1])), Math.min(...L.map((v) => v[2])), Math.max(...L.map((v) => v[3]))]; vat.push({ o, I, ten: I.model, m: ['chair', 'stool'].includes(I.model) ? 0.3 : q || tang ? 0.12 : 0.06 });
    if (I.model === 'board') { const fx = Math.round(Math.sin(I.yaw)), fy = -Math.round(Math.cos(I.yaw)); vat.push({ o: [o[0] + Math.min(0, fx * 1.1), o[1] + Math.max(0, fx * 1.1), o[2] + Math.min(0, fy * 1.1), o[3] + Math.max(0, fy * 1.1)], ten: '', m: 0 }); } };
  for (const I of items) them(I, false); for (const i of b.items) { const I = M.items[i]; if (I.model.startsWith('stair') && M.rooms[I.room]?.floor === floor - 1) them(I, true); } for (const o of cam) vat.push({ o, ten: '', m: 0.05 });
  const vao = floor === 0 ? b.nav?.[0]?.at : undefined;
  rooms.forEach((R) => {
    const k = loai(b.kind, R.kind), L = THUC[k][thoi], S = R.w * R.d, r = rng(b.seed * 31 + floor * 977 + Math.round(R.x * 16) * 7 + Math.round(R.y * 16) * 131 + thoi), N = k === 'nha' ? (S > 34 ? 4 : S > 24 ? 3 : S > 15 ? 2 : S > 9 ? 1 : 0) : k === 'an' ? Math.min(5, Math.floor(S / 9)) : Math.min(24, Math.floor(S / (k === 'sanh' ? 9 : 7))); if (!L.length || N < 1 || S < 8) return;
    // mặt trong của bốn vách: vách ngoài dày hơn vách ngăn
    const x0 = Math.max(R.x - R.w / 2 + 0.1, -b.w / 2 + 0.29), x1 = Math.min(R.x + R.w / 2 - 0.1, b.w / 2 - 0.29), y0 = Math.max(R.y - R.d / 2 + 0.1, 0.29), y1 = Math.min(R.y + R.d / 2 - 0.1, b.d - 0.29), ngoai = [R.y - R.d / 2 < 0.5, R.x + R.w / 2 > b.w / 2 - 0.5, R.y + R.d / 2 > b.d - 0.5, R.x - R.w / 2 < -b.w / 2 + 0.5];
    const gan = vat.filter((v) => v.o[1] > x0 - 1 && v.o[0] < x1 + 1 && v.o[3] > y0 - 1 && v.o[2] < y1 + 1), di = duong.filter((q) => Math.max(q[0], q[2]) > x0 - 1 && Math.min(q[0], q[2]) < x1 + 1 && Math.max(q[1], q[3]) > y0 - 1 && Math.min(q[1], q[3]) < y1 + 1), ng = cho.filter((q) => q[0] > x0 - 1 && q[0] < x1 + 1 && q[1] > y0 - 1 && q[1] < y1 + 1);
    /** cửa: nút nằm đúng trên vách của phòng */ const ra = di.flatMap((q) => [[q[0], q[1]], [q[2], q[3]]]).filter(([x, y]) => Math.abs(Math.abs(x - R.x) - R.w / 2) < 0.06 || Math.abs(Math.abs(y - R.y) - R.d / 2) < 0.06);
    // Lưới 10 cm và bảng cộng dồn: loại nhanh những ô chắc chắn vướng, chỗ còn lại mới đo kỹ bằng `trong`. Tâm ô đã vướng thì cả ô chữ nhật phủ nó cũng vướng, nên không loại nhầm.
    const gw = Math.max(1, Math.ceil((x1 - x0) * 10)), gh = Math.max(1, Math.ceil((y1 - y0) * 10)), ban = new Uint8Array(gw * gh), cong = new Int32Array((gw + 1) * (gh + 1)), to = (o: O, n: number, f: (x: number, y: number) => number): void => { for (let j = Math.max(0, Math.floor((o[2] - n - y0) * 10)); j < Math.min(gh, (o[3] + n - y0) * 10); j++) for (let i = Math.max(0, Math.floor((o[0] - n - x0) * 10)); i < Math.min(gw, (o[1] + n - x0) * 10); i++) if (!ban[j * gw + i] && f(x0 + (i + 0.5) / 10, y0 + (j + 0.5) / 10) < n) ban[j * gw + i] = 1; }, don = (): void => { for (let j = 0; j < gh; j++) { let h = 0; for (let i = 0; i < gw; i++) { h += ban[j * gw + i]; cong[(j + 1) * (gw + 1) + i + 1] = cong[j * (gw + 1) + i + 1] + h; } } };
    for (const q of di) { const dx = q[2] - q[0], dy = q[3] - q[1], l = dx * dx + dy * dy || 1; to([Math.min(q[0], q[2]), Math.max(q[0], q[2]), Math.min(q[1], q[3]), Math.max(q[1], q[3])], LOI, (x, y) => { const k = Math.min(1, Math.max(0, ((x - q[0]) * dx + (y - q[1]) * dy) / l)); return Math.hypot(q[0] + dx * k - x, q[1] + dy * k - y); }); } for (const q of ng) to([q[0], q[0], q[1], q[1]], CHO, (x, y) => Math.hypot(x - q[0], y - q[1])); for (const v of gan) to(v.o, Math.max(1e-3, v.m), (x, y) => xaO(v.o, x, y)); don();
    /** có tâm ô vướng nào nằm trong ô chữ nhật không */
    const vuong = (o: O): boolean => { const i0 = Math.max(0, Math.ceil((o[0] - x0) * 10 - 0.5)), i1 = Math.min(gw, Math.floor((o[1] - x0) * 10 - 0.5) + 1), j0 = Math.max(0, Math.ceil((o[2] - y0) * 10 - 0.5)), j1 = Math.min(gh, Math.floor((o[3] - y0) * 10 - 0.5) + 1), w = gw + 1; return i1 > i0 && j1 > j0 && cong[j1 * w + i1] - cong[j0 * w + i1] - cong[j1 * w + i0] + cong[j0 * w + i0] > 0; };
    /** mỗi ô cách chỗ vướng gần nhất bao xa (đơn vị 1/30 m, tính gần đúng), để chấm chỗ nào trống nhất */
    const xa = new Uint16Array(gw * gh), lan = (): void => { for (let i = 0; i < xa.length; i++) xa[i] = ban[i] ? 0 : 900; const di_ = (j: number, i: number, a: number, e: number) => { const k = j * gw + i; let v = xa[k]; if (i + a >= 0 && i + a < gw) v = Math.min(v, xa[k + a] + 3); if (j + e >= 0 && j + e < gh) { v = Math.min(v, xa[k + e * gw] + 3); if (i > 0) v = Math.min(v, xa[k + e * gw - 1] + 4); if (i < gw - 1) v = Math.min(v, xa[k + e * gw + 1] + 4); } xa[k] = v; }; for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) di_(j, i, -1, -1); for (let j = gh - 1; j >= 0; j--) for (let i = gw - 1; i >= 0; i--) di_(j, i, 1, 1); }, xaNhat = (o: O): number => { let m = 90; for (let a = 0; a <= 2; a++) for (let e = 0; e <= 2; e++) { const i = Math.min(gw - 1, Math.max(0, Math.floor((o[0] + ((o[1] - o[0]) * a) / 2 - x0) * 10))), j = Math.min(gh - 1, Math.max(0, Math.floor((o[2] + ((o[3] - o[2]) * e) / 2 - y0) * 10))); m = Math.min(m, xa[j * gw + i]); } return m / 30; }; lan();
    /** loại ngay: ngoài phòng, che cửa sổ, hay lưới ô đã biết là vướng */
    const loaiO = (o: O, cao: number, s: number): boolean => { if (o[0] < x0 - 1e-6 || o[1] > x1 + 1e-6 || o[2] < y0 - 1e-6 || o[3] > y1 + 1e-6 || vuong(o)) return true; if (s >= 0 && ngoai[s] && cao > 0.95) { const [a, e] = s % 2 ? [b.d / 2 - o[3], b.d / 2 - o[2]] : [o[0], o[1]]; if (cua.some((c) => c.s === s && c.x + c.r + 0.06 > a && c.x - c.r - 0.06 < e)) return true; } else if (s < 0 && cao > 0.95 && ngoai.some((v, i) => v && [o[2] - y0, x1 - o[1], y1 - o[3], o[0] - x0][i] < 0.5)) return true; return false; };
    /** đo đúng bằng hình học: thật sự đặt được ở đây */
    const duoc = (o: O): boolean => !(di.some((q) => xaDoan(o, q[0], q[1], q[2], q[3]) < LOI) || ng.some((q) => xaO(o, q[0], q[1]) < CHO) || ra.some(([x, y]) => xaO(o, x, y) < 0.75) || (vao && xaO(o, vao[0], vao[1]) < 1.3) || gan.some((v) => xaOO(o, v.o) < v.m || (v.m === 0 && xaOO(o, v.o) === 0)));
    let n = 0; const ghi = (ten: string, h: { o: O; x: number; y: number; yaw: number }): void => { n++; const moi = { o: h.o, ten, m: 0.1 }; gan.push(moi); vat.push(moi); to(moi.o, moi.m, (x, y) => xaO(moi.o, x, y)); don(); lan(); out.push({ ten, at: [h.x, h.y, 0], yaw: h.yaw, room: R.id, o: h.o, cao: kho.mon[ten].b[3], thu: n }); };
    // mỗi bàn giấy một món đi kèm; mặt trước bàn nhìn về (sin yaw, -cos yaw), người ngồi ở phía kia
    if (k === 'giay' && BAN[thoi].length) gan.filter((v) => v.I?.model === 'desk' && v.I.room === R.id).forEach((v, j) => { const [t, ben] = BAN[thoi][(j + (b.seed % 3)) % BAN[thoi].length], ten = monOf(t), K = kho.mon[ten]; if (!K) return; const yaw = Math.round(v.I!.yaw / 1.5707963) * 1.5707963, fx = Math.round(Math.sin(yaw)), fy = -Math.round(Math.cos(yaw)), cx = (v.o[0] + v.o[1]) / 2, cy = (v.o[2] + v.o[3]) / 2, hf = (fx ? v.o[1] - v.o[0] : v.o[3] - v.o[2]) / 2, hs = (fx ? v.o[3] - v.o[2] : v.o[1] - v.o[0]) / 2;
      for (const d of ben === 'truoc' ? [1] : r() < 0.5 ? [1, -1] : [-1, 1]) for (const xa_ of [0.1, 0.25, 0.4]) { const [x, y] = ben === 'truoc' ? [cx + fx * (hf + xa_ - K.b[4]), cy + fy * (hf + xa_ - K.b[4])] : [cx - fy * d * (hs + xa_ + (K.b[1] - K.b[0]) / 2), cy + fx * d * (hs + xa_ + (K.b[1] - K.b[0]) / 2)], o = oOf(K.b, x, y, yaw); if (!loaiO(o, K.b[3], -1) && duoc(o)) { ghi(ten, { o, x, y, yaw }); return; } } });
    const N0 = n;
    for (let v = 0; v < L.length * 3 && n - N0 < N; v++) {
      const [t, cach] = L[v % L.length], ten = monOf(t), K = kho.mon[ten]; if (!K || (k === 'nha' && (v >= L.length || (t === 'rb_f' && r() < 0.35)))) continue; const [kieu, ben] = cach.split(':'), cao = K.b[3], vong = (v / L.length) | 0;
      if (vong && ['lo_s', 'dan_s', 'soi_', 'can_s', 'in_m', 'xe_day', 'treo_s', 'cau_s', 'ban_m', 'nuoc_m', 'rb_f', 'hien_f', 'tiep_c_', 'tiep_m_', 'tiep_f_', 'bang_l', 'vuon_f'].includes(t)) continue; /* mỗi phòng một cái là đủ */
      const ke: { o: O; yaw: number; x: number; y: number; d: number }[] = [], canh = ben ? gan.filter((q) => q.ten.startsWith(ben)) : [], giong = gan.filter((q) => q.ten === ten);
      const goc = new Map<number, O>(), ung = (x: number, y: number, yaw: number, s: number) => { let e = goc.get(yaw); if (!e) goc.set(yaw, (e = oOf(K.b, 0, 0, yaw))); const o: O = [x + e[0], x + e[1], y + e[2], y + e[3]]; if (loaiO(o, cao, s)) return; const cx = (o[0] + o[1]) / 2, cy = (o[2] + o[3]) / 2; let d = 0; if (kieu === 'g') d = -Math.min(Math.abs(cx - x0), Math.abs(cx - x1)) - Math.min(Math.abs(cy - y0), Math.abs(cy - y1)) + r() * 0.6; else if (ben) { let g = 9; for (const q of canh) g = Math.min(g, xaOO(o, q.o)); d = -g * 1.4 + r() * 0.7; } else d = Math.min(1.6, xaNhat(o)) + r() * 0.5; if (s >= 0 && !ngoai[s] && cao > 1.35) d -= 0.9; /* vách ngăn chỉ vẽ cao 1,24 m: tủ cao dựa vào đó lộ lưng sang phòng bên */ for (const q of giong) d -= 2.2 / (0.6 + xaOO(o, q.o)); ke.push({ o, yaw, x, y, d }); };
      const B = K.b, W = B[1] - B[0], cxB = (B[0] + B[1]) / 2;
      if (kieu === 's') { for (const yaw of Math.abs(W - (B[5] - B[4])) < 0.1 ? [0] : [0, 1.5707963]) for (let x = x0 + 0.3; x < x1; x += 0.3) for (let y = y0 + 0.3; y < y1; y += 0.3) ung(x, y, yaw, -1); }
      else for (let s = 0; s < 4; s++) { const yaw = [Math.PI, -1.5707963, 0, 1.5707963][s], doc = s % 2 === 1, [a, e] = doc ? [y0, y1] : [x0, x1], lui = B[4]; for (let u = a + W / 2; ; u += 0.2) { const cuoi = u > e - W / 2, p = cuoi ? e - W / 2 : u; if (p < a + W / 2 - 1e-6) break; /* lưng sát vách */ if (s === 2) ung(p - cxB, y1 + lui, 0, 2); else if (s === 0) ung(p + cxB, y0 - lui, yaw, 0); else if (s === 1) ung(x1 + lui, p - cxB, yaw, 1); else ung(x0 - lui, p + cxB, yaw, 3); if (cuoi) break; } }
      const h = ke.sort((p, q) => q.d - p.d).find((q) => duoc(q.o)); if (!h) continue; ghi(ten, h);
    }
  });
  return out.sort((p, q) => p.thu - q.thu);
}
