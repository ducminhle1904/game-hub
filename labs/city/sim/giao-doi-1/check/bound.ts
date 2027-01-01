// Người bị giữ làm nô lệ không được đi làm thuê, nhảy việc, lên chức, thừa kế, nghỉ hưu, dọn nhà, rời thành phố; con theo mẹ. node check/bound.ts
// Lõi chưa có nguồn nào đặt trạng thái này (luật của thời thuộc địa sẽ đặt), nên phép kiểm tự đặt cho 40 người từ ngày đầu.
import { vacateJob } from '../core/home.ts';
import { Narrator } from '../core/narrate.ts';
import { run } from '../core/sim.ts';
import { YEAR } from '../core/types.ts';
import { town } from './setup.ts';
const NO = new Set(['hire', 'quit', 'raise', 'promo', 'heir', 'retire', 'moved', 'leave', 'come']); let bad = 0, born = 0, say = '';
for (const seed of [1, 2]) {
  const w = town(seed, 600, 'medieval'); for (const h of w.hhs.slice(0, 14)) for (const i of h.who) { const p = w.people[i]; p.bound = 0; vacateJob(w, p, 0); for (const o of w.orgs) if (o.owner === i) o.owner = -1; }
  for (let y = 1; y <= 12; y++) run(w, y * YEAR); const n = new Narrator(w);
  for (const e of w.log) { const b = e.who.filter((i) => w.people[i].bound >= 0); if (!b.length) continue; if (NO.has(e.k)) { bad++; if (bad < 6) console.log(`sai: ${e.k} có người ${b}`); } if (e.k === 'born' && w.people[e.who[1]].bound >= 0) { born++; if (w.people[e.who[0]].bound < 0) { bad++; console.log('con của mẹ bị giữ mà lại tự do'); } say = n.story(e.id, 1).text; } }
}
console.log(`${bad || !born ? 'HỎNG' : 'ĐẠT'}: ${born} trẻ sinh ra bị giữ theo mẹ, ${bad} việc trái luật. Câu kể: ${say}`); process.exit(bad || !born ? 1 : 0);
