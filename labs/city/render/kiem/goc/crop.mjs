import { createRequire } from 'node:module';
const sharp = createRequire('__REPO__/packages/assets/package.json')('sharp');
const [a, out, x, y, w, h, k] = process.argv.slice(2); await sharp(a).extract({ left: +x, top: +y, width: +w, height: +h }).resize(Math.round(w * k), null, { kernel: 'nearest' }).png().toFile(out);
