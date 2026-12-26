// Mô phỏng máy: GPU, CPU, màn hình theo nhịp quét, hệ điều hành khoá nhịp. Kiểm quyết định hạ hay giữ hình.
import { describe, expect, it } from 'vitest';
import { Governor } from '../src/render/governor.ts';

type Q = 'low' | 'medium' | 'high';
const COST: Record<Q, number> = { low: 0.35, medium: 0.65, high: 1 }, LEVELS: Q[] = ['low', 'medium', 'high'], MIN = 0.6;
interface Machine {
  hz?: number; /** hệ điều hành chỉ cho vẽ mỗi `cap` ms */ cap?: (t: number) => number;
  /** GPU ở mức cao, đủ độ phân giải: phần theo điểm ảnh và phần cố định (ms) */ gpu: (t: number) => number; fixed?: number;
  cpu?: number; /** trình duyệt chờ GPU xong mới sang khung mới */ strict?: boolean;
}
function run(m: Machine, seconds: number, o: { level?: Q; auto?: boolean } = {}) {
  let level = o.level ?? 'high', t = 0, gpuFree = 0, ask = 0;
  const g = new Governor<Q>({ minScale: MIN, hold: 0, levels: LEVELS, level }), tick = 1000 / (m.hz ?? 60);
  const log: { t: number; ms: number; scale: number; level: Q }[] = [];
  while (t < seconds * 1000) {
    const cpu = (m.cpu ?? 3) * COST[level], every = Math.max(tick, m.cap?.(t) ?? 0);
    gpuFree = Math.max(gpuFree, t + cpu) + ((m.gpu(t) * g.scale ** 2) + (m.fixed ?? 1)) * COST[level];
    // hàng đợi giữ được một khung, trừ khi strict
    const ready = Math.max(t + cpu, m.strict ? gpuFree : gpuFree - every), next = Math.max(Math.round(t / every) + 1, Math.ceil(ready / every - 1e-6)) * every;
    const ms = next - t; t = next;
    g.frame(ms, cpu);
    if (o.auto && (ask += ms) > 2000) { ask = 0; const q = g.suggest(); if (q) g.setLevel((level = q)); }
    log.push({ t: t / 1000, ms, scale: g.scale, level });
  }
  const from = (s: number, to = Infinity) => log.filter((f) => f.t >= s && f.t < to), mean = (l: typeof log) => l.reduce((a, f) => a + f.ms, 0) / l.length;
  return { g, log, end: log.at(-1)!, from, fps: (s: number, to?: number) => 1000 / mean(from(s, to)) };
}
const auto = { auto: true }, always = (v: number) => () => v;

describe('máy khoẻ', () => {
  it.each([60, 120])('%i Hz: không đụng tới hình', (hz) => {
    const r = run({ hz, gpu: always(5) }, 120, auto);
    expect(r.log.every((f) => f.scale === 1 && f.level === 'high')).toBe(true);
  });
  it('màn 50 Hz không bị coi là chậm', () => {
    const r = run({ hz: 50, gpu: always(6) }, 120, auto);
    expect(r.from(10).every((f) => f.scale === 1 && f.level === 'high')).toBe(true);
  });
  it('bắt đầu ở Vừa mà dư sức thì lên Cao', () => { expect(run({ gpu: always(5) }, 60, { auto: true, level: 'medium' }).end.level).toBe('high'); });
});

