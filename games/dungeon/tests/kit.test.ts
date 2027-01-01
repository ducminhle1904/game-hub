import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAPTER_IDS, lastFloor } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';

const glb = readFileSync(new URL('../../../packages/assets/public/models/dungeon/kit.glb', import.meta.url));
const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()) as { nodes: { name?: string }[] };
const have = new Set(json.nodes.map((n) => n.name?.replace('__', '/')));

describe('gói model gọn', () => {
  it('có mọi model mà mọi tầng của mọi chương dùng; 100 hạt, 1 tới 4 người', () => {
    const missing = new Set<string>();
    for (const ch of CHAPTER_IDS) for (let n = 1; n <= lastFloor(ch); n++) for (let seed = 1; seed <= 100; seed++) for (const size of [1, 2, 3, 4]) {
      const f = buildFloor(n, seed, size, ch);
      for (const p of [...f.floor, ...f.props]) if (!have.has(p.m)) missing.add(p.m);
    }
    expect([...missing]).toEqual([]);
  }, 20_000);
  it('có model mà món đồ tự vẽ cần', () => { expect(have.has('dun/wall_cracked')).toBe(true); });
});
