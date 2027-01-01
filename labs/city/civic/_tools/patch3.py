exec(open('/private/tmp/city/civic/_tools/patch1.py').read().split("sub('core/world.ts'")[0])
sub('core/money.ts',[
("import { mind } from './social.ts';","import { mind } from './social.ts';\nimport { bump, ext, lv } from '../civ/state.ts';\nimport { labour, workOn } from '../civ/land.ts';\nimport { civDay } from '../civ/day.ts';"),
("  hhOf(w, p).money += pay * (1 - T.tax); T.cash += pay * T.tax;\n  if (v.income === 'public') T.cash -= pay; else o.cash -= pay;\n  if (v.income === 'export') o.cash += v.yield! * h * T.market * o.demand *",
 "  hhOf(w, p).money += pay * (1 - T.tax); T.cash += pay * T.tax; w.civ.bud.in.wagetax += pay * T.tax;\n  if (v.income === 'public') { T.cash -= pay; w.civ.bud.out.wages += pay; } else o.cash -= pay;\n  if (v.income === 'build') workOn(w, o, h * (0.8 + 0.3 * Math.min(1, p.exp / 10)));\n  if (v.income === 'export') { const got = v.yield! * h * T.market * o.demand * Math.min(1.6, lv(w, 'yield', -1, o.id) / lv(w, 'yield')) *"),
("* (1.08 - p.stress / 400);\n","* (1.08 - p.stress / 400); o.cash += got; ext(w, got); }\n"),
("D.base(0.00022 * risk)","D.base(0.00022 * risk * (lv(w, 'risk', -1, o.id) / lv(w, 'risk')))"),
("o.anger = Math.min(100, o.anger + 22); o.angerEv = e;","o.anger = Math.min(100, o.anger + 22); o.angerEv = e; o.hurts++;"),
("  vacateJob(w, p, e);\n  if (k === 'quit') return;","  vacateJob(w, p, e); o.quits++;\n  if (k === 'quit') return;"),
("O.base(0.00007)","O.base(0.00007 * lv(w, 'theft', wardOf(w, pl.id)))"),
("worstEv } from './world.ts';","wardOf, worstEv } from './world.ts';"),
("pl.cond = Math.max(0.2, pl.cond - 0.002);","pl.cond = Math.max(0.2, pl.cond - 0.002 * lv(w, 'decay'));"),
("{ pl.cond = 1; T.cash -= 600; }","{ pl.cond = 1; T.cash -= 400; w.civ.bud.out.works += 400; labour(w, 400); }"),
("  o.cash -= 6 + 2.2 * n; o.today = 0;","  const land = 6 + 2.2 * n; o.cash -= land; ext(w, -land * 0.6); w.town.cash += land * 0.4; w.civ.bud.in.landtax += land * 0.4; o.sold += (o.today - o.sold) * 0.12; o.today = 0;"),
("const take = (o.cash - cap) * 0.12; o.cash -= take; w.town.cash += take * 0.3; if (boss) hhOf(w, boss).money += take * 0.25; if (pl.cond < 0.6) { pl.cond = 1; o.cash -= 300; }","const take = (o.cash - cap) * 0.12, own = boss ? 0.4 : 0; o.cash -= take; w.town.cash += take * 0.2; w.civ.bud.in.fees += take * 0.2; if (boss) hhOf(w, boss).money += take * own; ext(w, -take * (0.8 - own)); if (pl.cond < 0.6) { pl.cond = 1; o.cash -= 300; labour(w, 300); }"),
("o.cash += bill * 2;","o.cash += bill * 2; ext(w, bill * 2);"),
("hhOf(w, boss).money -= 80; hhOf(w, boss).lossEv = e;","hhOf(w, boss).money -= 80; ext(w, -80); hhOf(w, boss).lossEv = e;"),
("  o.dead = true; w.places[o.at].closed = true;","  o.dead = true; ext(w, -o.cash); o.cash = 0; w.places[o.at].closed = true; w.places[o.at].idle = w.t;"),
("roll(w, o.id, R.come, i) > 0.45) return;","roll(w, o.id, R.come, i) > 0.45 * Math.min(2, lv(w, 'come')) || w.alive.length >= w.civ.cap) return;"),
("const hh = newHouse(w, home, 60 + 140 * u(1)),","const purse = 60 + 140 * u(1), hh = newHouse(w, home, purse),"),
("p.exp = Math.max(0, a - 22) * 0.6;","p.exp = Math.max(0, a - 22) * 0.6; ext(w, purse);"),
("  o.cash -= 40 + 10 * s.length;","  o.cash -= 40 + 10 * s.length; ext(w, -40 - 10 * s.length);"),
("  budget(w); disease(w, u(7)); council(w, d); homes(w);","  civDay(w); disease(w, u(7)); homes(w);"),
("  venues(w); sweep(w);","  sweep(w);"),
("anger: 0, angerEv: -1, today: 0, demand: 1, demandEv: -1 };","anger: 0, angerEv: -1, today: 0, demand: 1, demandEv: -1, priceK: 0.94 + 0.12 * roll(w, at, R.org, 9), sold: 12, quits: 0, hurts: 0 };"),
("hh.car = id; w.places[where].car.push(id); };","hh.car = id; w.places[where].car.push(id); bump(w, 'xe thêm'); };"),
("  if (T.outbreak < 0 && share > 0.045 && sick > 8) {","  w.civ.sickAvg += (share - w.civ.sickAvg) * 0.12;\n  if (T.outbreak < 0 && share > 0.045 && sick > 8) {"),
("if (m ? m.tr.duty + m.tr.kind > 0.85 : u < 0.5)","if (u < 0)"),
])
s=open('core/money.ts').read()
a=s.index("const budget = (w: World): void => {"); b=s.index("const disease = (w: World"); s=s[:a]+s[b:]
a=s.index("const council = (w: World, d: number)"); b=s.index("export const addUnit"); s=s[:a]+s[b:]
a=s.index("/** nơi mua bán thiếu so với số dân"); b=s.index("export const foundOrg"); s=s[:a]+s[b:]
open('core/money.ts','w').write(s)
