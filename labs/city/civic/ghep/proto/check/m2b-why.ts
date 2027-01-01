// Vì sao cấp thành phố học không thấy lợi: mỗi cách được thử mấy lần, và niềm tin cuối ván có đi theo mức đỡ thật không. Đọc lại các ván trong civic/out, không chạy ván mới. node check/m2b-why.ts
import { readdirSync, readFileSync } from 'node:fs';
import type { Run } from './civ-run.ts';
import { num } from './setup.ts';
const dir = new URL('../../out/', import.meta.url), R = readdirSync(dir).filter((f) => /^modern-(learn|blind)-\d+-400-60\.json$/.test(f)).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as Run), L = R.filter((r) => r.mode === 'learn'), B = R.filter((r) => r.mode === 'blind');
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), cor = (p: [number, number][]) => { const a = avg(p.map((x) => x[0])), b = avg(p.map((x) => x[1])); let s = 0, u = 0, v = 0; for (const [x, y] of p) { s += (x - a) * (y - b); u += (x - a) ** 2; v += (y - b) ** 2; } return s / Math.sqrt(u * v || 1); };
const T = new Map<string, [number, number]>(); for (const r of B) for (const [k, v] of Object.entries(r.n)) if (k.startsWith('thử ') && k.includes('|')) { const id = k.slice(4), p = T.get(id) ?? [0, 0]; T.set(id, [p[0] + v, p[1] + r.n[`đỡ ${id}`]]); }
console.log('khoá niềm tin mẫu:', L[0].know[0]?.k, '| khoá sự thật mẫu:', [...T.keys()][0]);
for (const [name, lv] of [['thành phố', 'city'], ['hộ', 'kin']]) {
  let pick = 0; const per: number[] = []; const again: number[] = [];
  for (const r of L) { const C = new Map<string, number>(); for (const [k, v] of Object.entries(r.n)) if (k.startsWith(`chọn `)) { const [, l, ...id] = k.slice(5).split('|'); if (l !== lv) continue; const q = id.join('|'); C.set(q, (C.get(q) ?? 0) + v); pick += v; } per.push(...C.values()); again.push([...C.values()].reduce((a, v) => a + Math.max(0, v - 2), 0)); }
  const pts: [number, number][] = []; for (const r of L) for (const b of r.know) { const hit = [...T].find(([k]) => k === b.k) ?? [...T].find(([k]) => k.startsWith(lv + '|') && b.k.startsWith(lv + '|') && k.split('|').at(-1) === b.k.split('|').at(-1)); if (hit && hit[0].startsWith(lv + '|') && hit[1][0] >= 5 && b.n > 1.5) pts.push([b.m, hit[1][1] / hit[1][0]]); }
  console.log(`${name}: ${num(pick / L.length, 1)} lần chọn mỗi ván, mỗi cặp vấn đề và cách được thử ${num(avg(per), 1)} lần trong 60 năm, ${num((100 * again.reduce((a, b) => a + b, 0)) / pick)}% lần chọn là từ lần thứ ba trở đi; niềm tin so với mức đỡ thật: tương quan ${num(cor(pts), 2)} (${pts.length} điểm)`);
}
