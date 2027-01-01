// Gom nội dung: bản chụp của nhóm `world` (content/world, chép ngày 31/12/2026) cộng các món và phe của `civic`. Lõi chỉ đọc qua đây.
import type { Bloc, EventDef, GaugeId, Invention, Level, LeverId, Problem, Regime, Remedy, Start } from '../../schema.ts';
import * as W from './world/data-v2.mjs';

export type Law = Remedy & { ask: string[]; oppose: string[]; excludes: string[] };
/** chỉnh ngưỡng của `world` sau khi đo: đi làm ở đây lâu nhất cỡ 5 tới 12 phút, nên ngưỡng 550 giây cũ không bao giờ chạm. Người giữ sổ cũng đếm được, không chỉ chờ than */
const TUNE: Record<string, Partial<Problem>> = { 'slow-roads': { ok: 450, bad: 1200, notice: [{ by: 'gripe', share: 0.12 }, { by: 'count', noise: 0.2 }, { by: 'event', k: ['nounit'], n: 3, years: 1 }] } };
export const EVENTS: EventDef[] = W.EVENTS, PROBLEMS: Problem[] = W.PROBLEMS.map((p: Problem) => ({ ...p, ...TUNE[p.id] })), INVENTIONS: Invention[] = W.INVENTIONS, REGIMES: Regime[] = W.REGIMES, STARTS: Start[] = W.STARTS;
/** luật cũng là một cách chữa, chỉ khác là bỏ được và có người đòi, người chống */
export const LAWS: Law[] = W.LAWS;
const LAWISH: Remedy[] = LAWS.map((l) => ({ ...l, like: { ...l.like, ...Object.fromEntries(l.ask.map((g) => [g, 1])), ...Object.fromEntries(l.oppose.map((g) => [g, -1])) } }));
export const REMEDIES: Remedy[] = [...(W.REMEDIES as Remedy[]), ...LAWISH];
export const PROB: Record<string, Problem> = Object.fromEntries(PROBLEMS.map((p) => [p.id, p])), REM: Record<string, Remedy> = Object.fromEntries(REMEDIES.map((r) => [r.id, r]));
export const INV: Record<string, Invention> = Object.fromEntries(INVENTIONS.map((i) => [i.id, i])), LAW: Record<string, Law> = Object.fromEntries(LAWS.map((l) => [l.id, l])), REG: Record<string, Regime> = Object.fromEntries(REGIMES.map((r) => [r.id, r]));
/** cấp nào có những vấn đề nào, và vấn đề nào ở cấp nào có những cách nào. Cách của khu phố cũng dùng được khi cả thành phố khổ */
export const AT: Record<Level, Problem[]> = { person: [], kin: [], school: [], market: [], work: [], ward: [], city: [] };
for (const p of PROBLEMS) for (const l of p.levels) AT[l].push(p);
export const CURES = new Map<string, Remedy[]>();
for (const r of REMEDIES) for (const p of r.for) { const k = `${r.level}|${p}`; if (!CURES.has(k)) CURES.set(k, []); CURES.get(k)!.push(r); }
/** đời sau thay đời trước: người dùng món mới bao nhiêu thì tác dụng của món cũ rút đi bấy nhiêu */
export const FADES: Record<string, string[]> = { steam: ['windmill'], bus: ['horse-tram'], 'light-bulb': ['gas-lamp'], 'self-drive': ['traffic-light'], canning: [], 'med-drone': ['ambulance'], dynamo: [] };
/** số đo nào xấu đi khi hằng số nào nhích lên (1) hay nhích xuống (-1). Dùng để nói thật: vấn đề này một phần do việc kia. Chỉ ghi nguyên nhân, không tạo ra hậu quả */
export const PUSH: Record<GaugeId, Partial<Record<LeverId, 1 | -1>>> = {
  births: { fert: -1, childcost: 1, calm: -1, meet: -1, rentup: 1 }, commute: { roadcap: -1, own: 1, walkv: -1, ridev: -1 }, rent: { rentup: 1, come: 1, buildcost: 1, buildv: -1, floors: -1 }, roof: { come: 1, buildcost: 1, buildv: -1 }, jobless: { yield: -1, come: 1 }, hands: { come: -1 },
  crime: { theft: 1, catch: -1, calm: -1, booze: 1 }, rescue: { rescuev: -1, roadcap: -1, own: 1 }, deaths: { wound: 1, medicine: -1, health: -1, risk: 1 }, sick: { spread: 1, health: -1 }, pupils: { fert: 1 }, purse: { tax: -1, healfee: -1, dole: 1, pension: 1, living: 1 }, dear: { goods: 1 }, crashes: { crash: 1, booze: 1, own: 1 }, fires: { blaze: 1 },
  alone: {}, smoke: { spread: 1 }, gap: { tax: -1, rentup: 1 }, ruins: { decay: 1, buildcost: 1 }, childless: { fert: -1 }, custom: { goods: 1, living: 1 }, maim: { risk: 1 }, grudge: { calm: -1, tax: 1, living: 1 }, quits: { calm: -1 },
};
/** Phe gom từ quyền lợi: mỗi người lớn ngả về phe hợp cảnh mình nhất. `need` có thì phe mới hình thành, `until` có thì phe tan */
export const BLOCS: Bloc[] = [
  { id: 'nobles', name: 'Các họ lớn', until: 'ballot', pull: { rich: 1.3, landlord: 0.9 }, stance: { share: -0.6, rule: 0.5, fresh: -0.6 }, cares: ['crime', 'empty-purse', 'unrest'], press: ['money'] },
  { id: 'faithful', name: 'Hội nhà thờ', pull: { devout: 1.1, elder: 0.5 }, stance: { share: 0.3, rule: 0.6, fresh: -0.7 }, cares: ['few-births', 'lonely-old', 'crime'], press: ['sermon', 'petition'] },
  { id: 'guilds', name: 'Các phường thợ', until: 'union', pull: { boss: 0.8, worker: 0.7, owner: 0.3 }, stance: { share: -0.1, rule: 0.4, fresh: -0.3 }, cares: ['dear-goods', 'no-hands', 'maimed-work'], press: ['petition', 'money'] },
  { id: 'poor-folk', name: 'Dân xóm nghèo', until: 'union', pull: { poor: 1.1, renter: 0.5, jobless: 0.7 }, stance: { share: 0.7, rule: -0.2, fresh: 0.1 }, cares: ['dear-goods', 'high-rent', 'many-sick'], press: ['rally'] },
  { id: 'labour', name: 'Phe Thợ', need: ['union'], pull: { worker: 0.8, poor: 0.7, renter: 0.5, jobless: 0.7 }, stance: { share: 0.8, rule: 0.1, fresh: 0.1 }, cares: ['high-rent', 'no-jobs', 'maimed-work'], press: ['strike', 'rally'] },
  { id: 'trade', name: 'Phe Buôn', need: ['ballot'], pull: { boss: 1.3, rich: 0.8, landlord: 0.8, owner: 0.3 }, stance: { share: -0.8, rule: -0.2, fresh: 0.3 }, cares: ['empty-purse', 'no-hands', 'slow-roads'], press: ['money', 'petition'] },
  { id: 'learned', name: 'Người có học', need: ['print'], pull: { learned: 0.9, young: 0.4, official: 0.5 }, stance: { share: 0.3, rule: 0, fresh: 0.8 }, cares: ['full-class', 'smoke', 'crashes'], press: ['petition', 'rally'] },
];
