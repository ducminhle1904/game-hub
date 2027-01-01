// Bán kính bo vỉa nhỏ nhất để xe rẽ phải không leo vỉa, theo bề rộng lòng đường. Dùng: node --import <hook @hub/core> games/city/tools/bo-via.mjs
// Trục trước chạy thẳng, vào một cung tròn rồi chạy thẳng; trục sau bị kéo theo. Bác tài được chọn cung nào tốt nhất, miễn không gấp hơn sức bẻ lái, và được lệch ra hết phần trống trong làn của mình.
import { SPECS } from '../client/src/drive.ts';
const pull = (r, f, b) => { const dx = f[0] - r[0], dy = f[1] - r[1], l = Math.hypot(dx, dy) || 1; r[0] = f[0] - (dx / l) * b; r[1] = f[1] - (dy / l) * b; };
/** góc bẻ bánh trước lớn nhất, độ */ const STEER = { sedan: 38, pickup: 37, ambulance: 40, towtruck: 42, firetruck: 45, schoolbus: 45, citybus: 50 };
/** Vỉa bên phải là x = 0, đường vào đi theo +y, đường ra theo +x với vỉa y = 0; tâm bo ở (R, -R). `a`, `b`: trục trước cách vỉa bao xa ở đường vào, đường ra; `r`: bán kính cung; `la`, `lb`: từ vỉa tới tim đường */
export function sweep(S, a, b, la, lb, R, r) {
  const base = S.f - S.r, A = 22, arc = (r * Math.PI) / 2, F = (s) => (s < A ? [-a, b - r - A + s] : s < A + arc ? [r - a - Math.cos((s - A) / r) * r, b - r + Math.sin((s - A) / r) * r] : [r - a + (s - A - arc), b]);
  const rear = [-a, b - r - A - base]; let clear = 9, over = 0; const gap = ([x, y]) => (x < R && y > -R ? Math.hypot(x - R, y + R) - R : Math.max(-x, y));
  for (let s = 0; s < A + arc + 22; s += 0.1) { const f = F(s); pull(rear, f, base); const u = [(f[0] - rear[0]) / base, (f[1] - rear[1]) / base], at = (z, x) => [rear[0] + u[0] * (z - S.r) + u[1] * x, rear[1] + u[1] * (z - S.r) - u[0] * x];
    for (const z of [S.r, (S.r + S.f) / 2, S.f]) clear = Math.min(clear, gap(at(z, S.wide / 2))); // bánh và sườn; phần nhô trước mũi được quét trên vỉa
    for (const z of [S.len / 2, -S.len / 2]) { const q = at(z, -S.wide / 2), stop = R + 4.5; if (q[1] < -stop) over = Math.max(over, -q[0] - la); if (q[0] > stop) over = Math.max(over, q[1] - lb); } }
  return { clear, over };
}
/** nhỏ nhất mà bánh và sườn còn cách vỉa 15 cm. `park`: dải đậu xe giữa làn và vỉa ở đường vào, đường ra */
export function least(S, wa, wb, park = [0, 0]) {
  const k = (w) => Math.max(0, w / 4 - S.wide / 2 - 0.1), a = park[0] + wa / 4 + k(wa), b = park[1] + wb / 4 + k(wb), min = (S.f - S.r) / Math.sin((STEER[S.name] * Math.PI) / 180), best = (R) => { let o = { clear: -9, over: 0 }; for (let r = min; r < 26; r += 0.6) { const q = sweep(S, a, b, park[0] + wa / 2, park[1] + wb / 2, R, r); if (q.clear > o.clear) o = q; } return o; };
  let lo = 0, hi = 22; const top = best(hi); if (top.clear < 0.15) return null; if (best(0).clear >= 0.15) return { R: 0, ...best(0) }; while (hi - lo > 0.05) { const m = (lo + hi) / 2; if (best(m).clear >= 0.15) hi = m; else lo = m; } return { R: hi, ...best(hi) };
}
if (import.meta.filename === process.argv[1]) {
  const kinds = Object.keys(STEER), f = (r) => (r ? `${(Math.ceil(r.R * 10) / 10).toFixed(1)}${r.over > 0.15 ? ` (lấn ${r.over.toFixed(1)})` : ''}` : '> 22'), P = 2.2;
  const rows = [['hẻm 5 -> hẻm 5', 5, 5, [0, 0]], ['phố nhỏ 6,4 -> phố nhỏ 6,4', 6.4, 6.4, [0, 0]], ['phố nhỏ 6,4 -> phố chính 8,4', 6.4, 8.4, [0, 0]], ['phố chính 8,4 -> phố nhỏ 6,4', 8.4, 6.4, [0, 0]], ['phố chính 8,4 -> phố chính 8,4', 8.4, 8.4, [0, 0]], ['phố chính 9,6 -> phố chính 9,6', 9.6, 9.6, [0, 0]], ['6,4 + đậu một bên phải -> như vậy', 6.4, 6.4, [P, P]], ['8,4 + đậu -> 6,4 không đậu', 8.4, 6.4, [P, 0]], ['8,4 + đậu -> 6,4 + đậu', 8.4, 6.4, [P, P]], ['8,4 + đậu -> 8,4 + đậu', 8.4, 8.4, [P, P]], ['lịch sử 4,6 -> 4,6', 4.6, 4.6, [0, 0]]];
  console.log(`| rẽ phải | ${kinds.join(' | ')} |\n|${'---|'.repeat(kinds.length + 1)}`); for (const [n, a, b, p] of rows) console.log(`| ${n} | ${kinds.map((k) => f(least(SPECS.find((s) => s.name === k), a, b, p))).join(' | ')} |`);
}
