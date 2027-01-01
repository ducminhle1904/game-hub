// Các món của đời sống: kiểu nơi chốn, xe, đội cứu hộ, bệnh. Mỗi món nói cần thành phố có gì (mã phát minh hay luật của `world`) thì mới xuất hiện, và nó thay món nào.
// Thêm một món là thêm một dòng ở đây, lõi không đổi. Số đo mượn từ hai file thời kỳ của `sim`.
import type { Era, IllDef, Offer, PostDef, Tag, VenueDef } from '../era/era.ts';
import type { Help } from '../core/types.ts';
import { MEDIEVAL } from '../era/medieval.ts';
import { MODERN } from '../era/modern.ts';
import { AGUE, COMMON, kinAt, local, MORTAL, namesAt, SMALLPOX, UNIT0 } from './nap.ts';

/** `line`: cùng dòng thì món sau thay món trước. `phase` 0..4 như `chang` của world */
export interface VenuePiece { id: string; line: string; phase: number; need: string[]; out: string[]; def: VenueDef; smoke?: number; /** chỉ dựng khi có người quyết định dựng (cách chữa), không tự mọc */ only?: true; /** đội cứu hộ đóng ở đây */ help?: Help; /** mượn bảng hiệu của kiểu nào bên `sim` */ sign?: string }
const M = (k: string) => local(MEDIEVAL.venues.find((v) => v.kind === k)!, 'medieval', true), H = (k: string) => local(MODERN.venues.find((v) => v.kind === k)!, 'modern');
const post = (role: string, n: number, per100: number, wage: number, shifts: number[], hours = 8, edu?: number, risk?: number): PostDef => ({ role, n, per100, wage, shifts, hours, ...(edu ? { edu } : {}), ...(risk ? { risk } : {}) });
const offer = (act: Offer['act'], give: Offer['give'], cost: number, dur: [number, number], hours: [number, number], booze?: number): Offer => ({ act, give, cost, dur, hours, ...(booze ? { booze } : {}) });
/** mỗi kiểu mới đứng ở loại mặt bằng nào trên bản đồ của `art` */
const SITE: Record<string, string> = { infirmary: 'hospital', 'graft-clinic': 'hospital', 'eye-post': 'police', rainhouse: 'fire', 'pod-depot': 'depot', 'memory-school': 'school', 'lot-hall': 'hall', 'food-tower': 'factory', mill: 'workshop', 'print-works': 'factory', 'think-house': 'office', masons: 'workshop', builders: 'workshop', supermarket: 'shop', nursery: 'shop', granary: 'workshop', 'youth-hall': 'eatery', 'tea-house': 'eatery' };
const mk = (kind: string, tag: Tag, name: string, names: string[], o: Partial<VenueDef>): VenueDef => ({ kind, site: SITE[kind], tag, name, names, per: 900, min: 1, zone: 0.5, cap: 60, income: 'none', offers: [], posts: [], ...o });
const as = (v: VenueDef, o: Partial<VenueDef>): VenueDef => ({ ...v, ...o });
const DAY3 = [6, 14, 22], FEAST = [offer('eat', { food: 130 }, 0, [25, 45], [0, 24]), offer('home', { fun: 2, company: 3 }, 0, [50, 150], [0, 24])];

