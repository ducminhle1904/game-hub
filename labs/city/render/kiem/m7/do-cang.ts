import { history } from '__REPO__/games/city/client/src/cang/history.ts';
import { slots } from '__REPO__/games/city/client/src/cang/street.ts';
import { props } from '__REPO__/games/city/client/src/cang/dress.ts';
const r = (v: number) => Math.round(v * 10) / 10, P = (p: readonly (readonly number[])[]) => p.map((q) => q.map(r).join(',')).join(' ');
for (const [ph, n] of [[0, 600], [3, 2000]] as const) {
  const t = Date.now(), m = history(8, ph, n), c = (a: string[]) => JSON.stringify(a.reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {} as Record<string, number>));
  console.log(`== chặng ${ph}: ${Date.now() - t} ms, half ${m.half}, khu ${m.blocks.length}, đường ${m.edges.length} (mở ${m.edges.filter((e) => e.open).length}), nhà ${m.buildings.filter((b) => !b.gone).length}, đỉnh nhà ${m.buildings.length}`);
  console.log('khu mở', c(m.blocks.filter((b) => b.open).map((b) => b.zone)), 'chưa', c(m.blocks.filter((b) => !b.open).map((b) => b.zone)));
  console.log('sông', P(m.water[0])); console.log('biển', P(m.water[1])); console.log('bờ', P(m.shore));
  for (const p of m.piers) console.log('bến', p.kind, p.open, 'w', p.w, 'đường', P(p.path), '| mảnh', p.parts.map(P).join(' / '), '| khu', p.block, 'tàu', p.berths.length);
  for (const k of m.marks) console.log('mốc', k.sub, k.built, P([k.at]), 'yaw', r(k.yaw), k.w, k.d, 'cao', k.h);
  console.log('cầu', m.edges.filter((e) => e.bridge).map((e) => `${e.id}:${e.cls}:${e.open}:${r(e.len)}:rộng ${e.road}+${e.walk}: ${P(e.path)}`).join(' | '));
  console.log('ra', m.exits.map((x) => P(x.path)).join(' | '), 'ô đậu', slots(m).length, 'trạm', m.stops.length, 'tuyến', m.buses.map((b) => `${b.open}:${b.lanes.length}`).join());
  console.log('đồ', c(props(m).map((p) => p.model))); console.log('đường', c(m.edges.filter((e) => e.open).map((e) => `${e.cls}/${e.road}/${r(e.walk)}/${e.park}`)));
  console.log('nhà', c(m.buildings.filter((b) => !b.gone).map((b) => `${b.phase}${b.sub || b.kind}`)));
}
