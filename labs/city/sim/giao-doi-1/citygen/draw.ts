// Ra bản đồ SVG và JSON: node draw.ts <thư mục> <số hạt...>
import fs from 'node:fs';
import { generate } from './gen.ts';
import { svg } from './svg.ts';
const [dir, ...seeds] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
for (const era of ['medieval', 'modern', 'future'] as const) for (const s of (seeds.length ? seeds : ['1', '2', '3']).map(Number)) { const m = generate(era, s); fs.writeFileSync(`${dir}/${era}-${s}.svg`, svg(m)); if (s === 1) fs.writeFileSync(`${dir}/${era}-${s}-net.svg`, svg(m, { net: true, label: false })); fs.writeFileSync(`${dir}/${era}-${s}.json`, JSON.stringify(m)); console.log(`${era}-${s}.svg`); }
