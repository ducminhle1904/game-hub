import { expect, test } from 'vitest';
import { CATALOG, canBeProp } from '../shared/catalog.ts';
import { viName } from '../shared/labels.ts';
test('mọi món giả dạng được đều có tên tiếng Việt', () => {
  expect(Object.keys(CATALOG).filter((id) => canBeProp(id) && !viName(id.split('/')[1]))).toEqual([]);
});
