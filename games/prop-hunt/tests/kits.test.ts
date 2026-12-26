// Bộ model của từng map: đủ mọi món ở mọi seed, đúng nguyên hình học của pack gốc, không thừa file.
import fs from 'node:fs';
import { NodeIO, type Document, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { describe, expect, it } from 'vitest';
import kits from '../client/src/render/kits.json' with { type: 'json' };
import { packOf } from '../shared/catalog.ts';
import { MAPS } from '../shared/maps/index.ts';
import { modelsOf } from '../tools/build-kits.ts';

const DIR = '../../packages/assets/public/models/', files = kits as Record<string, string[]>;
const bytes = (f: string) => fs.statSync(`${DIR}${f}.glb`).size, size = (...f: string[]) => f.reduce((n, x) => n + bytes(x), 0);

describe('bộ model', () => {
  it.each(MAPS.map((m) => [m.id, m] as const))('%s: đủ model ở mọi seed, kể cả món chưa bốc trúng', (id, map) => {
    const have = new Set([...files.apartment, ...files.common, ...files[id]]);
    // seed khác hẳn 400 seed lúc dựng, rải khắp khoảng server dùng
    const seeds = Array.from({ length: 60 }, (_, i) => 1 + ((i * 1_431_655_777 + 98_765) % 0x7ffffffe));
    expect([...modelsOf(map, seeds)].filter((m) => !have.has(m))).toEqual([]);
  }, 30_000);
  it('mỗi model ở đúng một bộ, file trên đĩa khớp danh sách', () => {
    const all = Object.values(files).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(files.apartment).toContain('gear/smokebomb');
    expect(fs.readdirSync(`${DIR}prop-hunt`).sort()).toEqual(Object.keys(files).map((k) => `${k}.glb`).sort());
  });
  it('hình học, vật liệu y hệt pack gốc', async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    const packs = new Map<string, Document>();
    const read = (d: Document, node: string) => d.getRoot().listNodes().find((n) => n.getName() === node)!.getMesh()!.listPrimitives();
    // bộ nén meshopt được xoay đỉnh đầu của tam giác, thứ tự vòng và thứ tự tam giác giữ nguyên
    const tris = (p: Primitive) => { const a = p.getIndices()!.getArray()!, out: string[] = []; for (let i = 0; i < a.length; i += 3) { const t = [a[i], a[i + 1], a[i + 2]], k = t.indexOf(Math.min(...t)); out.push([t[k], t[(k + 1) % 3], t[(k + 2) % 3]].join()); } return out.join(' '); };
    const view = (l: Primitive[]) => l.map((p) => ({
      mat: p.getMaterial()!.getName(), color: p.getMaterial()!.getBaseColorFactor(), img: Buffer.from(p.getMaterial()!.getBaseColorTexture()?.getImage() ?? []).toString('base64'),
      tris: tris(p), attrs: p.listSemantics().sort().map((s) => [s, p.getAttribute(s)!.getNormalized(), Buffer.from(p.getAttribute(s)!.getArray()!.slice().buffer).toString('base64')]),
    }));
    let bad = 0;
    for (const [kit, ids] of Object.entries(files)) {
      const d = await io.read(`${DIR}prop-hunt/${kit}.glb`);
      for (const id of ids) {
        const pack = packOf(id);
        if (!packs.has(pack)) packs.set(pack, await io.read(`${DIR}kaykit/${pack}.glb`));
        if (JSON.stringify(view(read(d, id.replace('/', '_')))) !== JSON.stringify(view(read(packs.get(pack)!, id.slice(pack.length + 1))))) bad++;
      }
    }
    expect(bad).toBe(0);
  }, 30_000);
  it('dung lượng: menu dưới 8 MB, vào trận đầu dưới 14 MB kể cả đủ mặt nhân vật', () => {
    const menu = size('prop-hunt/apartment', 'kaykit/char_knight', 'kaykit/char_skeleton_minion', 'kaykit/anim_hero', 'kaykit/anim_skeleton');
    const chars = size(...fs.readdirSync(`${DIR}kaykit`).filter((f) => /^(char|anim)_/.test(f)).map((f) => `kaykit/${f.slice(0, -4)}`));
    expect(menu).toBeLessThan(8e6);
    for (const m of MAPS) expect(chars + size('prop-hunt/apartment', 'prop-hunt/common') + (m.id === 'apartment' ? 0 : bytes(`prop-hunt/${m.id}`))).toBeLessThan(14e6);
  });
});
