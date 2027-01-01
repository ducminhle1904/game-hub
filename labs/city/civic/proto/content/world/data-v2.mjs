// Danh mục đợt 2 theo civic/schema.ts BẢN 2. Xuất EVENTS, PROBLEMS, REMEDIES, LAWS, INVENTIONS, REGIMES, STARTS, PIECES, STATES.
// Nguồn viết tay: su-kien-v2.mjs (sự kiện), hoc-v2.mjs (vấn đề, cách chữa, phát minh, luật, kiểu cai trị). File này chỉ dịch.
// Không có chữ "thời nào" ở đâu: sự kiện có `khi`, cách chữa có `need`, phát minh có `from`.
import { E, T } from './data.mjs'; import { MOI, CU, CU_MON, T2, DAU } from './su-kien-v2.mjs'; import { PM, LUAT, CT, VD, VD_CHO, CC } from './hoc-v2.mjs';
const LV = { n:'person', h:'kin', t:'school', c:'market', l:'work', k:'ward', p:'city' }, MD = { v:'joy', a:'warm', t:'plain', c:'tense', b:'sad' }, sp = (x) => (x ? x.trim().split(/\s+/).filter(Boolean) : []), rows = (s) => s.trim().split('\n').map((l) => l.split('|').map((x) => x.trim())), num = Number;
export const STATES = { ...T, ...T2 };
const pairs = (s) => Object.fromEntries(sp(s).map((x) => { const [k, v] = x.split(':'); return [k, num(v)]; })), when = (a, b) => { const k = [...sp(a), ...sp(b).map((x) => '!' + x)]; return k.length ? { khi:k } : {}; };
const old = Object.fromEntries(CU.split('|').map((x) => { const [id, k] = x.split(' '); return [id, k]; }));
export const NEW = new Set(); export { DAU };
export const EVENTS = [
  ...E.map(({ thoi, ...e }) => { const [a, b, c] = CU_MON[e.id] ?? []; const isNo = !a && b; return { ...e, level:LV[old[e.id][0]], mood:MD[old[e.id][1]], ...(isNo ? { khi:['!' + b] } : a ? { khi:[a, b, c].filter(Boolean) } : {}) }; }),
  ...Object.entries(MOI).flatMap(([nhom, s]) => rows(s).map((r) => { NEW.add(r[0]); return { id:r[0], ten:r[1], nhom, co:num(r[4]), nhip:num(r[5]), can:sp(r[6]), mot:sp(r[7]), de:sp(r[8]), ghi:sp(r[9]), xoa:sp(r[10]), vai:r[11], pho:r[12], xaxem:r[13], muc:num(r[14]), level:LV[r[2]], mood:MD[r[3]], ...when(r[15], r[16]), ...(r[17] ? { gripe:pairs(r[17]) } : {}) }; })),
];
export const fx = (s) => sp((s ?? '').replaceAll(';', ' ')).map((x) => {
  const m = x.match(/^(\w+)([*+])(-?[\d.]+)(?:~([\d.]+))?$/); if (m) return { do:'lever', lever:m[1], [m[2] === '*' ? 'mul' : 'add']:num(m[3]), ...(m[4] ? { vary:num(m[4]) } : {}) };
  const p = x.split(':'); switch (p[0]) { case 'law': return { do:'law', law:p[1], to:num(p[2]) }; case 'piece': return { do:'piece', id:p[1] }; case 'build': return { do:'build', tag:p[1], ...(p[2] ? { n:num(p[2]) } : {}) }; case 'road': return { do:'road', op:p[1] }; case 'staff': return { do:'staff', tag:p[1], n:num(p[2]) }; case 'unit': return { do:'unit', help:p[1], n:num(p[2]) }; case 'pay': return { do:'pay', to:p[1], amount:num(p[2]), when:p[3] }; case 'gather': return { do:'gather', who:p[1], every:num(p[2]) }; case 'hours': return { do:'hours', tag:p[1], open:num(p[2]), close:num(p[3]) }; case 'own': return { do:'own', what:p[1] }; } throw new Error('tác dụng lạ: ' + x); });
