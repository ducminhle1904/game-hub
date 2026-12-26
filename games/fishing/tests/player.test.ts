import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { Player, walkY } from '../src/rig/player.ts';
import { OBSTACLES, onDeck, setIsle } from '../src/sim/island.ts';

const DTS = [1 / 144, 1 / 60, 1 / 20], STILL = { x: 0, y: 0 }, AHEAD = { x: 0, y: 1 };
/** đứng yên ở (x, z), mặt quay theo yaw */
function at(x: number, z: number, yaw = 0) {
  const p = new Player(new THREE.PerspectiveCamera());
  p.place(x, walkY(x, z), z); p.yaw = yaw;
  return p;
}
/** chạy tới trước trong sec giây, bấm nhảy mỗi khi chạm đất nếu hop */
function run(p: Player, dt: number, sec: number, hop: boolean, each?: () => void) {
  for (let t = 0; t < sec; t += dt) { if (hop) p.jump(); p.update(dt, AHEAD, true, false); each?.(); }
}
afterEach(() => setIsle('bay'));

describe('nhảy', () => {
  it.each(DTS)('cao 0,7 m trong 0,6 giây, đáp đúng mặt sàn, dt %f', (dt) => {
    const p = at(0, -20), y0 = p.pos.y;
    let top = 0, t = 0;
    expect(p.jump()).toBe(true);
    while (p.air && t < 2) { p.update(dt, STILL, false, false); t += dt; top = Math.max(top, p.pos.y - y0); }
    expect(Math.abs(top - 0.7)).toBeLessThan(0.01);
    expect(Math.abs(t - 0.6)).toBeLessThanOrEqual(dt + 1e-6);
    expect(p.pos.y).toBe(y0);
  });
  it('trên không không nhảy thêm được, chạm đất rồi thì được', () => {
    const p = at(0, -20);
    p.jump();
    let top = 0;
    for (let i = 0; i < 60 && p.air; i++) { expect(p.jump()).toBe(false); p.update(1 / 60, STILL, false, false); top = Math.max(top, p.pos.y); }
    expect([p.air, top < 1.71, p.jump()]).toEqual([false, true, true]);
  });
  it('ngồi thuyền hay dời chỗ thì bỏ cú nhảy dở', () => {
    for (const move of [(p: Player) => p.seat(3.9, 1.5, -20), (p: Player) => p.place(0, 1, -26.4)]) {
      const p = at(0, -20);
      p.jump(); p.update(1 / 60, STILL, false, false); move(p);
      const y = p.pos.y;
      expect([p.air, p.pos.y]).toEqual([false, y]);
      expect(p.jump()).toBe(true);
    }
  });
  it.each(DTS)('đang chạy lên dốc vẫn nhảy được, dt %f', (dt) => {
    const p = at(-6, 3, Math.atan2(5, -6)); // lên đồi hải đăng
    run(p, dt, 0.4, false);
    const lag = walkY(p.pos.x, p.pos.z) - p.pos.y;
    p.jump(); p.update(dt, AHEAD, true, false);
    expect(lag).toBeGreaterThan(0.03);
    expect(p.air).toBe(true);
  });
  it.each(DTS)('từ bãi cát: đi thì bị cầu chặn, nhảy thì lên được, hình không giật, dt %f', (dt) => {
    const walk = at(-1.9, -9.5, -Math.PI / 2), hop = at(-1.9, -9.5, -Math.PI / 2);
    run(walk, dt, 0.8, false);
    expect(onDeck(walk.pos.x, walk.pos.z)).toBe(false);
    let y = hop.pos.y, jerk = 0;
    hop.jump();
    for (let t = 0; t < 1; t += dt) { hop.update(dt, hop.pos.x < 0 ? AHEAD : STILL, false, false); jerk = Math.max(jerk, Math.abs(hop.pos.y - y) / dt); y = hop.pos.y; }
    expect(onDeck(hop.pos.x, hop.pos.z)).toBe(true);
    expect(hop.pos.y).toBeCloseTo(1, 2);
    expect(jerk).toBeLessThan(10); // m/s
  });
  it.each(DTS)('nhảy ở đầu cầu không rơi xuống nước sâu, dt %f', (dt) => {
    for (const yaw of [0, 0.8, -0.8, Math.PI / 2, -Math.PI / 2]) {
      const p = at(0, -26.4, yaw);
      run(p, dt, 3, true, () => expect(onDeck(p.pos.x, p.pos.z)).toBe(true));
    }
  });
  it.each(DTS)('trên không vẫn bị vật cản chặn, dt %f', (dt) => {
    OBSTACLES.push({ x: 0, z: -20, r: 0.4 });
    const p = at(0, -17);
    let near = 9;
    run(p, dt, 2, true, () => { near = Math.min(near, Math.hypot(p.pos.x, p.pos.z + 20)); });
    expect(near).toBeGreaterThan(0.699);
    expect(near).toBeLessThan(0.8);
  });
});
