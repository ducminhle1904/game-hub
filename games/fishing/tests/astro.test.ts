import { describe, expect, it } from 'vitest';
import { MOON_DAYS, NOON, POLE, airMass, moonDir, moonLit, moonPhase, sunDir, type Dir } from '../src/sim/astro.ts';

const el = (d: Dir) => (Math.asin(d.y) * 180) / Math.PI;
/** phương vị theo cầu: 0 = thẳng trước (-Z), âm = trái (tây) */
const az = (d: Dir) => (Math.atan2(d.x, -d.z) * 180) / Math.PI;
const cross = (a: number, b: number) => { const up = sunDir(b).y > 0; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (sunDir(m).y > 0 === up) b = m; else a = m; } return a; };

describe('thiên văn (nam bán cầu)', () => {
  it('mọc khoảng 5,4h bên phải cầu, lặn khoảng 19,4h bên trái trên biển', () => {
    const rise = cross(0, 12), set = cross(12, 24);
    expect(rise).toBeCloseTo(5.4, 1);
    expect(set).toBeCloseTo(19.4, 1);
    expect(az(sunDir(rise))).toBeGreaterThan(120);
    expect(az(sunDir(set))).toBeCloseTo(-89.5, 0);
  });
  it('giữa trưa thật lúc 12,4h, cao 60 độ, ở phía trước cầu', () => {
    const d = sunDir(NOON);
    expect(el(d)).toBeCloseTo(60, 1);
    expect(az(d)).toBeCloseTo(22, 1);
    for (const dh of [-0.5, 0.5]) expect(sunDir(NOON + dh).y).toBeLessThan(d.y);
  });
  it('thiên cực nam ở sau lưng cầu, cao 45 độ', () => {
    const south = { x: -POLE.x, y: -POLE.y, z: -POLE.z };
    expect(el(south)).toBeCloseTo(45, 6);
    expect(Math.abs(az(south))).toBeGreaterThan(150);
  });
  it('đêm đầu trăng gần tròn, trăng tròn đối diện mặt trời, 22h nằm phía trước cầu', () => {
    expect(moonLit(moonPhase(0, 17))).toBeGreaterThan(0.95);
    expect(moonLit(moonPhase(0, 22))).toBeCloseTo(1, 6);
    const s = sunDir(22), m = moonDir(0, 22);
    expect(s.x * m.x + s.y * m.y + s.z * m.z).toBeCloseTo(-1, 6);
    expect(el(m)).toBeGreaterThan(18);
    expect(az(m)).toBeGreaterThan(45);
    expect(az(m)).toBeLessThan(70);
    expect(Math.abs(az(moonDir(1, 2)))).toBeLessThan(30);
  });
  it('nửa chu kỳ sau thì không trăng, chu kỳ 8 ngày, pha liên tục qua nửa đêm', () => {
    expect(moonLit(moonPhase(MOON_DAYS / 2, 22))).toBeCloseTo(0, 6);
    expect(moonPhase(MOON_DAYS, 22)).toBeCloseTo(moonPhase(0, 22), 6);
    expect(moonPhase(1, 0)).toBeCloseTo(moonPhase(0, 24), 9);
  });
  it('khối khí tăng khi mặt trời thấp', () => {
    expect(airMass(90)).toBeCloseTo(1, 2);
    expect(airMass(30)).toBeCloseTo(2, 1);
    expect(airMass(0)).toBeGreaterThan(35);
  });
});
