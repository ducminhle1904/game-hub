import { generate } from '__REPO__/games/city/client/src/map/gen.ts';
import { history } from '__REPO__/games/city/client/src/map/history.ts';
import { apply } from '__REPO__/games/city/client/src/map/grow.ts';
const F = history(8, 4, 2500), G = generate('medieval', 8, 600); console.log('sổ', F.log.length, G.log.length, JSON.stringify(F.log.slice(0, 3)), F.log.reduce((o: any, s) => { o[s.op] = (o[s.op] ?? 0) + 1; return o; }, {}));
let i = 0; while (i < G.log.length && JSON.stringify(G.log[i]) === JSON.stringify(F.log[i])) i++; console.log('chung', i);
let m = G, mx = 0, tot = 0; const T: number[] = []; for (let k = i; k < F.log.length; k++) { const t = performance.now(); m = apply(m, [F.log[k]]); const d = performance.now() - t; T.push(d); tot += d; mx = Math.max(mx, d); } T.sort((a, b) => a - b); console.log('apply', F.log.length - i, 'lần', tot.toFixed(0), 'ms, giữa', T[T.length >> 1].toFixed(2), 'p95', T[Math.floor(T.length * 0.95)].toFixed(2), 'max', mx.toFixed(1), 'khớp', m.buildings.length === F.buildings.length && m.buildings.every((b, j) => JSON.stringify(b) === JSON.stringify(F.buildings[j])));
console.log(F.log.slice(i, i + 40).map((s) => JSON.stringify(s)).join('\n')); console.log(F.buildings.length, F.buildings.filter((b) => !b.gone).length);
