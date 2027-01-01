// Gom nội dung: bản chụp của nhóm `world` (content/world, chép ngày 31/12/2026) cộng các món và phe của `civic`. Lõi chỉ đọc qua đây.
import type { Bloc, Effect, EventDef, GaugeId, Invention, Level, LeverId, Problem, Regime, Remedy, Start } from '../../schema.ts';
import * as W from './world/data-v2.mjs';

export type Law = Remedy & { ask: string[]; oppose: string[]; excludes: string[]; /** chỉ có sẵn từ đầu, không ai đề xuất được */ given?: boolean; /** bỏ rồi là hết */ once?: boolean; /** chậm nhất năm này của thành phố phải bỏ */ by?: number };
/** `world` viết hai vấn đề này trước khi có số đo nên chưa cách chữa nào nhắc tới: nối vào những cách vốn đã làm đúng việc ấy */
const ALSO: Record<string, string[]> = { 'health-cover': ['bill-fear'], 'free-clinic': ['bill-fear'], borrow: ['bill-fear', 'high-tax'], lodger: ['high-tax'], 'move-cheap': ['high-tax'], 'rotating-fund': ['high-tax'], 'owners-club': ['high-tax'], 'city-homes': ['few-births'], 'bus-line': ['smoke'] };
/** Cách chữa không được nhân thẳng vào số đo nữa: mỗi cách chỉ gỡ đúng một gốc có thật (civ/root.ts), gỡ sai gốc thì gần như vô ích. Chỉ chép đè tác dụng, tên và lời của `world` giữ nguyên.
 * Cách nghe hay mà dở cũng để y vậy: soi xưởng chỉ đỡ tai nạn, xe chậm thì nhả khói lâu hơn, trần tiền thuê đỡ ngay rồi ít ai xây nhà */
