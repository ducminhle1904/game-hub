// Hai cuộc ẩu đả cùng lúc ở một quán, chung một nạn nhân. Một người bị thương chỉ được nằm trong danh sách của một vụ và chỉ một đội đưa đi.
// node check/two-brawls.ts [--seeds 6]
import { brawl } from '../core/crime.ts';
import { run } from '../core/sim.ts';
import { DAY, HOUR, MIN } from '../core/types.ts';
import { adult, living } from '../core/world.ts';
import { audit } from './audit.ts';
import { flag } from './pool.ts';
import { pick } from './seeds.ts';
import { town } from './setup.ts';
let cases = 0, both = 0, bad = 0; const said: string[] = [];
for (const seed of pick(flag('seeds', 6), 1, false)) for (const era of ['modern', 'medieval']) {
  const w = town(seed, 300, era); let t = 3 * DAY;
  for (let k = 0; k < 24; k++) {
    t += 7 * HOUR; run(w, t);
    const pl = w.places.find((x) => x.kind !== 'home' && x.occ.filter((i) => { const p = w.people[i]; return adult(w, p) && !p.hurt && p.act !== 'patient' && p.act !== 'jail' && p.act !== 'sleep'; }).length >= 3); if (!pl) continue;
    const [a, b, c] = pl.occ.map((i) => w.people[i]).filter((p) => adult(w, p) && !p.hurt && p.act !== 'patient' && p.act !== 'jail' && p.act !== 'sleep'), n0 = w.log.length;
    brawl(w, a, b, pl, []); if (!living(b) || !living(c)) continue; brawl(w, c, b, pl, []); cases++; if (!living(b)) continue; if (b.hurt) both++;
    const rides = new Set<number>(), err = new Set<string>();
    for (let m = 1; m <= 180; m++) { run(w, t + m * MIN); for (const u of w.units) if (u.load.includes(b.id)) rides.add(u.trip >= 0 ? u.id : -1); for (const x of audit(w)) err.add(x.replace(/^[\d.]+: /, '')); }
    const admits = w.log.slice(n0).filter((e) => e.k === 'admit' && e.who[0] === b.id).length; rides.delete(-1);
    if (rides.size > 1 || admits > 1 || err.size) { bad++; if (said.length < 6) said.push(`seed ${seed} ${era}, lần ${k}: ${rides.size} đội đưa đi, nhập viện ${admits} lần; ${[...err].slice(0, 2).join('; ')}`); }
    t += 180 * MIN;
  }
}
console.log(`${cases} lần dựng hai cuộc ẩu đả chung nạn nhân, ${both} lần nạn nhân bị thương thật, ${bad} lần sai`); for (const s of said) console.log('- ' + s);
console.log(bad ? 'HỎNG' : both < 10 ? 'CHƯA ĐỦ CA' : 'ĐẠT'); process.exit(bad || both < 10 ? 1 : 0);
