import { Geo } from '/private/tmp/city/render/wt/games/city/client/src/build/geo.ts';
import { skirt } from '/private/tmp/city/render/wt/games/city/client/src/build/ground.ts';
import { offset } from '/private/tmp/city/render/wt/games/city/client/src/map/geo.ts';
import { groundCang } from '/private/tmp/city/render/wt/games/city/client/src/build/cang.ts';
import { owners } from '/private/tmp/city/render/wt/games/city/client/src/build/ground.ts';
import { history } from '/private/tmp/city/render/wt/games/city/client/src/cang/history.ts';
const l: [number, number][] = [[0, 0], [10, 0]]; console.log('offset +1 của đường đi về +x:', offset(l, 1)); // y dương là bên trái
for (const f of [true, false]) { const g = new Geo(); skirt(g, l, 0, 1, [1, 1, 1], f); console.log('flip', f, 'pháp', g.n.slice(0, 3), '=> phía', g.n[2] < 0 ? 'trái' : 'phải'); }
// đếm bó vỉa quay sai: mặt đứng thấp hơn 0,2 m sát lòng đường, pháp phải hướng về tim đường
const m = history(8, 3, 2000) as never as Parameters<typeof groundCang>[0], own = owners(m as never); let ok = 0, bad = 0; for (const b of m.blocks) { const g = groundCang(m, b.id, own[b.id]); for (let k = 0; k < g.idx.length; k += 6) { const i = g.idx[k], ny = g.n[i * 3 + 1]; if (Math.abs(ny) > 0.1) continue; const ys = [0, 1, 2, 5].map((q) => g.p[g.idx[k + q] * 3 + 1]), lo = Math.min(...ys), hi = Math.max(...ys); if (Math.abs(lo) > 0.01 || Math.abs(hi - 0.14) > 0.01) continue; const x = (g.p[i * 3] + g.p[g.idx[k + 1] * 3]) / 2, y = -(g.p[i * 3 + 2] + g.p[g.idx[k + 1] * 3 + 2]) / 2; let best = 1e9, dir = 0; for (const e of m.edges) if (e.open) for (let q = 0; q + 1 < e.path.length; q++) { const [ax, ay] = e.path[q], [bx, by] = e.path[q + 1], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))), vx = ax + dx * t - x, vy = ay + dy * t - y, d = Math.hypot(vx, vy); if (d < best) { best = d; dir = (vx * g.n[i * 3] - vy * g.n[i * 3 + 2]) / (d || 1); } } if (dir > 0) ok++; else bad++; } }
console.log('bó vỉa quay về đường', ok, 'quay ngược', bad);
