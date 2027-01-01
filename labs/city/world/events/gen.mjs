// Sinh ../events.md và graph.html từ data.mjs. Chạy: node gen.mjs
import { E, T, BASE, ERAS, CLOSE } from './data.mjs'; import { world, edge } from './check.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const R = JSON.parse(readFileSync(new URL('./result.json', import.meta.url))), den = world('den'), by = Object.fromEntries(E.map(e => [e.id, e])), n = t => T[t][0];
const vn = x => String(x).replace('.', ','), CO = ['nhịp sống','nhỏ','lớn','cả thành phố'], first = new Set(R.first);
const succ = e => { const L = e.thoi ? world(e.thoi) : den; const o = L.filter(b => edge(e, b) === 2).sort((a,b) => b.co-a.co || b.nhip-a.nhip).map(b => b.ten); return o.length ? o.slice(0,4).join('; ') + (o.length > 4 ? ` và ${o.length-4} loại nữa` : '') : 'chỉ làm loại khác dễ xảy ra hơn'; };
const khi = e => [e.can.length && 'cần ' + e.can.map(n).join(' và '), e.mot.length && 'cần một trong: ' + e.mot.map(n).join(', '), e.de.length && 'dễ hơn khi ' + e.de.map(n).join(', ')].filter(Boolean).join('; ') || 'lúc nào cũng có thể';
const de = e => [e.ghi.map(n).join(', '), e.xoa.length && 'gỡ: ' + e.xoa.map(n).join(', ')].filter(Boolean).join('; ');
const groups = [...new Set(E.map(e => e.nhom))];
const row = r => `${r.ten} (${r.ram} mạnh, ${r.ray} nhẹ)`;
const LYDO = { 'uong-qua-chen':'Mồi của tai nạn, đánh nhau, cháy và cả lời tỏ tình', 'dam-xe':'Ví dụ 1 của người dùng; kéo ba đội khác nhau tới một chỗ', 'cap-cuu':'Ví dụ 1; nguồn lực có hạn, tới trễ thì kết quả khác. Kết quả "cứu không kịp" nằm trong loại này ở đợt đầu', 'don-hien-truong':'Ví dụ 1; khép hiện trường và sinh ra nhân chứng', 'gap-nguoi-la':'Ví dụ 2; cửa duy nhất mở ra mọi chuyện tình', 'phai-long':'Ví dụ 2', 'to-tinh':'Ví dụ 2', 'cau-hon':'Ví dụ 2; dễ nhìn từ mức phố', 'dam-cuoi':'Ví dụ 2; gom người lạ lại một chỗ nên sinh chuyện mới', 'co-thai':'Ví dụ 2', 'sinh-con':'Ví dụ 2; giữ dân số', 'buoc-lon':'Ví dụ 2: "nuôi nấng"; đây là lý do quay lại xem một đứa trẻ lớn lên', 'mat-tuoi-gia':'Khép vòng đời, nhường nhà và việc', 'dam-tang':'Khép cái chết; độ dài đoàn người nói lên một đời', 'mat-viec':'Mồi của uống rượu, giận dữ, mở tiệm', 'nhan-viec':'Gỡ thất nghiệp; đưa người vào nơi mới để gặp người mới', 'chay-nha':'Thấy được từ mọi mức zoom, có đồng hồ đếm ngược thật', 'chua-chay':'Khép đám cháy; cho thấy cứu hộ có hạn', 'quyen-gop':'Gỡ nợ và mất nhà; việc tốt nhìn thấy được', 'danh-nhau':'Nối giận dữ và rượu với cấp cứu; thay "Buôn lậu" máy chọn, điểm nối không đổi', 'den-doi-mau':'Chuyện kỳ ảo của Phố Đèn; tóm tâm trạng cả phố thành một màu để đọc từ trên cao', 'tiec-nha':'Trộn bạn bè, sinh ra rượu và niềm vui', 'lam-chung':'Khép bí mật mà hiện trường sinh ra', 'chung-tay':'Khép hư hại và mất nhà, tạo tình thân mới', 'mo-tiem':'Mở việc làm, đổi mặt phố lâu dài' };
let m = `# Danh mục sự kiện\n\nFile này do \`events/gen.mjs\` sinh ra từ \`events/data.mjs\`; sửa ở đó, đừng sửa ở đây. Mọi số đo lấy từ \`node events/check.mjs\` (khoảng 4 giây).

## Cách viết một loại sự kiện
Một loại không bao giờ gọi tên loại khác. Nó chỉ **đọc trạng thái** để biết có xảy ra được không, và **ghi trạng thái** khi xảy ra xong. "A gây ra B" là kết quả: A ghi đúng thứ B đang đọc.

\`\`\`ts
{ id: 'dam-xe', can: [], de: ['say', 'met', 'muabao', 'tac', 'gian'],      // de: mỗi điều đúng thì xác suất nhân lên
  ghi: ['thuong', 'hientruong', 'tac', 'hu'], xoa: [],                      // hậu quả, có thể chỉ xảy ra một phần
  vai: ['người lái', 'người bị đụng', 'người thấy'], nhip: 4 }              // số lần trung bình cho 1.000 dân mỗi năm
\`\`\`

- Hai kiểu nối. **Mạnh**: B cần đúng thứ A vừa ghi, không có thì B không thể xảy ra. **Nhẹ**: B vẫn tự xảy ra được, A chỉ làm nó dễ hơn. Màn "vì sao" hiện cả hai, nét liền và nét đứt.
- Dùng chung ${Object.keys(T).length} trạng thái, gắn với người, cặp, nhà, nơi chốn hoặc cả thành phố. Danh sách ở \`T\` trong \`data.mjs\`.
- Nhịp tính với **1 năm = 4 ngày, mỗi mùa một ngày** (lý do ở \`viewer.md\`). Nhịp là đích để chỉnh, không phải xác suất. Tai nạn, cháy, án mạng cố ý dày hơn đời thật vì người xem cần có chuyện.
- Mọi nhịp, điều kiện và mức che dưới đây là phán đoán thiết kế, chưa chạy trong mô phỏng của nhóm \`sim\`.

## Kết quả đo
| Đo | Kết quả |
|---|---|
| Tổng số loại gốc | ${E.length} (${den.length} loại có ở Phố Đèn, ${E.length-den.length} loại kỳ ảo của các thời khác) |
| Nối giữa các loại | ${R.size.manh} mạnh, ${R.size.yeu} nhẹ; trung bình một loại dẫn tới ${vn(((R.size.manh+R.size.yeu)/den.length).toFixed(1))} loại |
| Nối sang nhóm khác | ${(100*R.size.khacnhom).toFixed(0)}% số nối, tức chuyện tình hay dẫn sang tiền bạc, tội phạm, chứ không quẩn trong nhóm |
| Vòng lớn | ${R.core}/${den.length} loại vừa tới được mọi loại khác vừa có đường quay lại. ${den.length-R.core} loại nằm ngoài là thời tiết và đất rung: chỉ gây ra chứ không bị gây ra |
| Trạng thái mồ côi | Không có trạng thái nào ghi mà không ai đọc. Riêng ở Vòm, "nắng gắt" và "mưa bão" còn được đọc nhưng không ai ghi: vô hại, dọn khi làm thời đó |
| Dân số | Sinh ${vn(R.sinh.toFixed(1))}, mất ${vn(R.chet.toFixed(1))} mỗi 1.000 dân mỗi năm; tuổi thọ 75 cần 13,3 |

**Đồ thị này nói gì và không nói gì.** Nó chứng minh các loại nối được với nhau trên giấy. Nó không chứng minh chuyện hay, cũng không chứng minh chuyện sẽ xảy ra; việc đó phải đo trong bản thử của \`sim\`.

![Đồ thị gây ra](events/graph.png)

### Đầu mối: mở ra nhiều nhánh nhất
| Mở được nhiều loại nhất (nối mạnh) | Chạm tới nhiều loại nhất (cả hai kiểu) |
|---|---|
${R.hubStrong.slice(0,8).map((r,i) => `| ${row(r)} | ${row(R.hub[i])} |`).join('\n')}

Cột trái phần lớn là chuyện xấu. Vì vậy mỗi chuyện xấu phải có đường về: làm lành, quyên góp, chung tay, nhận nuôi. Thiếu chúng thì thành phố chỉ trôi về một phía.

### Ngõ cụt
- Không loại nào là ngõ cụt hoàn toàn. ${R.dead.length} loại không **mở** được loại nào, chỉ làm loại khác dễ hơn: ${R.dead.map(r => r.ten.toLowerCase()).join(', ')}. Chấp nhận được, vì chúng là đoạn kết hoặc bước ngoặt chung.
- Số nối ít không có nghĩa là kém quan trọng: "Hai người lạ bắt chuyện" chỉ mở ${R.rows.find(r=>r.id==='gap-nguoi-la').ram} loại nhưng là cửa duy nhất vào mọi chuyện tình.
- "Cả phố đổi màu đèn" hứng nhiều nguyên nhân nhất (${R.sink[0].vm} mạnh). Đúng ý đồ: nó tóm nhiều chuyện nhỏ thành một dấu hiệu nhìn từ xa. Phải giới hạn nhịp, không thì nó nuốt hết các nguyên nhân khác.

### Mở và đóng
Trạng thái không tự nguôi mà không ai gỡ thì dồn lại tới khi thành phố hỏng. Số lần ghi và gỡ mỗi 1.000 dân mỗi năm, nếu lần nào cũng ghi trọn:

| Trạng thái | Ghi | Gỡ | Nhận xét |
|---|---|---|---|
${R.flow.map(f => `| ${f.ten} | ${vn(f.ghi.toFixed(1))} | ${vn(f.xoa.toFixed(1))} | ${f.xoa >= f.ghi*.95 ? 'cân' : f.t === 'mocoi' ? 'Chỉ tính người mất có con nhỏ thì thấp hơn nhiều; vẫn cần luật "về ở với họ hàng"' : f.t==='nghien' ? 'Dồn chậm: thêm đường ra hoặc cho tự nhạt sau 5 năm' : 'gần cân'} |`).join('\n')}

### Nhịp xem
Ở x1, một phút trong thành phố dài một giây thật, nên một năm dài 96 phút.

| Cỡ | Mỗi năm, 1.000 dân | Ở x1, cách nhau | Ở x8, cách nhau |
|---|---|---|---|
${R.nhip.map(x => `| ${CO[x.co]} | ${vn(x.nam.toFixed(1))} | ${x.phut1 < 1 ? vn((x.phut1*60).toFixed(0))+' giây' : vn(x.phut1.toFixed(1))+' phút'} | ${vn(x.giay8.toFixed(x.giay8<10?1:0))} giây |`).join('\n')}

Ở x8 cứ ${vn(R.nhip[2].giay8.toFixed(0))} giây có một chuyện lớn, mà một cảnh cần ít nhất 12 giây để hiểu. Nghĩa là lúc nào cũng phải bỏ bớt: bộ chọn chuyện của \`sim\` là phần bắt buộc, không phải phần thêm.

## 25 loại cho đợt đầu
Cách chọn:
1. **Người chốt 18 loại**: hai ví dụ của người dùng (12 loại), hai mốc cuối đời, có việc và mất việc, đám cháy và chữa cháy.
2. **Máy chọn 7 loại còn lại** để tổng điểm nối cao nhất, với điều kiện: đủ ${groups.length} nhóm, ít nhất 12 loại nhìn thấy được từ mức thành phố, nhịp từ 0,5 lần mỗi năm trở lên, và **trạng thái nào đã mở thì trong bộ phải có loại đóng lại** (có cháy thì có chữa, có người mất thì có đám tang).
3. **Người đổi một loại** máy chọn: "Buôn lậu" thành "Đánh nhau", điểm không đổi.

| Đo | Bộ này | ${R.pick.mau} bộ ngẫu nhiên cùng điều kiện |
|---|---|---|
| Điểm nối | ${R.pick.diem.toFixed(0)} | giữa ${R.pick.ngaunhien.toFixed(0)}, cao nhất ${R.pick.max.toFixed(0)} |
| Kiểu chuỗi dài 5 bước, không lặp loại | ${R.chain[5].toLocaleString('vi')} | giữa ${R.chainRand.toLocaleString('vi')} |
| Nhìn thấy từ mức thành phố | ${R.seen}/25 | |
| Ngõ cụt | 0 | |

Đọc thẳng: 18 loại đã chốt chiếm gần hết chỗ nên bộ này chỉ hơn mức giữa khoảng ${(100*(R.pick.diem/R.pick.ngaunhien-1)).toFixed(0)}% về điểm nối. Để máy tự do hơn thì điểm lên ${R.free.diem.toFixed(0)}, nhưng phần nó chọn là: ${R.free.bo.slice(14).join(', ').toLowerCase()}. Bộ đó thiếu ${['Cháy nhà','Đánh nhau','Bị đuổi việc','Nhận việc mới','Chữa cháy'].filter(x => !R.free.bo.includes(x)).join(', ').toLowerCase()||'không gì'}. Tôi chọn bộ kể được chuyện.

| # | Loại | Nhóm | Vì sao có mặt |
|---|---|---|---|
${R.first.map((i,k) => `| ${k+1} | ${by[i].ten} | ${by[i].nhom} | ${LYDO[i]||'?'} |`).join('\n')}

Chưa có trong đợt đầu mà sẽ thấy thiếu: làm lành (giận chỉ tự nguôi), đổ bệnh (người chỉ mệt), án mạng và phiên xử (cần trọn bộ điều tra mới đáng làm). Đề xuất thêm theo đúng thứ tự này.

## Chuyện buồn và bạo lực: hiện tới đâu
Hub cho nhóm bạn và gia đình, nên lấy mốc PEGI 7: bạo lực chỉ ngụ ý, không chi tiết, không như thật ([nguồn](https://pegi.info/what-do-the-labels-mean)). Đây là mục tiêu tự đặt, chưa ai xếp hạng.

| Mức | Loại nào | Máy quay | Chữ |
|---|---|---|---|
| 0 | Phần lớn | Tự do | Bình thường |
| 1 | Buồn hoặc căng: chia tay, vỡ nợ, đám tang | Giữ khoảng cách, không áp sát mặt | Nói thẳng, không đùa |
| 2 | Đâm xe, cháy, đánh nhau, cứu không kịp | Không có máu, không có vết thương; người bị nạn nằm yên, có người che và có cáng. Máy quay tự động nhìn người tới giúp | "bị thương nặng", "đã qua đời" |
| 3 | Án mạng | **Không diễn lúc xảy ra**, kể cả khi người xem zoom vào: nhà kéo rèm. Chỉ thấy sau đó: tấm phủ, dây chắn, đèn. Máy quay tự động không tự tìm tới | Một câu, không tả cách thức |

- Không có trong danh mục, và đề nghị không thêm: tự tử, bạo hành trẻ em, xâm hại, tra tấn, chất cấm.
- Trẻ dưới 16 không là nạn nhân án mạng và không chết trong đợt đầu.
- Có công tắc "Bớt chuyện buồn": mức 2 và 3 chỉ còn trong bản tin bằng chữ, không có dấu trên bản đồ. Công tắc chỉ đổi cách hiện, **không đổi mô phỏng**, nên hai người khác cài đặt vẫn chung một lịch sử.
- Giọng kể không bao giờ đùa trên cái chết. Đùa về chuyện nhỏ thì được.

## Luật từng thời đổi đồ thị ra sao
Mỗi thời dùng chung danh mục nhưng sửa điều kiện và hậu quả của một số loại (\`ERAS\` trong \`data.mjs\`), cộng thêm loại kỳ ảo riêng. Đo phần nối nhân quả khác nhau giữa hai thời (0% nghĩa là chỉ thay áo):

| | ${Object.keys(ERAS).map(k => ERAS[k].ten).join(' | ')} |
|---|${Object.keys(ERAS).map(() => '---').join('|')}|
${Object.keys(ERAS).map(a => `| **${ERAS[a].ten}** | ${Object.keys(ERAS).map(b => a===b ? '' : (100*R.era[a][b]).toFixed(0)+'%').join(' | ')} |`).join('\n')}

Khói giống Phố Đèn nhất (${(100*R.era.den.khoi).toFixed(0)}% khác) dù đã sửa ${R.eraN.khoi.doi} loại, nên xếp cuối danh sách làm. Vòm khác cả bốn thời kia nhiều nhất.

## Toàn bộ danh mục
Cột "Mở ra" là các loại **chỉ có thể xảy ra** nhờ thứ loại này để lại, tính tự động ở Phố Đèn (loại kỳ ảo tính ở thời của nó). Dấu ● là loại có trong đợt đầu. Số trong ngoặc là lần mỗi năm cho 1.000 dân.
`;
for (const G of groups) { m += `\n### ${G}\n| Loại | Xảy ra khi | Để lại | Mở ra | Vai | Ở mức phố | Ở mức thành phố | Che |\n|---|---|---|---|---|---|---|---|\n`;
  for (const e of E.filter(x => x.nhom === G)) m += `| ${first.has(e.id)?'● ':''}**${e.ten}**${e.thoi ? ', '+ERAS[e.thoi].ten : ''} (${CO[e.co]}, ${vn(e.nhip)}) | ${khi(e)} | ${de(e)} | ${succ(e)} | ${e.vai} | ${e.pho} | ${e.xaxem} | ${e.muc} |\n`; }
