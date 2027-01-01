import re,io
def sub(path, pairs):
    s=open(path,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)==1,(path,s.count(a),a[:90])
        s=s.replace(a,b)
    open(path,'w',encoding='utf8').write(s)
S='schema.ts'
s=open(S,encoding='utf8').read()
i=s.index("/** Gói tin sang phần vẽ khi thành phố đổi hình."); j=s.index("// ---------- vòng học (trạng thái lúc chạy)")
s=s[:i]+'''/** Gói tin sang phần vẽ khi thành phố đổi hình, theo `/HOP-DONG.md`. Hình chỉ đổi qua `Step` của `art`; `ev` là sự kiện gây ra nó (cho nút "Vì sao"), `at` là giây mô phỏng.
 *  Một công trình: lúc khởi công phát `build` / `raise` / `convert` / `raze`, rồi đúng ba lần `stage` thì xong (hoặc biến mất nếu là `raze`). Cắm mốc mà chưa khởi công thì không phát gì.
 *  `wear`: 0 đổ nát, 1 nát, 2 cũ, 3 lành; chỉ phát khi đổi mức. `tech`: món của phát minh gắn lên một nhà, `building` -1 là mọi nhà hợp loại */
export type CityMsg =
  | { at: number; ev: number; step: Step }
  | { k: 'wear'; at: number; building: number; level: 0 | 1 | 2 | 3 }
  | { k: 'tech'; at: number; ev: number; id: string; building: number; on: boolean };

'''+s[j:]
a="// Không import gì, dùng được từ .ts lẫn .mjs (`/** @type {import('../../civic/schema.ts').Remedy[]} */`).\n"
assert s.count(a)==1
s=s.replace(a,"// Chỉ mượn một kiểu `Step` của `art` (bị xoá khi chạy), nên dùng được từ .ts lẫn .mjs (`/** @type {import('../../civic/schema.ts').Remedy[]} */`).\nimport type { Step } from '../art/citygen/types.ts';\n")
open(S,'w',encoding='utf8').write(s)

