// Bất biến của trạng thái: chạy lúc nào cũng phải rỗng.
import { metres } from '../core/city.ts';
import type { World } from '../core/types.ts';
import { age, eraOf } from '../core/world.ts';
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
  for (const i of w.alive) { const p = w.people[i]; if (p.act === 'drink' && age(w, p) < eraOf(w).law.drink) say(`${p.id} mới ${age(w, p).toFixed(1)} tuổi mà đang đi uống rượu`); }
  for (const t of w.trips.values()) if (t.ex.length !== t.who.length * 4 || t.t0 < t.tb || t.t1 <= t.t0) say(`chuyến ${t.id} ghi sai lúc ra cửa`);
  const due = new Map<number, number>(); for (const t of w.trips.values()) if (t.to >= 0) due.set(t.to, (due.get(t.to) ?? 0) + t.who.length); for (const pl of w.places) if (pl.due !== (due.get(pl.id) ?? 0)) say(`nơi ${pl.id} ghi ${pl.due} người đang tới, thật ${due.get(pl.id) ?? 0}`);
  const inList = new Map<number, number>(); // một người bị thương chỉ nằm trong danh sách của một vụ, và chỉ một đội đưa đi
  for (const [id, x] of w.incs) if (x.open) for (const i of x.hurt) { const p = w.people[i]; if (p.died >= 0 || !p.hurt) continue; if (inList.has(i)) say(`${i} bị thương nằm trong hai danh sách, vụ ${inList.get(i)} và ${id}`); inList.set(i, id); if (p.unit >= 0) say(`${i} đã lên xe ${p.unit} mà vụ ${id} còn ghi là đang chờ`); }
  const inUnit = new Map<number, number>();
  for (const u of w.units) for (const i of [...u.crew, ...u.load]) { if (inUnit.has(i)) say(`${i} ở hai đội cứu hộ ${inUnit.get(i)} và ${u.id}`); inUnit.set(i, u.id); if (w.people[i].died < 0 && w.people[i].unit !== u.id) say(`đội ${u.id} ghi có ${i} nhưng người đó ở đội ${w.people[i].unit}`); }
  for (const o of w.orgs) for (const x of o.posts) if (x.who >= 0 && (w.people[x.who].org !== o.id || o.dead)) say(`chỗ làm ma ở ${o.kind}`);
  for (const u of w.units) if (u.state !== 'idle' && u.trip < 0 && u.state !== 'work') say(`đội ${u.id} kẹt ${u.state}`);
  for (const [id, i] of w.incs) if (w.t - i.t > (i.open ? 2 : 4) * 86400) say(`vụ ${id} ${i.kind} mở quá lâu open ${i.open} hurt ${i.hurt} want ${JSON.stringify(i.want)} sent ${JSON.stringify(i.sent)} law ${i.lawDone} cars ${i.cars} đội ${w.units.filter((u) => u.inc === id).map((u) => `${u.help} ${u.state} trip ${u.trip} load ${u.load}`).join('; ')}`);
  for (const c of w.cars) if (c.cond > 0 && [c.at, c.trip, c.scene].filter((x) => x >= 0).length !== 1) say(`xe ${c.id} vị trí ${c.at} ${c.trip} ${c.scene}`);
  const bay = new Map<number, number>(); for (const c of w.cars) if (c.cond > 0 && c.bay >= 0) { if (bay.has(c.bay)) say(`xe ${c.id} và xe ${bay.get(c.bay)} cùng giữ ô ${c.bay}`); bay.set(c.bay, c.id); const to = c.at >= 0 ? c.at : w.trips.get(c.trip)?.to ?? -1; if (to < 0 || metres(w.map, w.places[to], w.map.bays.get(c.bay)!) > 100) { if (!(w.trips.get(c.trip)?.then === c.id)) say(`xe ${c.id} giữ ô ${c.bay} xa nơi nó đậu`); } }
  w.map.lines.forEach((L, l) => { if ((w.map.held[l] >= 0) !== L.roads.some((r) => w.map.blocked.includes(r))) say(`tuyến buýt ${l} dừng chạy sai lúc`); });
  for (const p of w.people) if (p.died < 0 && p.left < 0 && p.onward && p.at >= 0 && (w.places[p.at].kind !== 'stop' || p.act !== 'wait')) say(`${p.id} ghi đang đợi buýt mà ở ${w.places[p.at].kind} ${p.act}`);
  if (w.map.blocked.length !== [...w.incs.values()].filter((x) => x.blocked).length) say('đường chặn lệch số vụ');
  for (let i = w.log.length - 1; i >= 0 && w.log[i]?.t > w.t - 86400; i--) if (w.log[i].k === 'spread') for (let x = w.log[w.log[i].by[0]]; x && (x.k === 'fire' || x.k === 'spread'); x = w.log[x.by[0]]) if (x.at === w.log[i].at) say(`lửa quay lại căn ${x.at} vừa truyền nó đi`);
  for (const h of w.hhs) if (h.who.length && !w.places[h.home].hhs.includes(h.id)) say(`hộ ${h.id} không có trong nhà ${h.home}`);
  return bad;
};
