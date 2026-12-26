import { describe, expect, it } from 'vitest';
import { DAY_SEC, createClock, createFollower } from '../src/sim/clock.ts';
import { loadSave, newSave } from '../src/sim/economy.ts';
import { parseSettings } from '../server/protocol.ts';

describe('ngày (tuần trăng)', () => {
  it('đồng hồ cộng ngày khi qua nửa đêm', () => {
    const c = createClock(() => 0.5, { hour: 23.9, weather: 'clear', day: 3 });
    c.update(DAY_SEC / 100);
    expect(c.env.day).toBe(4);
    expect(c.env.hour).toBeLessThan(1);
  });
  it('máy khách theo ngày của server, kể cả khi hai bên lệch nhau qua nửa đêm', () => {
    const c = createFollower({ hour: 23.99, weather: 'clear', day: 2 });
    c.follow(23.99, 'clear', 2);
    c.update(0.01);
    expect(c.env.day).toBe(2);
    c.follow(0.01, 'clear', 3);
    c.update(0.01);
    expect(c.env.day + c.env.hour / 24).toBeCloseTo(3, 2);
  });
  it('save cũ không có day thì bắt đầu ở ngày 0, save mới đọc lại được', () => {
    for (const v of [1, 2, 3]) expect(loadSave(JSON.stringify({ v, hour: 20 })).day).toBe(0);
    expect(loadSave(JSON.stringify({ ...newSave(), day: 5 })).day).toBe(5);
    expect(loadSave(JSON.stringify({ day: -2.5 })).day).toBe(0);
  });
  it('phòng mới nhận day của chủ phòng', () => {
    expect(parseSettings({ hour: 20, day: 6 }).day).toBe(6);
    expect(parseSettings({}).day).toBe(0);
  });
});
