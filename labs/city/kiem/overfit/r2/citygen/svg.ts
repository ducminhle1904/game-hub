// Vẽ bản đồ nhìn từ trên. Màu lấy theo bảng màu thời kỳ ở artdirection.md; màu mái là màu của việc công cộng, giống nhau mọi thời.
import { along } from './geo.ts';
import { props, wallOf } from './dress.ts';
import { eraNow, eraOf, laneOn, turnOn, walkOn } from './live.ts';
import type { CityMap, Era, Kind, Vec } from './types.ts';
const PAL: Record<Era, { ground: string; block: string; road: string; walk: string; plaza: string; park: string; home: string[]; water: string }> = {
  medieval: { ground: '#9fb46a', block: '#b7c07c', road: '#c9ab7b', walk: '#d9c193', plaza: '#cdbb97', park: '#8fae5b', home: ['#c4633f', '#d08a45', '#b5553a', '#d9b15c'], water: '#5aa3b5' },
  modern: { ground: '#93b27c', block: '#a9c08f', road: '#565d6b', walk: '#d5d3cb', plaza: '#dcd6c8', park: '#7fae66', home: ['#8a6a5c', '#5f7486', '#a78264', '#6d7f6b'], water: '#4c9ccb' },
  future: { ground: '#8fc0a8', block: '#a9d3bd', road: '#c5cbe0', walk: '#eef0f7', plaza: '#f3efff', park: '#78bf97', home: ['#f4f5fb', '#e3e6f5', '#dfeff0', '#efe6f4'], water: '#48c0cf' },
};
export const CIVIC_COLOR: Partial<Record<Kind, string>> = { hospital: '#19a58c', school: '#f2c230', police: '#2f5fd0', fire: '#e0392b', hall: '#8d5fc4', worship: '#ffffff', factory: '#ef7f2d', market: '#ff9fb0', tavern: '#9c4a7c', inn: '#c07ad0', depot: '#7d8794', eatery: '#ffb27d', shop: '#f6d9a8', office: '#9db7d3', workshop: '#b58f6a' };
const FIELD: Record<Era, string[]> = { medieval: ['#c9bf6a', '#aebc62', '#bfae5f'], modern: ['#a3bb84', '#98b47c', '#acc08a'], future: ['#97c6ac', '#8cbfa4', '#a0cbb2'] };
const SHORT: Partial<Record<Kind, string>> = { hospital: 'Y tế', school: 'Trường', police: 'Trị an', fire: 'Cứu hoả', hall: 'Toà thị chính', worship: 'Nơi thờ', factory: 'Xưởng máy', market: 'Chợ', tavern: 'Rượu', inn: 'Trọ', depot: 'Bến xe' };
const f = (x: number) => x.toFixed(1), P = (p: readonly Vec[]) => p.map((q) => `${f(q[0])},${f(-q[1])}`).join(' ');

