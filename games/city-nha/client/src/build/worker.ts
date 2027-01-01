// Worker của trang thử: giữ bản đồ, dựng nhà theo yêu cầu, chạy sổ việc. Trong game, `render` gọi thẳng `house()` từ Worker của họ.
import { generate } from '../map/gen.ts';
import { apply, finish } from '../map/grow.ts';
import { history } from '../map/history.ts';
import type { CityMap, Era, Phase, Step } from '../map/types.ts';
import { GLB, house, type House } from './house.ts';
import { codesOf } from './nha.ts';

export type Ask = { t: 'gen'; era: Era; seed: number; people: number; /** có: thành phố lớn dần qua các chặng, dừng ở chặng này */ phase?: number } | { t: 'want'; id: number; lv: number; ver: number } | { t: 'do'; steps: Step[] };
export type Tell = { t: 'map'; map: CityMap; codes: number[] } | { t: 'nha'; id: number; lv: number; ver: number; h: House; ms: number } | { t: 'patch'; map: CityMap; codes: number[]; ids: number[] };
const port = self as unknown as { postMessage(m: Tell, t?: Transferable[]): void; onmessage: ((e: MessageEvent<Ask>) => void) | null }; let m: CityMap, codes: number[] = [];
/** mở thẳng một thời thì chưa có công trình biểu tượng, bến, trạm buýt: xây hết cho đủ cảnh */
const whole = (a: CityMap) => finish(apply(a, [...a.marks.filter((k) => k.phase <= a.phase && !k.built).map((k): Step => ({ op: 'mark', mark: k.id })), ...(a.phase ? a.piers.filter((p) => !p.open && (p.kind === 'wharf' || p.kind === 'long')).map((p): Step => ({ op: 'pier', pier: p.id })) : [])]));
port.onmessage = ({ data: q }) => {
  if (q.t === 'gen') { m = q.phase === undefined ? whole(generate(q.era, q.seed, q.people)) : history(q.seed, q.phase as Phase, q.people); codes = codesOf(m.buildings); port.postMessage({ t: 'map', map: m, codes }); }
  else if (q.t === 'want') { const t = performance.now(), h = house(m, m.buildings[q.id], q.lv as 0, codes[q.id]), p = h.mesh, own = p.idx.length > 0; port.postMessage({ t: 'nha', id: q.id, lv: q.lv, ver: q.ver, h, ms: performance.now() - t }, own ? [p.pos.buffer, p.nor.buffer, p.col.buffer, p.tag.buffer, p.idx.buffer, h.cells.buffer] : [h.cells.buffer]); }
  else { const old = m; m = apply(m, q.steps); codes = codesOf(m.buildings, codes); const ids = m.buildings.filter((b, i) => b !== old.buildings[i]).map((b) => b.id); port.postMessage({ t: 'patch', map: m, codes, ids }); }
};
void GLB;
