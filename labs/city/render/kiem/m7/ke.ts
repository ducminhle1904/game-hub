import { history } from '/private/tmp/city/render/wt/games/city/client/src/cang/history.ts';
import { frontsOf, shoreOf } from '/private/tmp/city/render/wt/games/city/client/src/build/cang.ts';
import { along, near } from '/private/tmp/city/render/wt/games/city/client/src/map/geo.ts';
const m = history(8, 3, 2000), { lines } = shoreOf(m), F = frontsOf(m); for (const e of m.edges) { if (e.bridge) continue; const d = lines.map((l) => [0, 0.5, 1].map((t) => +near(along(e.path, t * e.len), l).d.toFixed(1))); if (d.some((q) => Math.min(...q) < 30)) console.log(e.id, e.cls, e.open ? 'mở' : 'chưa', 'nửa', (e.road / 2 + e.walk).toFixed(1), F.has(e.id) ? 'KÈ' : '-', JSON.stringify(d), e.path[0].map(Math.round), e.path[e.path.length - 1].map(Math.round)); }
console.log('shore', m.shore.length, m.shore.map((p) => p.map(Math.round)).slice(0, 12), m.water[1].slice(0, 6).map((p) => p.map(Math.round)), m.water[1].length);
