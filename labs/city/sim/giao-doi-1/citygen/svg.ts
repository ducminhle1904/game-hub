// Vẽ bản đồ nhìn từ trên. Màu lấy theo bảng màu thời kỳ ở artdirection.md; màu mái là màu của việc công cộng, giống nhau mọi thời.
import { along } from './geo.ts';
import { props } from './dress.ts';
import { MARK } from './data.ts';
import { footOf, slots } from './street.ts';
import { markRect } from './town.ts';
import { eraNow, eraOf, laneOn, turnOn, walkOn } from './live.ts';
import type { CityMap, Era, Kind, Mark, MarkId, Vec } from './types.ts';
export const NAME: Record<MarkId, string> = { steeple: 'Nhà nguyện', light: 'Hải đăng', mill: 'Cối xay', bridge: 'Cầu Hai Tháp', lady: 'Nữ Thần', tank: 'Bồn nước', capitol: 'Nghị viện', station: 'Ga', gilded: 'Kim Tuyến', arches: 'Cổng Đôi', needle: 'Mũi Kim', stadium: 'Sân bóng', wheel: 'Vòng quay', garden: 'Vườn đứng', ladder: 'Thang trời' };
const PAL: Record<Era, { ground: string; block: string; road: string; walk: string; plaza: string; park: string; home: string[]; water: string }> = {
  medieval: { ground: '#9fb46a', block: '#b7c07c', road: '#c9ab7b', walk: '#d9c193', plaza: '#cdbb97', park: '#8fae5b', home: ['#c4633f', '#d08a45', '#b5553a', '#d9b15c'], water: '#5aa3b5' },
  modern: { ground: '#93b27c', block: '#a9c08f', road: '#565d6b', walk: '#d5d3cb', plaza: '#dcd6c8', park: '#7fae66', home: ['#8a6a5c', '#5f7486', '#a78264', '#6d7f6b'], water: '#4c9ccb' },
  future: { ground: '#8fc0a8', block: '#a9d3bd', road: '#c5cbe0', walk: '#eef0f7', plaza: '#f3efff', park: '#78bf97', home: ['#f4f5fb', '#e3e6f5', '#dfeff0', '#efe6f4'], water: '#48c0cf' },
};
export const CIVIC_COLOR: Partial<Record<Kind, string>> = { hospital: '#19a58c', school: '#f2c230', police: '#2f5fd0', fire: '#e0392b', hall: '#8d5fc4', worship: '#ffffff', factory: '#ef7f2d', market: '#ff9fb0', tavern: '#9c4a7c', inn: '#c07ad0', depot: '#7d8794', eatery: '#ffb27d', shop: '#f6d9a8', office: '#9db7d3', workshop: '#b58f6a' };
const FIELD: Record<Era, string[]> = { medieval: ['#c9bf6a', '#aebc62', '#bfae5f'], modern: ['#a3bb84', '#98b47c', '#acc08a'], future: ['#97c6ac', '#8cbfa4', '#a0cbb2'] };
const SHORT: Partial<Record<Kind, string>> = { hospital: 'Y tế', school: 'Trường', police: 'Trị an', fire: 'Cứu hoả', hall: 'Toà thị chính', worship: 'Nơi thờ', factory: 'Xưởng máy', market: 'Chợ', tavern: 'Rượu', inn: 'Trọ', depot: 'Bến xe' };
const markMid = (k: Mark): Vec => [k.at[0] - (Math.sin(k.yaw) * k.d) / 2, k.at[1] + (Math.cos(k.yaw) * k.d) / 2];
const f = (x: number) => x.toFixed(1), P = (p: readonly Vec[]) => p.map((q) => `${f(q[0])},${f(-q[1])}`).join(' ');

