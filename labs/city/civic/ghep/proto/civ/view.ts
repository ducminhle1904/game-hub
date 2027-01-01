// Bản chụp cho giao diện: ai cầm quyền, luật, phe, tiền, phát minh, chuyện đang chữa, công trường. Chỉ đọc, không đổi thế giới.
import type { CityView, Field, Level } from '../../schema.ts';
import { LABELS } from '../../schema.ts';
import type { World } from '../core/types.ts';
import { YEAR } from '../core/types.ts';
import { BLOCS, INV, LAW, PROB, REG, REM } from '../content/index.ts';
import { FIELDS } from './day.ts';

const r3 = (x: number): number => Math.round(x * 1000) / 1000, LEVELS = new Set<Level>(['city', 'ward']);
export const viewOf = (w: World): CityView => {
  const c = w.civ, R = REG[c.regime], h = c.head, ward = (scope: string): number => (scope[0] === 'w' ? Number(scope.slice(1)) : -1), why = (ev: number): number => (ev > 0 && w.log[ev] ? ev : -1); // sự kiện 0 là ngày mở sổ
  const acts = c.acts.filter((a) => a.on && (a.scope === 'c' || a.scope[0] === 'w'));
  return {
    t: w.t, age: { label: LABELS[c.label].name, idx: r3(c.idx), fields: Object.fromEntries(FIELDS.map((f, i) => [f, r3(c.fields[i] ?? 0)])) as Record<Field, number> },
    rule: { id: R.id, name: R.name, title: R.head, pick: R.pick, next: R.term > 0 && h ? Math.max(0, h.since + R.term * YEAR - w.t) : -1 },
    head: h && w.town.mayor === h.who ? { who: h.who, since: h.since, terms: h.terms, ev: why(h.ev), bloc: h.bloc >= 0 ? BLOCS[h.bloc].id : '', vow: h.vow, vowName: h.vow ? PROB[h.vow].name : '' } : null,
    mood: { trust: Math.round(c.appr), heat: Math.round(Math.min(100, c.heat)), heatEv: why(c.heatEv) },
    blocs: BLOCS.map((b, k) => ({ id: b.id, name: b.name, share: r3(c.blocs[k] ?? 0), coins: r3(c.coins[k] ?? 0), cares: b.cares })).filter((b) => b.share > 0),
    laws: Object.entries(c.laws).filter(([id]) => LAW[id]).map(([id, l]) => ({ id, name: LAW[id].name, ev: why(l.ev), t: l.t, press: r3(l.press ?? 0), plea: why(l.plea ?? -1) })), gone: Object.entries(c.gone).filter(([id]) => LAW[id]).map(([id, ev]) => ({ id, name: LAW[id].name, ev: why(ev) })),
    money: { cash: Math.round(w.town.cash), tax: r3(w.town.tax), in: { ...c.bud.in }, out: { ...c.bud.out }, years: c.bud.years.map((y) => ({ ...y })), price: r3(c.P), rent: r3(c.rentK) },
    tech: Object.entries(c.tech).filter(([id, x]) => INV[id] && x.share > 0.05).map(([id, x]) => ({ id, name: INV[id].name, field: INV[id].field, phase: INV[id].phase, share: r3(x.share * (1 - x.faded)), by: x.by, at: x.at, t: x.t, ev: why(x.ev), rot: (x.rot ?? -1) >= 0 })),
    tries: c.proj.map((p) => ({ id: p.inv, name: INV[p.inv].name, who: p.who, n: p.tries, of: INV[p.inv].tries, ev: why(p.ev) })),
    issues: c.issues.filter((x) => x.state !== 'closed' && LEVELS.has(x.level)).map((x) => ({ id: x.id, prob: x.prob, name: PROB[x.prob].name, level: x.level, ward: x.level === 'ward' ? x.scope : -1, sev: r3(x.track.at(-1) ?? x.sev0), was: r3(x.sev0), state: x.state, t: x.t, ev: why(x.ev), now: x.now, nowName: x.now ? REM[x.now]?.name ?? '' : '', tried: x.tried.map((q) => ({ id: q.id, name: REM[q.id].name, got: r3(q.got) })) })),
    doing: acts.map((a) => ({ id: a.id, rem: a.rem, name: REM[a.rem].name, prob: a.prob, ward: ward(a.scope), pilot: !!a.pilot, t: a.t, ev: why(a.ev), live: w.t >= a.at })),
    sites: c.sites.map((s) => ({ id: s.id, op: s.op, kind: s.kind, building: s.b >= 0 ? s.b : s.step && 'building' in s.step ? s.step.building : -1, place: s.place, edge: s.step && 'edge' in s.step ? s.step.edge : -1, floors: s.step && 'floors' in s.step ? s.step.floors : 0, stage: s.stage, done: r3(s.done / s.need), client: s.client, stuck: w.t - s.t0 > YEAR && s.done < s.need * 0.5, t: s.t0, ev: why(s.ev) })),
  };
};
