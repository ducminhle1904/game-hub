// Đối chiếu 115 loại của world với luật đã có trong sim/proto, rồi xếp loại phải thêm. Chạy: node map.mjs
// co = đã có; mot = có một phần (thiếu sự kiện hay thiếu người trong đó); thieu = chưa có. Cột 3: loại của sim.
import { E, T } from '../events/data.mjs'; import { world, edge } from '../events/check.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const M = Object.fromEntries(`gap-nguoi-la co met|uong-qua-chen co drink|cai-vat co quarrel|lam-khuya thieu -|tam-su thieu -|tre-di-lac mot left|nhat-duoc-vi thieu -|quan-dong thieu -|mua-lon mot storm
ket-than co friend|phai-long mot refuse|to-tinh co date|bi-tu-choi co refuse|noi-ghen mot exposed|nguoi-thu-ba co affair|cau-hon thieu -|dam-cuoi co wed|huy-hon thieu -|chia-tay co split|ly-hon co divorce|lam-lanh mot makeup
co-thai co preg|sinh-con co born|sinh-doc-duong thieu -|buoc-lon mot school,grown|ra-rieng co moved|tron-hoc thieu -|bo-nha-di thieu -|nhan-nuoi co adopt|cham-nguoi-gia thieu -|tranh-thua-ke mot heir|doan-tu mot back|truyen-nghe thieu -
vay-no thieu -|tra-no thieu -|doi-no thieu -|vo-no co broke,evict|phat-len thieu -|mo-tiem co open|dong-cua-tiem co close|gia-tang mot slump|co-bac thieu -|cho-muon co aid
nhan-viec co hire|mat-viec co fired,laid|thang-chuc thieu -|tai-nan-lao-dong co maimed|dinh-cong co strike|thanh-tho-gioi thieu -|nghi-ra-thu-moi thieu -|ban-hang-hong thieu -|thieu-nguoi-lam mot nounit
moc-tui co theft|trom-nha mot theft|danh-nhau co brawl|tong-tien thieu -|an-mang co murder|phong-hoa thieu -|bat-giu co jailed|bat-nham co wrong|xet-xu thieu -|man-han co freed|lam-chung mot jailed|buon-lau thieu -
om co ill|khoi-benh mot heal|o-dich co outbreak|cap-cuu co admit|cuu-kip mot heal|cuu-khong-kip co die|mat-vi-benh co die|mat-tuoi-gia co die|dam-tang mot die|sa-vao-nghien co hooked|bo-duoc-ruou co sober|guc-vi-met mot low
dam-xe co crash|don-hien-truong co clean|chay-nha co fire|chua-chay co out|chay-lan co spread|sap-nha thieu -|nga-song thieu -|mat-nguon thieu -
ngap thieu -|nang-han thieu -|bao-lon co storm|rung-dat thieu -|chung-tay mot rebuilt
bau-cu co mayor|ra-luat mot shut|bieu-tinh thieu -|be-boi thieu -|cat-cuu-ho thieu -|tang-thue thieu -|xay-lon mot unit|quyen-gop thieu -|tin-don mot hear
le-mua co feast|hoi-cho thieu -|tiec-nha thieu -|thi-tai thieu -|dung-bia thieu -
den-doi-mau thieu -|doan-phim-lan thieu -|pha-loi-the thieu -|rong-tro-minh thieu -|dem-nguoi-khuat thieu -|no-truyen-doi thieu -|van-dong-ho thieu -|suong-nuot-pho thieu -|hut-khi thieu -|ban-ky-uc thieu -|ban-luu-thuc thieu -|may-xin-ten thieu -`.split(/[|\n]/).map((x) => { const [id, s, k] = x.split(' '); return [id, { s, k }]; }));
for (const e of E) if (!M[e.id]) throw new Error('thiếu ' + e.id); if (Object.keys(M).length !== E.length) throw new Error('thừa mã');
const GOOD = new Set('vui tainghe nentieng quen than yeu doi hon cuoi on du doanket moi le con'.split(' ')), BAD = new Set('say met buon gian thuong om mat nghien thatnghiep taitieng tienan mocoi ghen thu ran xa no matnha hu vang thieunguoi chay hientruong tac so batman dich khan canquy ban matnguon'.split(' '));
const tone = (e) => { let n = 0; for (const t of e.ghi) n += GOOD.has(t) ? 1 : BAD.has(t) ? -1 : 0; for (const t of e.xoa) n += BAD.has(t) ? 1 : GOOD.has(t) ? -0.5 : 0; return n > 0 ? 1 : n < 0 ? -1 : 0; };
const den = world('den'), D = Object.fromEntries(den.map((e) => [e.id, e])), n = (s) => den.filter((e) => M[e.id].s === s).length;
console.log(`Phố Đèn ${den.length} loại: đã có ${n('co')}, có một phần ${n('mot')}, chưa có ${n('thieu')}. Toàn bộ ${E.length}: chưa có ${E.filter((e) => M[e.id].s === 'thieu').length}`);
const cov = (t) => { const L = den.filter((e) => tone(e) === t), c = L.filter((e) => M[e.id].s === 'co').length; return `${c}/${L.length} (${((100 * c) / L.length).toFixed(0)}%)`; }; console.log(`độ phủ theo sắc: vui ${cov(1)}, trung tính ${cov(0)}, buồn ${cov(-1)}`);
// tham lam: mỗi bước thêm loại nối được nhiều nhất với những gì đã có. Nối mạnh 2 điểm, nhẹ 1; gỡ buồn thành vui (đường về) cộng gấp đôi. Chỉ xét loại vui hay gỡ được chuyện xấu.
const have = new Set(den.filter((e) => M[e.id].s === 'co').map((e) => e.id)), cand = den.filter((e) => M[e.id].s !== 'co' && tone(e) >= 0), link = (a, b) => { const w = edge(a, b); return w ? w * (tone(a) < 0 && tone(b) > 0 ? 2 : 1) : 0; };
// sim đã giữ sẵn trạng thái này chưa (giá phải trả): số trạng thái mới phải thêm
const SIM = new Set('say met buon vui gian thuong om mat nghien thatnghiep tainghe mocoi thai quen than yeu doi cuoi ghen thu ran xa no du matnha gia con hu dong thieunguoi chay hientruong tac batman dich muabao le ban on tienan'.split(' ')), cost = (e) => new Set([...e.can, ...e.mot, ...e.ghi, ...e.xoa].filter((t) => !SIM.has(t))).size;
const back = () => { let s = 0; for (const a of have) for (const b of have) if (tone(D[a]) < 0 && tone(D[b]) > 0 && edge(D[a], D[b]) === 2) s++; return s; }, dead = () => [...have].filter((a) => tone(D[a]) < 0 && ![...have].some((b) => tone(D[b]) > 0 && edge(D[a], D[b]) === 2)).length;
console.log(`đường mạnh từ chuyện buồn sang chuyện vui trong số đã có: ${back()}; chuyện buồn không có đường mạnh nào về: ${dead()}`);
const rows = []; const left = new Set(cand.map((e) => e.id)); while (left.size) { let b = null, s = -1; for (const id of left) { const e = D[id]; let x = 0; for (const h of have) x += link(e, D[h]) + link(D[h], e); x /= 1 + 0.25 * cost(e); if (x > s) { s = x; b = id; } } left.delete(b); have.add(b); const e = D[b]; rows.push({ id: b, ten: e.ten, s: M[b].s, diem: Math.round(s), moi: cost(e), sac: tone(e), ve: back(), ket: dead() }); }
console.log('hạng | loại | sim | điểm nối | trạng thái mới | đường về cộng dồn | buồn chưa có đường về'); rows.forEach((r, i) => console.log(`${i + 1} | ${r.ten} (${r.id}) | ${r.s} | ${r.diem} | ${r.moi} | ${r.ve} | ${r.ket}`));
writeFileSync(new URL('./map.json', import.meta.url), JSON.stringify({ M, rows, tone: Object.fromEntries(E.map((e) => [e.id, tone(e)])) }, null, 1));
