// goc.ts: tính vài góc máy ở tầm mắt cho từng chặng, ghi goc.json: {phase: {tên: "cam=..."}}
import { writeFileSync } from 'node:fs';
import { history } from '/private/tmp/city/render/wt/games/city/client/src/cang/history.ts';
const out: Record<string, Record<string, string>> = {}; const f = (n: number) => n.toFixed(1);
for (const p of [0, 3, 1, 2, 4] as const) { const m = history(8, p, [600, 1000, 1500, 2000, 2500][p]), B = m.buildings.filter((b) => !b.gone && !b.work), o: Record<string, string> = {};
  const front = (b: typeof B[number], back: number, side: number, h: number, up: number, fov: number) => { const s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = b.at[0], z = -b.at[1]; return `cam=${f(x + s * back + c * side)},${h},${f(z + c * back - s * side)},${f(x + c * side * 0.2)},${up},${f(z - s * side * 0.2)},${fov}`; };
  const one = (k: string, sub?: string, n = 0) => { const l = B.filter((b) => b.kind === k && (!sub || b.sub === sub)); return l[n % Math.max(1, l.length)]; };
  for (const [n, k, sub, i] of [['tiem', 'shop', undefined, 1], ['quan', 'eatery', undefined, 0], ['nha', 'home', undefined, 2], ['day', 'home', 'row', 1]] as const) { const b = one(k, sub, i); if (b) o[n] = front(b, 9.5, 5, 1.85, 2.4, 50); }
  const cap = B.find((b) => b.sub === 'capitol') ?? B.find((b) => b.sub === 'steeple'); if (cap) o.bieutuong = front(cap, 62, 20, 1.8, 14, 50);
  const pier = m.piers.find((q) => q.open && (q.kind === 'long' || q.kind === 'wharf')); if (pier) { const a = pier.path[pier.path.length - 1], c = pier.path[0]; o.bien = `cam=${f(a[0] + 60)},3,${f(-a[1] + 30)},${f(c[0])},22,${f(-c[1])},50`; o.ben = `cam=${f(a[0] - (a[0] - c[0]) * 0.1)},1.9,${f(-a[1] + (a[1] - c[1]) * 0.1)},${f(c[0])},9,${f(-c[1])},50`; }
  out[p] = o; }
writeFileSync('/tmp/cityspike/m7/goc.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out[3]));
