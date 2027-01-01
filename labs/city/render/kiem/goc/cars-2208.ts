// Xe trên màn hình chạy đúng chuyến của lõi: cùng làn, cùng chỗ rẽ, cùng giờ đi giờ tới. Lõi cho xe chạy đều và không chờ ai, nên ở đây xe được phép lệch để nhường người ở vạch,
// giữ khoảng cách, giảm tốc khi rẽ, lách qua chỗ có tai nạn, rồi nhanh hơn một chút để đuổi kịp giờ của lõi.
// Xe hỏng nằm lại, xe cứu hộ đỗ quanh đó, xe kéo lôi xe hỏng đi. Đồng hồ ở đây là giây màn hình: giờ sim chia S.
import { SPECS, pull, type RealCar } from '../drive.ts';
import { along as onPath, dist, sub } from '../map/geo.ts';
import type { CityMap, Vec } from '../map/types.ts';
import type { Trip } from './folk.ts';
import type { Help, Note } from './types.ts';

type Mode = 'off' | 'board' | 'run' | 'stand' | 'wreck' | 'towed';
export interface LiveCar extends RealCar { mode: Mode; links: number[]; /** mét từ đầu lộ trình tới đầu từng đoạn */ from: number[]; /** tổng dài; chỗ xuất phát, chỗ tới */ all: number; d0: number; d1: number; /** đầu trục trước đang ở mét nào */ d: number; i: number; /** giây màn hình: bánh lăn, tới nơi; tốc độ của lõi */ t0: number; t1: number; V: number; side: number; sideTo: number; unit: number; help: Help | null; state: string; /** đi tới đâu thì tan, giây màn hình */ fadeAt: number; hold: number; /** xe hỏng: từ đâu trượt tới đâu */ to: [number, number, number] | null; tug: LiveCar | null; hitch: number; gone: number; lift: number; plift: number; /** đã chờ quá lâu: đi tiếp, không chờ nữa cho tới mét này; `rude`: kẹt rất lâu, len cũng không được */ pass: number; rude: boolean }
/** xe sắp gặp nạn: gói tới sớm hơn giờ xem nên biết trước chỗ và giờ */ interface Doom { t: number; lane: number; off: number; k: number; /** đã tới giờ mà xe chưa tới nơi: chờ tới lúc này là cùng */ until: number; n: Extract<Note, { k: 'wreck' }> }
const KIND = Object.fromEntries(SPECS.map((s, i) => [s.name, i])) as Record<string, number>, UNIT: Record<Help, number> = { med: KIND.ambulance, law: KIND.police, fire: KIND.firetruck, tow: KIND.towtruck };
/** chỗ đỗ của từng đội so với xe hỏng, mét dọc làn: cứu thương sát người bị nạn, cảnh sát chặn phía sau, xe kéo ở phía trước */ const SLOT: Record<Help, number> = { med: -7, law: -16, fire: -26, tow: 8 }, /** sàn xe kéo cao bao nhiêu, giữa sàn cách giữa xe bao nhiêu */ BED = 0.95, DECK = -1.6, HAUL = 2.4;
const ZEBRA = 1.5, GAP = 1.6, SLOW = 4.6, SEE = 42, hash = (n: number, k: number) => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