const ROOTED: Record<string, { effects: Effect[]; side?: Effect[] }> = {
  nursery: { effects: [{ do: 'build', tag: 'care' }] }, 'baby-coin': { effects: [{ do: 'pay', to: 'parent', amount: 12, when: 'birth' }] }, 'no-divorce': { effects: [{ do: 'law', law: 'divorce', to: 0 }] },
  'road-toll': { effects: [{ do: 'lever', lever: 'toll', add: 0.6 }] }, 'yellow-bus': { effects: [{ do: 'lever', lever: 'learn', mul: 1.06 }] },
  'move-works': { effects: [{ do: 'lever', lever: 'soot', mul: 0.35 }] }, zoning: { effects: [{ do: 'lever', lever: 'soot', mul: 0.8 }, { do: 'lever', lever: 'calm', mul: 1.04 }] }, inspector: { effects: [{ do: 'lever', lever: 'risk', mul: 0.8 }, { do: 'lever', lever: 'soot', mul: 0.95 }] },
  'slow-zone': { effects: [{ do: 'lever', lever: 'crash', mul: 0.75 }, { do: 'lever', lever: 'ridev', mul: 0.85 }], side: [{ do: 'lever', lever: 'goods', mul: 1.02 }, { do: 'lever', lever: 'fume', mul: 1.08 }] },
  'bury-freeway': { effects: [{ do: 'lever', lever: 'fume', mul: 0.45 }, { do: 'lever', lever: 'calm', mul: 1.08 }, { do: 'lever', lever: 'meet', mul: 1.05 }] }, 'tall-stack': { effects: [{ do: 'lever', lever: 'soot', mul: 0.6 }] },
  'green-belt': { effects: [{ do: 'lever', lever: 'fume', mul: 0.75 }, { do: 'lever', lever: 'soot', mul: 0.9 }, { do: 'lever', lever: 'calm', mul: 1.05 }] }, 'air-garden': { effects: [{ do: 'lever', lever: 'fume', mul: 0.6 }, { do: 'lever', lever: 'soot', mul: 0.6 }, { do: 'lever', lever: 'calm', mul: 1.06 }] },
  'city-homes': { effects: [{ do: 'build', tag: 'home', n: 12 }] },
};
/** hai cách còn thiếu. Nhiều đôi yêu nhau mà không đủ tiền cưới: khiêu vũ không giúp được họ. Nhà nghèo không kham nổi tiền nhà thì xây thêm hay đánh thuế đất trống đều không tới tay họ */
const MORE: Remedy[] = [{ id: 'wed-purse', name: 'Thành phố lo đám cưới cho đôi nào ít tiền', phase: 1, level: 'city', for: ['few-births'], cost: 20, upkeep: 50, delay: 0, need: [], effects: [{ do: 'pay', to: 'single', amount: 14, when: 'wed' }], side: [{ do: 'lever', lever: 'tax', mul: 1.03 }], sideSay: 'Nhà không có ai sắp cưới hỏi vì sao họ phải góp.', stance: { share: 0.5, rule: 0, fresh: -0.2 }, undo: true, look: [], say: 'Đôi nào thương nhau mà thiếu tiền thì cứ báo phường, thành phố lo bàn tiệc.' }, { id: 'rent-note', name: 'Phiếu đỡ tiền nhà cho nhà nghèo', phase: 3, level: 'city', for: ['high-rent', 'poor-home'], cost: 30, upkeep: 60, delay: 0.25, need: [], effects: [{ do: 'lever', lever: 'aid', add: 0.4 }], side: [{ do: 'lever', lever: 'tax', mul: 1.05 }, { do: 'lever', lever: 'rentup', mul: 1.04 }], sideSay: 'Chủ nhà biết có phiếu nên nhích giá lên.', stance: { share: 0.7, rule: 0.1, fresh: 0.2 }, undo: true, look: [], say: 'Nhà nào lương thấp thì thành phố trả đỡ một phần tiền nhà.' }];
/** chỉnh ngưỡng của `world` sau khi đo. Khói giờ gồm cả khói xe nên hay vượt 0,4, mà vượt rồi thì đỡ bao nhiêu cũng không thấy. Số đo đi làm quy ra mét đi bộ: 300 là chừng một giờ thành phố, 700 là hơn hai giờ. Người giữ sổ cũng đếm được, không chỉ chờ than */
const TUNE: Record<string, Partial<Problem>> = { 'slow-roads': { ok: 300, bad: 700, notice: [{ by: 'gripe', share: 0.12 }, { by: 'count', noise: 0.2 }, { by: 'event', k: ['nounit'], n: 3, years: 1 }] }, smoke: { bad: 0.65 }, 'slow-rescue': { ok: 24, bad: 60 }, crime: { ok: 0.4, bad: 2 }, crashes: { ok: 0.6, bad: 2.5 }, 'full-class': { ok: 16, bad: 36 }, unrest: { ok: 18, bad: 50 }, 'lonely-old': { ok: 0.15, bad: 0.45 } };
export const EVENTS: EventDef[] = W.EVENTS, PROBLEMS: Problem[] = W.PROBLEMS.map((p: Problem) => ({ ...p, ...TUNE[p.id] })), INVENTIONS: Invention[] = W.INVENTIONS, REGIMES: Regime[] = W.REGIMES, STARTS: Start[] = W.STARTS;
/** luật cũng là một cách chữa, chỉ khác là bỏ được và có người đòi, người chống */
export const LAWS: Law[] = W.LAWS;
const LAWISH: Remedy[] = LAWS.map((l) => ({ ...l, like: { ...l.like, ...Object.fromEntries(l.ask.map((g) => [g, 1])), ...Object.fromEntries(l.oppose.map((g) => [g, -1])) } }));
export const REMEDIES: Remedy[] = [...(W.REMEDIES as Remedy[]), ...LAWISH, ...MORE].map((r) => ({ ...r, ...ROOTED[r.id], ...(ALSO[r.id] ? { for: [...r.for, ...ALSO[r.id]] } : {}) }));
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
  births: { fert: -1, childcost: 1, calm: -1, meet: -1, rentup: 1 }, commute: { roadcap: -1, own: 1, walkv: -1, ridev: -1 }, rent: { aid: -1, rentup: 1, come: 1, buildcost: 1, buildv: -1, floors: -1 }, roof: { come: 1, buildcost: 1, buildv: -1 }, jobless: { yield: -1, come: 1 }, hands: { come: -1 },
  crime: { theft: 1, catch: -1, calm: -1, booze: 1 }, rescue: { rescuev: -1, roadcap: -1, own: 1 }, deaths: { wound: 1, medicine: -1, health: -1, risk: 1 }, sick: { spread: 1, health: -1 }, pupils: { fert: 1 }, purse: { tax: -1, healfee: -1, dole: 1, pension: 1, living: 1 }, dear: { goods: 1 }, crashes: { crash: 1, booze: 1, own: 1 }, fires: { blaze: 1 },
  alone: {}, smoke: { soot: 1, fume: 1, own: 1, toll: -1 }, gap: { tax: -1, rentup: 1 }, ruins: { decay: 1, buildcost: 1 }, childless: { fert: -1 }, custom: { goods: 1, living: 1 }, maim: { risk: 1 }, grudge: { calm: -1, tax: 1, living: 1 }, quits: { calm: -1 }, bill: { healfee: 1 }, taxload: { landtax: 1 },
};
/** Phe gom từ quyền lợi: mỗi người lớn ngả về phe hợp cảnh mình nhất. `need` có thì phe mới hình thành, `until` có thì phe tan */
export const BLOCS: Bloc[] = [
  { id: 'nobles', name: 'Nhà buôn lớn và quan của vua', until: 'ballot', pull: { rich: 1.3, landlord: 0.9 }, stance: { share: -0.6, rule: 0.5, fresh: -0.6 }, cares: ['crime', 'empty-purse', 'unrest'], press: ['money'] },
  { id: 'faithful', name: 'Hội nhà thờ', pull: { devout: 1.1, elder: 0.5 }, stance: { share: 0.3, rule: 0.6, fresh: -0.7 }, cares: ['few-births', 'lonely-old', 'crime'], press: ['sermon', 'petition'] },
  { id: 'guilds', name: 'Thợ cả và chủ xưởng', until: 'union', pull: { boss: 0.8, worker: 0.7, owner: 0.3 }, stance: { share: -0.1, rule: 0.4, fresh: -0.3 }, cares: ['dear-goods', 'no-hands', 'maimed-work'], press: ['petition', 'money'] },
  { id: 'poor-folk', name: 'Dân xóm bến', until: 'union', pull: { poor: 1.1, renter: 0.5, jobless: 0.7 }, stance: { share: 0.7, rule: -0.2, fresh: 0.1 }, cares: ['dear-goods', 'high-rent', 'many-sick'], press: ['rally'] },
  { id: 'labour', name: 'Phe Thợ', need: ['union'], pull: { worker: 0.8, poor: 0.7, renter: 0.5, jobless: 0.7 }, stance: { share: 0.8, rule: 0.1, fresh: 0.1 }, cares: ['high-rent', 'no-jobs', 'maimed-work'], press: ['strike', 'rally'] },
  { id: 'trade', name: 'Phe Buôn', need: ['ballot'], pull: { boss: 1.3, rich: 0.8, landlord: 0.8, owner: 0.3 }, stance: { share: -0.8, rule: -0.2, fresh: 0.3 }, cares: ['empty-purse', 'no-hands', 'slow-roads'], press: ['money', 'petition'] },
  { id: 'learned', name: 'Người có học', need: ['print'], pull: { learned: 0.9, young: 0.4, official: 0.5 }, stance: { share: 0.3, rule: 0, fresh: 0.8 }, cares: ['full-class', 'smoke', 'crashes'], press: ['petition', 'rally'] },
];
