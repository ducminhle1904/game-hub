import { run } from '../../sim/giao-cang/core/sim.ts';
import { YEAR } from '../../sim/giao-cang/core/types.ts';
import { town } from '../../sim/giao-cang/check/setup.ts';
const s = +process.argv[2], w = town(s, 1000, 'modern'); const o: string[] = [];
const q = () => { const M = w.hhs.filter((h) => h.who.length).map((h) => h.money).sort((a, b) => b - a), t = M.reduce((a, x) => a + Math.max(0, x), 0), k = (f: number, g: number) => Math.round(M.slice(Math.floor(M.length * f), Math.ceil(M.length * g)).reduce((a, x) => a + Math.max(0, x), 0) / t * 100); return `10% giàu ${k(0, .1)}%, nửa dưới ${k(.5, 1)}%, hết tiền ${M.filter((x) => x <= 0).length}/${M.length}`; };
o.push('đầu: ' + q()); for (const y of [5, 12]) { run(w, y * YEAR); o.push(`năm ${y}: ${q()}`); } console.log(s, o.join(' | '));
