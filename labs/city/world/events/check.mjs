// Đo đồ thị "gây ra" và chọn 25 loại cho đợt đầu. Chạy: node check.mjs  (khoảng 10 giây, không ngẫu nhiên giữa các lần chạy)
import { E, T, BASE, ERAS, FORCE, CLOSE } from './data.mjs';
import { writeFileSync } from 'node:fs';
const sp = x => x ? x.split(' ') : [], uniq = a => [...new Set(a)];
export function world(era) {            // áp luật của thời lên danh mục chung
  const d = ERAS[era].doi, out = [];
  for (const e of E) { if (e.thoi && e.thoi !== era) continue; const p = d[e.id] || {}; if (p.tat) continue;
    out.push({ ...e, nhip:e.nhip*(p.nhan||1), can:uniq([...e.can, ...sp(p.can)]), de:uniq([...e.de, ...sp(p.de)]).filter(t => !sp(p.boDe).includes(t)),
      ghi:uniq([...e.ghi, ...sp(p.them)]).filter(t => !sp(p.bo).includes(t)), xoa:e.xoa.filter(t => !sp(p.boXoa).includes(t)) }); }
  return out; }
export const edge = (a, b) => a.id === b.id ? 0 : a.ghi.some(t => b.can.includes(t) || b.mot.includes(t)) ? 2 : a.ghi.some(t => b.de.includes(t)) ? 1 : 0;
export function graph(L) { const g = new Map(L.map(e => [e.id, { out2:[], out1:[], in2:[], in1:[] }]));
  for (const a of L) for (const b of L) { const w = edge(a, b); if (!w) continue; g.get(a.id)['out'+w].push(b.id); g.get(b.id)['in'+w].push(a.id); } return g; }
const den = world('den'), by = Object.fromEntries(E.map(e => [e.id, e])), G = graph(den);
const R = {}; const log = (...a) => console.log(...a);

// 1. Trạng thái mồ côi: ghi mà không ai đọc, đọc mà không ai ghi
for (const k of Object.keys(ERAS)) { const L = world(k), w = new Set(L.flatMap(e => e.ghi)), r = new Set(L.flatMap(e => [...e.can, ...e.mot, ...e.de]));
  const need = new Set(L.flatMap(e => e.can)); 
  log(`[1] ${ERAS[k].ten}: ${L.length} loại; ghi không ai đọc: ${[...w].filter(t => !r.has(t)) || '-'}; đọc không ai ghi: ${[...r].filter(t => !w.has(t) && !BASE.includes(t))||'-'}; cần mà không ai ghi: ${[...need].filter(t=>!w.has(t)&&!BASE.includes(t))||'-'}`); }

// 2. Cỡ đồ thị
let e2 = 0, e1 = 0, cross = 0; for (const a of den) for (const b of den) { const w = edge(a, b); if (w === 2) e2++; if (w === 1) e1++; if (w && a.nhom !== b.nhom) cross++; }
R.size = { loai:den.length, manh:e2, yeu:e1, khacnhom:cross/(e1+e2) };
log(`[2] ${den.length} loại, ${e2} cạnh mạnh, ${e1} cạnh yếu, trung bình mỗi loại dẫn tới ${((e1+e2)/den.length).toFixed(1)} loại, ${(100*cross/(e1+e2)).toFixed(0)}% cạnh nối hai nhóm khác nhau`);
// thành phần liên thông mạnh
const adj = id => [...G.get(id).out2, ...G.get(id).out1]; const reach = s => { const q=[s], v=new Set(q); while(q.length) for (const n of adj(q.pop())) if(!v.has(n)) { v.add(n); q.push(n); } return v; };
const RE = Object.fromEntries(den.map(e => [e.id, reach(e.id)])); const core = den.filter(e => RE['cai-vat'].has(e.id) && RE[e.id].has('cai-vat'));
log(`[2] vòng lớn (đi từ loại nào cũng tới được loại khác và quay lại): ${core.length}/${den.length}; ngoài vòng: ${den.filter(e=>!core.includes(e)).map(e=>e.ten).join(', ')||'-'}`); R.core = core.length;

