// Kho đồ trong nhà (assets/do.bin, dựng bằng tools/bake-do.mjs) và cách chọn món: cùng một chỗ trên bản đồ, thời nào và nơi nào thì ra món của thời đó, nơi đó.
// Số hiệu, chỗ đặt, chỗ ngồi, đứng, nằm là của bản đồ; ở đây chỉ chọn hình và màu.
import { lin, type V3 } from './mesh.ts';

/** một món: chỗ bắt đầu và số đỉnh, ba danh sách tam giác [từ, số] (gần, gọn, bóng), màu gốc của mảng nhuộm được, hộp bao x0 x1 y0 y1 z0 z1 */
export interface Mon { v: number; n: number; i: [number, number][]; c?: V3; b: number[] }
export interface Kho { mon: Record<string, Mon>; v: DataView; i: Uint16Array }
export function docKho(a: ArrayBuffer): Kho {
  const d = new DataView(a); if (d.getUint32(0) !== 0x444f3031) throw new Error('do.bin sai dạng'); const n = d.getUint32(4, true), mon = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 8, n))) as Record<string, Mon>; let nv = 0; for (const k of Object.values(mon)) nv += k.n;
  const v0 = 8 + n, i0 = Math.ceil((nv * 14) / 8) * 8 + v0; return { mon, v: new DataView(a, v0, nv * 14), i: new Uint16Array(a, i0) };
}
/** file nén gzip sẵn vì máy chủ không tự nén `.bin`; máy chủ nào tự giải nén thì nhận thẳng */ export const moKho = async (a: ArrayBuffer): Promise<Kho> => docKho(new Uint8Array(a, 0, 1)[0] === 0x1f ? await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : a);
/** 0 thuộc địa, 1 hơi nước, 2 điện, 3 hiện đại, 4 tương lai */ export type Thoi = 0 | 1 | 2 | 3 | 4;
export interface Cho { /** loại nhà, loại phòng */ nha: string; sub: string; phong: string; thoi: Thoi; /** hạt của căn nhà và của món */ hat: number; i: number; /** món đứng ngay trước trong danh sách: ghế theo bàn nào */ truoc: string; /** tiệm bán gì */ hang: number }
/** tiệm bán gì, theo hạt của nhà: 0 tạp hoá, 1 sách, 2 áo quần, 3 bánh */ export const hangOf = (seed: number) => Math.abs(Math.floor(seed / 7)) % 4;

