// Chạy nhiều ván song song, tối đa 4 tiến trình. node check/civ-batch.ts "1 600 60 modern learn" "1 600 60 modern off" ...
// Viết gọn: 1..10 là dãy seed, a,b là nhiều lựa chọn. Vd "1..10 600 60 modern learn,off,blind"
import { spawn } from 'node:child_process';
const jobs: string[][] = []; for (const a of process.argv.slice(2)) { let L: string[][] = [[]]; for (const p of a.split(' ')) { const m = /^(\d+)\.\.(\d+)$/.exec(p), o = m ? Array.from({ length: +m[2] - +m[1] + 1 }, (_, i) => String(+m[1] + i)) : p.split(','); L = L.flatMap((x) => o.map((q) => [...x, q])); } jobs.push(...L); }
let i = 0; const next = (): Promise<void> => { const j = jobs[i++]; return j ? new Promise<void>((ok) => { const c = spawn(process.execPath, [new URL('./civ-run.ts', import.meta.url).pathname, ...j], { stdio: ['ignore', 'inherit', 'inherit'] }); c.on('exit', () => ok()); }).then(next) : Promise.resolve(); };
await Promise.all([next(), next(), next(), next()]);
