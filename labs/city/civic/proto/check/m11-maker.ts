// Phép kiểm: món nào cũng phải do người đúng nghề nghĩ ra. Bảng dưới viết riêng, không gọi `fitsTrade`, để lõi sai thì ở đây thấy.
// node check/m11-maker.ts <thư mục con của out, '' là gốc> [xuất phát]. Đọc các ván đã chạy
import { readdirSync, readFileSync } from 'node:fs';
import { INV } from '../content/index.ts';
import type { Run } from './civ-run.ts';
const [tag = '', start = 'medieval'] = process.argv.slice(2), dir = new URL(`../../out/${tag ? tag + '/' : ''}`, import.meta.url);
/** nghề không bao giờ nghĩ ra thứ thuộc lĩnh vực này */
const NEVER: Record<string, string[]> = { field: ['power', 'move', 'home', 'word', 'craft', 'health', 'rule'], masons: ['food', 'word', 'health', 'power', 'craft', 'rule'], builders: ['food', 'word', 'health', 'power', 'craft', 'rule'], church: ['power', 'move', 'home', 'craft', 'food', 'health', 'word', 'rule'], watch: ['power', 'home', 'food', 'health', 'word'], tavern: ['power', 'move', 'home', 'health', 'craft'], market: ['power', 'move', 'health'], abbey: ['power', 'move', 'home', 'craft'], infirmary: ['power', 'move', 'home', 'craft'], hospital: ['power', 'move', 'home', 'craft'] };
/** người làm ruộng thấy gió, thấy gỗ, thấy đất, thấy mùa */
const OK = new Set(['field|windmill', 'field|sawmill', 'field|fertilizer', 'field|almanac']);
let n = 0; const bad: string[] = [], who: Record<string, number> = {};
for (const f of readdirSync(dir).filter((f) => f.startsWith(`${start}-`) && f.endsWith('.json'))) { const r = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Run; for (const k in r.n) { if (!k.startsWith('người nghĩ ')) continue; const [id, kind] = k.slice(11).split('|'); n += r.n[k]; who[kind] = (who[kind] ?? 0) + r.n[k]; if (kind === '-' || (NEVER[kind]?.includes(INV[id].field) && !OK.has(`${kind}|${id}`))) bad.push(`seed ${r.seed}: ${kind} nghĩ ra ${id} (${INV[id].name})`); } }
console.log(`${n} phát minh. Nơi nghĩ ra: ${Object.entries(who).sort((a, b) => b[1] - a[1]).map(([k, x]) => `${k} ${x}`).join(', ')}`); for (const b of bad.slice(0, 12)) console.log('HỎNG ' + b);
console.log(!n ? 'CHƯA CÓ SỐ' : bad.length ? `HỎNG ${bad.length}` : 'ĐẠT: 0 lần sai nghề'); process.exit(n && !bad.length ? 0 : 1);
