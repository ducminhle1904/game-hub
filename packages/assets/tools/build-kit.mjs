// Gói model gọn của Hầm Ngục: trích đúng những model KayKit mà game dùng ra public/models/dungeon/kit.glb.
// Danh sách lấy từ tên model ghi trong code của game (dựng tầng và vẽ cảnh). Node tên "<pack>__<model>".
import fs from 'node:fs';
import path from 'node:path';
import { Document } from '@gltf-transform/core';
import { copyToDocument, dedup, meshopt, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { io, root } from './dungeon/pack.mjs';

const game = path.resolve(root, '../../games/dungeon');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const code = [path.join(game, 'shared/floors'), path.join(game, 'client/src/render')].flatMap(walk).filter((f) => f.endsWith('.ts'));
const ids = [...new Set(code.flatMap((f) => fs.readFileSync(f, 'utf8').match(/(?<=')(?:dun|hall|bone|furn|gear)\/\w+(?=')/g) ?? []))].sort();

const doc = new Document(), scene = doc.createScene('kit'), packs = new Map();
for (const id of ids) {
  const [pack, name] = id.split('/');
  if (!packs.has(pack)) packs.set(pack, await io.read(path.join(root, `public/models/kaykit/${pack}.glb`)));
  const src = packs.get(pack), node = src.getRoot().listScenes()[0].listChildren().find((n) => n.getName() === name);
  if (!node) throw new Error(`Không có model ${id}`);
  scene.addChild(copyToDocument(doc, src, [node]).get(node).setName(`${pack}__${name}`));
}
await MeshoptEncoder.ready;
await doc.transform(dedup({ propertyTypes: ['Accessor', 'Texture'] }), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizeNormal: 8, quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 8 }));
const out = path.join(process.env.OUT_DIR ?? path.join(root, 'public/models/dungeon'), 'kit.glb');
await io.write(out, doc);
console.log(`${ids.length} model, ${fs.statSync(out).size} byte`);
