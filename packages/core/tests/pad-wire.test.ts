// Gói tay cầm: mã hoá, đếm cú bấm khi mất gói và đảo thứ tự, nhịp gửi.
import { expect, it } from 'vitest';
import { rng } from '../src/math.ts';
import { BUTTONS, PadView, Pace, decode, encode, fromText, toText } from '../src/pad/wire.ts';
import type { Packet } from '../src/pad/wire.ts';

const pk = (seq: number, o: Partial<Packet> = {}): Packet => ({ kind: 1, echo: false, seq, time: 0, x: 0, y: 0, ax: 0, ay: 0, held: 0, presses: new Array(BUTTONS).fill(0), ...o });
const counts = (n: number) => [n, ...new Array(BUTTONS - 1).fill(0)];
const taken = (v: PadView, i = 0) => { let n = 0; while (v.takePress(i)) n++; return n; };

it('mã hoá rồi giải mã giữ nguyên trạng thái, qua cả base64', () => {
  const p = pk(65535, { echo: true, time: 2 ** 32 - 1, x: 1, y: -1, ax: 0.5, ay: -2, held: 0xfff, presses: counts(255) });
  const q = decode(fromText(toText(encode(p))))!;
  expect(q).toMatchObject({ kind: 1, echo: true, seq: 65535, time: 2 ** 32 - 1, x: 1, y: -1, ay: -1, held: 0xfff });
  expect(q.ax).toBeCloseTo(0.5, 1);
  expect([...(q.presses as Uint8Array)]).toEqual(counts(255));
});

it('gói hỏng trả null, không ném', () => {
  const bad = encode(pk(1));
  bad[0] = 9;
  for (const v of [null, undefined, 'abc', 5, new Uint8Array(0), new Uint8Array(27), bad]) expect(decode(v)).toBeNull();
  expect(fromText('không phải base64')).toBeNull();
});

it('gói đầu chỉ lấy mốc; gói cũ bị bỏ, kể cả khi seq và bộ đếm quay vòng', () => {
  const v = new PadView();
  v.feed(pk(65534, { presses: counts(254) }));
  expect(taken(v)).toBe(0);
  v.feed(pk(1, { x: 1, presses: counts(1) }));
  expect(taken(v)).toBe(3);
  v.feed(pk(65535, { x: -1, presses: counts(255) }));
  expect([v.x, taken(v)]).toEqual([1, 0]);
});

it('bấm hai lần giữa hai khung nhận đủ hai; hiệu lớn hơn 8 coi là một', () => {
  const v = new PadView();
  v.feed(pk(1));
  v.feed(pk(2, { presses: counts(1), held: 1 }));
  v.feed(pk(3, { presses: counts(2), held: 1 }));
  expect([v.held(0), taken(v)]).toEqual([true, 2]);
  v.feed(pk(4, { presses: counts(50) }));
  expect(taken(v)).toBe(1);
});

it('mất 30% gói và đảo thứ tự vẫn nhận đúng số cú bấm', () => {
  const rand = rng(7), v = new PadView(), presses = new Array(BUTTONS).fill(0), got = new Array(BUTTONS).fill(0), want = new Array(BUTTONS).fill(0);
  let seq = 65000, late: Packet[] = [];
  const read = () => { for (let i = 0; i < BUTTONS; i++) got[i] += taken(v, i); };
  v.feed(pk(seq));
  for (let n = 0; n < 5000; n++) {
    if (rand() < 0.5) { const i = Math.floor(rand() * BUTTONS); presses[i] = (presses[i] + 1) & 255; want[i]++; }
    const p = pk(++seq & 0xffff, { presses: [...presses] });
    if (rand() < 0.3) continue;
    late.push(p);
    if (rand() < 0.6) { for (const q of late.reverse()) v.feed(q); late = []; read(); }
  }
  v.feed(pk(++seq & 0xffff, { presses })); // gói lặp lúc đứng yên
  read();
  expect(got).toEqual(want);
});

it('clear và reset không sinh cú nhấn ma; hướng ngắm giữ lại sau clear', () => {
  const v = new PadView();
  v.feed(pk(1));
  v.feed(pk(2, { x: 1, ax: 1, held: 1, presses: counts(1) }));
  v.clear();
  expect([v.x, v.ax, v.held(0), taken(v)]).toEqual([0, 1, false, 0]);
  v.feed(pk(3, { held: 1, presses: counts(1) }));
  expect([v.held(0), taken(v)]).toEqual([true, 0]);
  v.reset();
  v.feed(pk(0, { presses: counts(0) }));
  expect([v.ax, taken(v)]).toEqual([0, 0]);
});

/** chạy Pace theo từng ms, trả các mốc gửi */
function run(pace: Pace, ms: number, each?: (t: number) => void): number[] {
  const at: number[] = [];
  for (let t = 0; t < ms; t++) { each?.(t); if (pace.wait(t) <= 0) { pace.sent(t); at.push(t); } }
  return at;
}

it('Pace: đổi liên tục tối đa 120 gói/giây, sau đó lặp 3 gói rồi mỗi 50 ms', () => {
  const p = new Pace();
  expect(run(p, 1000, () => p.change()).length).toBeLessThanOrEqual(120);
  const q = new Pace();
  const at = run(q, 200, (t) => { if (t === 0) q.change(); });
  expect(at).toEqual([0, 16, 32, 48, 98, 148, 198]);
});

it('Pace: nút gửi ngay; đường dự phòng tối đa 20 gói/giây, đứng yên 1 giây một gói', () => {
  const p = new Pace();
  p.sent(0); p.change();
  expect(p.wait(1)).toBeGreaterThan(0);
  p.change(true);
  expect(p.wait(1)).toBe(0);
  const q = new Pace();
  q.relay = true;
  expect(run(q, 1000, () => q.change()).length).toBe(20);
  const r = new Pace();
  r.relay = true;
  expect(run(r, 3000)).toEqual([0, 1000, 2000]);
});

it('Pace: xin echo mỗi gói thứ 5 ở đường thẳng, khoảng 1 lần/giây ở đường dự phòng', () => {
  const p = new Pace(), asked = () => Array.from({ length: 100 }, (_, i) => p.echo(i + 1, i * 50)).filter(Boolean).length;
  expect(asked()).toBe(20);
  p.relay = true;
  expect(asked()).toBe(5);
});
