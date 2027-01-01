// Kiểm tự động. node check.ts <số hạt> [thời kỳ] [hạt đầu]: thành phố 1.000 người lúc lập. Thoát mã 1 khi có bản hỏng.
// node check.ts grow <số hạt> [thời kỳ] [hạt đầu]: lập ở 600 người rồi cho mọc tới 2.500, kiểm sau mỗi đợt.
// node check.ts ages <số hạt> [hạt đầu] [đỉnh dân 2500]: lập ở trung cổ 600 người, sống qua năm chặng tới tương lai ở đỉnh dân, có một lần dân tụt; kiểm sau mỗi đợt.
// node check.ts start <số hạt> [hạt đầu]: mở ván ở hiện đại, tương lai với 1.000 người.
// node check.ts tamper: cố tình làm hỏng bản đồ, xem bộ kiểm có bắt được không.
import { createHash } from 'node:crypto';
import { CIVIC, FLOOR } from './data.ts';
import { add, closer, dist, inside, len, near, overlap, rect, rng } from './geo.ts';
import { generate, homesFor } from './gen.ts';
import { apply, finish, grow, replay } from './grow.ts';
import { decade, history, homes, jobs } from './history.ts';
import { unitsOf } from './interior.ts';
import { FOOT } from './route.ts';
import { eraNow, eraOf, hash, laneOn, nodeOn, turnOn, walkOn } from './live.ts';
import { capOf } from './town.ts';
import type { Building, CityMap, Era, Item, Kind, Room, Vec } from './types.ts';

/** số phần tử trong `all` không tới được từ phần tử đầu */
const lost = (all: number[], next: (i: number) => number[]) => { if (!all.length) return 1; const s = new Set([all[0]]), q = [all[0]]; while (q.length) for (const j of next(q.pop()!)) if (!s.has(j)) { s.add(j); q.push(j); } return all.filter((i) => !s.has(i)).length; };
/** [số giường, số căn cần có cho 1.000 người]: mức 99% trên 2.000 lần gieo hộ theo công thức ở sim/proto/core/gen.ts, đã cộng các hộ đông hơn */
export const ROOMY = [[3, 208], [4, 113], [5, 39]];

