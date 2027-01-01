// Dựng bảng số từ kết quả của bench.sh: node bang.mjs <thư mục đo>
import fs from 'node:fs'; const D = process.argv[2], n1 = (v, d = 1) => v.toFixed(d).replace('.', ','), IDLE = { high: 4.0, medium: 2.5, low: 2.3 }, Z = ['z0', 'z0.33', 'z0.66', 'z1'], NAME = ['cả thành phố', 'khu phố', 'con phố', 'vỉa hè'];
console.log('| Người, xe | Mức | `--dpr` | Mốc lúc đo, ms | ' + NAME.join(' | ') + ' |\n|---|---|---|---|---|---|---|---|');
for (const n of [1000, 2500]) for (const [q, d] of [['high', 1], ['high', 2], ['medium', 1], ['low', 1]]) { const r = JSON.parse(fs.readFileSync(`${D}/${n}-${q}-d${d}/so.json`))[q], m = r['dungeon/3'];
  console.log(`| ${n === 1000 ? '1.000, 150' : '2.500, 400'} | \`${q}\` | ${d} | ${n1(m.ms)} | ${Z.map((z) => { const x = r[z]; return `${d === 1 ? `**${n1(x.ti * IDLE[q])}** · ` : ''}${n1(x.ti, 2)} lần · ${x.lenh} · ${Math.round(x.tamGiac / 1000)}` + (x.loi?.length ? ' LỖI' : ''); }).join(' | ')} |`); }
