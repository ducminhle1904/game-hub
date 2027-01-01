// Lấy luật và câu kể của `world` về lõi: node _tools/lay-luat.mjs. Sinh core/catalog.ts và core/cau-ke.json. Thêm loại mới thì thêm mã vào CUỐI danh sách, vì gói gửi cho phần vẽ dùng số thứ tự.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { EVENTS } from '../../world/events/data-v2.mjs';
const IDS = `phai-long tam-su dung-bia tra-no le-nha-ben doan-tu den-doi-mau gop-hui cuoi-trong-lop com-ca-ngo hop-mat-ho tro-dua-xuong tro-cu-ve do-dau anh-em-gop-von vuon-chung nha-hoang bat-tay dung-ra-che tuan-dem bua-banh-cuu-hoa so-no-cho hat-ve-khuya lop-toi bua-trua-chung doi-ca-giup tron-hoc
la-thu-gio-hoc hoc-gioi kich-truong ban-banh-gay-quy nghi-vi-tuyet tan-truong hoc-bong khach-quen mon-cuoi mac-ca em-be-duoi-ban an-thu quan-dong ong-ba-ke cong-thuc-ba dat-ten nuoi-thu nau-chay tiec-bat-ngo hai-nha-gap gui-tien-ve buoc-lon
xach-do-giup choi-co ngoi-hien cau-ca trong-cay thang-ba-nam nha-moi-ve-ngo xuc-tuyet-ho tre-khoi-nghiep thu-cung-lac thanh-tho-gioi thuong-mua tiec-nghi-huu thu-cho-nguoi-xa nguoi-cua-nam`.split(/\s+/);
const W = new URL('../../world/events/', import.meta.url), J = JSON.parse(readFileSync(new URL('cau-ke.json', W), 'utf8')), V = JSON.parse(readFileSync(new URL('vung.json', W), 'utf8')), S = ['xuan', 'ha', 'thu', 'dong'], mua = {}; for (const c of V.calendar) for (const x of c.events) (mua[x] ??= []).push(S.indexOf(c.s));
const mood = { joy: 0.7, warm: 0.8, plain: 0.2, tense: -0.4, sad: -0.7 }, rows = IDS.map((id) => { const e = EVENTS.find((x) => x.id === id); if (!e) throw new Error('không có loại ' + id); if (!J.say[J.same[id] ?? id]) throw new Error('chưa có câu cho ' + id);
  const B = J.say[J.same[id] ?? id], cast = B[B.length - 1].cast; return `  { id: '${id}', level: '${e.level}', v: ${mood[e.mood]}, co: ${e.co}, nhip: ${e.nhip}, cast: ${JSON.stringify(cast)}, can: ${JSON.stringify(e.can)}, mot: ${JSON.stringify(e.mot)}, de: ${JSON.stringify(e.de)}, ghi: ${JSON.stringify(e.ghi)}, xoa: ${JSON.stringify(e.xoa)}${mua[id] ? `, mua: ${JSON.stringify(mua[id])}` : ''}${e.khi?.length ? `, khi: ${JSON.stringify(e.khi)}` : ''} },`; });
writeFileSync(new URL('../r2/core/catalog.ts', import.meta.url), `// Máy sinh bằng _tools/lay-luat.mjs từ dữ liệu của \`world\`. Đừng sửa tay.
/** \`cast\`: vai của {0}, {1}; \`can\`, \`mot\`, \`de\`: trạng thái phải có, cần một trong, có thì dễ xảy ra hơn; \`ghi\`, \`xoa\`: trạng thái để lại, gỡ bỏ; \`nhip\`: số lần mỗi năm cho 1.000 dân; \`mua\`: chỉ có trong mùa đó; \`khi\`: thời kỳ phải có, hay chưa có, thứ gì */
export interface Row { id: string; level: string; v: number; co: number; nhip: number; cast: string[]; can: string[]; mot: string[]; de: string[]; ghi: string[]; xoa: string[]; mua?: number[]; khi?: string[] }
export const CATALOG: readonly Row[] = [
${rows.join('\n')}
];
`); copyFileSync(new URL('cau-ke.json', W), new URL('../r2/core/cau-ke.json', import.meta.url)); console.log(`${rows.length} loại`);