const look = (s, w) => { const p = s.split(':'); return p.length === 3 ? [{ kind:p[1], what:p[2], where:p[0] }] : [{ kind:p[0], what:p[1], where:w }]; }, st = (s) => { const [share, rule, fresh] = s.split(',').map(num); return { share, rule, fresh }; };
const MARK = { print:'print', steam:'steam', rail:'rail', 'light-bulb':'light', ballot:'ballot', car:'car', antibiotic:'cure', computer:'computer', dome:'dome', echo:'echo' }, HAND = new Set(['glass', 'clock-tower', 'bifocals']);
export const INVENTIONS = rows(PM).map((r) => r.length < 5
  ? { id:r[0], name:r[1], phase:0, field:r[3], from:[], need:[], who:{ edu:0, exp:0 }, tries:0, cost:0, fail:'nothing', failSay:'', user:'city', price:0, effects:[], side:[], sideSay:'', look:[], say:'' }
  : (() => { const [tag, edu, exp] = r[6].split(','), [user, price] = r[11].split(','); return { id:r[0], name:r[1], phase:num(r[2]), field:r[3], from:sp(r[4]).map((x) => (x.includes('/') ? x.split('/') : x)), need:sp(r[5]), who:{ tags:[tag], edu:num(edu), exp:num(exp) }, tries:num(r[7]), cost:num(r[8]), fail:r[9], failSay:r[10], user, price:num(price), effects:fx(r[12]), side:fx(r[13]), sideSay:r[14], ...(HAND.has(r[0]) ? { craft:true } : {}), ...(MARK[r[0]] ? { mark:MARK[r[0]] } : {}), look:look(r[16]), say:r[17] }; })());
/** món nào làm món nào lỗi thời. Rút dần, không tắt ngay */
export const OUT = Object.fromEntries(rows(PM).filter((r) => r.length > 5 && r[15]).map((r) => [r[0], sp(r[15])]));
const need = (s) => sp(s).map((x) => { const p = x.split(':'); if (p[0] === 'tech') return { tech:p[1] }; if (p[0] === 'has') return { has:p[1] }; throw new Error('điều kiện lạ: ' + x); }), ph = Object.fromEntries(INVENTIONS.map((x) => [x.id, x.phase])), phaseOf = (n) => Math.max(0, ...n.filter((x) => x.tech).map((x) => ph[x.tech] ?? 0));
/** Luật là Remedy bỏ được, có thêm: text, ask, oppose (nhóm đòi, nhóm chống), repeal (bãi bỏ khi), excludes, kits (có sẵn ở điểm xuất phát nào).
 *  given: chỉ có sẵn, không phe hay bộ học nào được đề xuất. once: bãi bỏ rồi thì không bao giờ quay lại. by: chậm nhất năm này phải bỏ, ở mọi thành phố */
