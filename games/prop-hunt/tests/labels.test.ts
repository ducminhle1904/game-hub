import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WEAPONS } from '../shared/config.ts';
import { killName } from '../client/src/ui/text.ts';
import { describe, expect, it, test } from 'vitest';
import { CATALOG, canBeProp } from '../shared/catalog.ts';
import { viName } from '../shared/labels.ts';
test('mọi món giả dạng được đều có tên tiếng Việt', () => {
  expect(Object.keys(CATALOG).filter((id) => canBeProp(id) && !viName(id.split('/')[1]))).toEqual([]);
});

describe('dòng hạ gục', () => {
  // Đọc thẳng mã nguồn server: thêm cách hạ mới mà quên đặt tên thì test này đỏ
  const dir = join(import.meta.dirname, '../server'), src = readdirSync(dir).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
  const calls = [...src.matchAll(/(?:\.damage|\.die|[^.\w](?:splash))\((?!g: |p: )(.*)\)/g)].map((m) => m[1]);
  const literal = calls.flatMap((c) => [...c.matchAll(/'(\w+)'/g)].map((m) => m[1]).filter((k) => k !== 'orb' || !/q\.kind ===/.test(c)));
  const kinds = [...readFileSync(join(import.meta.dirname, '../shared/types.ts'), 'utf8').match(/e: 'proj';.*?kind: ([^;]+);/)![1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  it('mọi lời gọi gây sát thương đều truyền mã đã biết', () => {
    expect(calls.length).toBeGreaterThanOrEqual(10);
    for (const c of calls) expect(c, c).toMatch(/'\w+'|w\.id|q\.kind|\bhow\b/);
    expect([...new Set(literal)].sort()).toEqual(['barrel', 'hammer', 'mover', 'penalty', 'trap', 'zone']);
  });
  it('mọi mã đều ra tên tiếng Việt, mã lạ cũng không lọt ra màn hình', () => {
    for (const how of [...literal, ...WEAPONS.map((w) => w.id), ...kinds]) { expect(killName(how), how).not.toBe(how); expect(killName(how), how).not.toBe(killName('?')); }
    expect(killName('ma_moi')).toBe('Tai nạn');
  });
});
