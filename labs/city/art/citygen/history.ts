// Mở ván ở thời nào cũng là cùng một thành phố: lập ở trung cổ rồi cho sống nhanh tới chặng cần, nên phố cổ, nhà gạch và nhà kính đứng cạnh nhau.
// `decade` cũng là chỗ thay cho `civic` khi không có ai quyết định: nó chỉ hỏi thành phố thiếu gì rồi để `grow` gieo cách làm.
import { CIVIC } from './data.ts';
import { rng } from './geo.ts';
import { generate, homesFor } from './gen.ts';
import { apply, finish, grow } from './grow.ts';
import { eraNow, hash } from './live.ts';
import type { CityMap, Phase } from './types.ts';

/** công trình của trung cổ không dùng tiếp được khi sang thời máy móc */
const HEAVY = new Set(['school', 'hospital', 'factory', 'fire', 'police']), DESKS = { medieval: 0, modern: 0.17, future: 0.11 };
/** căn đang có, kể cả nhà đang xây; chỗ làm một ca, không tính việc nhà */
export const homes = (m: CityMap) => m.homes.filter((h) => !h.gone), jobs = (m: CityMap) => m.buildings.reduce((n, b) => n + (b.gone ? 0 : b.posts), 0);
/** chừng mười năm: dân lên tới `people`, thiếu việc công nào thì xin đất việc đó, hai đường kẹt, vài nhà cũ bị phá */
export function decade(m: CityMap, people: number, r: () => number) {
  const O = m.edges.filter((e) => e.open), old = m.buildings.filter((b) => !b.gone && !b.work && b.kind === 'home' && b.phase < m.phase), desks = m.spots.filter((s) => !s.gone && s.use === 'learn').length,
    // trường chật, viện và xưởng còn từ thời tiền công nghiệp thì xây cái mới; cái cũ ở lại làm chứng tích
    lack = [...new Set(CIVIC[eraNow(m)].map((x) => x.kind))].filter((k) => !m.buildings.some((b) => !b.gone && b.kind === k && (!m.phase || !HEAVY.has(k) || b.phase > 0)) || (k === 'school' && m.phase > 0 && desks < DESKS[eraNow(m)] * people)), any = () => O[Math.floor(r() * O.length)].id;
  const zones = (['homes', 'park', 'graveyard', 'industry', 'core'] as const).filter((z) => !m.blocks.some((b) => b.open && b.zone === z));
  return grow(m, { zones, homes: homesFor(people) - homes(m).length, jobs: Math.ceil((m.phase ? 0.365 : 0.182) * people * 1.05 - jobs(m)), civic: lack.slice(0, 3), busy: [any(), any()], empty: old.length ? [...new Set([0, 1, 2].slice(0, m.phase ? 3 : 1).map(() => old[Math.floor(r() * old.length)].id))] : [] });
}
/** Thành phố ở chặng `to` với `people` người. Cùng ba số thì cùng bản đồ, nên bản lưu không cần chép lại. */
export function history(seed: number, to: Phase, people = 1000, founders = Math.min(600, Math.round(people * 0.26))): CityMap {
  let m = generate('medieval', seed, founders); const r = rng(hash(seed, 98)), n = to * 3 + 1; for (let i = 1; i <= n; i++) { if (i > 1 && i % 3 === 2) m = apply(m, [{ op: 'phase', phase: ((i + 1) / 3) as Phase }]); m = finish(decade(m, founders + (people - founders) * Math.min(1, i / (n - 1)), r)); } return m;
}