export const LAWS = rows(LUAT).map((r) => { const n = need(sp(r[5]).map((t) => 'tech:' + t).join(' ')); return { id:r[0], name:r[1], phase:phaseOf(n), level:'city', for:sp(r[4]), cost:10, upkeep:5, delay:.25, need:n, effects:fx(r[10]), side:fx(r[11]), sideSay:r[12], stance:st(r[9]), like:{}, undo:true, look:look(r[14], 'city'), say:`Thành phố ra luật: ${r[1].toLowerCase()}`, text:r[2], ask:sp(r[6]), oppose:sp(r[7]), repeal:r[8], excludes:sp(r[13]), kits:[...r[3]].map((k) => ({ c:'medieval', h:'modern', t:'future' }[k])), ...Object.fromEntries(sp(r[15]).map((x) => { const [k, n] = x.split(':'); return [k, n ? num(n) : true]; })) }; });
export const REGIMES = rows(CT).map((r) => { const [heads, coins, veto, will, fall, blur] = r[6].split(',').map(num); return { id:r[0], name:r[1], head:r[2], from:sp(r[3]), pick:r[4], term:num(r[5]), heads, coins, veto, will, fall, blur, tax:r[7].split(',').map(num) }; });
export const REGIME_TEXT = Object.fromEntries(rows(CT).map((r) => [r[0], { ask:sp(r[8]), oppose:sp(r[9]), end:r[10], look:r[11] }]));
const notice = (s) => s.split(';').map((x) => { const p = x.trim().split(' '); return p[0] === 'event' ? { by:'event', k:p[1].split(','), n:num(p[2]), years:num(p[3]) } : p[0] === 'count' ? { by:'count', noise:num(p[1]) } : { by:'gripe', share:num(p[1]) }; });
export const PROBLEMS = rows(VD + VD_CHO).map((r) => ({ id:r[0], name:r[1], levels:sp(r[2]), gauge:r[3], ok:num(r[4]), bad:num(r[5]), hurts:sp(r[6]), from:sp(r[7]), notice:notice(r[8]), say:r[9].split(';').map((line) => ({ line })) }));
export const REMEDIES = rows(CC).map((r) => { const n = [...need(r[7]), ...sp(r[15]).map((no) => ({ no }))]; return { id:r[0], name:r[1], phase:phaseOf(n), level:r[2], for:sp(r[3]), cost:num(r[4]), upkeep:num(r[5]), delay:num(r[6]), need:n, effects:fx(r[9]), side:fx(r[10]), sideSay:r[11], stance:st(r[8]), ...(r[13] ? { like:pairs(r[13]) } : {}), undo:r[12] === '1', look:look(r[14], { city:'city', ward:'ward', work:'work', kin:'home', market:'market', school:'school' }[r[2]]), say:r[1] }; });
// ---- điểm xuất phát: chặng tới đâu, trừ món nào (để dành cho người trong phố nghĩ ra trước mắt người xem)
const SHORT = new Set(rows(PM).filter((r) => r.length < 5).map((r) => r[0])), law = (k) => LAWS.filter((l) => l.kits.includes(k)).map((l) => l.id), left = { medieval:INVENTIONS.filter((x) => x.phase === 0 && !SHORT.has(x.id)).map((x) => x.id), modern:['computer', 'mobile', 'solar', 'camera-net', 'plastic', 'washing-machine', 'curtain-wall', 'highway', 'mall', 'credit-card'], future:['air-taxi', 'med-drone', 'echo', 'tissue-print', 'food-tower', 'grow-house', 'rain-maker', 'light-grav', 'debate-mirror', 'womb-room', 'maker', 'sky-cable'] };
export const STARTS = [{ id:'medieval', name:'Thuộc địa', upto:0, except:left.medieval, regime:'governor', laws:law('medieval'), old:0, year:1 }, { id:'modern', name:'Hiện đại', upto:3, except:left.modern, regime:'mayor', laws:law('modern'), old:.3, year:250 }, { id:'future', name:'Tương lai', upto:4, except:left.future, regime:'mayor', laws:law('future'), old:.35, year:360 }];
/** Món mà phát minh hay cách chữa ở đây bật lên. Số liệu của món do `civic` và `sim` điền; world giữ tên, ô, thẻ, chặng, món nó thay */
export const PIECES = `windmill|cối xay gió|venue|make|0|
mill|xưởng máy hơi nước|venue|make|1|windmill
line-hall|xưởng dây chuyền|venue|make|1|mill
clinic|phòng khám có bác sĩ trực|venue|heal|1|infirmary
infirmary|nhà thương|venue|heal|0|
lighthouse|hải đăng|venue|light|0|
stadium|sân vận động|venue|stadium|2|
library|thư viện|venue|library|0|
mall|trung tâm mua sắm|venue|shop|3|
bank|nhà băng tiết kiệm|venue|bank|1|
bike|xe đạp|ride||1|
station|nhà ga|venue|gate|2|
phone|gọi bằng dây nói|call||2|
hospital|bệnh viện|venue|heal|3|clinic
car|xe hơi|ride||3|horse
ambulance|xe cứu thương|rescue|med|3|
supermarket|siêu thị|venue|shop|3|
self-car|xe tự lái|ride||4|car
air-taxi|xe bay|ride||4|
med-drone|máy cứu thương bay|rescue|med|4|ambulance
tissue-room|buồng ghép mô|venue|heal|4|
food-tower|tháp rau|venue|shop|4|
care-bot|máy chăm người già|venue|care|4|
sky-lift|thang trời|venue|gate|4|
memory-stall|quầy ký ức|venue|shop|4|
nursery|nhà trẻ|venue|care|2|
club|nhà chung cho người trẻ|venue|club|0|
tea|nhà sinh hoạt người già|venue|tea|0|
store|kho dự trữ|venue|store|0|`.split('\n').map((l) => { const [id, name, slot, tag, phase, out] = l.split('|'); return { id, name, slot, tag, phase:num(phase), out:sp(out) }; });
/** S: tập món, luật, kiểu cai trị đang có */
export const open = (e, S) => (e.khi ?? []).every((k) => (k[0] === '!' ? !S.has(k.slice(1)) : S.has(k)));
/** Có gì ngay lúc bắt đầu, và có thể có gì trong cả chặng ấy (để đếm nội dung) */
const upTo = (n, ex = []) => INVENTIONS.filter((x) => x.phase <= n && !ex.includes(x.id)).map((x) => x.id), S = Object.fromEntries(STARTS.map((s) => [s.id, [...upTo(s.upto, s.except), ...s.laws, s.regime]]));
export const KITS = { medieval:{ start:S.medieval, span:[...upTo(0), ...law('medieval'), 'crown-tax', 'governor', 'council'] }, middle:{ start:[...upTo(0), 'proof-court', 'council'], span:[...upTo(2), 'factory-hours', 'holidays', 'no-child-work', 'union-right', 'proof-court', 'zoning', 'red-line', 'dry-law', 'vote-for-all', 'council', 'mayor'] }, modern:{ start:S.modern, span:[...upTo(3), ...law('modern'), 'factory-hours', 'mayor'] }, future:{ start:S.future, span:[...upTo(4), ...law('future'), 'mayor', 'lots'] } };
