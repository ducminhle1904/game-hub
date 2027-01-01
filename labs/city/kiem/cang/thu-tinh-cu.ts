import { run } from '../../sim/giao-cang-2b/core/sim.ts';
import { YEAR } from '../../sim/giao-cang-2b/core/types.ts';
import { town } from '../../sim/giao-cang-2b/check/setup.ts';
// Tuổi hai bên ở mọi sự kiện tình cảm: thư tình giờ học lệch mấy tuổi, chuyện yêu có ai dưới 18 không.
const [s, n, era] = [+process.argv[2], +process.argv[3], process.argv[4] as 'modern'], w = town(s, n, era);
const LOVE = new Set(['phai-long', 'date', 'propose', 'wed', 'affair', 'refuse', 'lam-mai']);
let nho = 0, thu = 0, lech3 = 0, toi = 0, yeu = 0, duoi18 = 0, seen = 0; const ca: string[] = [];
for (let y = 1; y <= 12; y++) {
  run(w, y * YEAR);
  for (; seen < w.log.length; seen++) {
    const e = w.log[seen]; if (!e || e.who.length < 2) continue;
    const [a, b] = e.who.slice(-2).map((i) => (e.t - w.people[i].born) / YEAR);
    if (e.k === 'la-thu-gio-hoc') { thu++; const d = Math.abs(a - b); toi = Math.max(toi, d); if (d > 3) lech3++; }
    else if (LOVE.has(e.k)) { yeu++; const [p, q] = e.who.slice(-2), m = w.log.find((x) => x && x.k === 'met' && x.who.includes(p) && x.who.includes(q)), t0 = Math.min(m ? m.t : Infinity, w.people[p].rel.get(q)?.t0 ?? Infinity); if (Math.abs(a - b) > 3 && t0 < Infinity && (t0 - Math.max(w.people[p].born, w.people[q].born)) / YEAR < 18) { nho++; if (ca.length < 4) ca.push(`quen từ nhỏ: ${e.k} ${a.toFixed(1)}/${b.toFixed(1)}`); } if (Math.min(a, b) < 18) { duoi18++; if (ca.length < 4) ca.push(`${e.k} ${a.toFixed(1)}/${b.toFixed(1)}`); } }
  }
}
console.log(era, s, `thư tình ${thu}, lệch trên 3 tuổi ${lech3}, lệch nhất ${toi.toFixed(1)} | chuyện yêu ${yeu}, có người dưới 18: ${duoi18}, quen từ lúc nhỏ mà lệch trên 3 tuổi: ${nho}`, ca.join('; '));