describe('khoá 30 khung/giây', () => {
  const cap = always(1000 / 30);
  it('thử nhanh rồi trả lại hình, giữ nguyên mức', () => {
    const r = run({ cap, gpu: always(8) }, 180, auto);
    expect(r.from(5).every((f) => f.scale === 1)).toBe(true);
    expect(r.log.every((f) => f.level === 'high')).toBe(true);
    expect(r.log.filter((f) => f.scale < 1).reduce((s, f) => s + f.ms, 0)).toBeLessThan(2000);
    expect(r.g.base).toBeCloseTo(33.3, 0); expect(r.g.capped).toBe(true);
  });
  it('sau đó nặng quá 33 ms thì vẫn hạ, nhẹ lại thì hình trở lại', () => {
    const r = run({ cap, gpu: (t) => (t < 30e3 ? 8 : t < 90e3 ? 60 : 8) }, 200);
    expect(r.from(28, 30).every((f) => f.scale === 1)).toBe(true);
    expect(r.from(60, 90).every((f) => f.scale < 0.8)).toBe(true);
    expect(r.fps(60, 90)).toBeGreaterThan(28);
    expect(r.end.scale).toBe(1);
  });
  it('bật giữa chừng rồi tắt: về lại chuẩn 60', () => {
    const r = run({ cap: (t) => (t > 30e3 && t < 90e3 ? 1000 / 30 : 0), gpu: (t) => (t < 120e3 ? 8 : 26) }, 180, auto);
    expect(r.from(40, 120).every((f) => f.scale === 1 && f.level === 'high')).toBe(true);
    expect(r.from(150).every((f) => f.scale < 1)).toBe(true); // hết bị khoá thì quá tải phải hạ như thường
    expect(r.fps(150)).toBeGreaterThan(50);
  });
});

describe('quá tải thật', () => {
  it.each([false, true])('GPU nhẹ (22 ms): hạ độ phân giải là đủ (chờ GPU: %s)', (strict) => {
    const r = run({ gpu: always(21), strict }, 120, auto);
    expect(r.end.level).toBe('high'); expect(r.end.scale).toBeLessThan(1);
    expect(r.fps(60)).toBeGreaterThan(45);
  });
  it.each([[70, 'medium'], [100, 'low'], [200, 'low']] as const)('GPU nặng (%i ms): hạ cả mức', (ms, level) => {
    const r = run({ gpu: always(ms) }, 120, auto);
    expect(LEVELS.indexOf(r.end.level)).toBeLessThanOrEqual(LEVELS.indexOf(level));
    expect(r.end.scale).toBeLessThan(1);
    expect(r.fps(60)).toBeGreaterThan(ms > 150 ? 30 : 45);
  });
  it('người chơi tự chọn mức: chỉ hạ độ phân giải, giữ ở thấp nhất', () => {
    const r = run({ gpu: always(100) }, 120);
    expect(r.end.level).toBe('high'); expect(r.from(60).filter((f) => f.scale > MIN).length / r.from(60).length).toBeLessThan(0.1);
  });
  it('nghẽn CPU: trả lại độ phân giải, hạ mức', () => {
    const r = run({ gpu: always(6), cpu: 24 }, 120, auto);
    expect(r.end.level).not.toBe('high'); expect(r.end.scale).toBe(1); expect(r.fps(60)).toBeGreaterThan(50);
  });
  it('nóng máy dần từ 10 lên 45 ms: hạ dần, không nhầm là bị khoá nhịp', () => {
    const r = run({ gpu: (t) => 10 + Math.min(35, (t / 180e3) * 35) }, 300, auto);
    expect(r.g.capped).toBe(false); expect(r.end.scale < 1 || r.end.level !== 'high').toBe(true);
    expect(r.fps(240)).toBeGreaterThan(50);
  });
  it('khung rất dài xen khung ngắn (đo thật khi GPU ngập) vẫn là quá tải, không phải khựng lẻ', () => {
    const g = new Governor<Q>({ minScale: MIN, hold: 0, levels: LEVELS, level: 'high' }), beat = [100, 67, 17, 100, 67, 50, 17, 67, 67, 67];
    let next: Q | null = null, t = 0;
    for (let i = 0; !next && t < 40e3; i++) { t += beat[i % 10]; g.frame(beat[i % 10], 3); if (i % 30 === 29) next = g.suggest(); }
    expect(next).toBe('medium');
  });
  it('khựng một nhịp khi nạp cảnh không làm hạ hình', () => {
    const g = new Governor<Q>({ minScale: MIN, hold: 0, levels: LEVELS, level: 'high' });
    for (let i = 0; i < 3000; i++) { g.frame(i % 300 === 299 ? 400 : 1000 / 60, 3); expect(g.scale).toBe(1); }
  });
});
