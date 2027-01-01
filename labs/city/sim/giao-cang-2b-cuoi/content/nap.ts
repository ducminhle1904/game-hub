// Nạp nội dung vùng bờ Đông Bắc nước Mỹ: tên nơi, tên nghề, tên người, bệnh và tỉ lệ chết thời đầu. `civic` và `sim` dùng chung đúng file này.
// Chỉ nhập KIỂU từ era/era.ts và dữ liệu ở content/world. Đừng nhập gì của civ/ hay core/. Người giữ: nhóm civic. Đổi ở đây rồi báo `sim` chép lại.
// Cần cạnh nó: world/vung.json, world/ten-nguoi.mjs, world/ten-nguoi.d.mts.
import type { Era, IllDef, VenueDef } from '../era/era.ts';
import VUNG from './world/vung.json' with { type: 'json' };
import { CHUNG, GOC } from './world/ten-nguoi.mjs';

const PLACES = VUNG.places as unknown as Record<string, Record<string, { is: string; names: string[] }>>;
/** nghề thời đầu: chữ trung cổ sang chữ thuộc địa. `rescue[...].role` phải đổi bằng cùng bảng này, không thì đội cứu hộ không tìm thấy người */
export const JOB: Record<string, string> = { 'thầy thuốc': 'bà lang', 'phu cáng': 'người khiêng cáng', 'lính canh': 'người tuần đêm', 'phu gánh nước': 'người giữ xô chữa cháy', 'mã phu': 'người giữ ngựa', 'thầy đồ': 'bà giáo', 'gia nhân': 'thư ký thị trấn', 'tu sĩ': 'mục sư' };
/** tên đội thời đầu */
export const UNIT0: Record<string, string> = { 'tốp lính canh': 'tốp tuần đêm', 'mã phu': 'người giữ ngựa' };
/** tên nơi theo `kind` của lõi, ở thời `when` ('medieval' là thuộc địa, 'modern', 'future'). Chỉ đổi chữ: số đo và mọi trường khác giữ nguyên. Không có trong vung.json thì để tên cũ */
export const local = <V extends VenueDef>(v: V, when: string, jobs = false): V => { const p = PLACES[when]?.[v.kind]; return { ...v, ...(p ? { name: p.is, names: p.names } : {}), posts: jobs ? v.posts.map((x) => ({ ...x, role: JOB[x.role] ?? x.role })) : v.posts }; };
/** tên người theo chặng 0..4 (0 thuộc địa, 1 hơi nước, 2 điện khí, 3 hiện đại, 4 tương lai): mỗi gốc góp số tên đúng bằng phần trăm của nó. Gốc gác chỉ quyết định cái tên */
export const namesAt = (P: number): Era['names'] => { const last: string[] = [], first: [string[], string[]] = [[], []]; for (const g of GOC as { w: number[]; co?: string[][]; nay: string[][]; ho: string[] }[]) for (let k = 0; k < g.w[P]; k++) { last.push(g.ho[k % g.ho.length]); for (const sex of [0, 1] as const) { const L = P < 2 && g.co ? g.co[sex] : k % 5 < 3 && P > 1 ? (CHUNG as string[][])[sex] : g.nay[sex]; first[sex].push(L[(k * 7 + P) % L.length]); } } return { last, mid: [[''], ['']], first }; };
/** hai bệnh thời đầu. Bến cảng thuộc địa khổ vì đậu mùa: chủng đậu làm lây chậm lại, có thuốc chủng ngừa thì hết hẳn */
export const AGUE: IllDef = { id: 'ague', name: 'sốt rét', spread: 0.026, hatch: [0.6, 1.4], days: [1.2, 2.6], kill: 0.03, season: 1, perYear: 1.5, immune: false };
export const SMALLPOX: IllDef = { id: 'smallpox', name: 'đậu mùa', spread: 0.05, hatch: [0.6, 1.4], days: [1.5, 3], kill: 0.2, season: -1, perYear: 0.05, immune: true };
/** chết trong một năm: [tuổi, thời đầu, thời có y học đầy đủ] */
export const MORTAL: [number, number, number][] = [[0, 0.03, 0.004], [1, 0.01, 0.0007], [5, 0.004, 0.0005], [15, 0.004, 0.0006], [30, 0.007, 0.0012], [45, 0.014, 0.003], [55, 0.03, 0.008], [65, 0.07, 0.02], [75, 0.16, 0.055], [82, 0.28, 0.12], [90, 0.5, 0.27], [100, 0.75, 0.6]];
/** từng gốc ở chặng P: tỉ lệ, họ, tên gọi [nam, nữ]. Con cháu lấy tên theo gốc của họ cha, sáu phần mười lấy tên chung ở COMMON khi P trên 1 */
export const kinAt = (P: number): { id: string; w: number; last: string[]; first: [string[], string[]] }[] => (GOC as { id: string; w: number[]; co?: [string[], string[]]; nay: [string[], string[]]; ho: string[] }[]).filter((g) => g.w[P] > 0).map((g) => ({ id: g.id, w: g.w[P], last: g.ho, first: P < 2 && g.co ? g.co : g.nay }));
export const COMMON = CHUNG as [string[], string[]];
