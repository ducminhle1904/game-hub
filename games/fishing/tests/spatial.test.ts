import { test, expect } from 'vitest';
import { spatial } from '../src/audio/spatial.ts';

const ear = { x: 0, z: 0, yaw: 0 };

test('phải trái theo hướng nhìn, pan tối đa 0,75', () => {
  expect(spatial(ear, { x: 9, z: 0 }).pan).toBe(0.75);
  expect(spatial(ear, { x: -9, z: 0 }).pan).toBe(-0.75);
  expect(spatial(ear, { x: 0, z: -9 }).pan).toBeCloseTo(0);
  // quay trái 90° thì nhìn về -X: chỗ ở -Z nằm bên phải
  expect(spatial({ ...ear, yaw: Math.PI / 2 }, { x: 0, z: -9 }).pan).toBeCloseTo(0.75);
  expect(spatial(ear, { x: 0, z: 0 }).pan).toBe(0);
});

test('tới 9 m là gần, 40 m nhỏ còn một nửa và bớt cao', () => {
  const near = spatial(ear, { x: 0, z: -3 }), edge = spatial(ear, { x: 0, z: -9 }), far = spatial(ear, { x: 0, z: -40 });
  expect(near.gain).toBe(edge.gain);
  expect(far.gain / near.gain).toBeCloseTo(0.5);
  expect(near.cutoff).toBe(18000);
  expect(far.cutoff).toBeLessThan(4000);
});