// 3. Đầu mối và ngõ cụt
const row = e => { const n = G.get(e.id); return { id:e.id, ten:e.ten, nhom:e.nhom, ra:n.out2.length*2+n.out1.length, ram:n.out2.length, ray:n.out1.length, vao:n.in2.length*2+n.in1.length, vm:n.in2.length, vy:n.in1.length }; };
const rows = den.map(row); R.rows = rows;
R.hub = [...rows].sort((a,b) => b.ra-a.ra).slice(0,12); R.dead = rows.filter(r => r.ram === 0).sort((a,b) => a.ra-b.ra); R.sink=[...rows].sort((a,b)=>b.vao-a.vao).slice(0,8);
log('[3] đầu mối:', R.hub.map(r => `${r.ten} ${r.ram}+${r.ray}`).join(' | ')); log('[3] không mở được loại nào (chỉ làm dễ hơn):', R.dead.map(r => `${r.ten} 0+${r.ray}`).join(' | ')); log('[3] hứng nhiều nguyên nhân nhất:', R.sink.map(r => `${r.ten} ${r.vm}+${r.vy}`).join(' | '));

// 4. Nhịp: 1 năm = 4 ngày, x1 là 1 phút thành phố mỗi giây thật => 1 năm = 96 phút thật
const YEAR = 4*24*60/60; R.nhip = [0,1,2,3].map(c => { const s = den.filter(e => e.co === c).reduce((a,e) => a+e.nhip, 0); return { co:c, nam:s, phut1:YEAR/s, giay8:YEAR*60/s/8 }; });
for (const n of R.nhip) log(`[4] cỡ ${n.co}: ${n.nam.toFixed(1)} lần/năm/1.000 dân; x1 mỗi ${n.phut1.toFixed(2)} phút thật; x8 mỗi ${n.giay8.toFixed(1)} giây thật`);
const v = id => by[id].nhip; const chet = v('mat-tuoi-gia')+v('mat-vi-benh')+v('cuu-khong-kip')+v('an-mang'); log(`[4] sinh ${(v('sinh-con')+v('sinh-doc-duong')).toFixed(1)}, chết ${chet.toFixed(1)} mỗi 1.000 dân mỗi năm (sống 75 năm thì cần ${(1000/75).toFixed(1)})`); R.sinh = v('sinh-con')+v('sinh-doc-duong'); R.chet = chet;

