import { describe, expect, it } from 'vitest';
import { Ceiling, LossWatch, iosName, lossDetail, type LossCause } from '../src/render/loss.ts';

const wait = (w: LossWatch, sec: number, hidden = false) => { for (let i = 0; i < sec * 4; i++) w.tick(0.25, hidden); };

describe('mất WebGL context', () => {
  it('chờ vài giây rồi mới báo, được trả lại thì thôi', () => {
    const w = new LossWatch();
    w.lose(10, false); wait(w, 3);
    expect(w.failed).toBe(false);
    wait(w, 1);
    expect(w.failed).toBe(true);
    w.restore();
    expect([w.failed, w.lost, w.count]).toEqual([false, false, 1]);
  });
  it('lần mất sau được chờ lại từ đầu', () => {
    const w = new LossWatch();
    w.lose(10, false); wait(w, 3); w.restore();
    w.lose(20, false); wait(w, 3);
    expect(w.failed).toBe(false);
  });
  it('trang ẩn thì không đếm, quay lại mới đếm từ đầu', () => {
    const w = new LossWatch();
    w.lose(10, true); wait(w, 600, true);
    expect(w.failed).toBe(false);
    wait(w, 3); wait(w, 1, true); wait(w, 3);
    expect(w.failed).toBe(false);
    wait(w, 1);
    expect(w.failed).toBe(true);
  });
  it('mất lần thứ ba trong một phút thì báo ngay, có trả context cũng không gỡ', () => {
    const w = new LossWatch();
    for (const t of [10, 30]) { w.lose(t, false); w.restore(); }
    expect(w.failed).toBe(false);
    w.lose(50, false);
    expect(w.failed).toBe(true);
    w.restore();
    expect(w.failed).toBe(true);
  });
  it('mất thưa, hoặc mất do khoá máy nhiều lần, thì không phải mất đi mất lại', () => {
    const far = new LossWatch(), away = new LossWatch();
    for (const t of [10, 80, 150, 220]) { far.lose(t, false); far.restore(); }
    for (const t of [10, 12, 14, 16]) { away.lose(t, true); away.restore(); }
    expect([far.stuck, away.stuck]).toEqual([false, false]);
  });
  it('sự kiện tới muộn cho lần đã biết: không đếm lần hai, không chờ lại từ đầu', () => {
    const w = new LossWatch();
    expect(w.lose(10, false)).toBe(true);
    wait(w, 2);
    expect(w.lose(12, false)).toBe(false);
    wait(w, 2);
    expect([w.count, w.failed]).toEqual([1, true]);
  });
});

describe('còn context mà canvas trống', () => {
  it('trống bốn lần liền mới kết luận, chỉ kết luận một lần', () => {
    const w = new LossWatch();
    expect([0, 0, 0].map((a) => w.drew(a))).toEqual([false, false, false]);
    expect(w.failed).toBe(false);
    expect([w.drew(0), w.failed, w.drew(0), w.count]).toEqual([true, true, false, 1]);
  });
  it('có một khung vẽ được là hết nghi; đang nghi thì xem dày hơn', () => {
    const w = new LossWatch(), calm = w.lookIn;
    for (const a of [0, 0, 0]) w.drew(a);
    expect(w.lookIn).toBeLessThan(calm);
    for (const a of [255, 0, 0, 0]) w.drew(a);
    expect(w.failed).toBe(false);
  });
});

describe('trần mức đồ hoạ sau sự cố', () => {
  const order = ['low', 'medium', 'high', 'ultra'] as const;
  it('mỗi lần mất hạ một bậc so với mức đang chạy, hết bậc thì giữ', () => {
    const c = new Ceiling(order, undefined);
    expect(c.fit('ultra')).toBe('ultra');
    const ran = [1, 2, 3, 4].map(() => { c.lower(c.fit('ultra')); return c.fit('ultra'); });
    expect(ran).toEqual(['high', 'medium', 'low', 'low']);
  });
  it('chỉ chặn mức cao hơn trần', () => {
    const c = new Ceiling(order, 'medium');
    expect(order.map((q) => c.fit(q))).toEqual(['low', 'medium', 'medium', 'medium']);
  });
  it('giá trị lạ trong sessionStorage thì coi như chưa có sự cố', () => {
    for (const v of ['max', 3, null, {}]) expect(new Ceiling(order, v).fit('ultra')).toBe('ultra');
  });
});

describe('dòng kỹ thuật của lời báo', () => {
  const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  const facts = { level: 'medium', lostAt: 83.4, hiddenAt: 71, cause: { kind: 'event', late: 0 } as LossCause, times: 2, gpu: 'Apple GPU', power: 'high-performance', ua: `${PHONE} CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1`, screen: '844x390@3' };
  it('đọc bản iOS và trình duyệt, máy khác thì bỏ trống', () => {
    expect(iosName(facts.ua)).toBe('iOS 18.5 Chrome 143');
    expect(iosName(`${PHONE} Version/26.0 Mobile/15E148 Safari/604.1`)).toBe('iOS 18.5 Safari 26.0');
    expect(iosName('Mozilla/5.0 (iPad; CPU OS 17_6_1 like Mac OS X)')).toBe('iOS 17.6.1');
    expect(iosName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15')).toBe('');
  });
  it('ghi trang rời đi trước lúc mất bao lâu', () => {
    expect(lossDetail(facts)).toBe('đồ hoạ medium · mất sau 83 giây · lần 2 · có sự kiện · ẩn trước đó 12 giây · iOS 18.5 Chrome 143 · Apple GPU · 844x390@3');
    expect(lossDetail({ ...facts, hiddenAt: null })).toContain('chưa ẩn lần nào');
  });
  it('phân biệt mất có báo, báo trễ, không báo và canvas trống', () => {
    const says = (cause: LossCause) => lossDetail({ ...facts, cause }).split(' · ')[3];
    expect(says({ kind: 'event', late: 2.1 })).toBe('sự kiện trễ 2 giây');
    expect(says({ kind: 'silent' })).toBe('không có sự kiện');
    expect(says({ kind: 'blank', error: 0 })).toBe('canvas trống');
    expect(says({ kind: 'blank', error: 1286 })).toBe('canvas trống lỗi 1286');
  });
  it('không tạo được WebGL thì nói rõ kiểu hỏng và lý do, lý do dài thì cắt', () => {
    const says = (context: 'none' | 'lost' | 'alive', reason: string) => lossDetail({ ...facts, lostAt: 1, hiddenAt: null, gpu: '', cause: { kind: 'create', context, reason } });
    expect(says('none', 'Web page caused context loss')).toBe('không tạo được WebGL · getContext trả null: Web page caused context loss · đã mất 2 lần · iOS 18.5 Chrome 143 · 844x390@3');
    expect(says('lost', 'x')).toContain('context mất ngay khi tạo: x');
    expect(says('alive', 'x')).toContain('có context, lỗi khởi tạo: x');
    expect(lossDetail({ ...facts, power: 'default' })).toContain(' · kiểu default · iOS');
    expect(says('none', 'a'.repeat(300)).length).toBeLessThan(180);
  });
});
