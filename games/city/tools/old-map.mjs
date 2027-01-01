// Đổi bản đồ vòng 1 của `art` (ảnh mẫu v2 chụp trên bản đó) sang định dạng hiện tại, để chụp engine đúng góc ảnh mẫu.
//   node games/city/tools/old-map.mjs <art/citygen/maps-r1/modern-1.json> games/city/assets/maps/mau-1.json
import fs from 'node:fs';
const [src, out] = process.argv.slice(2), m = JSON.parse(fs.readFileSync(src, 'utf8')), D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const seg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return D(p, [a[0] + x * t, a[1] + y * t]); }, off = (p, l) => Math.min(...l.slice(1).map((q, i) => seg(p, l[i], q)));
const inside = (p, q) => q.reduce((c, a, i) => { const b = q[(i + 1) % q.length]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0] ? !c : c; }, false), mid = (l) => { const k = Math.floor((l.length - 1) / 2); return [(l[k][0] + l[k + 1][0]) / 2, (l[k][1] + l[k + 1][1]) / 2]; };
Object.assign(m, { phase: 3, homes: [], log: [], people: 1000, items: [], wall: m.wall ?? [] });
for (const e of m.edges) Object.assign(e, { open: true, cars: true });
for (const b of m.blocks) { b.open = b.zone !== 'water'; const n = b.poly.length, edge = b.poly.map((p, i) => { const q = b.poly[(i + 1) % n], c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return b.edges.reduce((a, e) => (off(c, m.edges[e].path) < off(c, m.edges[a].path) ? e : a), b.edges[0]); }); b.sides = [{ edge, pts: [...b.poly, b.poly[0]], len: 0 }]; }
for (const w of m.walks) { const c = mid(w.path); w.node = w.kind === 'cross' || (w.edge < 0 && w.kind === 'side') ? m.nodes.reduce((a, n) => (D(n.at, c) < D(m.nodes[a].at, c) ? n.id : a), 0) : -1; w.block = w.kind === 'plaza' || w.kind === 'path' ? (m.blocks.find((b) => inside(c, b.poly))?.id ?? -1) : -1; }
for (const l of m.lots) Object.assign(l, { gone: false, plan: null });
for (const s of m.spots) Object.assign(s, { home: -1, gone: false });
for (const b of m.buildings) { Object.assign(b, { phase: 3, homes: [], work: null, gone: false, items: [] }); const beds = b.spots.filter((i) => m.spots[i].use === 'sleep'); if (beds.length) { const id = m.homes.length; m.homes.push({ id, building: b.id, floor: 0, rooms: b.rooms, spots: b.spots, beds, gone: false }); b.homes.push(id); for (const i of b.spots) m.spots[i].home = id; } }
fs.writeFileSync(out, JSON.stringify(m)); console.log(out, (fs.statSync(out).size / 1048576).toFixed(1), 'MB', m.buildings.length, 'nhà', m.homes.length, 'căn');
