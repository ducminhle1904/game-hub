// Bản mẫu cách đọc cau-ke.json: chọn câu, gọi người, gắn lý do. `sim` chép luật này vào narrate.ts; dữ liệu không phụ thuộc file này.
import { xungHo } from '../events/ten-nguoi.mjs';
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), NGUOC = { con:'bm', bm:'con', chau:'ob', ob:'chau', con1:'bm', vc1:'vc' };
const TU = { vc:['chồng', 'vợ'], yeu:['người yêu', 'người yêu'], con:['con trai', 'con gái'], bm:['bố', 'mẹ'], chau:['cháu', 'cháu'], ob:['ông mình', 'bà mình'], ban:['bạn thân', 'bạn thân'], hx:['hàng xóm', 'hàng xóm'], dn:['đồng nghiệp', 'đồng nghiệp'], xa:['bạn cũ ở xa', 'bạn cũ ở xa'], anh:['anh trai', 'chị gái'], em:['em trai', 'em gái'] };
export const STOP = new Set('và với của cho ở là có thì mà rồi vì nhờ sau trước khi lúc giữa trong ngoài lên xuống ra vào tới về đi lại được bị không ai một hai ba cả nhà người còn thêm nhau mình cái con chỗ đã đang ấy nay này đó hết nào cũng như để từ đầu ngày năm mùa trên dưới đúng quá vẫn mới nhiều những các'.split(' '));
export const amTiet = (s) => s.toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** khối đầu tiên hợp điều kiện */
export const khoi = (J, id, f) => J.say[J.same[id] ?? id].find((b) => !b.if || Object.entries(b.if).every(([k, v]) => (v === true ? f[k] === true : v.over !== undefined ? f[k].length > v.over : v.includes(f[k]))));
export const trong = (p) => (p.tuoi < 13 || p.tuoi >= 55 ? `${xungHo(p.tuoi, p.nu)} ${p.goi}` : p.goi);
/** f: { who:[{goi, nu, tuoi, nghe, biet, qh}], P, Q, n, x, nx, t, u, xe, when, why:[mã], pick } ; qh: người này là gì của người kia */
export const ke = (J, id, f) => { const goc = f.loai ?? id; // f.loai: tên gọi của world khi dùng chung câu với sim
  const b = khoi(J, id, f), sau = /sau$/.test(f.when ?? ''), hop1 = (v) => !(sau && /^sau /.test(v)), // "Hai mùa sau, sau sáu phút" nghe vấp: lấy cách nói kế
    raw = [0, 1, 2].map((k) => b.v[(f.pick + k) % b.v.length]).find(hop1), W = f.who, seen = new Set(), ten = [];
  const goi = (i, truoc) => {
    const p = W[i], lan = seen.has(i); if (lan) { const kia = [...seen].some((j) => j !== i && xungHo(W[j].tuoi, W[j].nu) === xungHo(p.tuoi, p.nu)); return kia || p.tuoi >= 55 || p.tuoi < 13 ? trong(p) : p.tuoi < 18 ? p.goi : xungHo(p.tuoi, p.nu); }
    const kia = [...seen].find((j) => W[j]), dau = !seen.size; seen.add(i); ten.push(p.goi); if (p.biet) return trong(p);
    let q = ''; if (!dau) { q = i ? p.qh : NGUOC[W[1]?.qh] ?? W[1]?.qh; if (p.qh?.endsWith('1') && kia === 1) q = p.qh.slice(0, -1); if (q === 'ae') q = p.tuoi >= W[kia].tuoi ? 'anh' : 'em'; }
    if (TU[q] && !/(?:^|\s)(?:là|nhà|của|tên|mộ|bia)$/.test(truoc)) return `${TU[q][+p.nu]} là ${trong(p)}`.replace(/^(ông|bà) mình là \1 /, '$1 mình là ');
    return `${xungHo(p.tuoi, p.nu)} ${dau && p.nghe && p.tuoi >= 18 && p.tuoi < 65 && !/(?:là|nhà|của|tên)$/.test(truoc) ? p.nghe + ' ' : ''}${p.goi}`; };
  let s = raw.replace(/\s*\{P\}/g, f.P ? ' ' + f.P : ''), out = ''; for (let m; (m = s.match(/\{(\w+)\}/)); ) { const t = s.slice(0, m.index); out += t; out += /^\d$/.test(m[1]) ? goi(+m[1], out.trimEnd()) : (f[m[1]] ?? m[0]); s = s.slice(m.index + m[0].length); if (f[m[1]] === undefined && !/^\d$/.test(m[1])) break; } out += s;
  let ly = ''; if (!b.bare && !/(?:^|\s)(?:vì|nhờ)\s/i.test(out)) { // một câu một lý do; chữ đầu của lý do (vì, nhờ, giữa, sau...) đã có trong câu thì thôi, khỏi nghe hai lần
    const daCo = new Set(amTiet(out)); const mo = /^(?:nhà )?\{0\}/.test(raw), noi = /\{n\}|\{Q\}/.test(raw), hop = (c) => c === 'p' || (c === 'n' ? mo : noi || b.cast.length === 0); const co = new Set(amTiet(out).filter((x) => !STOP.has(x))), L = (f.why ?? []).flatMap((k) => (J.vi[k] && (J.vi[k].sim || (J.ly[goc] ?? []).includes(k)) && hop(J.vi[k].c) ? J.vi[k].v : [])).filter((v) => !daCo.has(amTiet(v)[0]) && hop1(v) && !amTiet(v).some((x) => !STOP.has(x) && co.has(x))); if (L.length) ly = L[f.pick % L.length]; }
  const dau = [/^nhưng /.test(raw) ? '' : f.when, ly && /[,;:]|\s(?:mà|rồi|thì|lúc|khi|trước|sau|để)\s/.test(out) ? ly : ''].filter(Boolean); if (ly && dau.at(-1) !== ly) out += ' ' + ly; // một vế: lý do đứng cuối
  return { cau:cap([...dau, out].join(', ')) + '.', raw, ten, ly, b }; };
/** Vế sau đứng một mình. vai: người đang được theo là {vai}; goi(i) trả chữ gọi người i (đã kèm "vợ là" nếu cần). at, t: giây bây giờ và giây xảy ra, chỉ dùng cho mốc */
export const MOC = { dao:'Dạo này', khong:'' };
export const keNgan = (J, id, f, vai, goi, khi) => { const b = (J.ngan[J.same[id] ?? id] ?? []).find((x) => !x.if || Object.entries(x.if).every(([k, v]) => (v === true ? f[k] === true : v.over !== undefined ? f[k].length > v.over : v.includes(f[k])))), L = b?.v[vai] ?? (vai === '-' ? b?.v['-'] : undefined); if (!L) return null;
  const raw = L[f.pick % L.length], moc = b.moc in MOC ? MOC[b.moc] : khi(b.moc), s = raw.replace(/\{(\w+)\}/g, (m, k, at) => (/\d/.test(k) ? goi(+k, b.ten === true || / là $/.test(raw.slice(0, at))) : f[k] ?? m)); return { raw, moc:b.moc, cau:cap(`${moc} ${s}`.trim()) + '.' }; };
