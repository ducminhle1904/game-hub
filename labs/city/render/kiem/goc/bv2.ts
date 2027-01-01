import { least } from '/private/tmp/city/render/wt/games/city/tools/bo-via.mjs';
import { SPECS } from '/private/tmp/city/render/wt/games/city/client/src/drive.ts';
import { generate } from '/private/tmp/city/render/wt/games/city/client/src/map/gen.ts';
// xe cứu hoả hú còi được lấn 1,5 m sang làn ngược: giả như lòng đường rộng thêm 3 m về phía tim
const F = SPECS.find((s) => s.name === 'firetruck')!; for (const [a, b] of [[6.4, 6.4], [8.4, 6.4], [8.4, 8.4]]) { const r = least({ ...F, wide: F.wide }, a, b, [0, 0]); const s = least({ ...F, wide: F.wide - 3 + 0 } as typeof F, a, b, [0, 0]); void s; console.log(a, b, r?.R.toFixed(1)); }
const m = generate('modern', 1, 1000); const L = new Map<string, number>(); let area = 0; for (const e of m.edges) if (e.open && e.cars) { L.set(`${e.cls} ${e.road} vỉa ${e.walk}`, (L.get(`${e.cls} ${e.road} vỉa ${e.walk}`) ?? 0) + e.len); area += e.len * (e.road + 2 * e.walk); } console.log([...L].map(([k, v]) => `${k}: ${v.toFixed(0)} m`).join(' | '), 'diện tích đường', area.toFixed(0)); const b = m.blocks.filter((b) => b.zone !== 'water'); console.log('ô', b.length);
