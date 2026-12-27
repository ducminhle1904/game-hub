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

test('mạng trễ 85 ms mỗi chiều: view đi đều, không giật mỗi lần có pong; time vẫn sát giờ server', () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date'] });
  const WAY = 85, AHEAD = 1000; let sock: Fake, seed = 1;
  const jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 15, server = () => performance.now() / 1000 + AHEAD;
  class Fake {
    static OPEN = 1; readyState = 1; onopen = () => {}; onmessage = (_: { data: string }) => {}; constructor() { sock = this; }
    send(s: string) { const { c } = JSON.parse(s) as { c: number }; setTimeout(() => this.reply({ t: 'pong', c }), WAY); }
    reply(m: object) { const data = JSON.stringify({ ...m, now: server() }); setTimeout(() => this.onmessage({ data }), WAY + jitter()); }
    close() {}
  }
  vi.stubGlobal('WebSocket', Fake); vi.stubGlobal('window', globalThis); vi.stubGlobal('location', { protocol: 'https:', host: 'x.dev' });
  vi.stubGlobal('document', { hidden: false, addEventListener() {} }); vi.stubGlobal('addEventListener', () => {});
  const net = new Net('g'); net.open(null); sock!.onopen();
  setInterval(() => sock.reply({ t: 's' }), 33);
  vi.advanceTimersByTime(3000);
  let view = net.view, worst = 0;
  for (let i = 0; i < 600; i++) { vi.advanceTimersByTime(16); const v = net.view; worst = Math.max(worst, Math.abs((v - view) * 1000 - 16)); view = v; expect(Math.abs(net.time - server())).toBeLessThan(0.05); }
  expect(worst).toBeLessThan(8);
  net.close();
});

// Snapshot gửi đều 33 ms, gói thứ i tới muộn late(i) giây (giữ thứ tự), khung hình 16 ms. Đo trên mốc vẽ view - delay.
function play(late: (i: number) => number, seconds: number, max?: number) {
  const r = new Remotes({ interp: 0.09, snap: 99, max }), SEND = 0.033, FRAME = 0.016;
  let i = 0, newest = 0, arrive = late(0), drawn = -Infinity;
  const out = { starved: 0, peak: 0, delay: 0.09, back: 0, jump: 0 };
  for (let view = 0; view < seconds; view += FRAME) {
    for (; arrive <= view; i++) { newest = i * SEND; r.push(newest, [{ id: 1, x: newest, y: 0, z: 0, yaw: 0 }], arrive); arrive = Math.max(arrive, (i + 1) * SEND + late(i + 1)); }
    r.tick(FRAME);
    const t = view - r.delay;
    if (drawn > -Infinity) { out.back = Math.max(out.back, drawn - t); out.jump = Math.max(out.jump, Math.abs(t - drawn - FRAME)); }
    drawn = t; if (t > newest && view > 1) out.starved++;
    out.peak = Math.max(out.peak, r.delay); out.delay = r.delay;
  }
  return out;
}
/** cứ 30 gói (1 giây) có một lần kẹt 99 ms rồi dồn về */
const jittery = (i: number) => (i % 30 === 0 ? 0.099 : i % 30 === 1 ? 0.07 : i % 30 === 2 ? 0.04 : 0.005);

test('Remotes tự co giãn: mạng đều giữ sàn, chập chờn thì ít hụt gói hơn hẳn mà mốc vẽ không lùi, không nhảy', () => {
  expect(play(() => 0.02, 10, 0.16)).toMatchObject({ starved: 0, peak: 0.09 });
  const fixed = play(jittery, 20), auto = play(jittery, 20, 0.16);
  expect(fixed.peak).toBe(0.09); // không bật max thì độ lùi là hằng số
  expect(fixed.starved).toBeGreaterThan(20);
  expect(auto.starved).toBeLessThan(fixed.starved / 5);
  expect(auto.peak).toBeGreaterThan(0.12); expect(auto.peak).toBeLessThanOrEqual(0.16);
  expect(auto.back).toBe(0);
  expect(auto.jump).toBeLessThan(0.002); // hình chạy nhanh chậm không quá khoảng 10%
});

test('Remotes: mạng êm lại thì về sàn; đứng hẳn một lúc không đẩy độ lùi lên; clear bắt đầu lại', () => {
  const calm = play((i) => (i < 150 ? jittery(i) : 0.005), 20, 0.16);
  expect([calm.peak > 0.12, calm.delay]).toEqual([true, 0.09]);
  // gói thứ 90 kẹt 3 giây, mọi gói sau nó dồn về cùng lúc
  expect(play((i) => (i >= 90 && i < 180 ? (180 - i) * 0.033 : 0.005), 10, 0.16).peak).toBe(0.09);
  const r = new Remotes({ interp: 0.09, snap: 9, max: 0.16 });
  r.push(0, [], 0); r.push(0.033, [], 0.15); r.tick(1);
  expect(r.delay).toBe(0.09); // muộn lẻ loi một lần (máy khựng) chưa giãn
  r.push(0.066, [], 0.183); r.tick(1);
  expect(r.delay).toBeCloseTo(0.155, 2);
  r.clear();
  expect(r.delay).toBe(0.09);
});