export function svg(m: CityMap, o: { net?: boolean; label?: boolean } = {}) {
  const now = eraNow(m), c = PAL[now], H = m.half, out: string[] = [], line = (p: readonly Vec[], w: number, col: string, x = '') => out.push(`<polyline points="${P(p)}" fill="none" stroke="${col}" stroke-width="${f(w)}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`), poly = (p: readonly Vec[], col: string, x = '') => out.push(`<polygon points="${P(p)}" fill="${col}" ${x}/>`);
  out.push(`<rect x="${-H}" y="${-H}" width="${2 * H}" height="${2 * H}" fill="${c.ground}"/>`);
  for (const b of m.blocks) if (b.zone !== 'water') poly(b.poly, !b.open ? FIELD[now][b.id % 3] : b.zone === 'plaza' ? c.plaza : b.zone === 'park' ? c.park : b.zone === 'graveyard' ? '#94a37d' : b.zone === 'industry' ? '#b9b3a4' : c.block);
  for (const w of m.water) poly(w, c.water);
  { const w = wallOf(m); for (const p of w.paths) line(p, 3.4, '#8f8878'); for (const t of w.towers) out.push(`<circle cx="${f(t.at[0])}" cy="${f(-t.at[1])}" r="${t.gate ? 4.6 : 3}" fill="${t.gate ? '#d9cfb4' : '#a59d8b'}" stroke="#6f6858" stroke-width=".6"/>`); }
  for (const x of m.exits) { line(x.path, 8, c.walk); line(x.path, 5.6, c.road); }
  for (const e of m.edges) if (e.open) line(e.path, e.road + e.walk * 2, e.bridge ? '#b98f62' : c.walk);
  for (const e of m.edges) if (e.open) line(e.path, e.road, e.cars ? c.road : c.plaza);
  if (now !== 'medieval') { for (const e of m.edges) if (e.open && e.cars && e.cls !== 'alley') line(e.path, 0.35, '#f4f1e6', 'stroke-dasharray="3 3"'); for (const w of m.walks) if (w.kind === 'cross' && walkOn(m, w)) line(w.path, 1.9, '#f4f1e6', 'stroke-dasharray=".6 .7" stroke-linecap="butt"'); }
  for (const w of m.walks) if (w.kind === 'plaza' || w.kind === 'path') line(w.path, 1.5, c.walk);
  for (const p of props(m)) { const [x, y] = [f(p.at[0]), f(-p.at[1])]; if (p.model.startsWith('tree')) out.push(`<circle cx="${x}" cy="${y}" r="${f(1.9 * p.k)}" fill="${now === 'future' ? '#4fa98a' : '#5f8f49'}" opacity=".9"/>`); else if (p.model === 'bush') out.push(`<circle cx="${x}" cy="${y}" r=".9" fill="#7aa558"/>`); else if (p.model === 'grave') out.push(`<rect x="${f(p.at[0] - 0.5)}" y="${f(-p.at[1] - 0.3)}" width="1" height=".6" fill="#e6e4da"/>`); else if (p.model === 'stall') out.push(`<rect x="${f(p.at[0] - 1.3)}" y="${f(-p.at[1] - 1.1)}" width="2.6" height="2.2" fill="#d8574a" stroke="#fff" stroke-width=".4"/>`); else if (p.model === 'lamp') out.push(`<circle cx="${x}" cy="${y}" r=".4" fill="#fff3b0"/>`); else if (p.model !== 'bench') out.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="#7ec4d6" stroke="#fff" stroke-width=".7"/>`); }
  for (const b of m.buildings) { if (b.gone) continue;
    const deg = f((-b.yaw * 180) / Math.PI), col = CIVIC_COLOR[b.kind] ?? PAL[eraOf(b)].home[b.seed % 4], pub = b.kind in SHORT;
    out.push(`<g transform="translate(${f(b.at[0])} ${f(-b.at[1])}) rotate(${deg})"><rect x="${f(-b.w / 2 + 0.8)}" y="${f(-b.d + 0.8)}" width="${f(b.w)}" height="${f(b.d)}" fill="#000" opacity=".18"/><rect x="${f(-b.w / 2)}" y="${f(-b.d)}" width="${f(b.w)}" height="${f(b.d)}" fill="${b.work ? ['#8a7a5c', '#c9b48a', '#d9c9a4'][b.work.stage] : col}" stroke="${pub ? '#1c2030' : '#00000055'}" stroke-width="${pub ? 0.9 : 0.35}"/>${b.phase === 4 ? '' : `<line x1="${f(-b.w / 2)}" x2="${f(b.w / 2)}" y1="${f(-b.d / 2)}" y2="${f(-b.d / 2)}" stroke="#00000033" stroke-width=".5"/>`}</g>`);
  }
  for (const d of m.doors) if (!m.buildings[d.building].gone) line([d.at, d.out], 0.7, '#fff6d8');
  if (o.net) { for (const l of m.lanes) if (laneOn(m, l)) line(l.path, 0.4, '#ff3bd0'); for (const t of m.turns) if (turnOn(m, t)) line(t.path, 0.18, '#ffd13b'); for (const w of m.walks) if (walkOn(m, w)) line(w.path, 0.35, w.kind === 'cross' ? '#ff5a2a' : '#1b6cff'); for (const d of m.doors) { line([d.at, d.out], 0.4, '#0b0b0b'); const q = along(m.lanes[d.lane].path, d.ls); out.push(`<circle cx="${f(q[0])}" cy="${f(-q[1])}" r=".5" fill="#ff3bd0"/>`); } }
  if (o.label !== false) for (const b of m.buildings) if (SHORT[b.kind] && !b.gone) { const x = b.at[0] - Math.sin(b.yaw) * b.d * 0.5, y = -(b.at[1] + Math.cos(b.yaw) * b.d * 0.5); out.push(`<text x="${f(x)}" y="${f(y + 1.6)}" font-size="5.2" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff" stroke="#1c2030" stroke-width="1.4" paint-order="stroke">${SHORT[b.kind]}</text>`); }
  for (const n of m.nodes) if (n.gate) out.push(`<circle cx="${f(n.at[0])}" cy="${f(-n.at[1])}" r="3" fill="none" stroke="#fff" stroke-width="1.2"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-H)} ${f(-H)} ${f(2 * H)} ${f(2 * H)}" width="1100" height="1100">${out.join('')}</svg>`;
}