export const AN = new Set(['eatery', 'tavern', 'inn']), /** nhà xưởng */ XUONG = new Set(['factory', 'workshop', 'depot']);
/** tên món theo thời đã soi lại với nguồn: 1700 chưa có bảng đen, bảng đá, ghế Windsor, tủ kính; khoảng 1880 chưa có tủ Hoosier, máy cộng, đèn điện */
export function chon(m: string, q: Cho): string {
  const P = (...a: (string | string[])[]): string => { const v = a[Math.min(a.length - 1, q.thoi)]; return typeof v === 'string' ? v : v[Math.abs(q.i) % v.length]; }, nha = (...a: (string | string[])[]): string => { const v = a[Math.min(a.length - 1, q.thoi)]; return typeof v === 'string' ? v : v[Math.abs(q.hat) % v.length]; };
  switch (m) {
    case 'chair': if (q.truoc === 'desk' && q.nha !== 'landmark') return P('chair_c', 'chair_w', 'chair_d', 'chair_o', 'chair_f'); if (q.phong === 'hall') return P('chair_c', 'chair_s', 'chair_d', 'chair_p', 'chair_f'); if (AN.has(q.nha) && q.phong === 'dining') return nha('chair_c', 'chair_s', ['chair_s', 'chair_d'], ['chair_v', 'chair_m'], 'chair_f'); if (q.phong === 'office') return P('chair_c', 'chair_s', 'chair_d', 'chair_o', 'chair_f'); if (q.phong === 'dining') return P('chair_c', 'chair_s', 'chair_d', 'chair_p', 'chair_f'); return nha('chair_c', ['chair_s', 'chair_w'], ['chair_d', 'chair_s'], ['chair_m', 'chair_m', 'chair_v'], 'chair_f');
    case 'stool': if (q.phong === 'class') return P('stool_c', 'stool_s', 'stool_s', 'stool_k', 'stool_f'); return P('stool_c', 'stool_s', 'stool_m', 'stool_m', 'stool_f');
    case 'pew': return q.nha === 'worship' ? P('pew_c', 'pew_s', 'pew_s', 'pew_s', 'pew_f') : P('pew_c', 'pew_t', 'pew_t', 'pew_t', 'pew_f');
    case 'sofa': return nha('sofa_c', 'sofa_s', ['sofa_d', 'sofa_d', 'sofa_s'], ['sofa_m', 'sofa_n'], 'sofa_f');
    case 'table': if (AN.has(q.nha) && q.phong !== 'living') return P('ban_q', 'ban_q', 'ban_p', 'ban_p', 'ban_f'); if (q.phong === 'office') return P('ban_h', 'ban_h', 'ban_h', 'ban_i', 'ban_f'); if (q.phong === 'dining' || q.phong === 'hall') return P('ban_c', 'ban_h', 'ban_p', 'ban_p', 'ban_f'); return nha('ban_c', ['ban_s', 'ban_s'], ['ban_d', 'ban_s'], 'ban_m', 'ban_f');
    case 'desk': if (q.phong === 'class') return P('giay_c', 'giay_t', 'giay_t', 'giay_u', 'giay_f'); if (q.phong === 'ward') return P('giay_c', 'giay_t', 'giay_d', 'giay_m', 'giay_f'); return P('giay_c', ['giay_s', 'giay_t'], ['giay_d', 'giay_e', 'giay_d'], ['giay_m', 'giay_n'], ['giay_f', 'giay_g', 'giay_f']);
    case 'deskSmall': return P('hoc_c', 'hoc_s', 'hoc_s', 'hoc_m', 'hoc_f');
    case 'bench': return q.sub === 'garden' ? 'tho_v' : P('tho_c', XUONG.has(q.nha) && q.nha !== 'workshop' ? 'tho_h' : 'tho_c', 'tho_s', 'tho_m', 'tho_f');
    case 'stove': return q.phong === 'kitchen' && AN.has(q.nha) ? P('bep_c', 'bep_s', 'bep_r', 'bep_r', 'bep_f') : P('bep_c', 'bep_s', ['bep_d', 'bep_s', 'bep_d'], 'bep_m', 'bep_f');
    case 'sink': return P('chau_c', 'chau_s', 'chau_d', 'chau_m', 'chau_f');
    case 'counter': if (q.phong === 'kitchen') return P(['quay_c', 'quay_c2'], ['quay_p', 'quay_c2'], ['lanh_d', 'quay_s'], ['lanh_m', 'quay_m'], ['lanh_f', 'quay_f']); if (q.phong === 'dining' && AN.has(q.nha)) return P('bar_c', 'bar_s', ['bar_s', 'bar_d'][Math.abs(q.hat) % 2], ['bar_d', 'bar_m'][Math.abs(q.hat) % 2], 'bar_f'); if (q.phong === 'counter') return q.nha === 'market' ? P('tien_c', 'tien_s', 'tien_d', 'tien_k', 'tien_f') : P(['tien_c', 'quay_v'], ['tien_s', 'quay_t'], ['tien_d', 'quay_k'], ['tien_m', 'quay_k'], 'tien_f'); return P('tiep_c', 'tiep_c', 'tiep_c', 'tiep_m', 'tiep_f');
    case 'shelfShop': return q.nha === 'market' ? P('ke_c', 'ke_s', 'ke_t', ['ke_t', 'ke_t', 'ke_l'], 'ke_f') : q.thoi === 4 ? 'ke_f' : [P('ke_c', 'ke_s', 'ke_t', 'ke_t'), 'ke_b', q.thoi < 2 ? 'ke_v' : 'ke_a', q.thoi === 0 ? 'ke_g' : 'ke_w'][q.hang];
    case 'crate': if (q.phong === 'counter') return q.nha === 'market' ? P('rau', 'rau', 'rau', ['rau', 'dong'], 'rau_f') : q.thoi === 4 ? 'rau_f' : [q.thoi === 0 ? 'thung_b' : 'rau', 'ban_b', 'ban_a', 'rau'][q.hang]; return P(['thung_c', 'thung_b', 'thung_t'], ['thung_c', 'thung_t', 'thung_b'], ['thung_c', 'thung_t'], 'thung_m', 'thung_f');
    case 'shelf': return nha('tu_c', 'tu_v', ['tu_d', 'tu_s'], ['tu_m', 'tu_m', 'tu_n'], 'tu_f');
    case 'wardrobe': return P(['ao_c', 'ruong'], 'ao_s', ['ao_d', 'ao_s'], 'ao_m', 'ao_f');
    case 'cabinet': return P('thuoc_c', 'thuoc_s', 'thuoc_s', 'thuoc_m', 'thuoc_f');
    case 'bedDouble': return nha('doi_c', 'doi_s', ['doi_d', 'doi_s'], ['doi_m', 'doi_n'], 'doi_f');
    case 'bed': if (q.nha === 'hospital') return P('don_c', 'benh_s', 'benh_s', 'benh_m', 'benh_f'); if (q.nha === 'police' || q.nha === 'fire') return P('don_c', 'vong', 'vong', 'vong', 'don_f'); return nha('don_c', 'don_s', ['don_s', 'don_m'], 'don_m', 'don_f');
    case 'bunk': return P('tang_c', 'tang_s', 'tang_s', 'tang_m', 'tang_f');
    case 'lamp': return q.thoi === 0 ? ['soi', 'den_c'][Math.abs(q.hat) % 2] : P('', 'den_s', 'den_d', 'den_m', 'den_f');
    case 'podium': return P('buc_c', 'buc_h', 'buc_s', 'buc_m', 'buc_f'); case 'altar': return P('tho_0', 'tho_1', 'tho_1', 'tho_1', 'tho_4'); case 'board': return P('bang_0', 'bang_s', 'bang_s', 'bang_m', 'bang_f'); case 'bars': return P('song_c', 'song_s', 'song_s', 'song_s', 'song_f');
    case 'anvil': return P('de_c', 'de_c', 'de_c', 'de_m', 'de_f'); case 'keg': return P('bia_c', 'bia_c', 'bia_c', 'bia_m', 'bia_m');
    case 'machine': if (q.sub === 'mill') return 'coi'; if (q.sub === 'tank') return 'bom'; return P('may_c', ['may_s', 'may_d'], ['may_d', 'may_s'], ['may_m', 'may_r', 'may_m'], 'may_f');
    case 'vehicle': return q.nha === 'fire' ? P('xe_c', 'xe_s', 'xe_l2', 'xe_lua', 'xe_lua') : P('xe_ngua', 'xe_ngua', 'xe_b2', 'xe_buyt', 'xe_pod');
  }
  return m;
}
// ── màu vải, da, sơn: mỗi nhà lấy hai màu hợp nhau trong bảng của thời mình; ghế quanh một bàn cùng màu
const VAI: readonly (readonly number[])[] = [[0x8f4b3f, 0x4d5f78, 0x74806a, 0xa58a58, 0x6d5a4a], [0x6b3540, 0x4d5f50, 0x8a6a3c, 0x4b4f5c, 0x7c4a38], [0x6f4a36, 0x5d6b52, 0x4f5f70, 0x8a5b42, 0xa08a62], [0x76808a, 0x8d9a8a, 0xb0a48e, 0x5f7286, 0xa8765a, 0x6b6f74], [0xa9b49c, 0xc7b394, 0x8fa3ab, 0xb88f74, 0x9a94a8]].map((l) => [...l]), MON_SAC: Record<string, readonly number[]> = { rem0: [0xa39676, 0x8f8673, 0x848a90, 0x94705f], rem1: [0x74494a, 0x676e5f, 0x8f7c5a, 0x6e5f52], rem2: [0x8c8a72, 0xa39073, 0x828a87, 0x92705e], rem3: [0xd3c9b6, 0xb9bfbd, 0xa9b0a2, 0xc9b49a], rem4: [0xdcd8cb, 0xb9c4b2, 0xcdb89a, 0xb4bfc4], tham0: [0x84554a, 0x5f6876, 0x767e70], tham1: [0x6d3e38, 0x5d4238, 0x454d5a], tham2: [0x8a4438, 0x5a6b60, 0x6d5a4a], tham3: [0x8e9aa0, 0xa8866a, 0x7c8a78, 0xb0a48e], tham4: [0x9fb09a, 0xb99a7c, 0x8fa3ab], hoc: [0x62778a, 0x7f9a7c, 0xc08a52], chair_p: [0x62778a, 0x8f5a48, 0x6f8a72, 0xb08a4e], chair_v: [0x8a3b38, 0x3f6a6c, 0xa98a3f], stool_m: [0x8a3b38, 0x3f6a6c, 0xa98a3f] };
/** màu của mảng nhuộm được; `nhom`: 0 ghế dài, 1 ghế quanh bàn, 2 giường, 3 thứ khác */
export function nhuom(ten: string, thoi: Thoi, hat: number, nhom: number): V3 { const l = MON_SAC[ten] ?? MON_SAC[ten + thoi] ?? VAI[thoi], k = Math.abs(Math.imul(hat + 11, 0x9e37) >> 4); return lin(l[(k + nhom * (1 + (k % 2))) % l.length]); }
