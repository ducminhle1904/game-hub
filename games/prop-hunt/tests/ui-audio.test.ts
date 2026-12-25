// Mọi SoundKey trong hợp đồng phải có trong manifest, tệp tồn tại và không câm.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const sfx = join(root, '../../packages/assets/public/sfx');
const src = readFileSync(join(root, 'client/src/contracts.ts'), 'utf8');
const keys = [...src.split('export type SoundKey =')[1].split(';')[0].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const manifest: Record<string, string[]> = JSON.parse(readFileSync(join(sfx, 'manifest.json'), 'utf8'));
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

describe('âm thanh', () => {
  it('manifest đủ khoá, mỗi khoá 1-5 biến thể, tệp tồn tại', () => {
    expect(keys.length).toBeGreaterThan(80);
    for (const k of keys) {
      expect(manifest[k]?.length, k).toBeGreaterThanOrEqual(1);
      expect(manifest[k].length, k).toBeLessThanOrEqual(5);
      for (const f of manifest[k]) expect(existsSync(join(sfx, f)), f).toBe(true);
    }
  });
  it.skipIf(!hasFfmpeg)('không tệp nào câm hoặc vỡ tiếng', () => {
    for (const f of Object.values(manifest).flat()) {
      const out = spawnSync('ffmpeg', ['-hide_banner', '-i', join(sfx, f), '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
      const max = Number(/max_volume: (-?[\d.]+) dB/.exec(out)?.[1]);
      expect(max, f).toBeGreaterThan(-20);
      expect(max, f).toBeLessThanOrEqual(0);
    }
  }, 120_000);
});