export const VENUES: VenuePiece[] = [
  // chữa bệnh
  { id: 'abbey', line: 'heal', phase: 0, need: [], out: [], help: 'med', def: M('abbey') },
  { id: 'infirmary', line: 'heal', phase: 2, need: ['vaccine'], out: ['abbey'], help: 'med', def: mk('infirmary', 'heal', 'nhà thương thành phố', ['nhà thương Cửa Đông', 'nhà thương Gạch Trắng'], { per: 1500, zone: 0.4, cap: 22, income: 'public', posts: [post('thầy thuốc', 3, 0.22, 6, [6, 14, 22], 8, 0.55), post('phu cáng', 4, 0.4, 3.6, DAY3), post('cô chăm bệnh', 2, 0.25, 3.4, DAY3, 8, 0.3)] }) },
  { id: 'hospital', line: 'heal', phase: 3, need: ['ambulance'], out: ['abbey', 'infirmary'], help: 'med', def: H('hospital') },
  { id: 'graft-clinic', line: 'heal', phase: 4, need: ['tissue-print'], out: ['hospital', 'infirmary', 'abbey'], help: 'med', def: mk('graft-clinic', 'heal', 'viện in mô', ['viện in mô Sao Hôm'], { per: 1700, zone: 0.35, cap: 34, income: 'public', posts: [post('thầy ghép mô', 4, 0.2, 7.4, [7, 15, 23], 8, 0.62), post('người trông máy bay', 3, 0.3, 4.6, DAY3), post('người chăm', 2, 0.2, 4, DAY3, 8, 0.4)] }) },
  // giữ trật tự
  { id: 'watch', line: 'law', phase: 0, need: [], out: [], help: 'law', def: M('watch') },
  { id: 'police', line: 'law', phase: 2, need: ['newspaper'], out: ['watch'], help: 'law', def: H('police') },
  { id: 'eye-post', line: 'law', phase: 4, need: ['camera-net', 'self-drive'], out: ['police', 'watch'], help: 'law', def: mk('eye-post', 'law', 'trạm mắt phố', ['trạm mắt phố'], { per: 1700, zone: 0.4, cap: 40, income: 'public', posts: [post('người canh màn', 3, 0.35, 4.8, DAY3, 8, 0.4)] }) },
  // chữa cháy
  { id: 'wellhouse', line: 'fire', phase: 0, need: [], out: [], help: 'fire', def: M('wellhouse') },
  { id: 'firehouse', line: 'fire', phase: 2, need: ['pump', 'steam'], out: ['wellhouse'], help: 'fire', def: H('firehouse') },
  { id: 'rainhouse', line: 'fire', phase: 4, need: ['rain-maker'], out: ['firehouse', 'wellhouse'], help: 'fire', def: mk('rainhouse', 'fire', 'trạm mưa', ['trạm mưa'], { per: 1700, zone: 0.5, cap: 30, income: 'public', posts: [post('thợ gọi mưa', 5, 0.25, 4.8, DAY3, 8, 0.4)] }) },
  // dọn đường
  { id: 'stable', line: 'tow', phase: 0, need: [], out: [], help: 'tow', def: M('stable') },
  { id: 'garage', line: 'tow', phase: 3, need: ['car'], out: ['stable'], help: 'tow', def: H('garage') },
  { id: 'pod-depot', line: 'tow', phase: 4, need: ['self-drive'], out: ['garage', 'stable'], help: 'tow', def: mk('pod-depot', 'tow', 'bến xe tự lái', ['bến xe tự lái'], { per: 1700, zone: 0.8, cap: 16, income: 'public', posts: [post('thợ máy', 3, 0.1, 4.4, [6, 13, 21], 8, 0.4)] }) },
  // dạy học
  { id: 'scriptorium', line: 'teach', phase: 0, need: [], out: [], def: M('scriptorium') },
  { id: 'school', line: 'teach', phase: 2, need: ['print'], out: ['scriptorium'], def: H('school') },
  { id: 'memory-school', line: 'teach', phase: 4, need: ['memory-copy'], out: ['school', 'scriptorium'], def: mk('memory-school', 'teach', 'trường chép ký ức', ['trường Mây Nhớ'], { per: 800, zone: 0.5, cap: 260, rest: true, income: 'public', posts: [post('người dẫn học', 2, 0.8, 4.8, [7.5], 8.5, 0.58)] }) },
  // toà quyền: kiểu cai trị nào thì nhà ấy
  { id: 'keep', line: 'hall', phase: 0, need: [], out: [], def: M('keep') },
  { id: 'townhall', line: 'hall', phase: 2, need: ['@mayor'], out: ['keep', 'lot-hall'], def: H('townhall') },
  { id: 'lot-hall', line: 'hall', phase: 4, need: ['@lots'], out: ['townhall', 'keep'], def: mk('lot-hall', 'hall', 'nhà rút thăm', ['nhà rút thăm'], { per: 9000, zone: 0, cap: 120, income: 'public', offers: FEAST, posts: [post('viên chức', 3, 0.28, 4.8, [8], 8, 0.5)] }) },
  // làm ra hàng bán đi: dòng tay chân
  { id: 'field', line: 'land', phase: 0, need: [], out: [], def: M('field') },
  { id: 'food-tower', line: 'land', phase: 4, need: ['food-tower'], out: ['field'], def: mk('food-tower', 'make', 'tháp trồng', ['tháp trồng Lá Xanh', 'tháp trồng Mười Tầng'], { per: 700, min: 0, zone: 0.9, cap: 160, rest: true, income: 'export', yield: 6.6, posts: [post('người chăm vườn', 6, 7, 3.9, [6.5], 8, undefined, 0.5)] }) },
  { id: 'workshop', line: 'craft', phase: 0, need: [], out: [], smoke: 0.4, def: M('workshop') },
  { id: 'mill', line: 'craft', phase: 2, need: ['steam'], out: ['workshop'], smoke: 1, def: mk('mill', 'make', 'xưởng máy', ['xưởng máy Ống Khói Đôi', 'xưởng kéo sợi Bến Than', 'lò đúc Đỏ Lửa', 'xưởng máy Còi Sớm'], { per: 420, zone: 0.9, cap: 180, rest: true, income: 'export', yield: 5.9, posts: [post('thợ máy', 6, 14, 3.5, [6, 6, 14], 9, undefined, 2), post('cai xưởng', 1, 0.8, 5, [6], 9, 0.35)] }) },
  { id: 'factory', line: 'craft', phase: 3, need: ['dynamo', 'factory-line'], out: ['mill', 'workshop'], smoke: 0.7, def: H('factory') },
  { id: 'print-works', line: 'craft', phase: 4, need: ['helper-bot'], out: ['factory', 'mill', 'workshop'], def: mk('print-works', 'make', 'xưởng in vật', ['xưởng in vật Số Không', 'xưởng in vật Tơ Nhện'], { per: 420, zone: 0.8, cap: 140, rest: true, income: 'export', yield: 6.6, posts: [post('người canh máy', 5, 10, 4.1, [7, 7, 14.5], 8, undefined, 0.6)] }) },
  // dòng bàn giấy
  { id: 'office', line: 'desk', phase: 3, need: ['telephone'], out: [], def: H('office') },
  { id: 'think-house', line: 'desk', phase: 4, need: ['memory-copy'], out: ['office'], def: mk('think-house', 'make', 'nhà nghĩ', ['nhà nghĩ Vòm Kính', 'nhà nghĩ Bờ Sương'], { per: 420, zone: 0.2, cap: 160, rest: true, income: 'export', yield: 7.2, posts: [post('người nghĩ', 4, 11, 4.8, [8, 8, 9.5], 7.5, 0.52)] }) },
  // thợ xây
  { id: 'masons', line: 'build', phase: 0, need: [], out: [], def: mk('masons', 'works', 'đội thợ xây', ['đội thợ xây Bay Thẳng', 'đội thợ xây Dây Dọi', 'đội thợ xây Gạch Ấm'], { per: 700, zone: 0.7, cap: 60, rest: true, income: 'build', posts: [post('thợ xây', 4, 1.3, 3.8, [6], 9, undefined, 1.7)] }) },
  { id: 'builders', line: 'build', phase: 3, need: ['iron-frame', 'engine'], out: ['masons'], def: mk('builders', 'works', 'công ty xây dựng', ['công ty xây dựng Cần Cẩu', 'công ty xây dựng Nền Móng'], { per: 800, zone: 0.7, cap: 60, rest: true, income: 'build', posts: [post('thợ xây', 4, 1.1, 4.2, [6.5], 8.5, undefined, 1.3)] }) },
  // mua bán
  { id: 'market', line: 'shop', phase: 0, need: [], out: [], def: M('market') },
  { id: 'shop', line: 'shop', phase: 2, need: ['glass', 'ledger', 'rail'], out: ['market'], def: H('shop') },
  { id: 'supermarket', line: 'shop', phase: 3, need: ['supermarket'], out: ['market', 'shop'], def: mk('supermarket', 'shop', 'siêu thị', ['siêu thị Hạt Gạo', 'siêu thị Đèn Trắng', 'siêu thị Bốn Mùa'], { per: 420, zone: 0.4, cap: 70, income: 'retail', costK: 0.62, offers: [offer('shop', { fun: 6 }, 15, [15, 40], [7, 22])], posts: [post('bán hàng', 5, 0.3, 3.3, [7, 14], 8)] }) },
  { id: 'inn', line: 'food', phase: 0, need: [], out: [], def: M('inn') },
  { id: 'diner', line: 'food', phase: 2, need: ['gas-lamp'], out: ['inn'], def: H('diner') },
  { id: 'tavern', line: 'booze', phase: 0, need: [], out: [], def: M('tavern') },
  { id: 'bar', line: 'booze', phase: 3, need: ['light-bulb', 'fridge'], out: ['tavern'], def: H('bar') },
  // chỗ chung
  { id: 'square', line: 'green', phase: 0, need: [], out: [], def: M('square') },
  { id: 'park', line: 'park', phase: 0, need: [], out: [], def: H('park') },
  { id: 'stop', line: 'stop', phase: 3, need: ['bus'], out: [], def: H('stop') },
  { id: 'church', line: 'pray', phase: 0, need: [], out: [], def: M('church') },
  { id: 'graveyard', line: 'grave', phase: 0, need: [], out: [], def: as(M('graveyard'), { cap: 400 }) },
  { id: 'towngate', line: 'gate', phase: 0, need: [], out: [], def: M('towngate') },
  { id: 'station', line: 'gate', phase: 2, need: ['rail'], out: ['towngate'], def: as(H('station'), { name: 'nhà ga' }) },
  { id: 'sky-port', line: 'gate', phase: 4, need: ['air-taxi'], out: ['station', 'towngate'], def: as(H('station'), { kind: 'sky-port', name: 'sân bay mái' }) },
  // chỉ dựng khi có người quyết
  { id: 'nursery', line: 'care', phase: 1, need: [], out: [], only: true, def: mk('nursery', 'care', 'nhà trẻ', ['nhà trẻ Cầu Vồng', 'nhà trẻ Hạt Đậu'], { cap: 60, zone: 0.5, income: 'public', posts: [post('cô giữ trẻ', 4, 0, 3.6, [7], 9)] }) },
  { id: 'granary', line: 'store', phase: 0, need: [], out: [], only: true, def: mk('granary', 'store', 'kho lương', ['kho lương Cửa Bắc'], { cap: 20, zone: 0.6, income: 'public', posts: [post('người giữ kho', 2, 0, 3.6, [7], 9)] }) },
  { id: 'youth-hall', line: 'club', phase: 1, need: [], out: [], only: true, def: mk('youth-hall', 'club', 'nhà chung của người trẻ', ['nhà chung Tường Vẽ'], { cap: 120, zone: 0.4, income: 'public', offers: [offer('stroll', { fun: 26, company: 22 }, 0, [50, 130], [14, 23])], posts: [post('người trông nhà', 2, 0, 3.4, [14], 9)] }) },
  { id: 'tea-house', line: 'tea', phase: 0, need: [], out: [], only: true, def: mk('tea-house', 'tea', 'quán trà người già', ['quán trà Ấm Lớn'], { cap: 50, zone: 0.4, income: 'public', offers: [offer('stroll', { fun: 18, company: 26 }, 0, [50, 120], [7, 19])], posts: [post('người pha trà', 1, 0, 3.2, [7], 9)] }) },
];
/** kiểu nhà ở: `v` bề ngoài, trần tầng là do hằng số `floors` */
export const HOMES: { id: string; name: string; phase: number; need: string[] }[] = [
  { id: 'thatch', name: 'nhà ván', phase: 0, need: [] }, { id: 'tile', name: 'nhà gạch', phase: 1, need: ['brick'] }, { id: 'brick', name: 'nhà gạch khung sắt', phase: 2, need: ['iron-frame'] }, { id: 'flat', name: 'nhà ống và chung cư', phase: 3, need: ['lift'] }, { id: 'grown', name: 'nhà mọc', phase: 4, need: ['grow-house'] },
];
export const RIDES: { id: string; need: string[]; phase: number; name: string; verb: string; own: number; risk: number; age: number; price: number }[] = [
  { id: 'horse', need: [], phase: 0, name: 'ngựa', verb: 'cưỡi ngựa', own: 0.16, risk: 0.7, age: 15, price: 380 },
  { id: 'car', need: ['car'], phase: 3, name: 'xe hơi', verb: 'lái xe', own: 0.5, risk: 1.5, age: 18, price: 420 },
  { id: 'pod', need: ['self-drive'], phase: 4, name: 'xe tự lái', verb: 'ngồi xe tự lái', own: 0.5, risk: 1.5, age: 16, price: 420 },
];
/** tốc độ gốc của đội cứu hộ, chưa nhân `rescuev` */
export const CREWS: Record<Help, { need: string[]; unit: string; v: number; ready: number; crew: number; seats: number; per: number; /** chưa có xe: đi theo lối đi bộ */ foot?: true }[]> = {
  med: [{ need: [], unit: 'cáng thương', v: 4.5, ready: 60, crew: 2, seats: 1, per: 400, foot: true }, { need: ['horse-tram'], unit: 'xe ngựa cứu thương', v: 7, ready: 90, crew: 2, seats: 2, per: 450 }, { need: ['ambulance'], unit: 'xe cứu thương', v: 14, ready: 75, crew: 1, seats: 2, per: 480 }, { need: ['med-drone'], unit: 'máy bay cứu thương', v: 16, ready: 40, crew: 1, seats: 2, per: 560 }],
  law: [{ need: [], unit: UNIT0['tốp lính canh'], v: 4.5, ready: 60, crew: 2, seats: 2, per: 500, foot: true }, { need: ['bicycle'], unit: 'cảnh sát đạp xe', v: 7, ready: 60, crew: 1, seats: 1, per: 560 }, { need: ['car'], unit: 'xe cảnh sát', v: 14, ready: 60, crew: 1, seats: 2, per: 600 }],
  fire: [{ need: [], unit: 'đội gánh nước', v: 4.2, ready: 90, crew: 3, seats: 0, per: 400, foot: true }, { need: ['pump', 'steam'], unit: 'xe bơm ngựa kéo', v: 6.5, ready: 110, crew: 3, seats: 0, per: 500 }, { need: ['car'], unit: 'xe cứu hoả', v: 12, ready: 110, crew: 2, seats: 0, per: 600 }],
  tow: [{ need: [], unit: UNIT0['mã phu'], v: 3.5, ready: 180, crew: 1, seats: 0, per: 1500 }, { need: ['car'], unit: 'xe kéo', v: 6.5, ready: 240, crew: 1, seats: 0, per: 1500 }],
};
export const ILLS: { need: string[]; until: string; ill: IllDef }[] = [
  { need: [], until: 'sewer', ill: MEDIEVAL.ills.find((x) => x.id === AGUE.id)! },
  { need: [], until: 'vaccine', ill: SMALLPOX },
  { need: ['steam'], until: '', ill: { ...MODERN.ills[0], spread: 0.042 } }, { need: ['vaccine'], until: '', ill: { ...MODERN.ills[1], spread: 0.062 } }, { need: ['dome'], until: '', ill: { id: 'moss-lung', name: 'phổi rêu', spread: 0.03, hatch: [0.6, 1.4], days: [1.5, 3], kill: 0.02, season: -1, perYear: 0.4, immune: true } },
];
export const NAMES: { from: number; names: Era['names'] }[] = [0, 0.9, 1.8, 2.7, 3.6].map((from, P) => ({ from, names: { ...namesAt(P), kin: kinAt(P), ...(P > 1 ? { common: COMMON } : {}) } }));
/** nghề gọi khác đi khi người làm là đàn ông; chuyến buýt (bản đồ chưa mở tuyến nào thì không ai đợi) */
export const HIM = MEDIEVAL.him, BUS = MODERN.bus!;
export { MORTAL };