L='proto/civ/land.ts'
sub(L,[
("import type { CityMsg, Site, SiteOp, Stage } from '../../schema.ts';","import type { Step } from '../../../art/citygen/types.ts';\nimport type { CityMsg, Site, SiteOp, Stage } from '../../schema.ts';"),
("import { homeKind, PIECE } from './era.ts';","import { homeKind, PIECE } from './era.ts';\nimport { artKind, OPEN } from './shape.ts';"),
("const tell = (w: World, m: CityMsg): void => { taps.get(w)?.(m); };","""export const tell = (w: World, m: CityMsg): void => { taps.get(w)?.(m); };
const step = (w: World, ev: number, s: Step): void => tell(w, { at: w.t, ev, step: s });
/** công trường lên giai đoạn: mốc 1 là khởi công, mỗi mốc sau là một `stage`. Một ca làm có thể qua hai mốc, vẫn phát đủ */
const advance = (w: World, s: Site, to: Stage): void => {
  while (s.stage < to) {
    s.stage++; if (s.place < 0 || OPEN[s.kind]) continue; const pl = w.places[s.place], kind = artKind(s.kind, s.tier);
    if (s.stage > 1) step(w, s.ev, { op: 'stage', building: s.place }); else if (s.op === 'build') step(w, s.ev, { op: 'build', lot: pl.lot, kind, floors: s.tier }); else if (s.op === 'raise') step(w, s.ev, { op: 'raise', building: s.place, floors: s.tier }); else if (s.op === 'convert') step(w, s.ev, { op: 'convert', building: s.place, kind }); else step(w, s.ev, { op: 'raze', building: s.place });
  }
};
/** mức cũ nát đổi thì báo. So với lần báo trước, không nằm trong bản lưu: bên vẽ nối vào giữa ván thì được báo lại từ đầu */
const worn = new WeakMap<World, number[]>();
export const wearScan = (w: World): void => { if (!taps.has(w)) return; let L = worn.get(w); if (!L) worn.set(w, (L = [])); for (const p of w.places) { if (p.lot >= 0 && w.civ.lots[p.lot].place !== p.id) continue; const l = p.cond <= 0.05 ? 0 : p.cond < 0.35 ? 1 : p.cond < 0.65 ? 2 : 3; if ((L[p.id] ?? 3) !== l) { L[p.id] = l; tell(w, { k: 'wear', at: w.t, building: p.id, level: l }); } } };"""),
("  tell(w, { k: 'site', at: w.t, site: s.id, op: s.op, lot: s.lot, edge: s.edge, kind: s.kind, tier, stage: 0 }); return s;","  return s;"),
("?.[1] ?? 0; if (st !== s.stage) { s.stage = st; if (st < 4) tell(w, { k: 'site', at: w.t, site: s.id, op: s.op, lot: s.lot, edge: s.edge, kind: s.kind, tier: s.tier, stage: st }); }","?.[1] ?? 0; advance(w, s, Math.min(3, st) as Stage);"),
("if (roll(w, s.id, R.org, 32) < 0.5) s.client = -2; else { c.sites.splice(c.sites.indexOf(s), 1); const pl = w.places[s.place]; pl.site = -1; if (s.op === 'build') vanish(w, pl); }","// nhà đang nâng, đang đổi, đang phá dở thì phải có người làm nốt; nhà mới dựng dở thì có khi dọn đi\n      if (s.op !== 'build' || roll(w, s.id, R.org, 32) < 0.5) s.client = -2; else { c.sites.splice(c.sites.indexOf(s), 1); const pl = w.places[s.place]; pl.site = -1; if (s.stage > 0 && !OPEN[s.kind]) { step(w, e, { op: 'raze', building: pl.id }); for (let k = 0; k < 3; k++) step(w, e, { op: 'stage', building: pl.id }); } vanish(w, pl); }"),
(" l.since = w.t; tell(w, { k: 'gone', at: w.t, place: pl.id, lot: pl.lot }); };"," l.since = w.t; };"),
("    tell(w, { k: 'road', at: w.t, edge: s.edge, lanes: w.map.lanes[s.edge], bridge: w.map.wet[s.edge] }); return;","    step(w, s.ev, s.op === 'street' ? { op: 'open', block: s.edge, zone: 'homes' } : { op: s.op, edge: s.edge }); return;"),
("  if (!pl) return;\n","  if (!pl) return; advance(w, s, 4); if (OPEN[s.kind]) step(w, s.ev, { op: 'open', block: pl.edge, zone: OPEN[s.kind] });\n"),
("\n  tell(w, { k: 'place', at: w.t, place: pl.id, lot: pl.lot, kind: pl.kind, tier: pl.tier, name: pl.name, born: Math.floor(pl.born / YEAR), phase: pl.phase as 0 });",""),
(" pl.cond = 0.92; tell(w, { k: 'wear', at: w.t, place: i, cond: pl.cond }); bump(w, 'sửa nhà');"," pl.cond = 0.92; bump(w, 'sửa nhà');"),
])
open('proto/civ/shape.ts','w',encoding='utf8').write('''// Từ vựng của `civic` sang từ vựng của `art` (`Kind`, `Zone` ở art/citygen/types.ts). Chỉ là bảng tra, không có luật nào ở đây.
import type { Kind, Zone } from '../../../art/citygen/types.ts';
import { PIECE } from './era.ts';
/** theo dòng của món. Nhà trẻ, kho lương, nhà chung, quán trà chưa có kiểu riêng bên `art` nên mượn kiểu gần nhất */
const LINE: Record<string, Kind> = { heal: 'hospital', law: 'police', fire: 'fire', tow: 'depot', teach: 'school', hall: 'hall', land: 'farm', craft: 'factory', desk: 'office', build: 'workshop', shop: 'shop', food: 'eatery', booze: 'tavern', pray: 'worship', gate: 'depot', care: 'school', store: 'depot', club: 'tavern', tea: 'eatery' };
const OWN: Record<string, Kind> = { workshop: 'workshop', market: 'market', inn: 'inn', 'food-tower': 'factory' };
/** món không phải nhà mà là một khu đất mở ra */
export const OPEN: Record<string, Zone> = { square: 'plaza', park: 'park', graveyard: 'graveyard' };
export const artKind = (kind: string, floors: number): Kind => (kind === 'home' ? (floors > 2 ? 'flats' : 'home') : OWN[kind] ?? LINE[PIECE[kind].line]);
''')
sub('proto/civ/invent.ts',[
(" else o.cash -= n; } }));\n"," else o.cash -= n; } })), put = (u: number): number => (x.user === 'kin' ? w.hhs[u].home : w.orgs[u].at);\n"),
("T.users.push(q.id); n++;","T.users.push(q.id); n++; tell(w, { k: 'tech', at: w.t, ev: T.ev, id, building: put(q.id), on: true });"),
("if (T.share > 0.93) { T.share = 1; T.users = []; }","if (T.share > 0.93) { T.share = 1; T.users = []; tell(w, { k: 'tech', at: w.t, ev: T.ev, id, building: -1, on: true }); }"),
("bump(w, 'mất nghề');","tell(w, { k: 'tech', at: w.t, ev: last, id, building: -1, on: false }); bump(w, 'mất nghề');"),
("{ c.tech[id].faded = Math.max(c.tech[id].faded, f * 0.9); moved = true; }","{ const was = c.tech[id].faded; c.tech[id].faded = Math.max(was, f * 0.9); moved = true; if (was < 0.85 && c.tech[id].faded >= 0.85) tell(w, { k: 'tech', at: w.t, ev: c.tech[id].ev, id, building: -1, on: false }); }"),
])
sub('proto/civ/day.ts',[
("Math.round(100 * c.idx), LABELS[k].name); bump(w, 'đổi nhãn');","Math.round(100 * c.idx), LABELS[k].name); tell(w, { at: w.t, ev: w.log.length - 1, step: { op: 'phase', phase: k as Phase } }); bump(w, 'đổi nhãn');"),
(" w.map.cnt.forEach((x, i) => { w.map.cnt[i] = x * 0.8; });"," wearScan(w); w.map.cnt.forEach((x, i) => { w.map.cnt[i] = x * 0.8; });"),
])