// 4b. Mở và đóng: mỗi trạng thái không tự nguôi được ghi và gỡ bao nhiêu lần một năm
R.flow = Object.entries(CLOSE).filter(([,h]) => h === 'xoa').map(([t]) => ({ t, ten:T[t][0], ghi:den.filter(e => e.ghi.includes(t)).reduce((a,e)=>a+e.nhip,0), xoa:den.filter(e => e.xoa.includes(t)).reduce((a,e)=>a+e.nhip,0) }));
log('[4b] ghi / gỡ mỗi năm:', R.flow.map(f => `${f.ten} ${f.ghi.toFixed(1)}/${f.xoa.toFixed(1)}`).join(' | '));
R.hubStrong = [...rows].sort((a,b) => b.ram-a.ram).slice(0,12); log('[3] mở được nhiều loại nhất:', R.hubStrong.map(r => `${r.ten} ${r.ram}`).join(' | ')); R.weakOut=[...rows].sort((a,b)=>a.ra-b.ra).slice(0,10); log('[3] đầu ra yếu nhất:', R.weakOut.map(r => `${r.ten} ${r.ram}+${r.ray}`).join(' | '));
// 5. Chọn 25 loại
const N = 25, groups = uniq(den.map(e => e.nhom)); const must = [...FORCE, 'mat-tuoi-gia', 'dam-tang', 'mat-viec', 'nhan-viec', 'chay-nha', 'chua-chay'];  // người chốt: hai ví dụ của người dùng, vòng đời, việc làm, đám cháy
// điểm nối: cạnh mạnh 2, yếu 1; lấy căn để cạnh thứ mười của cùng một loại đáng giá ít hơn cạnh đầu tiên của loại khác
const W = S => { const o = S.map(() => 0), n = S.map(() => 0); S.forEach((a, i) => S.forEach((b, j) => { const w = edge(by2[a], by2[b]); o[i] += w; n[j] += w; })); return [...o, ...n].reduce((s, x) => s + Math.sqrt(x), 0); };
const okClose = S => { const w = new Set(S.flatMap(i => by2[i].ghi)); return Object.entries(CLOSE).every(([t, how]) => !w.has(t) || (how === 'xoa' ? S.some(i => by2[i].xoa.includes(t)) : S.includes(how))); }; const by2 = Object.fromEntries(den.map(e => [e.id, e]));
const okNeeds = S => { const w = new Set(S.flatMap(i => by2[i].ghi)); return S.every(i => by2[i].can.every(t => w.has(t) || BASE.includes(t)) && (!by2[i].mot.length || by2[i].mot.some(t => w.has(t) || BASE.includes(t)))); };
const okCover = S => groups.every(g => S.some(i => by2[i].nhom === g)) && S.filter(i => by2[i].co === 3).length <= 2 && S.filter(i => by2[i].xaxem !== 'Không hiện').length >= 12 && S.filter(i => by2[i].nhom === 'Tội phạm').length >= 2;
const ok = S => okCover(S) && okNeeds(S) && okClose(S);
let seed = 7; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const free = den.filter(e => e.nhip >= 0.5).map(e => e.id).filter(i => !must.includes(i)); /* hiếm hơn hai năm một lần thì đợt đầu chưa đáng dựng */ const pick = () => { const p = [...free]; const S = [...must]; while (S.length < N) S.push(p.splice(Math.floor(rnd()*p.length), 1)[0]); return S; };
const rand = []; 
// bộ ngẫu nhiên hợp lệ: bốc rồi sửa từng chỗ vi phạm bằng cách bốc lại, để so công bằng
const miss = S => groups.filter(g => !S.some(i => by2[i].nhom === g)).length + Math.max(0, 2 - S.filter(i => by2[i].nhom === 'Tội phạm').length); const bad = S => miss(S) + (okCover(S)?0:1)+(okNeeds(S)?0:1)+(okClose(S)?0:1);
for (let i = 0; i < 1500 && rand.length < 200; i++) { let S = pick(), b = bad(S); for (let k = 0; k < 600 && b; k++) { const Q = [...S]; const c = free[Math.floor(rnd()*free.length)]; if (S.includes(c)) continue; Q[must.length + Math.floor(rnd()*(N-must.length))] = c; const nb = bad(Q); if (nb <= b) { S = Q; b = nb; } } if (!b) rand.push(S); }
let best = null; for (let r = 0; r < 12; r++) { let S = rand[r], sc = W(S), moved = true; while (moved) { moved = false; let bs = sc, bS = null;
  for (let k = must.length; k < N; k++) for (const c of free) { if (S.includes(c)) continue; const Q = [...S]; Q[k] = c; if (!ok(Q)) continue; const q = W(Q); if (q > bs) { bs = q; bS = Q; } } if (bS) { S = bS; sc = bs; moved = true; } }
  if (!best || sc > best.sc) best = { S, sc }; }
// người chốt lại: thử đổi từng cặp, chỉ nhận khi còn hợp lệ, và ghi điểm mất đi
const swap = (S, a, b) => S.map(x => x === a ? b : x); R.swaps = []; const T2 = [['buon-lau','danh-nhau'],['buon-lau','moc-tui'],['quyen-gop','tin-don'],['lam-chung','moc-tui'],['tiec-nha','le-mua'],['tiec-nha','hoi-cho'],['mo-tiem','tra-no'],['mo-tiem','vay-no']];
for (const [a,b] of T2) { const Q = swap(best.S,a,b); R.swaps.push([a,b,ok(Q),+(W(Q)-best.sc).toFixed(1)]); } log('[5] thử đổi tay:', R.swaps.map(x => `${by2[x[0]].ten} → ${by2[x[1]].ten}: ${x[2]?'':'hỏng ràng buộc, '}${x[3]}`).join(' | '));
R.may = best.S;
{ // so với bộ chỉ đuổi theo số nối: chốt 14 loại (hai ví dụ, hai mốc cuối đời), bỏ ràng buộc "thấy từ xa" và "đủ hai loại tội phạm"
  const m2 = must.slice(0, 14), free2 = den.filter(e => e.nhip >= 0.5 && !m2.includes(e.id)).map(e => e.id); const ok2 = S => groups.every(g => S.some(i => by2[i].nhom === g)) && S.filter(i => by2[i].co === 3).length <= 2 && okNeeds(S) && okClose(S);
  let S = [...R.may], sc = W(S); for (let mv = true; mv;) { mv = false; let bs = sc, bS = null; for (let k = 14; k < N; k++) for (const c of free2) { if (S.includes(c)) continue; const Q = [...S]; Q[k] = c; const q = W(Q); if (q > bs && ok2(Q)) { bs = q; bS = Q; } } if (bS) { S = bS; sc = bs; mv = true; } }
  R.free = { diem:sc, bo:S.map(i => by2[i].ten) }; log(`[5] nếu chỉ đuổi theo số nối: điểm ${sc.toFixed(0)}: ${R.free.bo.slice(14).join(', ')}`); }
 best = { S:swap(best.S,'buon-lau','danh-nhau'), sc:0 }; best.sc = W(best.S); if (!ok(best.S)) log('!!! bộ chốt tay hỏng ràng buộc'); R.first = best.S; const rs = rand.map(W).sort((a,b) => a-b); R.pick = { diem:best.sc, ngaunhien:rs[rs.length>>1], max:rs.at(-1), mau:rand.length };
