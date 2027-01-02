// Chơi một mình: nghỉ bao lâu thì lúc chơi tiếp luật vẫn phải nghe mình. Lane cắt người im quá 8 giây theo giờ thật, kể cả khi thế giới đang đứng.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LocalNet } from '../client/src/local.ts';
import type { ServerMsg } from '../shared/types.ts';

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('location', { search: '' }); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([4, 9, 30, 120])('nghỉ %i giây: thế giới đứng yên, chơi tiếp thì server vẫn gửi trận cho mình', (sec) => {
  const net = new LocalNet(), got: ServerMsg[] = [], FRAME = 1 / 60;
  const run = (s: number) => { for (let i = 0; i < s / FRAME; i++) { vi.advanceTimersByTime(FRAME * 1000); net.tick(FRAME); } };
  net.onMsg = (m) => got.push(m); net.open();
  net.send({ t: 'hello', name: 'An', skin: 0, token: net.token }); net.send({ t: 'create', settings: { chapter: 1 } }); net.send({ t: 'cls', c: 'warrior' }); net.send({ t: 'start' });
  run(1.3);
  expect(got.some((m) => m.t === 's')).toBe(true);
  const at = net.time; net.paused = true; run(sec); expect(net.time).toBe(at);
  net.paused = false; got.length = 0; run(1);
  expect(got.filter((m) => m.t === 's').length).toBeGreaterThan(5);
});