writeFileSync(new URL('../events.md', import.meta.url), m);

// ── hình: bảng nhiệt nhóm x nhóm, và 25 loại đợt đầu ──
const M = groups.map(a => groups.map(b => { let c = 0; const A = den.filter(e => e.nhom === a), B = den.filter(e => e.nhom === b); for (const x of A) for (const y of B) if (edge(x, y)) c++; return c / (A.length * B.length); }));
const ramp = ['#f4f1ea','#cde2fb','#9ec5f4','#6da7ec','#3987e5','#256abf','#184f95'], col = v => ramp[Math.min(6, Math.ceil(v / .1))], cell = 50;
let heat = ''; M.forEach((r, i) => r.forEach((v, j) => { heat += `<rect x="${j*cell+1}" y="${i*cell+1}" width="${cell-2}" height="${cell-2}" rx="4" fill="${col(v)}"/><text x="${j*cell+cell/2}" y="${i*cell+cell/2+5}" text-anchor="middle" font-size="13" fill="${v>.3?'#fff':'#2b2b2b'}">${Math.round(v*100)}</text>`; }));
const P = { 'gap-nguoi-la':[0,0],'phai-long':[1,0],'to-tinh':[2,0],'cau-hon':[3,0],'dam-cuoi':[4,0],'co-thai':[3,1],'sinh-con':[4,1],'buoc-lon':[5,1],'tiec-nha':[5,2.2],'mat-tuoi-gia':[3,2],'dam-tang':[4,2],
  'mo-tiem':[0,1],'nhan-viec':[1,1],'mat-viec':[0,3],'uong-qua-chen':[0,4],'danh-nhau':[1,3],'dam-xe':[1,5],'cap-cuu':[2,4],'don-hien-truong':[2.2,5],'lam-chung':[3.3,5],'chay-nha':[2.2,6],'chua-chay':[4.4,6],'chung-tay':[4.4,4],'quyen-gop':[3.3,6.9],'den-doi-mau':[5,5] };
