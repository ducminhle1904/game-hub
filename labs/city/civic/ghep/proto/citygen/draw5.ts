// Một thành phố ở năm chặng, nhìn từ trên: node draw5.ts <thư mục> <số hạt...>
import fs from 'node:fs';
import { history } from './history.ts';
import { generate } from './gen.ts';
import { svg } from './svg.ts';
import type { CityMap, Phase } from './types.ts';
export const STAGES: [name: string, people: number, phase: Phase][] = [['1-thuoc-dia-600', 600, 0], ['2-hoi-nuoc-1000', 1000, 1], ['3-dien-1500', 1500, 2], ['4-hien-dai-2000', 2000, 3], ['5-tuong-lai-2500', 2500, 4]];
export const stage = (seed: number, people: number, phase: Phase): CityMap => (phase ? history(seed, phase, people, 600) : generate('medieval', seed, people));
if (process.argv[1]?.endsWith('draw5.ts')) { const [dir, ...seeds] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true }); for (const s of (seeds.length ? seeds : ['8']).map(Number)) for (const [name, people, phase] of STAGES) { const m = stage(s, people, phase), T = m.buildings.filter((b) => !b.gone && b.sub === 'tower'); fs.writeFileSync(`${dir}/hat${s}-${name}.svg`, svg(m)); console.log(s, name, 'nhà', m.buildings.filter((b) => !b.gone).length, 'nhà cao', T.map((b) => b.floors).sort((a, b) => b - a).join(' '), 'biểu tượng', m.marks.filter((k) => k.built).map((k) => k.sub).join(' ')); } }