R.must = must; R.seen = best.S.filter(i => by2[i].xaxem !== 'Không hiện').length; R.nhip25 = best.S.reduce((a,i)=>a+(by2[i].co>=2?by2[i].nhip:0),0);
log(`[5] thấy từ mức thành phố: ${R.seen}/25; chuyện lớn trong bộ: ${R.nhip25.toFixed(1)} lần/năm`);
log(`[5] bộ 25 sau khi chốt tay: điểm nối ${best.sc.toFixed(0)}; ${rand.length} bộ ngẫu nhiên hợp lệ: giữa ${R.pick.ngaunhien.toFixed(0)}, cao nhất ${R.pick.max.toFixed(0)}`); log('    ' + best.S.map(i => by2[i].ten).join(', '));
// 6. Đếm kiểu chuỗi khác nhau (không lặp loại) dài tới 5
const chains = S => { const A = Object.fromEntries(S.map(a => [a, S.filter(b => edge(by2[a], by2[b]))])); const c = [0,0,0,0,0,0]; const go = (p) => { c[p.length]++; if (p.length === 5) return; for (const n of A[p.at(-1)]) if (!p.includes(n)) go([...p, n]); }; S.forEach(a => go([a])); return c; };
R.chain = chains(best.S); const rc = rand.slice(0,60).map(S => chains(S)[5]).sort((a,b)=>a-b); R.chainRand = rc[30]; const strong = S => { let n=0; for (const a of S) for (const b of S) if (edge(by2[a],by2[b])===2) n++; return n; }; R.strong = strong(best.S);
log(`[6] số kiểu chuỗi dài 2/3/4/5: ${R.chain.slice(2).map(n=>n.toLocaleString('vi')).join(' / ')}; bộ ngẫu nhiên giữa, dài 5: ${rc[30].toLocaleString('vi')}; cạnh mạnh trong bộ: ${R.strong}`);
const lone = best.S.filter(a => !best.S.some(b => edge(by2[a],by2[b]))); log('[6] ngõ cụt trong bộ 25:', lone.map(i=>by2[i].ten).join(', ')||'không có'); const lone2 = best.S.filter(a => !best.S.some(b => edge(by2[a],by2[b])===2)); R.weak25=lone2; log('[6] trong bộ 25, chỉ làm dễ hơn chứ không mở loại nào:', lone2.map(i=>by2[i].ten).join(', ')||'không có');
// 7. Các thời khác nhau bao nhiêu
const ES = k => { const L = world(k), s = new Set(); for (const a of L) for (const b of L) { const w = edge(a,b); if (w) s.add(a.id+'>'+b.id+w); } return s; }; const sets = Object.fromEntries(Object.keys(ERAS).map(k => [k, ES(k)])); R.era = {};
for (const a in sets) R.era[a] = Object.fromEntries(Object.keys(sets).map(b => { let i = 0; for (const x of sets[a]) if (sets[b].has(x)) i++; return [b, 1 - i/(sets[a].size+sets[b].size-i)]; }));
log('[7] phần cạnh nhân quả khác nhau giữa hai thời (0 = chỉ thay áo):'); for (const a in R.era) log('    ' + ERAS[a].ten.padEnd(10), Object.entries(R.era[a]).map(([b,x]) => ERAS[b].ten+' '+(100*x).toFixed(0)+'%').join('  '));
R.eraN = Object.fromEntries(Object.keys(ERAS).map(k => [k, { loai:world(k).length, doi:Object.keys(ERAS[k].doi).length }]));
writeFileSync(new URL('./result.json', import.meta.url), JSON.stringify(R, null, 1));
