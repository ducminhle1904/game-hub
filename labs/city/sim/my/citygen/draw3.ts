// Một thành phố ở ba mốc, nhìn từ trên: node draw3.ts <thư mục> <số hạt...>
import fs from 'node:fs';
import { generate } from './gen.ts';
import { history } from './history.ts';
import { svg } from './svg.ts';
const [dir, ...seeds] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
for (const s of (seeds.length ? seeds : ['8']).map(Number)) for (const [k, m] of [['1-trung-co-600', generate('medieval', s, 600)], ['2-hien-dai-1500', history(s, 3, 1500, 600)], ['3-tuong-lai-2500', history(s, 4, 2500, 600)]] as const) fs.writeFileSync(`${dir}/hat${s}-${k}.svg`, svg(m));
