import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Plant } from '../client/src/render/plant.ts';

/** thú giả: cỡ `scale`, khớp bàn chân cách đất `sole` lúc đứng; thân cao 1 m, bốn chân hai khúc 0,6 m (dài hơn tầm hông 1,2 lần, cọp thật 1,1 tới 1,4), khớp gốc cách tâm 1 m ra trước hay sau */
function beast(scale = 1, sole = 0) {
  const root = new THREE.Group(), model = new THREE.Group(), legs: THREE.Object3D[][] = [];
  root.add(model); root.scale.setScalar(scale);
  for (const [names, x, z] of [[['armL', 'foreL', 'handL'], 0.3, 1], [['armR', 'foreR', 'handR'], -0.3, 1], [['thighL', 'shinL', 'footL'], 0.3, -1], [['thighR', 'shinR', 'footR'], -0.3, -1]] as const) {
    const [a, b, c] = names.map((n) => { const o = new THREE.Object3D(); o.name = n; return o; });
    a.position.set(x, 1 + sole, z); b.position.set(0, -0.5, 0.33); c.position.set(0, -0.5, -0.33);
    a.add(b.add(c)); model.add(a); legs.push([a, b, c]);
  }
  const at = (i: number) => { root.updateMatrixWorld(true); return legs[i][2].getWorldPosition(new THREE.Vector3()); };
  return { root, legs, at, plant: new Plant(model) };
}
const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z), DT = 1 / 60;

describe('ghim bàn chân', () => {
  it('thân vừa đi vừa xoay mà clip đứng im: cả bốn bàn chân vẫn đứng nguyên chỗ trên đất, không lún, không nhấc', () => {
    const t = beast();
    t.plant.update(DT, true, t.root);
    const from = [0, 1, 2, 3].map(t.at);
    for (let i = 1; i <= 6; i++) {
      t.root.position.z = i * 0.02; t.root.rotation.y = i * 0.015;
      t.plant.restore(); t.plant.update(DT, true, t.root);
      for (let k = 0; k < 4; k++) { expect(flat(t.at(k), from[k]), `chân ${k} khung ${i}`).toBeLessThan(0.003); expect(Math.abs(t.at(k).y - from[k].y)).toBeLessThan(0.003); }
    }
  });
  it('con nhỏ bằng nửa: bàn chân cao hơn đất vài cm lúc đứng vẫn tính là chạm đất, không lê theo thân', () => {
    const t = beast(0.5, 0.15);
    t.plant.update(DT, true, t.root);
    const from = [0, 1, 2, 3].map(t.at);
    for (let i = 1; i <= 6; i++) {
      t.root.position.z = i * 0.01;
      t.plant.restore(); t.plant.update(DT, true, t.root);
      for (let k = 0; k < 4; k++) expect(flat(t.at(k), from[k]), `chân ${k} khung ${i}`).toBeLessThan(0.002);
    }
  });
  it('chân nhấc khỏi đất, hay thôi đi, thì trả dần về đúng dáng clip; `restore` trả đúng từng góc', () => {
    for (const lift of [0.3, 0]) {
      const t = beast(), clip = t.legs.flat().map((b) => b.quaternion.clone());
      t.plant.update(DT, true, t.root);
      t.root.position.z = 0.15; t.plant.restore(); t.plant.update(DT, true, t.root);
      expect(flat(t.at(0), new THREE.Vector3(0.3, 0, 1.15))).toBeGreaterThan(0.1);
      t.root.children[0].position.y = lift;
      for (let i = 0; i < 40; i++) { t.plant.restore(); t.plant.update(DT, lift > 0, t.root); }
      expect(flat(t.at(0), new THREE.Vector3(0.3, 0, 1.15))).toBeLessThan(0.01);
      t.plant.restore();
      t.legs.flat().forEach((b, i) => expect(b.quaternion.angleTo(clip[i])).toBeLessThan(0.01));
    }
  });
  it('cua gắt tới hết tầm chân thì nhấc lên bước lại, chứ không lê trên đất; không bao giờ quá hai chân rời đất', () => {
    const t = beast(), low = t.at(0).y;
    t.plant.update(DT, true, t.root);
    let was = [0, 1, 2, 3].map(t.at), steps = 0, slid = 0, swept = 0;
    for (let i = 1; i <= 120; i++) {
      t.root.rotation.y = i * 1.5 * DT; t.plant.restore(); t.plant.update(DT, true, t.root);
      const now = [0, 1, 2, 3].map(t.at), up = now.map((p) => p.y > low + 0.02);
      expect(up.filter(Boolean).length).toBeLessThanOrEqual(2);
      now.forEach((p, k) => { if (was[k].y > low + 0.02) return; if (up[k]) steps++; else { slid += flat(p, was[k]); swept += Math.hypot(0.3, 1) * 1.5 * DT; } });
      was = now;
    }
    expect(steps).toBeGreaterThan(8);
    expect(slid / swept).toBeLessThan(0.12);
  });
  it('xoay tại chỗ ở 1,75 rad/giây (cọp quay người để cúi đầu): chân nào cũng tới lượt bước, không chân nào bị kéo lê', () => {
    for (const fps of [30, 60, 144]) for (const side of [1, -1]) {
      const t = beast(), low = t.at(0).y, slid = [0, 0, 0, 0], steps = [0, 0, 0, 0];
      t.plant.update(1 / fps, true, t.root);
      let was = [0, 1, 2, 3].map(t.at);
      for (let i = 1; i <= fps * 2; i++) {
        t.root.rotation.y = side * i * 1.75 / fps; t.plant.restore(); t.plant.update(1 / fps, true, t.root);
        const now = [0, 1, 2, 3].map(t.at);
        now.forEach((p, k) => { const up = p.y > low + 0.02, before = was[k].y > low + 0.02; if (up && !before) steps[k]++; if (!up && !before) slid[k] += flat(p, was[k]); });
        was = now;
      }
      // thân quét mỗi chân 3,65 m trong hai giây
      expect(Math.max(...slid), `${fps} khung/giây, lê từng chân ${slid.map((s) => s.toFixed(2))}`).toBeLessThan(0.15);
      expect(Math.max(...steps) - Math.min(...steps), `số bước ${steps}`).toBeLessThanOrEqual(2);
    }
  });
  it('bị dời đi xa trong một khung thì chân không bị kéo theo chỗ cũ quá tầm với', () => {
    const t = beast();
    t.plant.update(DT, true, t.root);
    t.root.position.x = 6; t.plant.restore(); t.plant.update(DT, true, t.root);
    expect(flat(t.at(0), new THREE.Vector3(6.3, 0, 1))).toBeLessThan(0.51);
  });
});
