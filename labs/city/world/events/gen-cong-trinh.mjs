// Sinh cong-trinh.md từ cong-trinh.mjs. Chạy: node events/gen-cong-trinh.mjs
import { writeFileSync } from 'node:fs'; import { LANDMARKS } from './cong-trinh.mjs'; import { EVENTS, PROBLEMS, REMEDIES, LAWS, INVENTIONS } from './data-v2.mjs';
const N = Object.fromEntries([['e', EVENTS], ['p', PROBLEMS], ['r', REMEDIES], ['l', LAWS], ['i', INVENTIONS]].map(([k, a]) => [k, Object.fromEntries(a.map((x) => [x.id, x.ten ?? x.name]))])), LOAI = { e:'', p:'vấn đề: ', r:'cách chữa: ', l:'luật: ', i:'phát minh: ' }, PH = ['Thuộc địa', 'Hơi nước', 'Điện', 'Hiện đại', 'Tương lai'], low = (x) => x[0].toLowerCase() + x.slice(1), dot = (x) => /[.!?]$/.test(x) ? x : x + '.';
let o = `# 15 công trình biểu tượng: vì sao có, và chuyện gì xảy ra ở đó

Danh sách, dáng, cỡ: \`skyline/bieu-tuong.md\`. Dữ liệu: \`events/cong-trinh.mjs\`. Trong ngoặc vuông là tên loại trong danh mục. Bộ kiểm \`check-v2.mjs\` mục 7 xác nhận mắt trước **mở được** mắt sau bằng dữ liệu, và loại nào cũng chạy được ở chặng đó. Đây là đường **có thể** đi, không phải kịch bản: thành phố không đủ nguyên nhân thì công trình không mọc.
`;
PH.forEach((p, i) => { o += `\n## ${p}\n`; for (const L of LANDMARKS.filter((x) => x.P === i)) o += `\n**${L.ten}**\n- Vì sao xây: ${L.chuoi.map(([c, t]) => { const [k, id] = c.split(':'); return `${t} [${LOAI[k]}${low(N[k][id])}]`; }).join(' → ')}.\n${L.doi.map(([id, t]) => `- ${dot(t)} [${low(N.e[id])}]`).join('\n')}\n`; });
writeFileSync(new URL('../cong-trinh.md', import.meta.url), o); console.log(o.split(/\s+/).length, 'chữ');
