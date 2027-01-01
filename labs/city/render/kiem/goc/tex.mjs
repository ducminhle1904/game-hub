import { createRequire } from 'node:module';
const req = createRequire('__REPO__/packages/assets/package.json');
const sharp = req('sharp');
const D = process.env.HOME + '/git/game-assets-raw/kaykit/Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/';
const t = ['barbarian', 'knight', 'mage', 'rogue'];
await sharp({ create: { width: 1640, height: 410, channels: 3, background: '#fff' } }).composite(await Promise.all(t.map(async (n, i) => ({ input: await sharp(D + n + '_texture.png').resize(400, 400).removeAlpha().toBuffer(), left: i * 410, top: 0 })))).png().toFile('/tmp/cityspike/tex.png');
