// Net chỉ nối khi vào phòng và lùi dần khi rớt; Predictor gộp input; Remotes đi đều khi tư thế tới thưa.
import { afterEach, expect, test, vi } from 'vitest';
import { Net } from '../src/net/client.ts';
import { Predictor, Remotes } from '../src/net/predict.ts';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test('chỉ mở socket khi open, nối lại lùi dần vào đúng phòng, close là thôi', () => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  const made: Fake[] = [];
  class Fake { static OPEN = 1; readyState = 1; onclose: ((e: { code: number }) => void) | null = null; url: string; constructor(url: string) { this.url = url; made.push(this); } send() {} close() {} }
  vi.stubGlobal('WebSocket', Fake); vi.stubGlobal('window', globalThis); vi.stubGlobal('location', { protocol: 'https:', host: 'x.dev' });
  vi.stubGlobal('document', { hidden: false, addEventListener() {} }); vi.stubGlobal('addEventListener', () => {});
  const net = new Net('g');
  expect(made).toHaveLength(0);
  net.open(null);
  expect(made[0].url).toBe('wss://x.dev/ws/g?new=1');
  net.follow('ABCD');
  for (const wait of [300, 600, 1200, 2400, 4800, 8000, 8000]) {
    const n = made.length;
    made[n - 1].onclose!({ code: 1006 });
    vi.advanceTimersByTime(wait - 1); expect(made).toHaveLength(n);
    vi.advanceTimersByTime(1); expect(made).toHaveLength(n + 1);
  }
  expect(made.at(-1)!.url).toBe('wss://x.dev/ws/g?room=ABCD');
  made.at(-1)!.onclose!({ code: 1006 });
  net.close();
  vi.advanceTimersByTime(60_000);
  expect(made).toHaveLength(8);
});

test('input gộp đủ batch mới gửi, take lấy phần dở', () => {
  const p = new Predictor({ step: () => null, dt: 0.01, snap: 1, start: { x: 0, y: 0, z: 0, yaw: 0 }, batch: 3 });
  const sent: number[][] = [];
  p.frame(0.0401, null, null, (q) => ({ q }), (l) => sent.push(l.map((i) => i.q)), () => {});
  expect(sent).toEqual([[1, 2, 3]]);
  expect(p.take().map((i) => i.q)).toEqual([4]);
  expect(p.take()).toEqual([]);
});

test('hold: bỏ snapshot lặp tư thế cũ để nội suy đi đều', () => {
  const r = new Remotes({ interp: 0, snap: 9, hold: 0.15 }), s = (x: number) => [{ id: 1, x, y: 0, z: 0, yaw: 0 }];
  r.push(0, s(0)); r.push(0.05, s(0)); r.push(0.1, s(1));
  expect(r.at(1, 0.05)!.x).toBeCloseTo(0.5);
});