const X = 172, Y = 88, w = 142, h = 44, px = id => P[id][0]*X + w/2 + 8, py = id => P[id][1]*Y + h/2 + 8; const hot = new Set(['uong-qua-chen>dam-xe','dam-xe>cap-cuu','dam-xe>don-hien-truong','don-hien-truong>lam-chung','gap-nguoi-la>phai-long','phai-long>to-tinh','to-tinh>cau-hon','cau-hon>dam-cuoi','to-tinh>co-thai','co-thai>sinh-con','sinh-con>buoc-lon']);
let es = '', hs = ''; for (const a of R.first) for (const b of R.first) { const x = den.find(e=>e.id===a), y = den.find(e=>e.id===b), W = edge(x, y), k = a+'>'+b; if (!W || (W === 1 && !hot.has(k)) || (b === 'den-doi-mau')) continue;
  const x1=px(a), y1=py(a), x2=px(b), y2=py(b), dx=x2-x1, dy=y2-y1; const clip = (cx,cy,ux,uy) => { const t = Math.min(ux ? (w/2+3)/Math.abs(ux) : 1e9, uy ? (h/2+3)/Math.abs(uy) : 1e9); return [cx+ux*t, cy+uy*t]; }; const [sx,sy] = clip(x1,y1,dx,dy), [tx,ty] = clip(x2,y2,-dx,-dy); const BEND = { 'chung-tay>phai-long':-120, 'den-doi-mau>phai-long':-175, 'dam-xe>chung-tay':-4, 'chay-nha>chua-chay':0, 'chua-chay>chung-tay':0, 'danh-nhau>chung-tay':14, 'tiec-nha>cap-cuu':-30 }; const bend = BEND[k] ?? (Math.abs(dx) > X*1.6 || Math.abs(dy) > Y*1.6 ? 26 : 0), L = Math.hypot(dx,dy), qx=(sx+tx)/2 - dy/L*bend, qy=(sy+ty)/2 + dx/L*bend;
  const s = `<path d="M${sx} ${sy}Q${qx} ${qy} ${tx} ${ty}" fill="none" stroke="${hot.has(k)?'#D1432B':'#b9b4aa'}" stroke-width="${hot.has(k)?2.5:1.5}" ${W===1?'stroke-dasharray="6 5"':''} marker-end="url(#${hot.has(k)?'r':'g'})"/>`; if (hot.has(k)) hs += s; else es += s; }