export function createCars(map: CityMap, count: number, carBase: number, /** một giây màn hình là mấy giây thành phố */ S: number) {
  const { lanes, turns, edges } = map, L = lanes.length, DT = 0.2, all = new Map<number, LiveCar>(), fleet: LiveCar[] = []; let carTime = 0, now = 0;
  const pathOf = (l: number): readonly Vec[] => (l < L ? lanes[l].path : turns[l - L].path), lenOf = (l: number) => (l < L ? lanes[l].len : turns[l - L].len), spec = (c: LiveCar) => SPECS[c.kind], base = (c: LiveCar) => spec(c).f - spec(c).r;
  const make = (id: number): LiveCar => { const unit = id >= carBase ? id - carBase : -1, kind = unit >= 0 ? 0 : hash(id, 1) < 0.68 ? KIND.sedan : KIND.pickup; return { id, kind, paint: hash(id, 2), lane: 0, turn: -1, next: -1, s: 0, v: 0, x: 0, z: 0, yaw: 0, px: 0, pz: 0, pyaw: 0, pv: 0, brake: false, siren: false, roll: hash(id, 3) * 9, proll: 0, steer: 0, psteer: 0, blink: 0, rx: 0, ry: 0, prev: -1, idle: 0, gone: 1, mode: 'off', links: [], from: [], all: 0, d0: 0, d1: 0, d: 0, i: 0, t0: 0, t1: 0, V: 9, side: 0, sideTo: 0, unit, help: null, state: '', fadeAt: Infinity, hold: 0, to: null, tug: null, hitch: 0, lift: 0, plift: 0, pass: -1, rude: false }; };
  const get = (id: number) => { let c = all.get(id); if (!c && id >= 0 && id < count) all.set(id, (c = make(id))); return c ?? null; };
  const show = (c: LiveCar) => { if (!fleet.includes(c)) fleet.push(c); c.fadeAt = Infinity; };
  const still = (c: LiveCar) => { c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; c.pv = c.v; c.proll = c.roll; c.psteer = c.steer; c.plift = c.lift; };
  /** nép sát vỉa khi đỗ cho người lên xuống */ const curb = (c: LiveCar) => -Math.max(0, edges[lanes[laneAt(c)].edge].road / 4 - spec(c).wide / 2 - 0.12);
  const laneAt = (c: LiveCar) => { const l = c.links[c.i]; return l < L ? l : turns[l - L].to; };
  // ── vạch sang đường cắt từng đoạn ở mét thứ mấy ──
  const byNode = new Map<number, number[]>(), cuts = new Map<number, { s: number; w: number; /** cắt vạch ở phần mấy, 0 tới 1 */ v: number }[]>(), /** người qua vạch: bước xuống, lên tới, đi xuôi hay ngược chiều vạch */ busy = new Map<number, [number, number, number][]>(); for (const w of map.walks) if (w.kind === 'cross') byNode.set(w.node, [...(byNode.get(w.node) ?? []), w.id]);
  const cutsOf = (l: number) => { let out = cuts.get(l); if (out) return out; out = []; const path = pathOf(l), at = l < L ? [edges[lanes[l].edge].a, edges[lanes[l].edge].b] : [turns[l - L].node]; for (const n of at) for (const w of byNode.get(n) ?? []) { const P = map.walks[w].path, a = P[0], b = P[P.length - 1]; let run = 0; for (let i = 0; i + 1 < path.length; i++) { const p = path[i], q = path[i + 1], d = sub(q, p), e = sub(b, a), k = d[0] * e[1] - d[1] * e[0], m = dist(p, q); if (Math.abs(k) > 1e-9) { const o = sub(a, p), u = (o[0] * e[1] - o[1] * e[0]) / k, v = (o[0] * d[1] - o[1] * d[0]) / k; if (u >= 0 && u < 1 && v >= -0.05 && v <= 1.05) out.push({ s: run + u * m, w, v }); } run += m; } } out.sort((x, y) => x.s - y.s); cuts.set(l, out); return out; };
  /** từ giây `a` tới `b` có ai ở trước mũi xe không: chỉ tính lúc người đó còn cách đường đi của xe dưới hai mét, đã qua khỏi thì xe đi */
  const people = (w: number, v: number, a: number, b: number, /** 1 là chừa rộng, nhỏ hơn là len qua khe */ m: number) => { const q = busy.get(w), L = map.walks[w].len; return !!q && q.some((p) => { const T = p[1] - p[0], c = p[2] > 0 ? v : 1 - v; return p[0] + T * (c - (2.3 * m) / L) < b && p[0] + T * (c + (1.7 * m) / L) > a; }); };
  const clash = new Map<string, boolean>(), hits = (a: number, b: number) => { if (a === b || turns[a].from === turns[b].from) return false; if (turns[a].to === turns[b].to) return true; const k = a < b ? `${a}:${b}` : `${b}:${a}`; let h = clash.get(k); if (h === undefined) { const P = Array.from({ length: 9 }, (_, i) => onPath(turns[a].path, (turns[a].len * i) / 8)), Q = Array.from({ length: 9 }, (_, i) => onPath(turns[b].path, (turns[b].len * i) / 8)); h = P.some((p) => Q.some((q) => dist(p, q) < 2.3)); clash.set(k, h); } return h; };

  /** trục trước ở mét `d` của lộ trình, dạt trái `side` mét: chỗ và hướng */
  const spot = (c: LiveCar, d: number, side: number): { at: Vec; dir: number } => { let i = 0; const e = Math.min(Math.max(0, d), c.all); while (i + 1 < c.links.length && c.from[i + 1] <= e) i++; const one = (q: number): Vec => { let j = i; while (j > 0 && q < c.from[j]) j--; while (j + 1 < c.links.length && q >= c.from[j + 1]) j++; return onPath(pathOf(c.links[j]), q - c.from[j]); }, a = one(Math.max(0, e - 0.6)), b = one(Math.min(c.all, e + 0.6)), p = one(e), dir = Math.atan2(b[1] - a[1], b[0] - a[0]); return { at: [p[0] - Math.sin(dir) * side, p[1] + Math.cos(dir) * side], dir }; };
  function pose(c: LiveCar, first = false): void {
    const s = spec(c), { at: F, dir } = spot(c, c.d + s.f, c.side), bs = base(c); if (first) { c.rx = F[0] - Math.cos(dir) * bs; c.ry = F[1] - Math.sin(dir) * bs; } const R: [number, number] = [c.rx, c.ry]; pull(R, F, bs); c.rx = R[0]; c.ry = R[1];
    const yaw = Math.atan2(F[1] - R[1], F[0] - R[0]); c.x = R[0] - Math.cos(yaw) * s.r; c.z = -(R[1] - Math.sin(yaw) * s.r); c.yaw = yaw + Math.PI / 2; const k = Math.atan2(Math.sin(dir - yaw), Math.cos(dir - yaw)); c.steer += (Math.max(-0.65, Math.min(0.65, k)) - c.steer) * 0.5; if (first) still(c);
  }
  const plan = (c: LiveCar, seg: number[]) => { c.links = []; c.from = []; let run = 0; for (let i = 0; i < seg.length; i += 3) { c.links.push(seg[i]); c.from.push(run); run += lenOf(seg[i]); } c.all = run; c.d0 = seg[1]; c.d1 = c.from[c.links.length - 1] + seg[seg.length - 1]; c.i = 0; };
  /** lõi nói xe đang ở mét nào của lộ trình lúc `t` */ const due = (c: LiveCar, t: number) => c.d0 + Math.min(c.d1 - c.d0, Math.max(0, (t - c.t0) * c.V));

  const dooms = new Map<number, Doom>(), /** còn mấy mét tới chỗ sẽ đâm; âm là không nằm trên đường đi */ toDoom = (c: LiveCar, D: Doom): number => { for (let j = c.i; j < c.links.length; j++) if (c.links[j] === D.lane) return c.from[j] + D.off - D.k * 5.4 - c.d; return -1; };
  function start(q: Trip): void {
    const c = get(q.car); if (!c || !q.seg.length) return; const v = q.len / Math.max(1, q.t1 - q.t0), was = c.mode !== 'off' && c.links.length ? { x: c.x, z: c.z, lane: laneAt(c), off: c.d - c.from[c.i] } : null;
    if (c.unit >= 0 && q.note) { c.help = q.note.help; c.kind = UNIT[q.note.help]; c.state = q.note.state; } plan(c, q.seg); c.V = v * S; c.t0 = (q.t0 + q.s0 / v) / S; c.t1 = (q.t1 - q.s1 / v) / S; c.hold = 0; c.pass = -1; c.rude = false; c.to = null; c.tug = null; c.lift = 0; c.siren = c.unit >= 0 && (c.help === 'tow' ? c.state === 'go' : c.state !== 'back' && !(c.help === 'law' && c.state === 'carry'));
    // còn đứng ngay làn xuất phát thì đi tiếp từ chỗ đang đỗ; không thì hiện ra ở chỗ của lõi
    const keep = was && was.lane === c.links[0] && Math.abs(was.off - c.d0) < 22, late = now > c.t0; c.d = keep ? was.off : due(c, now); c.mode = late ? 'run' : 'board'; c.v = late && !keep ? c.V : 0; show(c);
    while (c.i + 1 < c.links.length && c.d >= c.from[c.i + 1]) c.i++; if (!keep) { c.gone = late ? 0 : 1; c.side = late ? 0 : curb(c); pose(c, true); } c.sideTo = late || keep ? c.side : curb(c); c.v ||= 0;
  }
  /** xe nằm lại ở chỗ va chạm: nép về bên phải, xoay chéo. Người bị nạn nằm giữa làn nên xe phải tránh khỏi chỗ đó */
  function wreck(n: Extract<Note, { k: 'wreck' }>, only = -1): void {
    n.cars.forEach((id, k) => { const c = get(id); if (!c || (only >= 0 && id !== only)) return; const D = dooms.get(id); if (D && only < 0 && c.mode === 'run') { const far = toDoom(c, D); if (far > 1.5 && far < 90) { D.until = now + 2.5; return; } } dooms.delete(id); const off = Math.min(lanes[n.lane].len, Math.max(0, n.off)), a = onPath(lanes[n.lane].path, Math.max(0, off - 0.6)), b = onPath(lanes[n.lane].path, off + 0.6), dir = Math.atan2(b[1] - a[1], b[0] - a[0]), R = 1.75, ahead = k ? -5.4 * k : 0.6, seen = c.mode !== 'off';
      c.to = [n.x + Math.sin(dir) * R + Math.cos(dir) * ahead, -(n.y - Math.cos(dir) * R + Math.sin(dir) * ahead), dir + Math.PI / 2 + (k ? -0.7 : 0.42)]; c.mode = 'wreck'; c.siren = false; c.brake = false; c.blink = 0; c.hold = 0; plan(c, [n.lane, off, off]); c.d = off; c.v = 0; show(c); c.gone = 0; if (!seen || Math.hypot(c.to[0] - c.x, c.to[1] - c.z) > 30) { [c.x, c.z, c.yaw] = c.to; still(c); } });
  }
  function clear(n: Extract<Note, { k: 'clear' }>): void { const tug = n.unit >= 0 ? all.get(carBase + n.unit) ?? null : null; n.cars.forEach((id, k) => { const c = all.get(id); if (!c || c.mode !== 'wreck') return; if (tug && tug.mode !== 'off') { c.mode = 'towed'; c.tug = tug; c.hitch = k; c.hold = 0; c.to ??= [c.x, c.z, c.yaw]; } else c.fadeAt = now; }); }
  function park(n: Extract<Note, { k: 'park' }>): void { const c = get(carBase + n.unit); if (!c) return; c.help = n.help; c.kind = UNIT[n.help]; c.state = 'go'; plan(c, [n.lane, n.off, n.off]); const queue = fleet.filter((o) => o.mode === 'stand' && o.links[o.i] === n.lane && Math.abs(o.d - n.off) < 30).length; c.d = Math.max(0, n.off - 7 - queue * 8); c.mode = 'stand'; c.gone = 0; c.siren = true; show(c); pose(c, true); }

  const on = new Map<number, LiveCar[]>(), /** xe sắp vào ngã rẽ: chỗ rẽ nào, còn mấy mét */ soon: { c: LiveCar; k: number; far: number }[] = [];
  const mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => k * k * (3 - 2 * k), loading = new Set<LiveCar>();
  function step(t: number): void {
    now = t; for (const [id, D] of [...dooms]) if (t > D.until) wreck(D.n, id); loading.clear(); for (const c of fleet) if (c.mode === 'towed' && c.tug && c.hold < 1) loading.add(c.tug); for (const [w, q] of busy) { const k = q.filter((p) => p[1] > t - 1); if (k.length) busy.set(w, k); else busy.delete(w); }
    on.clear(); soon.length = 0; for (const c of fleet) { still(c); if (c.mode === 'off' || c.mode === 'towed') continue; const nx = c.links[c.i + 1]; if (c.mode === 'run' && nx >= L) { const far = c.from[c.i + 1] - c.d - spec(c).len / 2; if (far < 8) soon.push({ c, k: nx - L, far }); } const l = c.links[c.i], q = on.get(l); if (q) q.push(c); else on.set(l, [c]); }
    for (const c of fleet) {
      const s = spec(c); if (t >= c.fadeAt) c.gone = Math.min(1, c.gone + DT / 0.8); else if (c.gone >= 1 && c.mode === 'board' && (on.get(c.links[c.i]) ?? []).some((o) => o !== c && o.gone < 1 && Math.abs(o.d - o.from[o.i] - c.d + c.from[c.i]) < (spec(o).len + s.len) / 2 + 1.5)) continue; /* chỗ đón còn xe khác thì khoan hiện ra, trễ giờ cũng chờ */ else if (c.gone > 0) c.gone = Math.max(0, c.gone - DT / 0.6);
      if (c.mode === 'wreck' && c.to) { const [x, z, yaw] = c.to, k = 1 - Math.exp(-DT * 4.5), turn = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)); c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.yaw += turn * k; continue; }
      if (c.mode === 'towed' && c.tug) { // ra sau xe kéo rồi được tời lên sàn; xe thứ hai thì kéo lê phía sau
        const g = c.tug, G = spec(g), one = c.hitch === 0, back = -(G.len + s.len) / 2 - 0.4 - Math.max(0, c.hitch - 1) * 5.4, [x0, z0, y0] = c.to!; c.hold = Math.min(1, c.hold + DT / HAUL); const put = (d: number): [number, number] => [g.x + Math.sin(g.yaw) * d, g.z + Math.cos(g.yaw) * d];
        const h = c.hold, A = ease(Math.min(1, h * 2)), B = one ? ease(Math.max(0, h * 2 - 1)) : 0, [bx, bz] = put(mix(back, DECK - Math.max(0, s.len - 4.6) * 0.2, B)); c.x = mix(x0, bx, A); c.z = mix(z0, bz, A); c.yaw = y0 + Math.atan2(Math.sin(g.yaw - y0), Math.cos(g.yaw - y0)) * A; c.lift = BED * ease(Math.min(1, Math.max(0, h * 2 - 1) * 1.3)) * +one; if (h < 1 || !one) c.roll += one ? 0 : g.v * DT; c.v = g.v; if (g.fadeAt < Infinity) c.fadeAt = Math.min(c.fadeAt, g.fadeAt); if (g.mode === 'off') c.fadeAt = t; continue; }
      if (c.mode === 'board') { c.v = 0; c.brake = true; c.side += (c.sideTo - c.side) * 0.2; if (t >= c.t0 && !loading.has(c)) { c.mode = 'run'; c.sideTo = 0; } pose(c); continue; }
      if (c.mode === 'stand') { c.v = 0; c.brake = c.unit < 0; pose(c); continue; }
      if (c.mode !== 'run') continue; if (loading.has(c)) { c.v = 0; c.brake = true; pose(c); continue; }
      const D = dooms.get(c.id), doom = D && D.t - t < 8 ? toDoom(c, D) : -1; if (D && D.until < Infinity && doom < 1.5) { wreck(D.n, c.id); continue; }
      // ── đang chạy ──
      const bow = c.d + s.len / 2, tow = c.help === 'tow' && c.state === 'go', last = c.links[c.links.length - 1], /** mỗi đội một chỗ quanh xe hỏng */ hurt = c.unit >= 0 && c.state === 'go' && fleet.some((o) => o.mode === 'wreck' && o.links[0] === last && Math.abs(o.d - (c.d1 - c.from[c.links.length - 1])) < 5), end = hurt ? Math.min(c.all - s.f - 0.5, Math.max(c.from[c.links.length - 1] + s.len / 2, c.d1 + SLOT[c.help!])) : doom >= 0 ? c.d + doom + 9 : c.d1; let gap = end - c.d, side = 0, cap = 99, line = -99; const behind = due(c, t + DT + 1) - c.d, /** thà tới muộn chứ không đi xuyên người; giới hạn chỉ để khỏi kẹt mãi */ wait = c.siren ? 2 : 16, cross = c.siren ? 1 : 12; if (c.hold >= wait) c.pass = c.d + s.len / 2 + ZEBRA * 2 + 9; if (c.hold >= wait * 2.5) c.rude = true; if (c.d > c.pass) c.rude = false; const shy = !c.rude && doom < 0, wide = c.d > c.pass ? 1 : 0.62;
      for (let j = c.i; j < c.links.length && c.from[j] - c.d < SEE; j++) {
        const l = c.links[j]; for (const o of on.get(l) ?? []) {
          if (o === c) continue; const od = c.from[j] + (o.d - o.from[o.i]), O = spec(o), rel = od - c.d, room = rel - (O.len + s.len) / 2; if (rel < -(O.len + s.len) / 2 - 1.5) continue;
          const parked = o.mode === 'wreck' || o.mode === 'stand' || o.mode === 'board' || o.hold > 18;
          if (parked && (c.unit < 0 || tow || end - od > (O.len + s.len) / 2 + 3)) { // vật đứng yên: lách sang trái, trừ khi chỗ tới nằm ngay sau nó
            if (rel < -1 && Math.abs(rel) > (O.len + s.len) / 2) continue; if (room < 17) { side = Math.max(side, o.mode === 'board' ? o.side + (O.wide + s.wide) / 2 + 0.5 : 2.7); cap = Math.min(cap, SLOW);
              if (rel > 0 && c.side < side - 0.7 && room < 7) { cap = Math.min(cap, 2.2); if (room < 1.2 && c.side < side - 1.4) gap = Math.min(gap, 0.15); }
              const back = l < L ? edges[lanes[l].edge].lanes.find((x) => x !== l) : undefined; if (back !== undefined && back >= 0 && c.hold < 5 && c.side < 1) for (const q of on.get(back) ?? []) { const at = lanes[back].len - (q.d - q.from[q.i]) - (o.d - o.from[o.i]); if (q.mode === 'run' && q.v > 1 && at > -4 && at < 26) gap = Math.min(gap, Math.max(0, room - 2.5)); } } continue;
          }
          if (rel > 0 || (rel === 0 && o.id < c.id)) gap = Math.min(gap, Math.max(0, room - GAP) + (o.v * o.v) / 14);
        }
        // vạch sang đường: có người thì dừng trước vạch
        if (shy) for (const q of cutsOf(l)) { const own = c.from[j] + q.s - ZEBRA - bow; /* dừng trước vạch này mà đuôi còn nằm trên vạch trước thì dừng luôn từ vạch trước */ let d = own; if (line > -0.3 && own - line < s.len + 2.6) d = line; else line = own; if (d < -0.3 || d > 26 || (c.v * c.v) / (2 * Math.max(0.05, d)) > 7.5) continue; const v = Math.max(3.2, c.v), /** vào chỗ rẽ thì xe chậm lại nên tới vạch muộn hơn */ slow = l >= L && turns[l - L].side !== 'straight' ? Math.min(v, s.turn * 1.1) : v; if (people(q.w, q.v, t + own / v - 0.5 * wide, t + (own + ZEBRA * 2 + s.len) / slow + 0.4 * wide, wide)) gap = Math.min(gap, Math.max(0, d - 0.1)); }
        if (l >= L && doom < 0) { const T = turns[l - L], far = c.from[j] - bow; if (T.side !== 'straight' && c.from[j] - c.d < 4 + s.f) cap = Math.min(cap, s.turn * 1.2); if (far > -0.5 && far < 9 && c.hold < cross && c.d > c.pass && doom < 0 && soon.some((o) => o.c !== c && turns[o.k].node === T.node && hits(o.k, l - L) && o.c.hold < 1 && (o.far < far - 0.01 || (Math.abs(o.far - far) <= 0.01 && o.c.id < c.id)))) gap = Math.min(gap, Math.max(0, far - 0.3)); if (far > -0.5 && far < 9 && c.hold < cross && shy) for (const [k, q] of on) if (k >= L && turns[k - L].node === T.node && hits(k - L, l - L) && q.some((o) => o !== c && o.mode === 'run')) gap = Math.min(gap, Math.max(0, far - 0.3)); }
      }
      const top = c.V * (1 + Math.max(-0.7, Math.min(c.siren ? 1.3 : 0.9, behind * 0.07))), want = Math.min(top, cap * (1 + Math.max(0, Math.min(0.45, (behind - 8) * 0.02))), Math.sqrt(Math.max(0, 7.5 * (gap - 0.05)))), /** sắp đâm: chạy sao cho tới đúng giờ */ rush = doom >= 0 ? Math.min(24, doom / Math.max(DT, D!.t - t)) : 0, dv = doom >= 0 ? Math.min(12 * DT, Math.max(-8 * DT, Math.min(rush, Math.sqrt(Math.max(0, 7.5 * gap))) - c.v)) : Math.min(s.go * 1.6 * DT, Math.max(-8 * DT, want - c.v)); c.brake = dv < -0.2 || c.v < 0.3; c.v = Math.max(0, c.v + dv); const m = Math.min(c.v * DT, Math.max(0, gap)); if (m < c.v * DT) c.v = m / DT; c.roll += m; c.hold = c.v < 0.15 ? c.hold + DT : Math.max(0, c.hold - DT * 3);
      c.d += m; while (c.i + 1 < c.links.length && c.d >= c.from[c.i + 1]) c.i++; if (behind > 320) { c.d = due(c, t); while (c.i + 1 < c.links.length && c.d >= c.from[c.i + 1]) c.i++; pose(c, true); } // trễ quá xa thì về lại chỗ của lõi
      const home = c.unit < 0 || c.state === 'back'; if (home && end - c.d < 9) side = curb(c); c.side += Math.max(-2.4 * DT, Math.min(2.4 * DT, side - c.side)) * Math.min(1, c.v / 2 + 0.05);
      const n = c.links[c.i + 1]; c.blink = 0; if (n !== undefined && n >= L && turns[n - L].side !== 'straight' && c.from[c.i + 1] - c.d < 26) c.blink = turns[n - L].side === 'right' ? 1 : -1; else if (c.links[c.i] >= L && turns[c.links[c.i] - L].side !== 'straight') c.blink = turns[c.links[c.i] - L].side === 'right' ? 1 : -1; else if (side > 0.6 && c.side < side - 0.2) c.blink = -1;
      if (t >= c.t1 && (end - c.d < 0.4 || (c.v < 0.2 && c.hold > 1.2 && end - c.d < 40))) { c.mode = 'stand'; c.v = 0; if (home) c.fadeAt = t + 1.2; }
      pose(c);
    }
    for (let k = fleet.length - 1; k >= 0; k--) if (fleet[k].gone >= 1 && t >= fleet[k].fadeAt) { fleet[k].mode = 'off'; fleet[k].tug = null; fleet.splice(k, 1); }
  }
  return {
    fleet, start, wreck: (n: Extract<Note, { k: 'wreck' }>) => { wreck(n); }, clear, park,
    /** gói mới tới, chưa tới giờ: ghi lại xe nào sắp gặp nạn */ early(n: Note): void { if (n.k === 'wreck') n.cars.forEach((id, k) => { dooms.set(id, { t: n.t / S, lane: n.lane, off: n.off, k, until: Infinity, n }); }); },
    /** xe này còn đang lao tới chỗ đâm */ rushing: (id: number) => dooms.has(id),
    all, DT, due, get time() { return now; }, get carTime() { return carTime; },
    /** người sang đường: giờ sim đổi ra giây màn hình */ crossing(list: [walk: number, from: number, to: number, dir: number][]): void { for (const [w, a, b, d] of list) { const q = busy.get(w), v: [number, number, number] = [a / S, b / S, d]; if (q) q.push(v); else busy.set(w, [v]); } },
    /** chỗ xe trên màn hình; null là không thấy */ at(id: number): [number, number] | null { const c = all.get(id); return c && c.mode !== 'off' ? [c.x, c.z] : null; },
    cutsOf, busyOf: (w: number) => busy.get(w),
    /** còn cách chỗ tới bao nhiêu mét; 0 là đã tới hoặc không chạy */ left(id: number): number { const c = all.get(id); return c && c.mode === 'run' ? Math.max(0, c.d1 - c.d) : 0; },
    reset(t: number): void { all.clear(); fleet.length = 0; busy.clear(); dooms.clear(); carTime = now = t / S; },
    /** chạy tới giờ sim `t` */ run(t: number): void { const T = t / S; let n = 0; while (carTime < T && n++ < 400) { step(carTime); carTime += DT; } if (carTime < T) carTime = T + DT; },
  };
}
export type Cars = ReturnType<typeof createCars>;
