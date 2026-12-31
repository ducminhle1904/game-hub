import { createJuice, RECOIL } from '@hub/core/juice.ts';
import { Flare } from '@hub/core/render/flare.ts';
import { Shaker } from '@hub/core/render/shake.ts';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MOMENTS } from '../client/src/feel.ts';

function setup(amount = 1, calm = false) {
  const shaker = new Shaker(), flare = new Flare(), camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 400);
  camera.position.set(0, 2, 4); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const juice = createJuice({ pipe: { shaker, flare }, camera, moments: MOMENTS, ear: () => ({ x: 0, z: 0 }), amount: () => amount, calm: () => calm });
  /** hình dời bao nhiêu (phần chiều cao màn hình) ở khung sắp vẽ */
  const moved = () => {
    const was = camera.projectionMatrix.clone();
    if (!shaker.push(camera)) return 0;
    const e = camera.projectionMatrix.elements, d = Math.hypot(((e[8] - was.elements[8]) * camera.aspect) / 2, (e[9] - was.elements[9]) / 2);
    shaker.pop(camera);
    return d;
  };
  return { camera, shaker, flare, juice, moved };
}

describe('khoảnh khắc', () => {
  it('súng nảy mà tia ngắm và camera thật không đổi', () => {
    const { camera, shaker, juice } = setup(), dir = camera.getWorldDirection(new THREE.Vector3()), q = camera.quaternion.clone(), proj = camera.projectionMatrix.clone();
    juice.fire('shot', { at: { x: 0, y: 1, z: 0 }, dir: RECOIL });
    for (let i = 0; i < 6; i++) {
      expect(shaker.push(camera)).toBe(true);
      expect(camera.getWorldDirection(new THREE.Vector3()).equals(dir)).toBe(true);
      expect(camera.quaternion.equals(q)).toBe(true);
      shaker.pop(camera);
      expect(camera.projectionMatrix.equals(proj)).toBe(true);
      shaker.step(1 / 60);
    }
  });
  it('tắt rung thì camera im', () => {
    const { juice, moved, flare } = setup(0);
    juice.fire('boom', { at: { x: 1, z: 0 } });
    expect(moved()).toBe(0);
    expect(flare.lit).toBe(true);
  });
  it('giảm chuyển động thì rung còn 30% và không méo hình', () => {
    const full = setup(), calm = setup(1, true);
    for (const s of [full, calm]) s.juice.fire('strain');
    // chiều rung ngẫu nhiên, độ dài thì không
    expect(calm.moved() / full.moved()).toBeCloseTo(0.3, 5);
    calm.juice.fire('boom', { at: { x: 1, z: 0 } });
    expect(calm.flare.waving).toBe(false);
  });
});
