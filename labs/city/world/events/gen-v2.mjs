// Sinh ../events-v2.md từ dữ liệu và result-v2.json. Chạy sau check-v2.mjs: node gen-v2.mjs
import { EVENTS, PROBLEMS, REMEDIES, LAWS, INVENTIONS, REGIMES, REGIME_TEXT, KITS, NEW, OUT, PIECES } from './data-v2.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const R = JSON.parse(readFileSync(new URL('./result-v2.json', import.meta.url), 'utf8')), LV = { person:'Người', kin:'Họ hàng', school:'Trường học', market:'Chợ, siêu thị', work:'Chỗ làm', ward:'Khu phố', city:'Thành phố' }, MD = { joy:'vui', warm:'ấm', plain:'thường', tense:'căng', sad:'buồn' }, PH = ['Thuộc địa', 'Hơi nước', 'Điện, đường ray', 'Hiện đại', 'Tương lai'], F = { power:'sức máy', move:'đi lại', craft:'tay nghề', food:'ăn uống', health:'chữa bệnh', home:'nhà cửa', word:'tin tức', rule:'cách trị' }, G = { renter:'người thuê nhà', owner:'người có nhà', landlord:'chủ cho thuê', worker:'thợ', boss:'chủ', official:'người ăn lương thành phố', jobless:'người thất nghiệp', parent:'cha mẹ', young:'người trẻ', single:'người chưa có đôi', elder:'người già', pupil:'học trò', driver:'người đi xe', walker:'người đi bộ', devout:'người mộ đạo', drinker:'người hay uống', newcomer:'người mới tới', poor:'nhà nghèo', rich:'nhà giàu', learned:'người có học', all:'mọi người' };
const nm = Object.fromEntries([...INVENTIONS, ...LAWS, ...REGIMES].map((x) => [x.id, x.name])), pr = Object.fromEntries(PROBLEMS.map((p) => [p.id, p.name.toLowerCase()])), pc = (x) => `${Math.round(100 * x)}%`, low = (s) => s.charAt(0).toLowerCase() + s.slice(1), khi = (e) => (e.khi ? ` *(${e.khi.map((k) => (k[0] === '!' ? 'chưa có ' + low(nm[k.slice(1)]) : 'có ' + low(nm[k]))).join(', ')})*` : ''), gs = (a) => a.map((g) => G[g]).join(', '), can = (e, k) => (e.khi ?? []).every((x) => (x[0] === '!' ? !KITS[k].start.includes(x.slice(1)) : KITS[k].span.includes(x))), ERA = ['medieval', 'modern', 'future'], own = (k) => EVENTS.filter((e) => can(e, k) && ERA.every((x) => x === k || !can(e, x))), I = INVENTIONS.filter((x) => x.from.length), c = R.count;
let o = `# Danh mục đợt 2: sự kiện, vấn đề, cách chữa, phát minh

Sinh từ \`events/data-v2.mjs\` (kiểu của \`civic/schema.ts\` bản 2, \`tsc\` không lỗi). Kiểm: \`node events/check-v2.mjs\`, mọi mục đạt. **Không dòng nào ghi "thời nào"**: mọi thứ mở ra hay tắt đi theo món đang có trong thành phố.

| Thứ | Có | Đề xin |
|---|---|---|
| Sự kiện | **${c.ev}** (${c.moi} mới) | 220 |
| Vui và ấm | **${pc(c.warm / c.ev)}** số loại, ${pc(Math.min(...ERA.map((k) => R.era[k].rate)))} số lần xảy ra | 45% |
| Chính trị, kinh tế | **${R.pol[0] + R.pol[1]}** (${R.pol[2]} mới), ${R.pol[3]} loại vui ấm | 35 |
| Vui và đời thường riêng: thuộc địa, hiện đại, tương lai | **${ERA.map((k) => R.era[k].day).join(', ')}** | 15 mỗi thời |
| Vấn đề | **${c.prob}** | 20 |
| Cách chữa | **${c.rem}**, cộng ${c.law} luật và ${REGIMES.length} kiểu cai trị | 60 |
| Phát minh | **${c.inv}**, cộng ${c.zero} món có sẵn: ${PH.map((p, i) => `${low(p)} ${R.stage[i]}`).join(', ')} | 45, và 15 ở quãng giữa |

## Đồ thị sự kiện
| | Thuộc địa | Quãng giữa | Hiện đại | Tương lai |
|---|---|---|---|---|
${[['Loại chạy được', (k) => R.graph[k].N], ['Nối mạnh, nối nhẹ', (k) => `${R.graph[k].strong}, ${R.graph[k].light}`], ['Nằm trong vòng nhân quả lớn', (k) => `${R.graph[k].core}/${R.graph[k].N}`], ['Từ chuyện nhỏ của dân lên chính trị, kinh tế', (k) => `${R.graph[k].up.toFixed(1).replace('.', ',')} bước`], ['Dội ngược xuống dân', (k) => `${R.graph[k].down.toFixed(1).replace('.', ',')} bước`]].map(([n, f]) => `| ${n} | ${['medieval', 'middle', 'modern', 'future'].map(f).join(' | ')} |`).join('\n')}

- Không loại nào mồ côi, không loại nào đủ điều kiện mà không bao giờ xảy ra, không trạng thái nào ghi rồi bỏ đó.
- Ngoài vòng lớn chỉ có trời đất (mưa, bão, nắng, đất rung) và vài chuyện vui tắt sớm: đúng ý, vì trời không do người gây ra.
- Đầu mối nhiều nhánh nhất ở hiện đại: ${R.graph.modern.hub.slice(0, 6).map((h) => `${low(h[0])} (${h[1]})`).join(', ')}.
- Đây là đồ thị **khả năng**. Nhịp thật phải đo trong mô phỏng.

## Sự kiện theo cấp
Chữ nghiêng là điều kiện món. **Đậm** là loại mới. Đủ vai, trạng thái, nhịp, thấy gì ở phố và từ xa: xem dữ liệu.

`;
for (const l in LV) { const L = EVENTS.filter((e) => e.level === l), r = R.level[l]; o += `### ${LV[l]}: ${r[0]} loại, ${r[1]} vui ấm\n${Object.keys(MD).map((m) => { const X = L.filter((e) => e.mood === m); return X.length ? `- ${MD[m]}: ${X.map((e) => (NEW.has(e.id) ? `**${low(e.ten)}**` : low(e.ten)) + khi(e)).join('; ')}` : ''; }).filter(Boolean).join('\n')}\n\n`; }
o += `## Vấn đề và cách chữa
Cách nào cũng có tác dụng phụ đẩy ra vấn đề khác; người quyết không biết trước.

| Vấn đề | Cấp | Dân nói | Cách chữa |
|---|---|---|---|
${PROBLEMS.map((p) => `| **${p.name}** | ${p.levels.map((x) => low(LV[x])).join(', ')} | ${p.say.map((s) => s.line).join(' / ')} | ${[...REMEDIES, ...LAWS].filter((r) => r.for.includes(p.id)).map((r) => low(r.name) + (LAWS.includes(r) ? ' (luật)' : '')).join('; ')} |`).join('\n')}

Tác dụng phụ đổ vào đâu nhiều nhất: ${Object.entries(R.push).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${pr[k]} ${v}`).join(', ')}. **Còn lệch**: hai vấn đề đầu nhận gần một phần ba, vì đòn bẩy \`calm\`, \`living\`, \`tax\` là chỗ dễ viết nhất.

Mười cách chữa đáng xem khi hỏng:
${['bridge', 'rent-cap', 'nursery', 'last-call', 'more-watch', 'green-belt', 'price-cap', 'cheap-studios', 'raze-row', 'rotating-fund'].map((id) => { const r = REMEDIES.find((x) => x.id === id); return `- **${r.name}**: ${low(r.sideSay)}`; }).join('\n')}

## Phát minh: một mạng liền từ thuộc địa tới tương lai
\`a / b\` là có một trong hai cũng được. ${R.alts}/${I.length} món có từ hai đường ghép trở lên nên mỗi thành phố đi một lối. Sâu nhất ${R.depth} bậc. Không món nào nhảy cóc quá một chặng; lĩnh vực nào cũng có món ở cả năm chặng, vì nhãn thời kỳ tính theo đó.

- **Cổ chai**: thiếu ${R.neck.map(low).join(', ')} thì không có tương lai. Tôi để vậy: các món này đều vừa sức (6 tới 8 lần thử), và một thành phố kẹt ở đó là chuyện đáng xem. Nếu phép đo 8 của \`civic\` cho quá nhiều seed kẹt thì mở thêm đường ở đây.
- **Có sẵn từ đầu**: ${INVENTIONS.filter((x) => !x.from.length).map((x) => low(x.name)).join(', ')}.
- **Dồn hết phát minh tới hiện đại thì ra đúng thành phố hiện đại của \`sim\`**: ${R.fit.map(([k, n, w, g]) => `${{ living:'chi tiêu', blaze:'nguy cơ cháy', medicine:'tài chữa bệnh', fert:'ý muốn có con', health:'sức sống' }[k]} cần ${w.toFixed(2)}, được ${g.toFixed(2)}`).join('; ').replaceAll('.', ',')}.
- **"Ít trẻ sinh" không cần ai gán**: ý muốn có con giảm dần vì chính những món có ích (chủng ngừa, đèn điện, nhà máy, quỹ hưu, màn hình).

`;
for (const n of [0, 1, 2, 3, 4]) o += `### ${PH[n]}\n| Phát minh | Lĩnh vực | Ghép từ | Thấy trên phố | Mặt trái |\n|---|---|---|---|---|\n${I.filter((x) => x.phase === n).map((x) => `| **${x.name}**${OUT[x.id] ? `, thay dần ${OUT[x.id].map((y) => low(nm[y])).join(', ')}` : ''} | ${F[x.field]} | ${x.from.map((f) => (Array.isArray(f) ? f.map((y) => low(nm[y])).join(' / ') : low(nm[f]))).join(' + ')} | ${x.look[0].what} | ${x.sideSay} |`).join('\n')}\n\n`;
o += `## Luật: ban hành và bãi bỏ
Dấu ● là có sẵn khi bắt đầu ở thời đó. Nền ở nước Mỹ: xem [thoi-dau.md](thoi-dau.md) và [my-hoa.md](my-hoa.md).

| Luật | Nói gì | ● | Ai đòi | Ai chống | Bãi bỏ khi |
|---|---|---|---|---|---|
${LAWS.map((l) => `| **${l.name}** | ${l.text} | ${l.kits.map((k) => ({ medieval:'thuộc địa', modern:'hiện đại', future:'tương lai' }[k])).join(', ') || 'chưa nơi nào'} | ${gs(l.ask)} | ${gs(l.oppose)} | ${low(l.repeal)} |`).join('\n')}

**Luật bị bỏ thì thôi tác dụng, nhưng hậu quả còn lại.** Khu từng bị gạch đỏ vẫn cũ nát thêm mấy chục năm; câu kể thêm "hồi còn vạch đỏ". Ba luật có cờ riêng: *nô lệ* và *giao ước* chỉ có sẵn, không phe nào đề xuất được; *nô lệ*, *thuế của vua*, *vạch đỏ* bỏ rồi thì không quay lại.

| Kiểu cai trị | Cần ý tưởng | Ai ưa | Ai ghét | Mất khi |
|---|---|---|---|---|
${REGIMES.map((r) => { const t = REGIME_TEXT[r.id]; return `| **${r.name}** | ${r.from.map((x) => low(nm[x])).join(' + ') || 'có sẵn'} | ${gs(t.ask)} | ${gs(t.oppose)} | ${low(t.end)} |`; }).join('\n')}

## Loại riêng của từng thời
${ERA.map((k) => `- **${{ medieval:'Thuộc địa', modern:'Hiện đại', future:'Tương lai' }[k]}, ${own(k).length} loại**: ${own(k).map((e) => low(e.ten)).join('; ')}.`).join('\n')}
- **Quãng giữa, ${R.era.middle.own} loại không thời chọn được nào có**: ${EVENTS.filter((e) => can(e, 'middle') && ERA.every((x) => !can(e, x))).map((e) => low(e.ten)).join('; ')}.

## Cần \`civic\` trả lời
1. \`khi\` của sự kiện trỏ cả tới luật và kiểu cai trị (\`mayor\`, \`governor\`), không chỉ phát minh. Kiểu dữ liệu nhận, lõi có đọc không?
2. Món nào đã mang số riêng (xe hơi, xe cứu thương, điện thoại) thì tôi **không** nhân thêm \`ridev\`, \`rescuev\`, để khỏi tính hai lần. ${PIECES.length} món tôi cần bật nằm ở \`PIECES\`, số liệu do \`civic\` và \`sim\` điền.
3. Xin hai số đo: \`bill\` (viện phí trên thu nhập) và \`taxload\` (thuế nhà đất trên thu nhập). Hai vấn đề *sợ hoá đơn bệnh viện*, *thuế nhà đất nặng* đã viết sẵn ở \`VD_CHO\`, chờ số là nạp.
4. Cho người ở trọ (cấp hộ) chưa có trong \`OwnAct\`; tạm viết là chi tiêu giảm 12%.
`;
writeFileSync(new URL('../events-v2.md', import.meta.url), o); console.log(o.split(/\s+/).length, 'chữ');
