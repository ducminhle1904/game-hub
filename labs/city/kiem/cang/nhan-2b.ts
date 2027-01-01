import { run } from '../../sim/giao-cang-2b-cuoi/core/sim.ts';
import { YEAR } from '../../sim/giao-cang-2b-cuoi/core/types.ts';
import { town } from '../../sim/giao-cang-2b-cuoi/check/setup.ts';
// Nhận bản 2b: seed lạ, theo dõi dân, việc, tiền, tuổi trong chuyện yêu, thư tình. In dần để hết giờ vẫn có số.
const [s, n, era, years] = [+process.argv[2], +process.argv[3], process.argv[4] as 'modern', +process.argv[5]], w = town(s, n, era), T = Date.now();
const LOVE = new Set(['phai-long', 'date', 'propose', 'wed', 'affair', 'refuse']); let seen = 0, yeu = 0, d18 = 0, nho = 0, thu = 0, thuL = 0, lo = 1e9, hi = 0; const k: Record<string, number> = {};
const q = () => { const L = w.people.filter((p) => p.died < 0 && p.left < 0), A = L.map((p) => (w.t - p.born) / YEAR), ad = L.filter((p) => { const a = (w.t - p.born) / YEAR; return a >= 20 && a < 60; }), M = w.hhs.filter((h) => h.who.length).map((h) => Math.max(0, h.money)).sort((a, b) => b - a), t = M.reduce((a, x) => a + x, 0); lo = Math.min(lo, L.length); hi = Math.max(hi, L.length); return `dân ${L.length}, tuổi TB ${(A.reduce((a, b) => a + b, 0) / A.length).toFixed(0)}, có việc ${Math.round(ad.filter((p) => p.org >= 0).length / ad.length * 100)}%, 10% giàu giữ ${Math.round(M.slice(0, Math.ceil(M.length / 10)).reduce((a, x) => a + x, 0) / t * 100)}%`; };
const o = ['đầu: ' + q()]; let y = 0;
for (y = 1; y <= years && Date.now() - T < 75000; y++) { run(w, y * YEAR); q();
  for (; seen < w.log.length; seen++) { const e = w.log[seen]; if (!e) continue; k[e.k] = (k[e.k] ?? 0) + 1; if (e.who.length < 2) continue; const [i, j] = e.who.slice(0, 2), P = w.people[i], Q = w.people[j], a = (e.t - P.born) / YEAR, b = (e.t - Q.born) / YEAR;
    if (e.k === 'la-thu-gio-hoc') { thu++; if (Math.abs(a - b) > 2.01) thuL++; } else if (LOVE.has(e.k)) { yeu++; if (Math.min(a, b) < 18) d18++; const t0 = P.rel.get(j)?.t0 ?? Q.rel.get(i)?.t0; if (t0 !== undefined && Math.abs(a - b) > 3 && (t0 - Math.max(P.born, Q.born)) / YEAR < 18) nho++; } } }
o.push(`năm ${y - 1}: ` + q());
console.log(`${era} ${s} (${n} người, ${((Date.now() - T) / 1000).toFixed(0)} giây): ${o.join(' → ')} | thấp nhất ${lo}, cao nhất ${hi}\n   yêu ${yeu}, dưới 18: ${d18}, quen từ nhỏ: ${nho}; thư tình ${thu}, lệch trên 2 tuổi: ${thuL} | cưới ${k.wed ?? 0}, sinh ${k.born ?? 0}, ly hôn ${k.divorce ?? 0}, mất ${k.die ?? 0}, va xe ${k.crash ?? 0}, cháy ${k.fire ?? 0}`);
