import { describe, expect, it } from 'vitest';
import { DragTracker, GHOST_MS, ModeTracker, TAP_MS, isPortrait, stickVec } from '../src/input/logic.ts';

const mouse = (t: number, x: number, dx = 0, press = false) => ({ kind: 'mouse' as const, t, x, y: 0, dx, dy: 0, press });

describe('cần ảo', () => {
  it('đứng yên trong vùng chết, tăng từ 0 ngay ngoài vùng chết, không quá 1', () => {
    expect(stickVec(5, 0, 50, 0.2)).toEqual({ x: 0, y: 0 });
    expect(stickVec(11, 0, 50, 0.2).x).toBeCloseTo(0.025);
    expect(stickVec(30, 0, 50, 0.2).x).toBeCloseTo(0.5);
    const far = stickVec(300, 400, 50, 0.2);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(1);
    expect(far.x).toBeCloseTo(0.6);
  });
  it('đẩy lên là y dương', () => { expect(stickVec(0, -50, 50, 0.1).y).toBeCloseTo(1); });
});

describe('chế độ nhập', () => {
  it('bỏ qua chuột giả sau khi chạm, nhận chuột dịch thật', () => {
    const m = new ModeTracker('mouse');
    expect(m.feed({ kind: 'touch', t: 1000 })).toBe(true);
    m.feed(mouse(1300, 200, 5, true)); expect(m.mode).toBe('touch');
    const t = 1000 + GHOST_MS;
    m.feed(mouse(t, 200)); expect(m.mode).toBe('touch'); // con trỏ đứng yên, trang đổi hình bên dưới
    m.feed(mouse(t + 10, 200)); expect(m.mode).toBe('touch');
    expect(m.feed(mouse(t + 20, 203))).toBe(true); expect(m.mode).toBe('mouse');
  });
  it('chuột đang bị khoá đứng yên toạ độ nhưng có độ dịch', () => {
    const m = new ModeTracker('touch'); m.feed(mouse(5000, 10, 3)); expect(m.mode).toBe('mouse');
  });
  it('phím sang chuột, trừ khi đang gõ chữ bằng bàn phím ảo', () => {
    const m = new ModeTracker('touch');
    m.feed({ kind: 'key', typing: true }); expect(m.mode).toBe('touch');
    m.feed({ kind: 'key', typing: false }); expect(m.mode).toBe('mouse');
  });
});

describe('vùng kéo', () => {
  it('chạm nhanh: không sinh độ dịch; giữ lâu hoặc kéo thì không phải chạm', () => {
    const d = new DragTracker();
    d.down(1, 100, 100, 0); d.move(1, 104, 103); expect(d.up(1, 100)).toBe(true); expect(d.take()).toMatchObject({ dx: 0, dy: 0 });
    d.down(1, 100, 100, 0); expect(d.up(1, TAP_MS + 1)).toBe(false);
    d.down(1, 100, 100, 0); d.move(1, 130, 100); d.move(1, 100, 100); expect(d.up(1, 50)).toBe(false);
  });
  it('cộng dồn giữa hai lần lấy, không giật lúc vượt ngưỡng', () => {
    const d = new DragTracker(); d.down(1, 0, 0, 0);
    d.move(1, 12, 0); d.move(1, 15, 1); d.move(1, 20, 4);
    expect(d.take()).toMatchObject({ dx: 8, dy: 4 }); expect(d.take()).toMatchObject({ dx: 0, dy: 0 });
  });
  it('hai ngón: xoè, xoay, dịch tâm; ngón thứ ba bị bỏ', () => {
    const d = new DragTracker(); d.down(1, 0, 0, 0); d.down(2, 100, 0, 0);
    expect(d.down(3, 50, 50, 0)).toBe(false);
    d.move(2, 200, 0); expect(d.take().pinch).toBeCloseTo(2);
    d.move(2, 0, 200); const r = d.take(); expect(r.twist).toBeCloseTo(Math.PI / 2); expect(r.pinch).toBeCloseTo(1);
    d.move(1, 10, 20); d.move(2, 10, 220); const p = d.take();
    expect([p.dx, p.dy]).toEqual([10, 20]); expect(p.twist).toBeCloseTo(0); expect(p.pinch).toBeCloseTo(1);
    expect(d.up(1, 10)).toBe(false); expect(d.up(2, 10)).toBe(false); // hai ngón không bao giờ là chạm nhanh
  });
  it('bị ngắt thì sạch: không còn ngón, không còn độ dịch', () => {
    const d = new DragTracker(); d.down(1, 0, 0, 0); d.move(1, 20, 0); d.move(1, 40, 0); d.cancel();
    expect(d.count).toBe(0); expect(d.take().dx).toBe(0); expect(d.up(1, 10)).toBe(false);
  });
});

describe('màn hình dọc', () => {
  it('theo cỡ cửa sổ, nhưng bàn phím ảo không làm sai', () => {
    expect(isPortrait(390, 844, false, null, false)).toBe(true);
    expect(isPortrait(844, 390, false, null, true)).toBe(false);
    expect(isPortrait(390, 330, true, true, true)).toBe(true); // cầm dọc, bàn phím ép cửa sổ thành bè
    expect(isPortrait(300, 320, true, false, false)).toBe(false); // cầm ngang
    expect(isPortrait(390, 330, true, null, true)).toBe(true); // không biết hướng máy: giữ kết luận cũ
  });
});
