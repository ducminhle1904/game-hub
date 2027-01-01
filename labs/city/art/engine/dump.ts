// Ghi lưới của nhiều nhà ra JSON cho Blender chụp: node dump.ts <vào.json: [{name, spec, lod}]> <ra.json>
import fs from 'node:fs'; import { house } from './house.ts';
const jobs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); fs.writeFileSync(process.argv[3], JSON.stringify(jobs.map((j: { name: string; spec: never; lod: number }) => { const g = house(j.spec).lods[j.lod], r = (a: number[]) => a.map((x) => Math.round(x * 1e4) / 1e4); return { name: j.name, p: r(g.p), c: r(g.c), i: g.idx, k: g.tag }; })));
