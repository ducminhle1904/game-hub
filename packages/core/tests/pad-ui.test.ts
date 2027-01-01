// Mô tả tay cầm: kiểm dữ liệu nhận được và quyết định khi nào gửi.
import { expect, it } from 'vitest';
import { UiGate, parseUi } from '../src/pad/ui.ts';
import type { PadUi } from '../src/pad/ui.ts';

const theme = { bg: '#000000', zone: '#111111', well: '#222222', me: '#AABBCC' };
const play = (o: object = {}, b: object = {}): PadUi => ({ v: 'play', theme, buttons: [{ i: 0, slot: 'main', label: 'Đánh', ...b }], ...o }) as PadUi;

it('parseUi: hỏng thì null', () => {
  for (const v of [null, 5, [], {}, { v: 'play', theme }, { v: 'play', theme: { ...theme, me: 'red' }, buttons: [] }, { v: 'note', theme }, { v: 'choose', theme, title: 'a', list: [] }]) expect(parseUi(v)).toBeNull();
});

it('parseUi: kẹp số, cắt chữ, bỏ ảnh ngoài site, bỏ nút trùng số hay trùng chỗ', () => {
  const pic = (src: string) => ({ src, cols: 10, rows: 10, i: 999 });
  const u = parseUi({
    v: 'play', theme, stick: 'khác', menu: 0, aside: { text: 'z'.repeat(200), pic: pic('//xấu/a.png') }, who: { name: 'x'.repeat(40), bar: 7, pic: pic('//xấu/a.png') },
    buttons: [
      { i: 0, slot: 'main', label: 'y'.repeat(40), pic: pic('/a.webp'), cd: { left: 9e9, total: 1000 }, gauge: { v: -1, warn: 2 } },
      { i: 0, slot: 'a', label: 'trùng số' }, { i: 1, slot: 'main', label: 'trùng chỗ' }, { i: 12, slot: 'b', label: 'ngoài' },
      { i: 2, slot: 'c', label: 'ảnh lạ', note: 'n'.repeat(30), pic: pic('https://xấu/a.png') }, { i: 3, slot: 'd', label: 'gạch ngược', pic: pic('/\\xấu') },
    ],
  }) as Extract<PadUi, { v: 'play' }>;
  expect(u.who).toEqual({ name: 'x'.repeat(32), bar: 1 });
  expect(u.aside).toEqual({ text: 'z'.repeat(120) });
  expect(u.buttons.map((b) => b.i)).toEqual([0, 2, 3]);
  expect(u.buttons[0]).toMatchObject({ label: 'y'.repeat(24), pic: { i: 99 }, cd: { left: 1000, total: 1000 }, gauge: { v: 0, warn: 1 } });
  expect([u.buttons[1].note, 'note' in u.buttons[2]]).toEqual(['n'.repeat(20), false]);
  expect([u.buttons[1].pic, u.buttons[2].pic, u.stick, u.menu]).toEqual([undefined, undefined, undefined, undefined]);
  const c = parseUi({ v: 'choose', theme, title: 'Chọn', picked: 'a', list: [...Array(15)].map((_, i) => ({ id: 'abcdefghijklmn'[i % 14], label: 'L' })) }) as Extract<PadUi, { v: 'choose' }>;
  expect(c.list.map((x) => x.id).join('')).toBe('abcdefghijkl');
});

it('gửi khi đổi, không gửi lại khi chỉ làm tròn khác hay hồi chiêu trôi theo giờ', () => {
  const g = new UiGate(), at = (now: number, left: number, v = 0.5) => { g.set(play({}, { cd: { left, total: 5000 }, gauge: { v, warn: 0.8 } }), now); return g.take(now, true); };
  expect(at(0, 5000)).not.toBeNull();
  expect(at(1000, 4000)).toBeNull();
  expect(at(2000, 3100, 0.501)).toBeNull(); // lệch 100 ms
  expect(at(3000, 5000)).not.toBeNull(); // hồi lại từ đầu
  expect(at(4000, 4000, 0.52)).not.toBeNull();
  g.set(play({}, { cd: { left: 0, total: 5000 } }), 20_000);
  expect(g.take(20_000, true)).not.toBeNull();
  g.set(play({}, { cd: { left: 0, total: 5000 } }), 30_000);
  expect(g.take(30_000, true)).toBeNull();
});

it('giới hạn nhịp, lần cuối luôn được gửi, hồi chiêu trừ phần đã chờ', () => {
  for (const [direct, most] of [[true, 15], [false, 4]] as const) {
    const g = new UiGate(); let n = 0, last: PadUi | null = null;
    for (let t = 0; t < 1500; t += 10) {
      if (t < 1000) g.set(play({ who: { name: 'a', bar: t / 1000 } }), t);
      const u = g.take(t, direct);
      if (u) { last = u; if (t < 1000) n++; }
    }
    expect(n).toBeLessThanOrEqual(most);
    expect((last as Extract<PadUi, { v: 'play' }>).who!.bar).toBe(0.99);
  }
  const g = new UiGate();
  g.set(play(), 0); g.take(0, false);
  g.set(play({}, { cd: { left: 3000, total: 3000 } }), 10);
  expect(g.take(10, false)).toBeNull();
  expect((g.take(260, false) as any).buttons[0].cd.left).toBe(2750);
});

it('nối lại thì gửi lại bản đầy đủ ngay', () => {
  const g = new UiGate(), ui = play();
  g.set(ui, 0);
  expect(g.take(0, true)).toEqual(ui);
  expect(g.take(100, true)).toBeNull();
  g.resend();
  expect(g.take(101, true)).toEqual(ui);
});

it('lưới riêng và chân dung chạm được: ô ngoài lưới bị bỏ, số nút trùng thì không chạm được', () => {
  const theme = { bg: '#000000', zone: '#000000', well: '#000000', me: '#ffffff' };
  const base = { v: 'play', theme, buttons: [{ i: 0, slot: 'main', label: 'A' }] };
  expect(parseUi({ ...base, who: { name: 'An', i: 7 }, grid: { cols: 3, rows: 2, on: [0, 5, 6, -1, 1.5], turn: 45 } })).toMatchObject({ who: { i: 7 }, grid: { cols: 3, rows: 2, on: [0, 5], turn: 45 } });
  const bad = parseUi({ ...base, who: { name: 'An', i: 0 }, grid: { cols: 0, rows: 2, on: [] } }) as { who: object; grid?: object };
  expect([bad.who, bad.grid]).toEqual([{ name: 'An' }, undefined]);
});
