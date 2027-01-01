// Bất biến của trạng thái: chạy lúc nào cũng phải rỗng.
import type { World } from '../core/types.ts';
export const audit = (w: World): string[] => {
  const bad: string[] = [], say = (s: string) => { if (bad.length < 12) bad.push(`${(w.t / 86400).toFixed(3)}: ${s}`); };
  const seen = new Map<number, number>();
  for (const pl of w.places) { pl.occ.forEach((i, k) => { if (seen.has(i)) say(`${i} ở hai nơi ${seen.get(i)} và ${pl.id}`); seen.set(i, pl.id); if (w.people[i].at !== pl.id || w.people[i].slot !== k) say(`${i} lệch chỗ`); }); const ill = pl.occ.filter((i) => { const s = w.people[i].sick; return s && w.t >= s.from && w.t < s.to; }).length; if (ill !== pl.ill) say(`nơi ${pl.id} đếm người bệnh ${pl.ill} thật ${ill}`); }
  const live = new Set(w.alive);
  for (const p of w.people) {
    const here = [p.at, p.trip, p.unit, p.scene].filter((x) => x >= 0).length, ok = p.died < 0 && p.left < 0;
    if (ok !== live.has(p.id)) say(`${p.id} sống ${ok} nhưng danh sách nói khác`);
    if (ok && here !== 1) say(`${p.id} có ${here} vị trí at ${p.at} trip ${p.trip} unit ${p.unit} scene ${p.scene} act ${p.act}`);
    if (!ok && (here || p.org >= 0)) say(`${p.id} đã mất hoặc đi mà còn vị trí hay việc`);
    const b = p.at >= 0 ? w.places[p.at].b : -1, st = p.step;
    if (ok && b >= 0 && (!st || st.b !== b || st.m >= w.map.tree[b].up.length)) say(`${p.id} ở trong nhà ${b} mà lối đi ghi ${JSON.stringify(st)}`);
    if (ok && p.spot >= 0 && (!st || st.m !== w.map.node[p.spot] || st.q !== 0 || w.seat[p.spot] !== p.id)) say(`${p.id} giữ ghế ${p.spot} mà không ở đó, cũng không đang đi tới`);
    if (ok && p.trip >= 0 && st) say(`${p.id} đang đi đường mà còn ghi trong nhà`);
    if (ok && p.trip >= 0 && !w.trips.get(p.trip)?.who.includes(p.id)) say(`${p.id} đi chuyến không có`);
    if (ok && p.scene >= 0 && !w.incs.has(p.scene)) say(`${p.id} đứng ở vụ đã đóng ${p.scene} act ${p.act} hurt ${!!p.hurt}`);
    if (ok && p.unit >= 0) { const u = w.units[p.unit]; if (!u.crew.includes(p.id) && !u.load.includes(p.id)) say(`${p.id} lạc khỏi đội`); }
    if (ok && p.at >= 0 && p.act !== 'patient' && p.act !== 'jail' && !p.hurt && p.te < w.t - 120) say(`${p.id} kẹt ở ${w.places[p.at].kind} act ${p.act} từ ${((w.t - p.te) / 3600).toFixed(1)}h`);
    if (ok && p.act === 'patient' && p.te < w.t - 120) say(`${p.id} nằm viện quá hạn`);
    if (ok && p.hurt && p.act !== 'patient' && w.t - p.hurt.t > 36 * 3600) say(`${p.id} bị thương bỏ quên sev ${p.hurt.sev.toFixed(2)} at ${p.at} scene ${p.scene} unit ${p.unit}`);
    if (ok && !w.hhs[p.hh].who.includes(p.id)) say(`${p.id} không thuộc hộ của mình`);
    if (ok && p.spouse >= 0 && w.people[p.spouse].spouse !== p.id) say(`${p.id} vợ chồng lệch`);
    if (ok && p.org >= 0 && w.orgs[p.org].posts[p.post]?.who !== p.id) say(`${p.id} việc lệch`);
  }
  for (const t of w.trips.values()) if (t.ex.length !== t.who.length * 4 || t.t0 < t.tb || t.t1 <= t.t0) say(`chuyến ${t.id} ghi sai lúc ra cửa`);
  for (const o of w.orgs) for (const x of o.posts) if (x.who >= 0 && (w.people[x.who].org !== o.id || o.dead)) say(`chỗ làm ma ở ${o.kind}`);
  for (const u of w.units) if (u.state !== 'idle' && u.trip < 0 && u.state !== 'work') say(`đội ${u.id} kẹt ${u.state}`);
  for (const [id, i] of w.incs) if (w.t - i.t > (i.open ? 2 : 4) * 86400) say(`vụ ${id} ${i.kind} mở quá lâu open ${i.open} hurt ${i.hurt} want ${JSON.stringify(i.want)} sent ${JSON.stringify(i.sent)} law ${i.lawDone} cars ${i.cars} đội ${w.units.filter((u) => u.inc === id).map((u) => `${u.help} ${u.state} trip ${u.trip} load ${u.load}`).join('; ')}`);
  for (const c of w.cars) if (c.cond > 0 && [c.at, c.trip, c.scene].filter((x) => x >= 0).length !== 1) say(`xe ${c.id} vị trí ${c.at} ${c.trip} ${c.scene}`);
  if (w.map.blocked.length !== [...w.incs.values()].filter((x) => x.blocked).length) say('đường chặn lệch số vụ');
  for (const h of w.hhs) if (h.who.length && !w.places[h.home].hhs.includes(h.id)) say(`hộ ${h.id} không có trong nhà ${h.home}`);
  return bad;
};
