// Chỗ ngồi, đứng, nằm: mỗi chỗ trên bản đồ cho đúng một người. Mô phỏng giữ chỗ và cho người đi bộ tới đó, phần vẽ chỉ việc đặt người vào.
import type { Act, Person, Place, Spot, Vec, World } from './types.ts';
import { eraOf, paceOf, R, roll } from './world.ts';
import { posIn, walkTo, still } from './inside.ts';
const WORK = ['work', 'serve', 'cook', 'teach', 'treat', 'lead'], LOUNGE = ['rest', 'play', 'eat', 'buy', 'pray'];
const FOR: Partial<Record<Act, string[]>> = {
  sleep: ['sleep', 'rest'], eat: ['eat', 'drink', 'rest'], home: [...LOUNGE, 'cook', 'wash'], work: WORK, duty: WORK, study: ['learn', 'play'], drink: ['drink', 'eat'], shop: ['buy'], pray: ['pray'], visit: LOUNGE, date: ['eat', 'drink', 'rest'], stay: LOUNGE, wait: LOUNGE, feast: ['eat', 'drink', 'pray', 'rest', 'play'], patient: ['heal'], jail: ['hold'],
};
/** nơi công cộng này đã kín, tính cả người đang trên đường tới */
export const full = (pl: Place): boolean => pl.kind !== 'home' && pl.occ.length + pl.due >= pl.cap;
/** Hết ghế thì đứng: mỗi người một chỗ. `front`: xếp hàng từ phía cửa vào; không thì rải trong phòng. Hết cả chỗ đứng mới phải đứng chung */
const spare = (w: World, pl: Place, p: Person, front: boolean): [n: number, o: number] | null => {
  const S = pl.stands; if (!S?.length) return null; const key = (n: number, o: number) => n * 4096 + Math.round(o * 16), used = new Set<number>(), n = S.length / 2, s = front ? 0 : p.id % n;
  for (const i of pl.occ) { const q = w.people[i]; if (i !== p.id && q.spot < 0 && q.step) used.add(key(q.step.m, q.step.q)); }
  for (let k = 0; k < n; k++) { const i = (s + k) % n; if (!used.has(key(S[2 * i], S[2 * i + 1]))) return [S[2 * i], S[2 * i + 1]]; }
  const i = p.id % n; return [S[2 * i], S[2 * i + 1]];
};
/** một nơi có bao nhiêu chỗ đứng làm cùng lúc */
export const desks = (pl: Place): number => WORK.reduce((n, u) => n + (pl.seats[u]?.length ?? 0), 0);
export const stand = (w: World, p: Person): void => { if (p.spot >= 0) { w.seat[p.spot] = -1; p.spot = -1; } };
/** đợi thì đợi gần cửa; người trực cứu hộ cũng ngồi gần cửa để kịp ra xe */
const byDoor = (w: World, p: Person): boolean => p.act === 'wait' || ((p.act === 'work' || p.act === 'duty') && p.org >= 0 && Object.values(eraOf(w).rescue).some((r) => r.role === w.orgs[p.org].posts[p.post].role));
/** Đổi việc thì đổi chỗ nếu chỗ đang giữ không còn hợp, rồi đi bộ tới đó. Trả về số giây còn phải đi. Hết chỗ thì `spot` là -1: đứng ở một chỗ riêng */
export const sit = (w: World, p: Person): number => {
  const pl = w.places[p.at], uses = FOR[p.mate >= 0 ? 'date' : p.act], s = p.step; if (!s) { stand(w, p); return 0; }
  const T = w.map.tree[s.b], node = w.map.node; let to = -1, off = 0;
  if (p.act === 'strike') { stand(w, p); const g = spare(w, pl, p, true); if (g) [to, off] = g; }
  else if (!uses || (p.act === 'wait' && (pl.closed || pl.shut > w.t || pl.fire >= 0))) stand(w, p); // nơi đóng cửa thì đứng ngoài ngưỡng
  else if (p.spot >= 0 && uses.some((u) => pl.seats[u]?.includes(p.spot))) to = node[p.spot];
  else {
    stand(w, p); const near = byDoor(w, p), kept = (x: number) => w.map.beside[x].some((y) => { const q = w.people[w.seat[y]]; return q && q.id !== p.mate && q.mate >= 0 && q.act === 'wait'; }); let next = -1; // ghế cạnh người đang đợi người yêu thì để dành, trừ khi hết chỗ
    for (const u of uses) {
      const S = pl.seats[u]; if (!S) continue; if (next < 0) next = S[p.id % S.length]; let k = -1, last = -1;
      for (let i = 0; i < S.length; i++) { const x = S[(i + p.id) % S.length]; if (w.seat[x] >= 0) continue; if (kept(x)) { last = x; continue; } if (k < 0 || T.deep[node[x]] < T.deep[node[k]]) k = x; if (!near) break; }
      if (k < 0) k = last;
      if (k >= 0) { w.seat[k] = p.id; p.spot = k; break; }
    }
    if (p.spot >= 0) to = node[p.spot]; else { const g = spare(w, pl, p, near || p.act === 'eat' || p.act === 'drink' || p.act === 'shop'); if (g) [to, off] = g; else if (next >= 0) to = Math.max(0, T.up[node[next]]); }
  }
  if (to < 0) { const [n, o] = posIn(w.map, s, w.t); p.step = still(s.b, n, o, w.t); return 0; }
  p.step = walkTo(w.map, s, w.t, to, off, paceOf(w, p)); return p.step.t1 - w.t;
};
/** Hai người hẹn nhau thì giữ hai ghế cạnh nhau. `q` chưa tới: giữ một ghế mà bên cạnh còn trống. Trả về false khi quán không còn đôi ghế nào */
export const pairSeats = (w: World, pl: Place, p: Person, q: Person | null): boolean => {
  const by = w.map.beside, open = (x: number) => w.seat[x] < 0 || w.seat[x] === p.id || w.seat[x] === q?.id, take = (a: Person, x: number) => { stand(w, a); w.seat[x] = a.id; a.spot = x; };
  if (q && q.spot >= 0) { if (by[q.spot].includes(p.spot)) return true; const x = by[q.spot].find((k) => w.seat[k] < 0); if (x !== undefined) { take(p, x); return true; } }
  for (const u of FOR.date!) { const S = pl.seats[u] ?? []; for (let i = 0; i < S.length; i++) { const x = S[(i + p.id) % S.length], y = open(x) ? by[x].find(open) : undefined; if (y === undefined) continue; stand(w, p); if (q) stand(w, q); take(p, x); if (q) take(q, y); return true; } }
  return false;
};
/** còn hai ghế trống cạnh nhau không, trừ cả phần những người đang trên đường tới */
export const roomForTwo = (w: World, pl: Place): boolean => pl.occ.length + pl.due + 2 <= pl.cap && FOR.date!.some((u) => pl.seats[u]?.some((x) => w.seat[x] < 0 && w.map.beside[x].some((y) => w.seat[y] < 0)));
const spotKey = (x: number, y: number): number => Math.round(x * 16) * 100003 + Math.round(y * 16);
/** Công viên, quảng trường: người sắp tới giữ trước một chỗ chưa ai đứng và chưa ai đang đi tới. Hẹn hò thì tới đúng chỗ người kia, hội thì tụ quanh giữa sân, còn lại mỗi người một góc. Hết chỗ thì đứng chung */
export const nook = (w: World, pl: Place, p: Person, act: Act): Spot => {
  const N = pl.nooks; if (!N?.length) return pl;
  const used = new Set<number>(), mate = act === 'date' ? p.mate : -1; let by: Vec | null = act === 'feast' ? [pl.x, pl.y] : null;
  for (const i of pl.occ) { const c = w.people[i].pos; if (c) { used.add(spotKey(c[0], c[1])); if (i === mate) by = c; } }
  for (const t of w.trips.values()) if (t.to === pl.id) { used.add(spotKey(t.route.b[0], t.route.b[1])); if (t.who[0] === mate) by = t.route.b; }
  if (mate >= 0 && by) { const s = nookAt(pl, by); if ((s.x - by[0]) ** 2 + (s.y - by[1]) ** 2 < 0.5) return s; } // đứng cùng chỗ với người hẹn
  const n = pl.roomy ?? N.length, s = Math.floor(roll(w, p.id, R.place, 7) * n); let best = -1, d = Infinity;
  for (let k = 0; k < N.length; k++) { const i = k < n ? (s + k) % n : k, x = N[i]; if (used.has(spotKey(x.x, x.y))) continue; if (!by) return x; const g = (x.x - by[0]) ** 2 + (x.y - by[1]) ** 2; if (g < d) { d = g; best = i; } }
  return N[best < 0 ? s : best];
};
/** rời đi thì đi từ đúng chỗ đang đứng */
export const nookAt = (pl: Place, pos: Vec | null): Spot => { let b: Spot = pl, d = Infinity; if (pos) for (const x of pl.nooks ?? []) { const g = (x.x - pos[0]) ** 2 + (x.y - pos[1]) ** 2; if (g < d) { d = g; b = x; } } return b; };
/** đi cùng nhau thì đứng sát nhau */
const SIDE: readonly Vec[] = [[0, 0], [0.4375, 0], [-0.4375, 0], [0, 0.4375], [0, -0.4375]];
export const standAt = (p: Person, at: Vec, k: number): void => { const s = SIDE[k % SIDE.length]; p.pos = [at[0] + s[0], at[1] + s[1]]; };
/** tới nơi thì đứng vào điểm còn trống quanh chỗ đã chọn: đi cùng nhau, hẹn nhau thì đứng sát nhau mà không ai trùng ai */
export const standBy = (w: World, pl: Place, p: Person, at: Vec): void => { for (let k = 0; k < SIDE.length; k++) { standAt(p, at, k); if (!pl.occ.some((i) => { const c = w.people[i].pos; return i !== p.id && c && c[0] === p.pos![0] && c[1] === p.pos![1]; })) return; } };
/** ngã gục giữa nhà: nằm đúng chỗ đang đứng */
export const halt = (w: World, p: Person): void => { const s = p.step; if (!s) return; const [n, o] = posIn(w.map, s, w.t); if (p.spot >= 0 && (n !== w.map.node[p.spot] || o)) stand(w, p); p.step = still(s.b, n, o, w.t); };
