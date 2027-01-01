// Chỗ ngồi, đứng, nằm: mỗi chỗ trên bản đồ cho đúng một người. Mô phỏng giữ chỗ và cho người đi bộ tới đó, phần vẽ chỉ việc đặt người vào.
import type { Act, Person, Place, World } from './types.ts';
import { eraOf, paceOf } from './world.ts';
import { posIn, walkTo, still } from './inside.ts';
const WORK = ['work', 'serve', 'cook', 'teach', 'treat', 'lead'], LOUNGE = ['rest', 'play', 'eat', 'buy', 'pray'];
const FOR: Partial<Record<Act, string[]>> = {
  sleep: ['sleep', 'rest'], eat: ['eat', 'drink', 'rest'], home: [...LOUNGE, 'cook', 'wash'], work: WORK, duty: WORK, study: ['learn', 'play'], drink: ['drink', 'eat'], shop: ['buy'], pray: ['pray'], visit: LOUNGE, date: ['eat', 'drink', 'rest'], stay: LOUNGE, wait: LOUNGE, feast: ['eat', 'drink', 'pray', 'rest', 'play'], patient: ['heal'], jail: ['hold'],
};
/** một nơi có bao nhiêu chỗ đứng làm cùng lúc */
export const desks = (pl: Place): number => WORK.reduce((n, u) => n + (pl.seats[u]?.length ?? 0), 0);
export const stand = (w: World, p: Person): void => { if (p.spot >= 0) { w.seat[p.spot] = -1; p.spot = -1; } };
/** đợi thì đợi gần cửa; người trực cứu hộ cũng ngồi gần cửa để kịp ra xe */
const byDoor = (w: World, p: Person): boolean => p.act === 'wait' || ((p.act === 'work' || p.act === 'duty') && p.org >= 0 && Object.values(eraOf(w).rescue).some((r) => r.role === w.orgs[p.org].posts[p.post].role));
/** Đổi việc thì đổi chỗ nếu chỗ đang giữ không còn hợp, rồi đi bộ tới đó. Trả về số giây còn phải đi. Hết chỗ thì `spot` là -1: đứng cạnh một chỗ hợp */
export const sit = (w: World, p: Person): number => {
  const pl = w.places[p.at], uses = FOR[p.act], s = p.step; if (!s) { stand(w, p); return 0; }
  const T = w.map.tree[s.b], node = w.map.node; let to = -1;
  if (!uses || (p.act === 'wait' && (pl.closed || pl.shut > w.t || pl.fire >= 0))) stand(w, p); // nơi đóng cửa thì đứng ngoài ngưỡng
  else if (p.spot >= 0 && uses.some((u) => pl.seats[u]?.includes(p.spot))) to = node[p.spot];
  else {
    stand(w, p); const near = byDoor(w, p); let next = -1;
    for (const u of uses) {
      const S = pl.seats[u]; if (!S) continue; if (next < 0) next = S[p.id % S.length]; let k = -1;
      for (let i = 0; i < S.length; i++) { const x = S[(i + p.id) % S.length]; if (w.seat[x] >= 0) continue; if (k < 0 || T.deep[node[x]] < T.deep[node[k]]) k = x; if (!near) break; }
      if (k >= 0) { w.seat[k] = p.id; p.spot = k; break; }
    }
    to = p.spot >= 0 ? node[p.spot] : next >= 0 ? Math.max(0, T.up[node[next]]) : -1;
  }
  if (to < 0) { const [n, o] = posIn(w.map, s, w.t); p.step = still(s.b, n, o, w.t); return 0; }
  p.step = walkTo(w.map, s, w.t, to, 0, paceOf(w, p)); return p.step.t1 - w.t;
};
/** ngã gục giữa nhà: nằm đúng chỗ đang đứng */
export const halt = (w: World, p: Person): void => { const s = p.step; if (!s) return; const [n, o] = posIn(w.map, s, w.t); if (p.spot >= 0 && (n !== w.map.node[p.spot] || o)) stand(w, p); p.step = still(s.b, n, o, w.t); };