const BIG = new Set(['stairU', 'stairSpiral']), LOOSE = new Set(['chair', 'stool']);
/** Lối đi trong nhà, kiểm bằng hình học trên phòng và đồ đạc chứ không dùng lại bộ dò đường. Mỗi đoạn phải nằm gọn trong một phòng (hai đầu cùng thuộc một phòng, vì phòng là hình chữ nhật nên cả đoạn không thể xuyên tường), hoặc nằm gọn trong lòng một cầu thang. */
export function checkNav(m: CityMap, b: Building, ok: (c: boolean, s: string) => void) {
  const N = b.nav, H = FLOOR[eraOf(b)], R = b.rooms.map((i) => m.rooms[i]), I = b.items.map((i) => m.items[i]), E = 0.011, far3 = (a: readonly number[], c: readonly number[]) => Math.sqrt((a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2 + (a[2] - c[2]) ** 2);
  const has = (r: Room, p: readonly number[], g = E) => Math.abs(p[0] - r.x) <= r.w / 2 + g && Math.abs(p[1] - r.y) <= r.d / 2 + g, flat = (p: readonly number[]) => { const f = p[2] / H; return Math.abs(f - Math.round(f)) < 1e-6 ? Math.round(f) : -1; };
  if (!b.doors.length) return; const d = m.doors[b.doors[0]], c = Math.cos(b.yaw), s = Math.sin(b.yaw), n0 = N[0]; ok(!!n0 && n0.up === -1 && n0.len === 0 && Math.hypot(b.at[0] + n0.at[0] * c - n0.at[1] * s - d.at[0], b.at[1] + n0.at[0] * s + n0.at[1] * c - d.at[1]) < 0.02, 'nút 0 không ở ngưỡng cửa'); if (!n0) return;
  ok(N.every((q, i) => !i || (q.up >= 0 && q.up < i)), 'nút cha không đứng trước nút con'); if (N.some((q, i) => i && !(q.up >= 0 && q.up < i))) return;
  const used = new Set<number>(), stairs = I.filter((i) => BIG.has(i.model)), size = (i: Item): [number, number] => { const turn = Math.abs(Math.sin(i.yaw)) > 0.5, [w, e] = i.model === 'stairU' ? [1.6, 3] : i.model === 'stairSpiral' ? [1.4, 1.4] : FOOT[i.model] ?? [0, 0]; return turn && !LOOSE.has(i.model) ? [e / 2, w / 2] : [w / 2, e / 2]; };
  /** đoạn thẳng có đi vào lòng món đồ không: lấy mẫu mỗi 5 cm */
  const through = (a: readonly number[], q: readonly number[], i: Item) => { const [w, e] = size(i); if (!w) return false; const k = Math.ceil(Math.hypot(a[0] - q[0], a[1] - q[1]) / 0.05) || 1; for (let j = 0; j <= k; j++) if (Math.abs(a[0] + ((q[0] - a[0]) * j) / k - i.at[0]) < w - 0.05 && Math.abs(a[1] + ((q[1] - a[1]) * j) / k - i.at[1]) < e - 0.05) return true; return false; };
  for (const x of b.spots) {
    const p = m.spots[x], room = m.rooms[p.room], leaf = N[p.nav]; if (!leaf || p.nav < 1) { ok(false, `không tới được từ cửa ${b.kind}`); continue; } ok(leaf.at[0] === p.at[0] && leaf.at[1] === p.at[1] && flat(leaf.at) === room.floor, 'nút không trùng chỗ đứng');
    let sum = 0, i = p.nav, hops = 0; for (; i > 0 && hops < 500; i = N[i].up, hops++) sum += N[i].len; ok(i === 0 && sum === p.walk && p.walk > 0 && Number.isInteger(p.walk * 16), 'tổng độ dài không khớp walk'); ok(p.walk >= far3([p.at[0], p.at[1], room.floor * H], n0.at) - hops / 32 - 0.01, 'walk ngắn hơn đường chim bay');
    let own_ = p.item; for (let i = p.nav; i > 0 && !used.has(i); i = N[i].up) { // món ngay dưới người ngồi, nằm thì được bước lên
      used.add(i); const a = N[i], q = N[a.up]; ok(a.len > 0 && Number.isInteger(a.len * 16) && Math.abs(a.len - Math.max(1 / 16, far3(a.at, q.at))) <= 1 / 32 + 1e-6, 'độ dài đoạn không khớp toạ độ'); const fa = flat(a.at), fq = flat(q.at);
      if (fa >= 0 && fa === fq && !stairs.some((t) => { const [w, e] = size(t); return Math.hypot(a.at[0] - q.at[0], a.at[1] - q.at[1]) > 1e-9 && [a, q].every((u) => Math.abs(u.at[0] - t.at[0]) <= w + E && Math.abs(u.at[1] - t.at[1]) <= e + E) && m.rooms[t.room].floor <= fa && m.rooms[t.room].floor >= fa - 1; })) {
        if (a.up === 0) ok(Math.abs(a.at[0] - n0.at[0]) < E && a.at[1] < 1, 'bước đầu không đi qua cửa');
        const r = a.up === 0 ? R.find((o) => o.floor === fa && has(o, a.at)) : R.find((o) => o.floor === fa && has(o, a.at) && has(o, q.at)); ok(!!r, `đoạn xuyên tường ${b.kind}`);
        if (r) for (const t of I) if (t.room === r.id && t.id !== own_ && !LOOSE.has(t.model) && !(BIG.has(t.model)) && through(a.at, q.at, t)) { ok(false, `đoạn xuyên đồ đạc ${b.kind} ${t.model}`); break; }
      } else ok(stairs.some((t) => { const [w, e] = size(t), f = m.rooms[t.room].floor, lo = f * H - E, hi = (f + 1) * H + E, step = (u: readonly number[]) => Math.abs(u[0] - t.at[0]) <= w + 0.45 && Math.abs(u[1] - t.at[1]) <= e + 0.45 && u[2] >= lo && u[2] <= hi; return step(a.at) && step(q.at); }), `đổi tầng ngoài cầu thang ${b.kind}`);
      own_ = -1;
    }
  }
}

/** `moving`: thành phố vừa sang chặng mới, công trình của chặng ấy còn đang xin đất nên chưa bắt phải đủ */
export function check(m: CityMap, people = 0, moving = false) {
  const bad: string[] = [], ok = (c: boolean, s: string) => { if (!c) bad.push(s); };
  // 1. đường, làn, lối đi bộ đang mở đều liền một khối. Đi theo danh sách mà xe và người sẽ đọc (`node.edges`, `lane.turns`, `walkNode.walks`)
  const N = m.nodes.filter((n) => nodeOn(m, n.id)), L = m.lanes.filter((l) => laneOn(m, l)), T = L.map((l) => l.turns.filter((t) => m.turns[t].from === l.id && turnOn(m, m.turns[t]))), fwd = new Map(L.map((l, i) => [l.id, T[i].map((t) => m.turns[t].to)])), into = new Map(L.map((l) => [l.id, [] as number[]])); for (const [a, to] of fwd) for (const b of to) into.get(b)!.push(a);
  ok(!lost(N.map((n) => n.id), (i) => m.nodes[i].edges.filter((e) => m.edges[e].open).map((e) => (m.edges[e].a === i ? m.edges[e].b : m.edges[e].a))), 'đường đứt');
  ok(T.every((t) => t.length), 'làn không có lối đi tiếp'); ok(!lost(L.map((l) => l.id), (i) => fwd.get(i)!) && !lost(L.map((l) => l.id), (i) => into.get(i)!), 'làn không tới được nhau'); ok(L.every((l) => l.len > 1), 'làn quá ngắn');
  const W = m.walks.filter((w) => walkOn(m, w)), WN = [...new Set(W.flatMap((w) => [w.a, w.b]))]; ok(!lost(WN, (i) => m.walkNodes[i].walks.filter((w) => walkOn(m, m.walks[w])).map((w) => (m.walks[w].a === i ? m.walks[w].b : m.walks[w].a))), 'lối đi bộ đứt');
  ok(m.edges.filter((e) => e.bridge && e.open).length >= 2, 'dưới hai cầu'); ok(m.nodes.filter((n) => n.gate && nodeOn(m, n.id)).length >= 2, 'dưới hai cổng'); ok(m.exits.every((x) => nodeOn(m, x.node)), 'cổng không có đường tới');
  // 2. nhà: có cửa ra vỉa hè và chỗ xe dừng, không đè nhau, không đè đường (kể cả đường chưa mở), không xuống nước, đúng lô
  const B = m.buildings.filter((b) => !b.gone), Q = B.map((b) => rect(b.at, [Math.cos(b.yaw), Math.sin(b.yaw)], b.w, b.d));
  B.forEach((b, i) => {
    const l = m.lots[b.lot]; ok(!l.gone && l.building === b.id && m.blocks[l.block].open, 'nhà lạc lô'); ok(b.doors.length > 0, 'nhà không cửa');
    for (const x of b.doors) { const d = m.doors[x], w = m.walks[d.walk], e = m.edges[l.edge], n: Vec = [Math.sin(b.yaw), -Math.cos(b.yaw)], t = dist(d.at, d.out);
      ok(w.kind === 'side' && walkOn(m, w) && near(d.out, w.path).d < 0.05 && d.s >= 0 && d.s <= w.len + 0.01, 'cửa không chạm vỉa hè'); ok(t < 12, `cửa xa vỉa hè ${t.toFixed(0)} m`); ok(d.ls >= 0 && d.ls <= m.lanes[d.lane].len + 0.01 && m.lanes[d.lane].edge === e.id && e.open, 'cửa không có chỗ xe dừng');
      ok(!Q.some((q, j) => j !== i && dist(B[j].at, b.at) < 60 && closer(q, [add(d.at, n, 0.1), d.out], 0.2)), 'lối ra cửa bị nhà khác chắn'); }
    for (let j = i + 1; j < Q.length; j++) if (dist(b.at, B[j].at) < 60 && overlap(Q[i], Q[j], 0.05)) bad.push('hai nhà đè nhau');
    for (const e of m.edges) if (closer(Q[i], e.path, e.road / 2 + e.walk - 0.1)) bad.push('nhà lấn đường'); for (const w of m.water) if (Q[i].some((p) => inside(p, w))) bad.push('nhà dưới nước');
    // 3. chỗ đứng: trong nhà, đúng phòng, không trùng chỗ; căn hộ đúng số đã tính
    const S = b.spots.map((s) => m.spots[s]), seen = new Set<string>(); ok(S.length > 0, 'nhà không có chỗ đứng'); for (const s of S) { const r = m.rooms[s.room], k = `${r.floor}:${Math.round(s.at[0] * 5)}:${Math.round(s.at[1] * 5)}:${s.at[2]}`; ok(!s.gone && s.building === b.id && Math.abs(s.at[0]) < b.w / 2 && s.at[1] > 0 && s.at[1] < b.d && r.floor < b.floors, `chỗ đứng ngoài nhà ${b.kind}`); ok(!seen.has(k), `hai người một chỗ ${b.kind}`); seen.add(k); }
    checkNav(m, b, ok); ok(b.homes.length === unitsOf(eraOf(b), b), 'số căn khác số đã tính'); ok(b.floors <= capOf(m, b), 'nhà cao quá trần');
  });
  const H = homes(m), owner = new Set<number>(); for (const h of H) { const U = new Set(h.spots.map((s) => m.spots[s].use)); ok(h.beds.length >= 2 && (['cook', 'eat', 'wash'] as const).every((u) => U.has(u)), 'căn thiếu đồ sống'); ok(!m.buildings[h.building].gone && m.buildings[h.building].homes.includes(h.id) && h.rooms.every((r) => m.rooms[r].building === h.building), 'căn lạc nhà'); for (const s of h.spots) { ok(!owner.has(s) && m.spots[s].home === h.id, 'hai căn chung chỗ'); owner.add(s); } ok(h.beds.every((s) => m.spots[s].use === 'sleep' && m.spots[s].home === h.id), 'giường không thuộc căn'); }
  // 4. đủ công trình công cộng, vùng hợp lý
  const at = (k: string) => B.filter((b) => b.kind === k), apart = (a: string, b: string) => Math.min(...at(a).flatMap((x) => at(b).map((y) => dist(x.at, y.at))));
  if (!moving) for (const s of CIVIC[eraNow(m)]) ok(at(s.kind).length >= Math.max(1, Math.round((s.n * m.people) / 1000)), `thiếu ${s.kind}`);
  ok(apart('hospital', 'factory') > 45, 'bệnh viện sát xưởng'); ok(apart('school', 'factory') > 45, 'trường sát xưởng'); ok(dist(at('hall')[0]?.at ?? [999, 0], m.walkNodes[m.plaza].at) < 75, 'toà thị chính xa quảng trường');
  for (const z of ['plaza', 'park', 'graveyard', 'industry', 'homes', 'core'] as const) ok(m.blocks.some((b) => b.open && b.zone === z), `thiếu khu ${z}`);
  // 5. đủ chỗ cho `people` người
  if (people) { const k = people / 1000; ok(H.length >= homesFor(people), 'thiếu căn'); ok(H.reduce((s, h) => s + h.beds.length, 0) >= 1150 * k, 'thiếu giường'); for (const [n, c] of ROOMY) ok(H.filter((h) => h.beds.length >= n).length >= c * k, `thiếu căn từ ${n} giường`);
    ok(jobs(m) >= (m.phase === 0 ? 182 : 365) * k, 'thiếu chỗ làm'); /* tổng việc trong bảng của `sim`; trung cổ chưa kể 200 người làm ruộng ngoài tường */ if (m.phase && people <= 1000) ok(m.spots.filter((s) => !s.gone && s.use === 'learn').length >= (m.era === 'modern' ? 170 : 110) * k, 'thiếu bàn học'); }
  return bad;
}

/** nhà `a` sau một đợt thành `b`: số hiệu nút cũ, chỗ cũ, nút và số mét của chỗ cũ có giữ nguyên không. Đổi việc thì cửa dời được nên nút 0 được đổi toạ độ */
export const navKept = (was: CityMap, now: CityMap, i: number) => { const a = was.buildings[i], b = now.buildings[i]; if (a === b) return true; const turned = a.kind !== b.kind; for (let k = 0; k < a.nav.length; k++) { const p = a.nav[k], q = b.nav[k]; if (p === q || (turned && !k)) continue; if (!q || p.up !== q.up || p.len !== q.len || p.at.some((v, j) => v !== q.at[j])) return false; } return a.spots.every((x) => { const p = was.spots[x], q = now.spots[x]; return p === q || q.gone || (p.nav === q.nav && p.walk === q.walk); }); };
const moved = (a: { at: Vec; lot: number }, b: { at: Vec; lot: number }) => a.lot !== b.lot || a.at[0] !== b.at[0] || a.at[1] !== b.at[1];
const sha = (x: unknown) => createHash('sha1').update(JSON.stringify(x)).digest('hex'), q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))], span = (a: number[]) => `${q(a, 0)}..${q(a, 0.5)}..${q(a, 1)}`;
if (process.argv[1]?.endsWith('check.ts')) {
  const [mode, ...rest] = /^\d/.test(process.argv[2] ?? '1') ? ['found', ...process.argv.slice(2)] : process.argv.slice(2), n = Number(rest[0] ?? 120), eras = (rest[1] ? [rest[1]] : ['medieval', 'modern', 'future']) as Era[], from = Number(rest[2] ?? 1); let fail = 0;
  if (mode === 'start') { // mở ván ở hiện đại và tương lai, 1.000 người, mọc từ lõi trung cổ
    for (const to of [3, 4] as const) { const f0 = Number(rest[1] ?? 1), T: number[] = [], A: number[] = [], bad = new Map<number, string[]>(); let same = 0; for (let s = f0; s < f0 + n; s++) { const t = performance.now(), m = history(s, to); T.push(Math.round(performance.now() - t)); if (sha(m) === sha(history(s, to))) same++; const e = [...new Set(check(m, 1000))]; if (e.length) bad.set(s, e); const L = m.buildings.filter((b) => !b.gone); A.push(Math.round((100 * L.filter((b) => b.phase === 0).length) / L.length)); }
      fail += bad.size + n - same; console.log(`mở ván ${to === 3 ? 'hiện đại' : 'tương lai'} hạt ${f0}..${f0 + n - 1}: ${n - bad.size}/${n} đạt | chạy lại ra đúng ${same}/${n} | ms ${span(T)} | % nhà trung cổ còn lại ${span(A)}`); for (const [s, e] of bad) console.log(`    hạt ${s}: ${e.join(', ')}`); }
  } else if (mode === 'ages') {
    const why = new Map<string, number>(), hurt = new Set<number>(), S: Record<string, number[]> = {}, put = (k: string, v: number) => (S[k] ??= []).push(Math.round(v)), f0 = Number(rest[1] ?? 1), TOP = Number(rest[2] ?? 2500); let same = 0;
    for (let s = f0; s < f0 + n; s++) {
      const r = rng(hash(s, 99)), when = [6, 12, 17, 24].map((y) => y + Math.floor(r() * 4) - 2), dip = 8 + Math.floor(r() * 12), t0 = performance.now(), note = (e: string[], y: number) => { for (const x of new Set(e)) { const k = `${x} (đợt ${y})`; why.set(k, (why.get(k) ?? 0) + 1); hurt.add(s); } };
      let m = generate('medieval', s, 600), wide = 0; note(check(m, 600), 0);
      for (let y = 1; y <= 30; y++) {
        const p = (600 + (TOP - 600) * (y / 30) ** 1.2) * (y >= dip && y < dip + 3 ? 0.88 : 1), k = when.indexOf(y); if (k >= 0) m = apply(m, [{ op: 'phase', phase: (k + 1) as 1 | 2 | 3 | 4 }]);
        const O = m.edges.filter((e) => e.open), was = m, w0 = O.reduce((a, e) => a + e.road, 0); m = decade(m, p, r);
        note(check(m, 0, true), y); m = finish(m); note(check(m, 0, true), y); wide += +(O.reduce((a, e) => a + m.edges[e.id].road, 0) > w0 + 0.1);
        for (let i = 0; i < was.buildings.length; i++) { const a = was.buildings[i], b = m.buildings[i]; if (moved(a, b) || (a.gone && !b.gone)) note(['số hiệu nhà cũ bị đổi chủ'], y); if (a.phase !== b.phase && a.kind === b.kind) note(['nhà cũ tự đổi kiểu'], y); if (!navKept(was, m, i)) note(['số hiệu nút lối đi bị đổi'], y); }
      }
      note(check(m, TOP), 31); if (sha(replay('medieval', s, 600, m.log)) === sha(m)) same++;
      const L = m.buildings.filter((b) => !b.gone), core = L.filter((b) => len(b.at) < 90), rim = L.filter((b) => len(b.at) > 170), pc = (a: typeof L, f: (b: (typeof L)[0]) => boolean) => (100 * a.filter(f).length) / Math.max(1, a.length);
      put('nhà', L.length); put('đã phá', m.buildings.length - L.length); put('khu mở', m.blocks.filter((b) => b.open).length); put('đợt có mở đường', wide); put('% nhà trung cổ trong 90 m', pc(core, (b) => b.phase === 0)); put('% trung cổ ngoài 170 m', pc(rim, (b) => b.phase === 0)); put('% nhà tương lai cả phố', pc(L, (b) => b.phase === 4)); put('căn', homes(m).length); put('chỗ làm', jobs(m)); put('giây', (performance.now() - t0) / 1000);
    }
    fail += hurt.size + n - same; console.log(`năm chặng hạt ${f0}..${f0 + n - 1}: ${n - hurt.size}/${n} đạt | dựng lại từ sổ ra đúng bản đồ ${same}/${n} | ${Object.entries(S).map(([k, v]) => `${k} ${span(v)}`).join(' | ')}`); for (const [k, v] of [...why].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`    ${v} lượt: ${k}`); if (hurt.size) console.log('    hạt:', [...hurt].slice(0, 12).join(' '));
  } else if (mode === 'tamper') {
    const live = (m: CityMap) => m.buildings.filter((b) => !b.gone), F: [string, (m: CityMap) => void][] = [
      ['đóng mọi cầu', (m) => { for (const e of m.edges) if (e.bridge) e.open = false; }], ['bỏ mọi chỗ rẽ của một làn', (m) => { m.lanes.find((l) => laneOn(m, l))!.turns = []; }], ['đóng một đường có nhà', (m) => { m.edges[m.lots[live(m)[20].lot].edge].open = false; }],
      ['cắt lối đi của một góc phố', (m) => { const w = m.walkNodes[m.walks[m.doors[9].walk].a]; for (const i of w.walks) { const o = m.walks[i].a === w.id ? m.walks[i].b : m.walks[i].a; m.walkNodes[o].walks = m.walkNodes[o].walks.filter((x) => x !== i); } w.walks = []; }],
      ['nhà mất cửa', (m) => { m.buildings[3].doors = []; }], ['cửa chỉ vào chỗ trống', (m) => { m.doors[4].out = [m.doors[4].out[0] + 3, m.doors[4].out[1] + 3]; }], ['hai nhà chồng lên nhau', (m) => { m.buildings[8].at = m.buildings[9].at; m.buildings[8].yaw = m.buildings[9].yaw; }],
      ['nhà ra giữa đường', (m) => { m.buildings[6].at = m.edges[2].path[0]; }], ['mất bệnh viện', (m) => { for (const b of m.buildings) if (b.kind === 'hospital') b.gone = true; }], ['chỗ đứng ngoài tường', (m) => { m.spots[10].at = [99, 1, 0]; }],
      ['cắt bớt một phần căn', (m) => { m.homes.slice(400).forEach((h) => (h.gone = true)); }], ['một căn mất giường', (m) => { m.homes[5].beds = []; }], ['hai căn dùng chung chỗ', (m) => { m.homes[6].spots.push(m.homes[7].spots[0]); }], ['nhà trên khu chưa mở', (m) => { m.blocks[m.lots[m.buildings[30].lot].block].open = false; }],
      ['một giường mất lối vào', (m) => { deep(m).s.nav = -1; }], ['lối đi băng thẳng qua tường', (m) => { const { b, s } = deep(m), q = b.nav[s.nav]; let t = q.up; while (b.nav[t].up > 0 && b.nav[b.nav[t].up].at[2] === q.at[2]) t = b.nav[t].up; /* nối thẳng từ chỗ bước vào tầng ấy tới giường, số mét vẫn khai đúng */ q.up = t; q.len = Math.round(Math.hypot(...q.at.map((v, i) => v - b.nav[t].at[i])) * 16) / 16; s.walk = 0; for (let i = s.nav; i > 0; i = b.nav[i].up) s.walk += b.nav[i].len; }], ['khai ngắn một đoạn', (m) => { const { b, s } = deep(m); b.nav[s.nav].len -= 0.5; s.walk -= 0.5; }], ['walk lệch với tổng các đoạn', (m) => { deep(m).s.walk += 0.0625; }],
      ['mất cầu thang', (m) => { for (const i of deep(m, 1).b.items) if (BIG.has(m.items[i].model)) m.items[i].model = 'lamp'; }], ['tủ chắn giữa lối đi', (m) => { const { b, s } = deep(m), q = b.nav[s.nav], p = b.nav[q.up], id = m.items.length, r = m.rooms[s.room]; m.items.push({ id, building: b.id, room: r.id, model: 'wardrobe', at: [(q.at[0] + p.at[0]) / 2, (q.at[1] + p.at[1]) / 2, 0], yaw: 0 }); b.items.push(id); }], ['nút 0 rời khỏi cửa', (m) => { const n = deep(m).b.nav; n[0].at = [n[0].at[0] + 1, 0, 0]; }],
    ];
    /** một chỗ nằm ở xa cửa: phải qua ít nhất ba nút. `up`: ở tầng trên */
    const deep = (m: CityMap, up = 0) => { for (const b of m.buildings) if (b.kind === 'home' || b.kind === 'flats' || b.kind === 'shop') for (const i of b.spots) { const s = m.spots[i]; if (s.pose !== 'lie' || (up && !m.rooms[s.room].floor)) continue; let k = 0; for (let n = s.nav; n > 1; n = b.nav[n].up) k++; if (k > 2) return { b, s }; } throw new Error('không có chỗ nào'); }; const all = (rest[1] ? eras : (['medieval', 'modern', 'future'] as Era[]));
    for (const era of all) for (const [name, f] of F) { const m = structuredClone(generate(era, 1)); f(m); const e = [...new Set(check(m, 1000))]; if (!e.length) fail++; console.log(`${era.padEnd(9)} ${name}: ${e.length ? 'bắt được (' + e.slice(0, 2).join(', ') + ')' : 'LỌT'}`); }
    // số hiệu nút sau khi nâng tầng: nâng thật thì phải giữ, còn đánh số lại, chèn lên đầu, sửa số mét thì phải bị bắt
    for (const era of all) { const m = generate(era, 1), b = m.buildings.find((b) => !b.gone && b.floors < capOf(m, b) && b.nav.length > 12)!, up = apply(m, [{ op: 'raise', building: b.id, floors: b.floors + 1 }]), kept = navKept(m, up, b.id) && up.buildings[b.id].nav.length > b.nav.length && !check(up).length; if (!kept) fail++; console.log(`${era.padEnd(9)} nâng tầng thật: ${kept ? 'số hiệu nút giữ nguyên, nút mới nằm cuối' : 'HỎNG'}`);
      for (const [name, f] of [['đánh số lại nút', (n) => { [n[5], n[6]] = [n[6], n[5]]; }], ['chèn nút lên đầu', (n) => { n.splice(3, 0, n[2]); }], ['đổi số mét của nút cũ', (n) => { n[4].len += 0.0625; }], ['bỏ bớt nút cũ', (n) => { n.length = 8; }]] as [string, (n: Building['nav']) => void][]) { const x = structuredClone(up); f(x.buildings[b.id].nav); const caught = !navKept(m, x, b.id); if (!caught) fail++; console.log(`${era.padEnd(9)} ${name}: ${caught ? 'bắt được (số hiệu nút lối đi bị đổi)' : 'LỌT'}`); } }
  } else for (const era of eras) {
    const why = new Map<string, number>(), hurt = new Set<number>(), S: Record<string, number[]> = {}, put = (k: string, v: number) => (S[k] ??= []).push(v), note = (s: number, e: string[]) => { for (const x of new Set(e)) { why.set(x, (why.get(x) ?? 0) + 1); hurt.add(s); } }; let same = 0;
    for (let s = from; s < from + n; s++) {
      const t = performance.now();
      if (mode === 'found') { const m = generate(era, s); put('ms sinh', Math.round(performance.now() - t)); if (sha(m) === sha(generate(era, s))) same++; note(s, check(m, 1000)); put('nhà', m.buildings.length); put('căn', m.homes.length); put('giường', m.homes.reduce((a, h) => a + h.beds.length, 0)); put('chỗ làm một ca', jobs(m)); continue; }
      let m = generate(era, s, 600); const first = m, h0 = sha(first), kinds: Kind[] = ['school', 'hospital', 'tavern', 'market', 'fire', 'police']; note(s, check(m, 600)); let slow = 0, steps = 0;
      for (let y = 1; y <= 12; y++) { const p = 600 + (1900 * y) / 12, open = m.edges.filter((e) => e.open), old = m.buildings.filter((b) => !b.gone && !b.work && b.kind === 'home'), was = m, c = kinds[y / 2 - 1]; const u = performance.now(); m = grow(m, { homes: homesFor(p) + 12 - homes(m).length, jobs: Math.ceil((era === 'medieval' ? 0.182 : 0.365) * p * 1.12 - jobs(m)), civic: c && CIVIC[era].some((x) => x.kind === c) ? [c] : [], busy: [open[(y * 37 + s) % open.length].id], empty: old.length ? [old[(y * 53 + s) % old.length].id] : [] }); const d = m.log.length - was.log.length; steps += d; slow = Math.max(slow, (performance.now() - u) / Math.max(1, d)); note(s, check(m)); m = finish(m); note(s, check(m));
        for (let i = 0; i < was.buildings.length; i++) if (moved(was.buildings[i], m.buildings[i]) || (was.buildings[i].gone && !m.buildings[i].gone)) note(s, ['số hiệu nhà cũ bị đổi chủ']); for (let i = 0; i < was.buildings.length; i++) if (!navKept(was, m, i)) note(s, ['số hiệu nút lối đi bị đổi']); }
      note(s, check(m, 2500)); if (sha(first) !== h0) note(s, ['bản đồ cũ bị sửa']); if (sha(replay(era, s, 600, m.log)) === sha(m)) same++;
      put('căn', homes(m).length); put('chỗ làm', jobs(m)); put('nhà', m.buildings.filter((b) => !b.gone).length); put('đã phá', m.buildings.filter((b) => b.gone).length); put('khu mở', m.blocks.filter((b) => b.open).length); put('việc đã làm', m.log.length); put('ms mỗi việc', Math.round(slow));
    }
    fail += hurt.size; console.log(`${era.padEnd(9)} hạt ${from}..${from + n - 1}: ${n - hurt.size}/${n} đạt | ${mode === 'found' ? 'cùng hạt ra cùng bản đồ' : 'dựng lại từ sổ ra đúng bản đồ'} ${same}/${n} | ${Object.entries(S).map(([k, v]) => `${k} ${span(v)}`).join(' | ')}`); if (same < n) fail++;
    for (const [k, v] of [...why].sort((a, b) => b[1] - a[1])) console.log(`    ${v} lượt: ${k}`); if (hurt.size) console.log('    hạt:', [...hurt].slice(0, 12).join(' '));
  }
  process.exit(fail ? 1 : 0);
}
