// Chia model map dùng tới thành các bộ nhỏ, để mỗi map chỉ tải phần của nó: packages/assets/public/models/prop-hunt/*.glb + client/src/render/kits.json.
// Dùng: npx tsx tools/build-kits.ts   (chạy lại khi đổi map hay đổi model trong packages/assets/public/models/kaykit)
// - `apartment`: mọi thứ map Căn hộ cần cộng lựu khói. Menu luôn dựng Căn hộ nên map khác khỏi chứa lại.
// - `common`: món từ hai map khác trở lên cùng dùng. Còn lại nằm ở bộ riêng của map. Không món nào nằm ở hai bộ.
// Hình học giữ nguyên từng số, chỉ nén meshopt không mất dữ liệu. Tên node = tên model với "/" đổi thành "_" (GLTFLoader xoá dấu "/").
import fs from 'node:fs';
import { Document, NodeIO, type Accessor, type Material } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { CATALOG, packOf } from '../shared/catalog.ts';
import { MapKit } from '../shared/mapkit.ts';
import { MAPS, type MapEntry } from '../shared/maps/index.ts';

const SRC = '../../packages/assets/public/models/kaykit', OUT = '../../packages/assets/public/models/prop-hunt', LIST = 'client/src/render/kits.json';
const HOME = 'apartment', ALWAYS = ['gear/smokebomb'];

/** Mọi model map có thể dùng: món đã đặt ở các seed, cộng mọi món nằm trong danh sách bốc ngẫu nhiên dù chưa bốc trúng. */
export function modelsOf(map: MapEntry, seeds: number[]): Set<string> {
  const ids = new Set<string>(), pick = MapKit.prototype.pick;
  MapKit.prototype.pick = function <T>(this: MapKit, l: readonly T[]): T { for (const v of l) if (typeof v === 'string' && Object.hasOwn(CATALOG, v)) ids.add(v); return pick.call(this, l) as T; };
  try {
    for (const seed of seeds) {
      const d = map.build(seed);
      for (const o of [...d.placed, ...d.interact, ...d.movers]) if (o.m) ids.add(o.m);
    }
  } finally { MapKit.prototype.pick = pick; }
  return ids;
}

function kits(): Record<string, string[]> {
  const seeds = Array.from({ length: 400 }, (_, i) => i + 1), users = new Map<string, string[]>(ALWAYS.map((id) => [id, [HOME]]));
  for (const m of MAPS) for (const id of modelsOf(m, seeds)) users.set(id, [...(users.get(id) ?? []), m.id]);
  const out = Object.fromEntries([HOME, 'common', ...MAPS.map((m) => m.id)].map((k) => [k, [] as string[]]));
  for (const [id, by] of users) out[by.includes(HOME) ? HOME : by.length > 1 ? 'common' : by[0]].push(id);
  for (const l of Object.values(out)) l.sort();
  return out;
}

if (process.argv[1]?.endsWith('build-kits.ts')) {
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const packs = new Map<string, Document>(), list = kits();
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  for (const [kit, ids] of Object.entries(list)) {
    const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene(kit), mats = new Map<string, Material>();
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    for (const id of ids) {
      const pack = packOf(id);
      if (!packs.has(pack)) packs.set(pack, await io.read(`${SRC}/${pack}.glb`));
      const mesh = doc.createMesh(id);
      for (const p of packs.get(pack)!.getRoot().listNodes().find((n) => n.getName() === id.slice(pack.length + 1))!.getMesh()!.listPrimitives()) {
        const m = p.getMaterial()!, key = `${pack}/${m.getName()}`;
        if (!mats.has(key)) {
          const t = m.getBaseColorTexture();
          mats.set(key, doc.createMaterial(m.getName()).setBaseColorFactor(m.getBaseColorFactor()).setRoughnessFactor(m.getRoughnessFactor()).setMetallicFactor(m.getMetallicFactor())
            .setBaseColorTexture(t && doc.createTexture(key).setImage(t.getImage()!).setMimeType(t.getMimeType())));
        }
        const copy = (a: Accessor) => doc.createAccessor().setType(a.getType()).setArray(a.getArray()!.slice()).setNormalized(a.getNormalized()).setBuffer(buffer);
        const q = doc.createPrimitive().setIndices(copy(p.getIndices()!)).setMaterial(mats.get(key)!);
        for (const s of p.listSemantics()) q.setAttribute(s, copy(p.getAttribute(s)!));
        mesh.addPrimitive(q);
      }
      scene.addChild(doc.createNode(id.replace('/', '_')).setMesh(mesh));
    }
    await io.write(`${OUT}/${kit}.glb`, doc);
    console.log(kit.padEnd(11), String(ids.length).padStart(4), 'model', (fs.statSync(`${OUT}/${kit}.glb`).size / 1e6).toFixed(2), 'MB');
  }
  fs.writeFileSync(LIST, `{\n${Object.entries(list).map(([k, l]) => `${JSON.stringify(k)}:${JSON.stringify(l)}`).join(',\n')}\n}\n`);
}
