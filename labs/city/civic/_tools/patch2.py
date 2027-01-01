exec(open('/private/tmp/city/civic/_tools/patch1.py').read().split("sub('core/world.ts'")[0])
sub('core/rescue.ts',[
("import { along, metres, reroute, route } from './city.ts';","import { along, haul, metres, reroute, route } from './city.ts';\nimport { crewRole } from '../civ/era.ts';\nimport { lv } from '../civ/state.ts';"),
("w.orgs[p.org].posts[p.post].role === r.role).slice(0, r.crew)","w.orgs[p.org].posts[p.post].role === crewRole(w, base.kind, u.help)).slice(0, r.crew)"),
("gap = o?.posts.find((x) => x.role === r.role && x.who < 0)","gap = o?.posts.find((x) => x.role === crewRole(w, o!.kind, h) && x.who < 0)"),
("o.posts.filter((x) => x.role === eraOf(w).rescue[h].role && x.who >= 0)","o.posts.filter((x) => x.role === crewRole(w, o.kind, h) && x.who >= 0)"),
("v = eraOf(w).rescue[u.help].v, id = w.nTrip++, t0 = w.t + Math.round(wait), t1 = t0 + Math.max(5, Math.round(rt.len / v));","top = eraOf(w).rescue[u.help].v, id = w.nTrip++, t0 = w.t + Math.round(wait), t1 = t0 + Math.max(5, Math.round(haul(w.map, rt, top, lv(w, 'roadcap') * lv(w, 'shifts'), t0, false, 0.4))), v = Math.max(0.05, rt.len / (t1 - t0));"),
("x.cond = 0.9; hh.money -= 45;","x.cond = 0.9; hh.money -= 45; w.town.cash += 45; w.civ.bud.in.fees += 45;"),
])
sub('core/crime.ts',[
("hhOf(w, p).money -= 30 + 60 * sev;","hhOf(w, p).money -= 30 + 60 * sev; w.town.cash += 30 + 60 * sev; w.civ.bud.in.fees += 30 + 60 * sev;"),
("O.base(0.05 * staff)","O.base(0.05 * staff * Math.min(3, lv(w, 'catch')))"),
("import { witness } from './social.ts';","import { witness } from './social.ts';\nimport { lv } from '../civ/state.ts';"),
])
sub('core/fire.ts',[
("hh.money *= 0.45; hh.money -= 60;","const lost = Math.max(0, hh.money) * 0.55 + 60; hh.money -= lost; ext(w, -lost);"),
("O.base(eraOf(w).blaze / 2)","O.base((eraOf(w).blaze / 2) * localRisk(w, pl))"),
("/** nấu ăn, đi ngủ: những lúc hay cháy nhà */","/** đội chuyền xô của ngõ, mái của riêng nhà này */\nconst localRisk = (w: World, pl: Place): number => { const k = wardOf(w, pl.id); return k < 0 ? 1 : lv(w, 'blaze', k) / Math.max(0.01, lv(w, 'blaze')); };\n/** nấu ăn, đi ngủ: những lúc hay cháy nhà */"),
("import { homeless } from './home.ts';","import { homeless } from './home.ts';\nimport { ext, lv } from '../civ/state.ts';"),
("season, settle, trace, worstEv }","season, settle, trace, wardOf, worstEv }"),
])
sub('core/health.ts',[
("if (hh.money > 0) hh.money -= 60; orphans","if (hh.money > 0) { hh.money -= 60; ext(w, -60); } orphans"),
("m = hh.money - 60;","m = hh.money - 60; ext(w, -60); hh.money = 0; if (!(m > 250 && heirs.length)) w.town.cash += m;"),
("hhOf(w, p).money -= eraOf(w).law.heal * (1 + 3 * h.sev); if","const fee = eraOf(w).law.heal * (1 + 3 * h.sev); hhOf(w, p).money -= fee; w.town.cash += fee; w.civ.bud.in.fees += fee; if"),
("  if (w.town.mayor === p.id) w.town.mayor = -1;","  if (w.town.mayor === p.id) w.town.mayor = -1;\n  passOn(w, p, e);"),
("import { jobless } from './money.ts';","import { jobless } from './money.ts';\nimport { bump, ext, lv } from '../civ/state.ts';\nimport { passOn } from '../civ/land.ts';\nimport { giveOnce } from '../civ/effect.ts';"),
("  if (a === L.adult) grow(w, p);","  p.fav = {}; // mỗi năm nghĩ lại quán quen, trường quen\n  if (a >= L.adult && !p.big) { p.big = true; grow(w, p); }"),
("  if (roll(w, p.id, R.baby, 1) < calm)","  giveOnce(w, 'birth', [p, w.people[dad]], e);\n  if (roll(w, p.id, R.baby, 1) < calm)"),
("  p.health = clamp(p.health + (a < 40","  bump(w, 'tuổi');\n  p.health = clamp(p.health + (a < 40"),
("d.spread * Math.min(h, 4)","d.spread * local(w, pl) * Math.min(h, 4)"),
("export const catchFrom =","/** khu đã khơi rãnh, xưởng đã lắp ống khói: phần của riêng nơi này */\nconst local = (w: World, pl: Place): number => { const k = wardOf(w, pl.id); return Math.min(1.5, lv(w, 'spread', k, pl.org) / Math.max(0.01, lv(w, 'spread'))); };\nexport const catchFrom ="),
("trace, usable, venue, weigh }","trace, usable, venue, wardOf, weigh }"),
])
sub('core/social.ts',[
("  hhOf(w, p).money -= 90; hhOf(w, q).money -= 90;","  const fee = 70 * priceIndex(w), cook = tagged(w, 'food').map((i) => w.orgs[w.places[i].org]).find((o) => o); hhOf(w, p).money -= fee; hhOf(w, q).money -= fee; if (cook) { cook.cash += fee; ext(w, -fee); } else ext(w, -2 * fee); giveOnce(w, 'wed', [p, q], e);"),
("import { moveIn, settleHome } from './home.ts';","import { moveIn, settleHome } from './home.ts';\nimport { priceIndex } from '../civ/era.ts';\nimport { ext, lv } from '../civ/state.ts';\nimport { giveOnce } from '../civ/effect.ts';\nimport { wish } from '../civ/gauge.ts';"),
("(roll(w, p.id, R.meet, 1) < p.tr.social ? 1 : 0)","(roll(w, p.id, R.meet, 1) < p.tr.social * Math.min(1.7, lv(w, 'meet', wardOf(w, pl.id))) ? 1 : 0)"),
("(p.spouse >= 0 ? 1 : 0.16) * (hhOf(w, p).money < 0 ? 0.6 : 1);","(p.spouse >= 0 ? 1 : 0.16) * wish(w, p, kids);"),
("settle","settle") if False else ("usable, worst, worstEv }","usable, wardOf, worst, worstEv }"),
])
sub('core/home.ts',[
("if (pl.hhs.length || pl.closed","if (pl.hhs.length >= FLATS[pl.tier] || pl.closed || pl.site >= 0 && w.civ.sites.some((x) => x.id === pl.site && x.op === 'raze')"),
("import { metres } from './city.ts';","import { metres } from './city.ts';\nimport { FLATS, payRentTo } from '../civ/land.ts';\nimport { ext } from '../civ/state.ts';"),
("appts: [], rel: new Map(), mem: [], know: [], fav: {}, care: 0.6, careN: 0, preg: null,","appts: [], rel: new Map(), mem: [], know: [], fav: {}, care: 0.6, careN: 0, preg: null, bloc: -1, comm: -1, g: 0, big: (w.t - born) / YEAR >= eraOf(w).law.adult,"),
("  if (!hh.who.length) emptyOut(w, hh);\n};","  if (!hh.who.length) { ext(w, -hh.money); hh.money = 0; emptyOut(w, hh); }\n  for (const p of party) payRentTo(w, p);\n};"),
("hh = newHouse(w, home, 120);","hh = newHouse(w, home, 120); ext(w, 120);"),
("export const vacant =","/** còn một căn trống. Nhà có `FLATS[tier]` căn */\nexport const vacant ="),
])
