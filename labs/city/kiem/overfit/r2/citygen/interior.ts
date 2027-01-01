// Nội thất theo việc của nhà. Toạ độ trong nhà: x dọc mặt tiền (0 ở giữa), y sâu vào trong, cửa ở y = 0. Món nhìn về -y khi yaw = 0.
import { eraOf, hash, own } from './live.ts';
import { rng } from './geo.ts';
import { PI, WALL, halfOf, route, stairOf, twoUnits } from './route.ts';
import type { Building, CityMap, Era, Kind, Pose, RoomKind, Use } from './types.ts';
/** việc tính là chỗ làm khi quy hoạch */
const JOB = new Set<Use>(['work', 'serve', 'cook', 'teach', 'treat', 'lead', 'store']);

const doorX = (m: CityMap, b: Building) => { const p = m.doors[b.doors[0]].at; return Math.round(((p[0] - b.at[0]) * Math.cos(b.yaw) + (p[1] - b.at[1]) * Math.sin(b.yaw)) * 100) / 100; };
/** Số căn hộ `furnish` sẽ chia trong nhà này: mỗi tầng ở được một căn, đủ rộng thì hai. */
export const unitsOf = (era: Era, b: { kind: Kind; w: number; floors: number }) => { const n = twoUnits(b.w) ? 2 : 1; return b.kind === 'flats' || (b.kind === 'home' && era === 'medieval') ? b.floors * n : b.kind === 'home' ? 1 : ['shop', 'eatery', 'tavern', 'workshop'].includes(b.kind) ? (b.floors - 1) * n : 0; };
/** Bày từ tầng `from` trở lên. Số ngẫu nhiên tính riêng từng tầng, nên nâng tầng không đổi tầng cũ và ra đúng nội thất như xây cao ngay từ đầu. */
export function furnish(m: CityMap, b: Building, from = 0) {
  const W = b.w - WALL * 2, D = b.d - WALL * 2, L = -W / 2, y0 = WALL, st = stairOf(b), door = b.doors.length ? doorX(m, b) : 0;
  if (!from) b.nav[0] = { at: [door, 0, 0], up: -1, len: 0 };
  /** `extra`: chỗ bày thêm, không tính vào quy hoạch. `ghost`: chỗ vướng thang nên không bày, vẫn tính như cũ để `grow` không đổi ý */
  let extra = false, ghost = false; /** chạm lòng thang, hay chỗ đứng trước chân thang (vuông 60 cm) */ const hits = (x0: number, x1: number, y0: number, y1: number) => !!st && ((x1 > st.x - st.hw + 0.04 && x0 < st.x + st.hw - 0.04 && y1 > st.y - st.hd + 0.04 && y0 < st.y + st.hd - 0.04) || (x1 > st.foot[0] - 0.3 && x0 < st.foot[0] + 0.3 && y1 > st.foot[1] - 0.3 && y0 < st.foot[1] + 0.3));
  let room = -1, fl = 0, home = -1, dice = rng(hash(b.seed, 0)), at = 0; const on = () => fl >= from, r = () => { if (at !== fl) { at = fl; dice = rng(hash(b.seed, fl)); } return dice(); };
  const Room = (kind: RoomKind, x: number, y: number, w: number, d: number) => { if (on()) { room = m.rooms.length; m.rooms.push({ id: room, building: b.id, kind, floor: fl, x: x + w / 2, y: y + d / 2, w, d }); b.rooms.push(room); if (home >= 0) own(m, 'homes', home).rooms.push(room); } return { x, y, w, d, cx: x + w / 2, cy: y + d / 2 }; };
  const Item = (model: string, x: number, y: number, yaw = 0, z = 0) => { if (!on() || ghost) return -1; const h = halfOf({ model, yaw }); if (h && hits(x - h[0], x + h[0], y - h[1], y + h[1])) return -1; const id = m.items.length; m.items.push({ id, building: b.id, room, model, at: [x, y, z], yaw }); b.items.push(id); return id; };
  const Spot = (pose: Pose, use: Use, x: number, y: number, yaw: number, item = -1, z = 0) => { if (!on()) return; if (home < 0 && !extra && JOB.has(use)) b.posts++; if (ghost) return; const id = m.spots.length; m.spots.push({ id, building: b.id, room, at: [x, y, z], yaw, pose, use, item, home, nav: -1, walk: 0, gone: false }); b.spots.push(id); if (home >= 0) { const h = own(m, 'homes', home); h.spots.push(id); if (use === 'sleep') h.beds.push(id); } };
  /** bàn có ghế quanh, mỗi ghế một chỗ */
  const table = (x: number, y: number, n: number, use: Use, turn = 0) => { Item('table', x, y); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + turn, c = 0.95, q = Item('chair', x + Math.sin(a) * c, y - Math.cos(a) * c, a + PI); Spot('sit', use, x + Math.sin(a) * c, y - Math.cos(a) * c, a + PI, q); } };
  const counter = (x0: number, x1: number, y: number, serve: number, buy: number, seat = false) => {
    for (let x = x0 + 0.5; x <= x1 - 0.4; x += 1) Item('counter', x, y);
    for (let i = 0; i < serve; i++) Spot('stand', 'serve', x0 + ((x1 - x0) * (i + 0.5)) / serve, y + 0.8, 0);
    for (let i = 0; i < buy; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / buy; if (seat) Spot('sit', 'drink', x, y - 0.8, PI, Item('stool', x, y - 0.8)); else Spot('stand', 'buy', x, y - 0.9, PI); }
  };
  const wallRow = (model: string, x0: number, x1: number, y: number, step: number, yaw = 0) => { for (let x = x0 + step / 2; x <= x1 - step / 2 + 0.01; x += step) Item(model, x, y, yaw); };
  /** lưới chỗ ngồi hoặc máy, chừa lối 1 m quanh phòng */
  const gridOf = (q: { x: number; y: number; w: number; d: number }, sx: number, sy: number, g: (x: number, y: number, i: number) => void, top = 1, front = 1, half: readonly [x: number, y0: number, y1: number] = [0.8, 1.1, 0.8], /** không xếp được ô nào thì bày cái này */ spare?: () => void) => {
    // vướng cầu thang thì xê dịch dưới một mét; không được thì bỏ ô đó
    const f = (x: number, y: number, i: number) => { const bad = (dx: number, dy: number) => hits(x + dx - half[0], x + dx + half[0], y + dy - half[1], y + dy + half[2]) || ((dx || dy) && (x + dx - half[0] < q.x || x + dx + half[0] > q.x + q.w || y + dy - half[1] < q.y || y + dy + half[2] > q.y + q.d || b.spots.some((i) => { const s = m.spots[i]; return m.rooms[s.room] === m.rooms[room] && Math.abs(s.at[0] - x - dx) < half[0] + 0.1 && s.at[1] > y + dy - half[1] - 0.1 && s.at[1] < y + dy + half[2] + 0.1; }))), t = [[0, 0], [-0.3, 0], [0.3, 0], [0, 0.4], [0, -0.4], [-0.6, 0], [0.6, 0], [-0.3, 0.4], [0, 0.8], [0, -0.8], [-0.9, 0], [0.9, 0]].find(([a, c]) => !bad(a, c)); if (t) { g(x + t[0], y + t[1], i); put++; } else { ghost = true; g(x, y, i); ghost = false; } }; let put = 0;
    const nx = Math.max(1, Math.floor((q.w - 1) / sx)), ny = Math.max(1, Math.floor((q.d - top - front) / sy)); let i = 0; for (let v = 0; v < ny; v++) for (let u = 0; u < nx; u++) f(q.x + (q.w * (u + 0.5)) / nx, q.y + front + ((q.d - top - front) * (v + 0.5)) / ny, i++); if (!put) spare?.(); };
  const bed = (x: number, y: number, big: boolean, use: Use = 'sleep') => { const q = Item(big ? 'bedDouble' : 'bed', x, y); if (big) { Spot('lie', use, x - 0.42, y, 0, q, 0.5); Spot('lie', use, x + 0.42, y, 0, q, 0.5); } else Spot('lie', use, x, y, 0, q, 0.5); };

  /** giường tầng: hai chỗ nằm cùng mặt bằng, khác độ cao */
  const bunk = (x: number, y: number) => { const q = Item('bunk', x, y); Spot('lie', 'sleep', x, y, 0, q, 0.5); Spot('lie', 'sleep', x, y, 0, q, 1.45); };
  /** Nhà mỗi tầng một căn có thang xoắn ở góc trước bên phải. Phòng trước đủ sâu thì ngăn thành buồng thang riêng rộng bằng bếp, bếp lùi lại sau; nhà nhỏ thì thang nằm luôn trong góc bếp. */
  const front = D - Math.min(3.3, D * 0.46), kw1 = Math.max(2, W * 0.36), corner = !!st && st.model === 'stairSpiral', shaft = corner && front >= 4 ? 1.4 : 0;
  /** một căn hộ trong khung x, y, w, d; y nhỏ là phía cửa. `up`: nhà riêng hai tầng, tầng trên là phòng ngủ của cùng một hộ */
  const unit = (x: number, y: number, w: number, d: number, kids: number, up = false) => {
    if (!on()) { if (!up) return; home = b.homes[0]; } else { home = m.homes.length; m.homes.push({ id: home, building: b.id, floor: fl, rooms: [], spots: [], beds: [], gone: false }); b.homes.push(home); }
    if (up && shaft) Room('hall', L + W - kw1, y0, kw1, shaft); rooms(x, y, w, d, kids);
    if (up) for (fl = 1; fl < b.floors; fl++) { Room('hall', x, y, w, 1.4); for (const s of [0, 1]) { const q = Room('bed', x + (w / 2) * s, y + 1.4, w / 2, d - 1.4); if (!s) { bed(q.cx, y + d - 1.2, true); Item('wardrobe', q.x + 0.5, y + d - 0.4); } else for (const t of [-1, 1]) bed(q.cx + t * Math.min(1, w / 8), y + d - 1.2, false); } }
    if (up) fl = 0; home = -1;
  };
  /** từ tầng `from` trở lên, mỗi tầng một hoặc hai căn */
  const dwell = (from: number) => { for (fl = from; fl < b.floors; fl++) { const c = 1.6, u = (W - c) / 2, k = () => { const x = r(); return x < 0.22 ? 1 : x < 0.5 ? 2 : 3; }; if (u > 4.6) { Room('hall', L + u, y0, c, D); unit(L, y0, u, D, k()); unit(L + u + c, y0, u, D, k()); } else { if (shaft) Room('hall', L + W - kw1, y0, kw1, shaft); unit(L, y0, W, D, k()); } } fl = 0; };
  const rooms = (x: number, y: number, w: number, d: number, kids: number) => {
    const back = Math.min(3.3, d * 0.46), front = d - back, kw = Math.max(2, w * 0.36), a = Room('living', x, y, w - kw, front);
    // phòng hẹp thì bàn dịch sang phải nhường chỗ cho ghế dài, cho ghế ăn khỏi lấn vách
    const sofa = a.w > 3.4; table(a.x + (sofa ? Math.max(a.w * 0.42, Math.min(a.w - 1.25, 2.3)) : a.w / 2), a.y + front * 0.55, 4, 'eat'); if (sofa) { const s = Item('sofa', a.x + 0.55, a.y + front - 1, PI / 2); for (const t of [-1.3, -0.7]) Spot('sit', 'rest', a.x + 0.6, a.y + front + t, PI / 2, s); }
    Item('shelf', a.x + a.w - 0.7, a.y + front - 0.25); Spot('stand', 'play', a.x + 0.7, a.y + Math.min(0.7, front - 2.3), PI / 3);
    const k = Room('kitchen', x + w - kw, y + shaft, kw, front - shaft), snug = corner && !shaft, wash = shaft ? 0.6 : 1.2; wallRow('counter', k.x + (snug ? 1.15 : 0.1), k.x + k.w - 1.05, k.y + k.d - 0.4, 1); Item('stove', k.x + k.w - 0.5, k.y + k.d - 0.4); Spot('stand', 'cook', k.x + k.w - 0.6, k.y + k.d - 1.3, PI);
    if (snug) { Item('sink', k.x + 0.6, k.y + k.d - 0.4); Spot('stand', 'wash', k.x + 0.6, k.y + k.d - 1.3, PI); } else { Item('sink', k.x + k.w - 0.4, k.y + wash, -PI / 2); Spot('stand', 'wash', k.x + k.w - 1.2, k.y + wash, PI / 2); }
    const b1 = kids && w > 4.6 ? w * 0.55 : w, p = Room('bed', x, y + front, b1, back); const nook = back < 2.9, lone = b1 === w; bed(p.x + (!nook ? b1 * 0.5 : lone ? b1 - 0.9 : 0.9), p.y + back - 1.2, true); Item('wardrobe', p.x + (nook && !lone ? b1 - 0.5 : 0.5), p.y + back - 0.4); /* buồng nông: giường kê sát một vách, chừa phía có cửa */ if (b1 > 3.4 && !nook) Item('lamp', p.x + b1 - 0.5, p.y + back - 0.4);
    if (kids && w > 4.6) { const q = Room('bed', x + b1, y + front, w - b1, back); const n = Math.max(1, Math.min(kids, Math.floor((q.w - 0.2) / 1.15))); for (let i = 0, k = kids; i < n; i++) { const x = nook ? q.x + q.w - 0.55 - i * 1.08 : q.x + (q.w * (i + 0.5)) / n; if (k > n - i) { bunk(x, q.y + back - 1.2); k -= 2; } else { bed(x, q.y + back - 1.2, false); k--; } } }
  };

  /** bàn làm việc xếp lưới, bàn ăn xếp lưới */
  type Area = { x: number; y: number; w: number; d: number };
  const desks = (a: Area, top = 0.5, front = 0.7) => gridOf(a, 2.8, 2.6, (x, y) => { const q = Item('desk', x, y); Item('chair', x, y + 0.75); Spot('sit', 'work', x, y + 0.75, 0, q); }, top, front, [0.8, 0.5, 1.1]), tables = (a: Area, use: Use = 'eat', n = 4) => gridOf(a, 2.9, 2.7, (x, y) => table(x, y, n, use), 0.3, 0.3, [1.25, 1.25, 1.25]);
  /** hàng ghế chờ dọc vách trước, người ngồi nhìn vào trong */
  const wait = (x0: number, n: number, y: number) => { for (let i = 0; i < n; i++) Spot('sit', 'rest', x0 + i * 0.8, y, PI, Item('chair', x0 + i * 0.8, y, PI)); };
  /** Tầng trên của nhà công: hành lang phía trước, phòng làm việc bên trái, bên phải lần lượt là nhà ăn rồi phòng họp. */
  const upper = () => { extra = true; for (fl = 1; fl < b.floors; fl++) { const s = 2.2, p = W * 0.6; Room('hall', L, y0, W, s); wait(L + 0.6, Math.min(5, Math.floor((W - 5) / 0.8)), y0 + 0.4); desks(Room('office', L, y0 + s, p, D - s)); const eat = fl % 2 === 1, q = Room(eat ? 'dining' : 'office', L + p, y0 + s, W - p, D - s); tables(q, eat ? 'eat' : 'work', eat ? 4 : 6); } fl = 0; extra = false; };
  switch (b.kind) {
    // nhà riêng: trung cổ cho thuê gác nên mỗi tầng một hộ, hai thời sau cả nhà một hộ
    case 'home': if (eraOf(b) === 'medieval') dwell(0); else unit(L, y0, W, D, 1 + Math.floor(r() * 2.4), true); break;
    case 'flats': dwell(0); break;
    case 'shop': case 'market': {
      const back = b.kind === 'shop' ? Math.min(3, D * 0.3) : 0, a = Room('counter', L, y0, W, D - back);
      counter(L + 0.3, L + Math.min(W * 0.55, 5), y0 + a.d - 1.6, b.kind === 'market' ? 3 : 1, b.kind === 'market' ? 5 : 2);
      gridOf({ x: L + W * 0.1, y: y0 + 0.6, w: W * 0.85, d: a.d - 2.4 }, 2.6, 2.2, (x, y, i) => { Item(i % 2 ? 'shelfShop' : 'crate', x, y); Spot('stand', 'buy', x, y - 0.95, PI); }, 0.6, 0.6, [0.8, 1.2, 0.4]);
      if (back) { const u = st?.model === 'stairU'; if (u) { Room('hall', -0.8, y0 + a.d, 1.6, back); Room('floor', L, y0 + a.d, W / 2 - 0.8, back); wallRow('crate', L + 0.3, -1.1, y0 + D - 0.6, 1.2); Room('floor', 0.8, y0 + a.d, W / 2 - 0.8, back); } else Room('floor', L, y0 + a.d, W, back); if (!u) wallRow('crate', L + 0.3, L + W * 0.6, y0 + D - 0.6, 1.2); Spot('stand', 'store', L + W * 0.75, y0 + a.d + back / 2, 0); } if (b.kind === 'shop') dwell(1); break;
    }
    case 'eatery': case 'tavern': {
      const back = Math.min(2.8, D * 0.3), a = Room('dining', L, y0, W, D - back); counter(L + W * 0.45, L + W - 0.3, y0 + a.d - 1.5, 1 + +(W > 9), 3, true);
      gridOf({ x: L, y: y0, w: W, d: a.d - 2.6 }, 2.9, 2.7, (x, y) => table(x, y, 4, b.kind === 'tavern' ? 'drink' : 'eat'), 0.2, 0.6, [1.25, 1.25, 1.25], () => table(L + 1.3, y0 + 0.65, 2, b.kind === 'tavern' ? 'drink' : 'eat', PI / 2)); // quán nhỏ có thang ở góc: bàn hai người kê sát mặt tiền
      const k = Room('kitchen', L, y0 + a.d, W, back); Item('stove', L + 0.8, k.y + back - 0.45); wallRow('counter', L + 1.5, L + W - 1.2, k.y + back - 0.4, 1); Item(b.kind === 'tavern' ? 'keg' : 'sink', L + W - 0.6, k.y + back - 0.5); Spot('stand', 'cook', L + 0.8, k.y + back - 1.35, PI); Spot('stand', 'cook', L + W / 2, k.y + back - 1.3, PI); dwell(1); break;
    }
    case 'workshop': { const a = Room('floor', L, y0, W, D); gridOf(a, 2.9, 2.7, (x, y, i) => { const q = Item(i % 3 === 1 ? 'anvil' : 'bench', x, y); Spot('stand', 'work', x, y - 0.95, PI, q); }, 1.4, 1.6, [0.95, 1.2, 0.5]); wallRow('crate', L + 0.3, L + W * 0.5, y0 + D - 0.6, 1.2); counter(L + 0.2, L + 2.4, y0 + 1.7, 1, 1); dwell(1); break; }
    case 'office': for (fl = 0; fl < b.floors; fl++) { const a = Room('office', L, y0, W, D); gridOf(a, 2.8, 2.8, (x, y) => { const q = Item('desk', x, y); Item('chair', x, y + 0.75); Spot('sit', 'work', x, y + 0.75, 0, q); }, 0.8, 2, [0.8, 0.5, 1.1]); if (!fl) counter(L + W * 0.3, L + W * 0.7, y0 + 1.6, 1, 2); } fl = 0; break;
    case 'school': {
      const n = Math.max(1, Math.round(W / 8.5)), hall = D > 11 ? 2.6 : 0, w = W / n; if (hall) { Room('hall', L, y0, W, hall); Spot('stand', 'play', L + W * 0.25, y0 + hall / 2, 0); Spot('stand', 'play', L + W * 0.75, y0 + hall / 2, 0); }
      for (fl = 0; fl < b.floors; fl++) { if (fl && hall) { Room('hall', L, y0, W, hall); extra = true; Spot('stand', 'play', L + W * 0.4, y0 + hall / 2, 0); Spot('stand', 'play', L + W * 0.75, y0 + hall / 2, 0); extra = false; } for (let i = 0; i < n; i++) { const a = Room('class', L + w * i, y0 + hall, w, D - hall); Item('board', a.cx, a.y + a.d - 0.15); Item('desk', a.x + 1.4, a.y + a.d - 1.5); Spot('stand', 'teach', a.cx, a.y + a.d - 1.1, 0); gridOf({ ...a, d: a.d - 1.8 }, 1.5, 1.7, (x, y) => { const q = Item('deskSmall', x, y); Item('stool', x, y - 0.6); Spot('sit', 'learn', x, y - 0.6, PI, q); }, 0.3, 0.8); } } fl = 0; break;
    }
    case 'hospital': {
      const f = Math.min(4, D * 0.32), a = Room('hall', L, y0, W, f); counter(a.cx - 2, a.cx + 2, y0 + f - 1.4, 2, 2); for (let i = 0; i < 4; i++) { const x = L + 0.8 + i * 0.8; Spot('sit', 'rest', x, y0 + f - 0.6, 0, Item('chair', x, y0 + f - 0.6)); }
      const n = Math.max(2, Math.round(W / 9)), w = W / n, y = y0 + f, ward = (i: number) => { const q = Room('ward', L + w * i, y, w, D - f), k = Math.floor((w - 0.6) / 2.1); for (let j = 0; j < k; j++) { const x = q.x + (w * (j + 0.5)) / k; bed(x - 0.35, q.y + q.d - 1.3, false, 'heal'); Item('cabinet', x + 0.65, q.y + q.d - 0.4); Spot('stand', 'treat', x + 0.55, q.y + q.d - 1.5, PI / 2); } Item('desk', q.cx, q.y + 1.2); Spot('sit', 'work', q.cx, q.y + 1.95, 0, Item('chair', q.cx, q.y + 1.95)); };
      // tầng nào cũng có hành lang trước buồng bệnh. Tầng 4 trở lên: phòng bác sĩ, nhà ăn, còn lại là buồng bệnh
      for (fl = 0; fl < b.floors; fl++) { if (fl) { Room('hall', L, y0, W, f); extra = true; wait(L + 1, 4, y0 + 0.4); extra = false; } if (fl < 3) { for (let i = 0; i < n; i++) ward(i); continue; } extra = true; desks(Room('office', L, y, w, D - f)); tables(Room('dining', L + w, y, w, D - f)); for (let i = 2; i < n; i++) ward(i); extra = false; } fl = 0; break;
    }
    case 'police': { const c = Math.min(3.4, D * 0.36), a = Room('office', L, y0, W, D - c); counter(L + 0.4, L + W * 0.5, y0 + 2.2, 1, 2); gridOf({ x: L + W * 0.1, y: y0 + 2.6, w: W * 0.88, d: a.d - 2.6 }, 2.6, 2.4, (x, y) => { const q = Item('desk', x, y); Item('chair', x, y + 0.75); Spot('sit', 'work', x, y + 0.75, 0, q); }, 0.6, 0.6, [0.8, 0.5, 1.1]); const n = Math.max(1, Math.floor(W / 3.2)); for (let i = 0; i < n; i++) { const q = Room('cell', L + (W / n) * i, y0 + a.d, W / n, c); Item('bars', q.cx, q.y + 0.1); bed(q.cx, q.y + c - 1.15, false, 'hold'); } upper(); break; }
    case 'fire': case 'depot': {
      const fire = b.kind === 'fire', w = fire ? W * 0.6 : W * 0.72, n = Math.max(1, Math.floor(w / 4)), desk = st ? 2.3 : 1.6; Room('garage', L, y0, w, D);
      for (let i = 0; i < n; i++) { const x = L + (w * (i + 0.5)) / n, y = y0 + D * 0.45; Item('vehicle', x, y); Spot('stand', 'work', x + 1.5, y, PI / 2); extra = true; for (const [a, c] of fire ? [[-1.5, 0], [1.5, 1.4], [-1.5, 1.4]] : [[-1.5, 0]]) Spot('stand', 'work', x + a, y + c, a > 0 ? PI / 2 : -PI / 2); extra = false; }
      const q = Room('office', L + w, y0, W - w, D); Item('desk', q.cx, y0 + desk); Spot('sit', 'work', q.cx, y0 + desk + 0.75, 0, Item('chair', q.cx, y0 + desk + 0.75));
      if (fire) { bed(q.cx - 0.6, y0 + D - 1.2, false, 'rest'); if (q.w > 2.6) bed(q.cx + 0.7, y0 + D - 1.2, false, 'rest'); } else wallRow('crate', q.x + 0.3, q.x + q.w - 0.2, y0 + D - 0.6, 1.2);
      // tầng trên: trạm cứu hoả là chỗ ăn, chỗ nằm chờ kíp trực; bến xe là kho phụ tùng và bàn thợ
      extra = true; for (fl = 1; fl < b.floors; fl++) {
        if (fire) { const back = 2.9, a = Room('dining', L, y0, W, D - back); tables({ x: L + 1.5, y: y0, w: W - 1.5, d: a.d }); const s = Item('sofa', L + 0.55, a.y + a.d / 2, PI / 2); for (const t of [-0.35, 0.35]) Spot('sit', 'rest', L + 0.6, a.y + a.d / 2 + t, PI / 2, s); const c = Room('bed', L, y0 + a.d, W, back), k = Math.floor((W - 0.3) / 1.3); for (let i = 0; i < k; i++) bed(c.x + (W * (i + 0.5)) / k, c.y + back - 1.2, false, 'rest'); }
        else { const p = W * 0.6, a = Room('floor', L, y0, p, D); gridOf(a, 2.9, 2.7, (x, y) => { const q = Item('bench', x, y); Spot('stand', 'work', x, y - 0.95, PI, q); }, 1.4, 1.6, [0.95, 1.2, 0.5]); wallRow('crate', L + 0.3, L + p - 0.3, y0 + D - 0.6, 1.2); tables(Room('dining', L + p, y0, W - p, D)); }
      } fl = 0; extra = false; break;
    }
    case 'hall': { const a = Room('hall', L, y0, W, D); Item('podium', 0, y0 + D - 2); Spot('stand', 'lead', 0, y0 + D - 1.4, 0); gridOf({ x: L + W * 0.12, y: y0 + 1.6, w: W * 0.76, d: D - 5 }, 1.1, 1.3, (x, y) => Spot('sit', 'rest', x, y, PI, Item('chair', x, y, PI)), 0.2, 0.4, [0.3, 0.3, 0.3]); for (const s of [-1, 1]) { Item('desk', s * (W / 2 - 1.2), y0 + D - 3); Spot('sit', 'work', s * (W / 2 - 1.2), y0 + D - 2.25, 0, Item('chair', s * (W / 2 - 1.2), y0 + D - 2.25)); } void a; upper(); break; }
    case 'worship': { Room('nave', L, y0, W, D); Item('altar', 0, y0 + D - 2.2); Spot('stand', 'lead', 0, y0 + D - 1.4, 0); for (let y = y0 + 2.2; y < y0 + D - 4.4; y += 1.5) for (const s of [-1, 1]) { const n = Math.floor((W / 2 - 1.2) / 0.75), long = n > 4, q = long ? Item('pew', s * (0.7 + (W / 2 - 1.2) / 2), y, PI) : -1; for (let i = 0; i < n; i++) { const x = s * (1 + i * 0.75); Spot('sit', 'pray', x, y, PI, long ? q : Item('stool', x, y)); } } // gian hẹp thì ghế đẩu, ghế băng dài 4,2 m sẽ bịt lối giữa
      break; }
    case 'factory': {
      const p = W * 0.8, a = Room('floor', L, y0, p, D); gridOf(a, 3.3, 3.05, (x, y) => { const q = Item('machine', x, y); Spot('stand', 'work', x - 0.8, y - 1.15, PI, q); Spot('stand', 'work', x + 0.8, y - 1.15, PI, q); }, 0.8, 1.3, [1.35, 1.4, 0.75]);
      const o = Room('office', L + p, y0, W - p, D); Item('desk', o.cx, y0 + 2); Spot('sit', 'lead', o.cx, y0 + 2.75, 0, Item('chair', o.cx, y0 + 2.75)); wallRow('crate', o.x + 0.2, o.x + o.w - 0.2, y0 + D - 0.7, 1.2);
      // xưởng một tầng: chỗ ăn ca trong buồng bên. Xưởng hai tầng: trên là chuyền lắp ráp và nhà ăn
      extra = true; if (b.floors < 2 && o.w > 2.6) table(o.cx, y0 + 5.4, 4, 'eat');
      for (fl = 1; fl < b.floors; fl++) { gridOf(Room('floor', L, y0, p, D), 2.9, 2.7, (x, y) => { const q = Item('bench', x, y); Spot('stand', 'work', x, y - 0.95, PI, q); }, 1, 1.6, [0.95, 1.2, 0.5]); tables(Room('dining', L + p, y0, W - p, D)); } fl = 0; extra = false; break;
    }
    case 'inn': { Room('hall', L, y0, W, D); counter(-1.8, 1.8, y0 + D * 0.45, 1, 2); table(L + W * 0.2, y0 + 2.2, 4, 'eat'); table(L + W * 0.8, y0 + 2.2, 4, 'eat'); for (fl = 1; fl < b.floors; fl++) { Room('hall', L, y0, W, D * 0.4); const n = Math.max(2, Math.floor(W / 3.4)); for (let i = 0; i < n; i++) { const q = Room('bed', L + (W / n) * i, y0 + D * 0.4, W / n, D * 0.6); bed(q.cx, q.y + q.d - 1.2, i % 2 === 0); } } fl = 0; break; }
    default: Room('floor', L, y0, W, D);
  }
  // cầu thang: mỗi vế thuộc phòng ở tầng dưới của nó, nên nâng tầng thì tầng cao nhất cũ có thêm một món
  if (st) for (let f = Math.max(0, from - 1); f < b.floors - 1; f++) { const q = b.rooms.find((i) => { const o = m.rooms[i]; return o.floor === f && Math.abs(st.x - o.x) < o.w / 2 + 0.01 && Math.abs(st.y - o.y) < o.d / 2 + 0.01; })!, id = m.items.length; m.items.push({ id, building: b.id, room: q, model: st.model, at: [st.x, st.y, 0], yaw: st.yaw }); b.items.push(id); }
  route(m, b, from, st, door);
}
