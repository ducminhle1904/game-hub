import { createRequire } from 'node:module'; import path from 'node:path'; const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp'); const [out, ...fs] = process.argv.slice(2);
for (const f of fs) await sharp(f).flatten({ background: '#fff' }).trim({ threshold: 12 }).png().toFile(path.join(out, path.basename(f)));