let ns = ''; for (const id of R.first) { const [x,y] = [px(id)-w/2, py(id)-h/2], user = ['uong-qua-chen','dam-xe','cap-cuu','don-hien-truong','gap-nguoi-la','phai-long','to-tinh','cau-hon','dam-cuoi','co-thai','sinh-con','buoc-lon'].includes(id); const words = by[id].ten.split(' '); let l1 = '', l2 = ''; for (const q of words) if ((l1+q).length < 17 && !l2) l1 += (l1?' ':'')+q; else l2 += (l2?' ':'')+q;
  ns += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${user?'#fff':'#f1ede4'}" stroke="${user?'#D1432B':'#d5cfc2'}" stroke-width="${user?1.5:1}"/><text x="${x+w/2}" y="${y+(l2?19:27)}" text-anchor="middle" font-size="13" fill="#222">${l1}</text>${l2?`<text x="${x+w/2}" y="${y+35}" text-anchor="middle" font-size="13" fill="#222">${l2}</text>`:''}`; }
const F = '__REPO__/packages/core/node_modules/@fontsource/be-vietnam-pro/files/', face = wt => ['vietnamese','latin'].map(s => `@font-face{font-family:BVP;font-weight:${wt};src:url(file://${F}be-vietnam-pro-${s}-${wt}-normal.woff2);${s==='vietnamese'?'unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB':''}}`).join('');
writeFileSync(new URL('./graph.html', import.meta.url), `<!doctype html><meta charset="utf-8"><style>${face(400)}${face(600)}body{margin:0;background:#fbf9f4;font-family:BVP,sans-serif;color:#222;width:1900px;padding:36px 40px;box-sizing:border-box;display:flex;gap:56px}h2{font-size:22px;margin:0 0 6px;font-weight:600}p{margin:0 0 20px;font-size:14.5px;line-height:1.5;color:#444;max-width:720px}svg{display:block;overflow:visible}svg text{font-family:BVP}</style>
<div><h2>Nhóm nào gây ra nhóm nào</h2><p>Hàng gây ra cột. Số là phần trăm cặp loại nối được với nhau, tính cả nối mạnh lẫn nhẹ, ở Phố Đèn. Ô càng đậm thì hai nhóm càng dính nhau.</p>
<svg width="760" height="730" viewBox="-110 -96 760 730">${groups.map((g,i)=>`<text x="-10" y="${i*cell+cell/2+5}" text-anchor="end" font-size="13.5" fill="#333">${g}</text><text transform="translate(${i*cell+cell/2+4} -10) rotate(-42)" font-size="13.5" fill="#333">${g}</text>`).join('')}${heat}</svg></div>
<div><h2>25 loại đợt đầu</h2><p>Viền đỏ là hai ví dụ của người dùng. Nét liền: chỉ xảy ra được nhờ chuyện trước. Nét đứt: chuyện trước làm nó dễ hơn (chỉ vẽ một nét, còn ${R.chain[2]-R.strong-1} nét nữa). "Cả phố đổi màu đèn" hứng từ gần hết các loại nên không vẽ mũi tên vào.</p>
<svg width="1030" height="670" viewBox="0 0 1030 670"><defs>${[['r','#D1432B'],['g','#b9b4aa']].map(([i,c])=>`<marker id="${i}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="${i==='r'?6:7}" markerHeight="${i==='r'?6:7}" orient="auto"><path d="M0 0L8 4L0 8z" fill="${c}"/></marker>`).join('')}</defs>${es}${hs}${ns}</svg></div>`);
