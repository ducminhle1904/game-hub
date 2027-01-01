import { createHash } from 'node:crypto'; import { readdirSync, readFileSync } from 'node:fs';
for (const H of process.argv.slice(2)) { const h = createHash('sha256'); for (const d of ['core', 'era', 'citygen']) for (const f of readdirSync(`${H}/${d}`).filter((x) => x.endsWith('.ts')).sort()) h.update(f).update(readFileSync(`${H}/${d}/${f}`)); console.log(h.digest('hex').slice(0, 12), H); }
