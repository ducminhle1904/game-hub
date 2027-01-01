// Liệt kê mọi cặp (loại, lý do) mà ke() chịu gắn, để đọc bằng mắt xem lý do có hợp không
import { readFileSync } from 'node:fs'; import { EVENTS } from '../events/data-v2.mjs'; import { ke } from './ke.mjs';
const J = JSON.parse(readFileSync(new URL('../events/cau-ke.json', import.meta.url))), p = (goi, nu, qh) => ({ goi, nu, tuoi:30, biet:true, qh });
for (const e of EVENTS) { const id = J.same[e.id] ?? e.id, o = []; for (const w of new Set([...e.can, ...e.mot, ...e.de])) for (let i = 0; i < 12; i++) { const r = ke(J, id, { loai:e.id, who:[p('An', 1), p('Bo', 0, 'ban'), p('Cy', 0)], pick:i, n:'N', Q:'Q', x:'x', nx:'x', t:'t', u:'u', xe:'lái xe', P:'', why:[w] }); if (r.ly) { o.push(`${w}: ${r.cau}`); break; } } if (o.length) console.log(e.id + ' > ' + o.join(' / ')); }