export function svg(m: CityMap, o: { net?: boolean; label?: boolean; /** false: chỉ vẽ mặt đất, để `tilt.ts` dựng khối lên trên */ houses?: boolean } = {}) {
  const now = eraNow(m), c = PAL[now], H = m.half, out: string[] = [], line = (p: readonly Vec[], w: number, col: string, x = '') => out.push(`<polyline points="${P(p)}" fill="none" stroke="${col}" stroke-width="${f(w)}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`), poly = (p: readonly Vec[], col: string, x = '') => out.push(`<polygon points="${P(p)}" fill="${col}" ${x}/>`);
  out.push(`<rect x="${-H}" y="${-H}" width="${2 * H}" height="${2 * H}" fill="${c.ground}"/>`);
  for (const b of m.blocks) if (b.zone !== 'water' && b.zone !== 'pier') poly(b.poly, !b.open ? FIELD[now][b.id % 3] : b.zone === 'plaza' ? c.plaza : b.zone === 'park' ? c.park : b.zone === 'graveyard' ? '#94a37d' : b.zone === 'industry' ? '#b9b3a4' : c.block);
  for (const w of m.water) poly(w, c.water);
  for (const p of m.piers) p.parts.forEach((q, i) => { const rock = (p.kind === 'rock' || p.kind === 'mole') && i > 0; if (p.open || rock) poly(q, rock ? '#9a9a86' : p.kind === 'mole' || p.kind === 'rock' ? '#a8a294' : '#b08a5c', 'stroke="#0004" stroke-width=".7"'); });
  for (const x of m.exits) { line(x.path, 8, c.walk); line(x.path, 5.6, c.road); }
  for (const e of m.edges) if (e.open) line(e.path, e.road + e.walk * 2, e.bridge ? '#b98f62' : c.walk);
  for (const e of m.edges) if (e.open && !e.bridge && e.walk > 3) line(e.path, footOf(e) * 2 - 2.4, c.block);
  for (const e of m.edges) if (e.open) line(e.path, e.road, e.cars ? c.road : c.plaza);
  if (now !== 'medieval') { for (const e of m.edges) if (e.open && e.cars && e.cls !== 'alley') line(e.path, 0.35, '#f4f1e6', 'stroke-dasharray="3 3"'); for (const w of m.walks) if (w.kind === 'cross' && walkOn(m, w)) line(w.path, 1.9, '#f4f1e6', 'stroke-dasharray=".6 .7" stroke-linecap="butt"'); }
  for (const s of slots(m)) out.push(`<rect x="-2.7" y="-.9" width="5.4" height="1.8" fill="#8f97a6" transform="translate(${f(s.at[0])} ${f(-s.at[1])}) rotate(${f((-s.yaw * 180) / Math.PI)})"/>`);
  for (const b of m.buses) if (b.open) for (const i of b.stops) { const s = m.stops[i], q = along(m.lanes[s.lane].path, s.s); line([q, s.at], 1.6, '#ffd13b'); out.push(`<circle cx="${f(s.at[0])}" cy="${f(-s.at[1])}" r="2.2" fill="#ffd13b" stroke="#1c2030" stroke-width=".7"/>`); }
  if (o.houses !== false) for (const k of m.marks) if (!k.built && k.block >= 0) poly(markRect(k), 'none', `stroke="${k.hold === 'hard' ? '#d0342c' : '#d08a2c'}" stroke-width="1" stroke-dasharray="3 2"`);
  for (const w of m.walks) if (w.kind === 'plaza' || w.kind === 'path') line(w.path, 1.5, c.walk);
  for (const p of props(m)) { const [x, y] = [f(p.at[0]), f(-p.at[1])]; if (p.model.startsWith('tree')) out.push(`<circle cx="${x}" cy="${y}" r="${f(1.9 * p.k)}" fill="${now === 'future' ? '#4fa98a' : '#5f8f49'}" opacity=".9"/>`); else if (p.model === 'bush') out.push(`<circle cx="${x}" cy="${y}" r=".9" fill="#7aa558"/>`); else if (p.model === 'grave') out.push(`<rect x="${f(p.at[0] - 0.5)}" y="${f(-p.at[1] - 0.3)}" width="1" height=".6" fill="#e6e4da"/>`); else if (p.model === 'stall') out.push(`<rect x="${f(p.at[0] - 1.3)}" y="${f(-p.at[1] - 1.1)}" width="2.6" height="2.2" fill="#d8574a" stroke="#fff" stroke-width=".4"/>`); else if (p.model === 'lamp') out.push(`<circle cx="${x}" cy="${y}" r=".4" fill="#fff3b0"/>`); else if (p.model === 'cargo' || p.model === 'bollard') out.push(`<rect x="${f(p.at[0] - 0.8)}" y="${f(-p.at[1] - 0.8)}" width="1.6" height="1.6" fill="${p.model === 'cargo' ? '#8a5f38' : '#4a3d30'}"/>`); else if (p.model === 'ship') out.push(`<path transform="translate(${x} ${y}) rotate(${f((-p.yaw * 180) / Math.PI)}) scale(${f(p.k)})" d="M-17 -3.6L8 -3.6L17 0L8 3.6L-17 3.6Z" fill="#6a4630" stroke="#fff" stroke-width=".7"/>`); else if (p.model !== 'bench') out.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="#7ec4d6" stroke="#fff" stroke-width=".7"/>`); }
  if (o.houses !== false) for (const b of m.buildings) { if (b.gone) continue;
    const deg = f((-b.yaw * 180) / Math.PI), col = b.sub in MARK ? '#e8c65a' : b.sub === 'tower' ? (b.kind === 'office' ? '#6f8fb8' : '#b98c74') : b.sub === 'row' ? '#8c4a3a' : CIVIC_COLOR[b.kind] ?? PAL[eraOf(b)].home[b.seed % 4], pub = b.kind in SHORT;
    out.push(`<g transform="translate(${f(b.at[0])} ${f(-b.at[1])}) rotate(${deg})"><rect x="${f(-b.w / 2 + 0.8)}" y="${f(-b.d + 0.8)}" width="${f(b.w)}" height="${f(b.d)}" fill="#000" opacity=".18"/><rect x="${f(-b.w / 2)}" y="${f(-b.d)}" width="${f(b.w)}" height="${f(b.d)}" fill="${b.work ? ['#8a7a5c', '#c9b48a', '#d9c9a4'][b.work.stage] : col}" stroke="${pub ? '#1c2030' : '#00000055'}" stroke-width="${pub ? 0.9 : 0.35}"/>${b.phase === 4 ? '' : `<line x1="${f(-b.w / 2)}" x2="${f(b.w / 2)}" y1="${f(-b.d / 2)}" y2="${f(-b.d / 2)}" stroke="#00000033" stroke-width=".5"/>`}</g>`);
  }
  for (const d of m.doors) if (!m.buildings[d.building].gone) line([d.at, d.out], 0.7, '#fff6d8');
  if (o.net) { for (const l of m.lanes) if (laneOn(m, l)) line(l.path, 0.4, '#ff3bd0'); for (const t of m.turns) if (turnOn(m, t)) line(t.path, 0.18, '#ffd13b'); for (const w of m.walks) if (walkOn(m, w)) line(w.path, 0.35, w.kind === 'cross' ? '#ff5a2a' : '#1b6cff'); for (const d of m.doors) { line([d.at, d.out], 0.4, '#0b0b0b'); const q = along(m.lanes[d.lane].path, d.ls); out.push(`<circle cx="${f(q[0])}" cy="${f(-q[1])}" r=".5" fill="#ff3bd0"/>`); } }
  if (o.label !== false) for (const b of m.buildings) if (SHORT[b.kind] && !b.gone) { const x = b.at[0] - Math.sin(b.yaw) * b.d * 0.5, y = -(b.at[1] + Math.cos(b.yaw) * b.d * 0.5); out.push(`<text x="${f(x)}" y="${f(y + 1.6)}" font-size="5.2" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff" stroke="#1c2030" stroke-width="1.4" paint-order="stroke">${SHORT[b.kind]}</text>`); }
  if (o.label !== false) for (const k of m.marks) { const c = k.block < 0 ? m.edges[k.edge].path[0] : markMid(k); out.push(`<text x="${f(c[0])}" y="${f(-c[1] + 1.8)}" font-size="6" font-family="Arial" font-weight="700" text-anchor="middle" fill="${k.built ? '#ffe9a0' : '#ffffffb0'}" stroke="#1c2030" stroke-width="1.5" paint-order="stroke">${NAME[k.sub]}</text>`); }
  if (o.label !== false) for (const b of m.buildings) if (b.sub === 'tower' && !b.gone) { const x = b.at[0] - Math.sin(b.yaw) * b.d * 0.5, y = -(b.at[1] + Math.cos(b.yaw) * b.d * 0.5); out.push(`<text x="${f(x)}" y="${f(y + 2)}" font-size="6" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff">${b.floors}</text>`); }
  for (const n of m.nodes) if (n.gate) out.push(`<circle cx="${f(n.at[0])}" cy="${f(-n.at[1])}" r="3" fill="none" stroke="#fff" stroke-width="1.2"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(-H)} ${f(-H)} ${f(2 * H)} ${f(2 * H)}" width="1400" height="1400">${out.join('')}</svg>`;
}
