import { describe, expect, it } from 'vitest';
import type { TutorSignal } from '../src/contracts.ts';
import { loadSave, newSave } from '../src/sim/economy.ts';
import { createTutor } from '../src/sim/tutor.ts';

const make = () => { const save = newSave(); return { save, t: createTutor(save) }; };
const send = (t: ReturnType<typeof createTutor>, ...s: TutorSignal[]) => s.map((x) => t.signal(x));

describe('hướng dẫn', () => {
  it('đi đủ các bước', () => {
    const { save, t } = make(), ids = [t.step!.id];
    for (const s of ['look', 'move', 'cast', 'nibble', 'hook', 'reeled', 'land', 'keep', 'shop', 'sell'] as TutorSignal[]) {
      if (s === 'keep') save.bucket.push({ species: 'fishA', cm: 8, kg: 0.1, value: 10 });
      if (t.signal(s)) ids.push(t.step?.id ?? 'xong');
    }
    expect(ids).toEqual(['look', 'cast', 'wait', 'strike', 'fight', 'steer', 'keep', 'shop', 'sell', 'xong']);
    expect(t.step).toBeNull();
  });
  it('giật sớm nhắc lại, sổng quay về quăng, tín hiệu sớm thì nhảy bước, xô trống thì câu lại', () => {
    const { t } = make();
    expect(send(t, 'cast')).toEqual([true]);
    expect([t.step!.id, t.step!.n, t.step!.of, t.step!.target]).toEqual(['wait', 3, 9, 'lure']);
    const text = t.step!.text;
    expect(t.signal('early')).toBe(false);
    expect([t.step!.id, t.step!.text !== text]).toEqual(['wait', true]);
    send(t, 'nibble', 'hook', 'lose');
    expect(t.step!.id).toBe('cast');
    send(t, 'hook', 'land', 'keep');
    expect(t.step!.id).toBe('cast'); // thả cá: xô trống
    send(t, 'buy', 'sell');
    expect(t.step).toBeNull();
  });
  it('thu dây lúc chờ hay lúc rỉa thì quay về quăng, bước khác thì bỏ qua', () => {
    const { t } = make();
    expect([t.signal('reel'), t.step!.id]).toEqual([false, 'look']);
    for (const s of [['cast'], ['cast', 'nibble']] as TutorSignal[][]) {
      send(t, ...s);
      expect([t.signal('reel'), t.step!.id, t.step!.text]).toEqual([true, 'cast', 'Đã thu dây. Tìm bóng cá rồi quăng lại nhé.']);
    }
    send(t, 'hook');
    expect([t.signal('reel'), t.step!.id]).toEqual([false, 'fight']);
  });
  it('giữ cuốn đủ lâu mới sang ghìm cá, sổng lúc ghìm thì quăng lại', () => {
    const { t } = make();
    send(t, 'cast', 'nibble');
    expect([t.signal('reeled'), t.step!.id]).toEqual([false, 'strike']);
    send(t, 'hook');
    expect([t.signal('reeled'), t.step!.id]).toEqual([true, 'steer']);
    expect([t.signal('reeled'), t.signal('hook'), t.step!.id]).toEqual([false, false, 'steer']);
    expect([t.signal('lose'), t.step!.id]).toEqual([true, 'cast']);
    send(t, 'hook', 'land'); // bắt được trước bước ghìm
    expect(t.step!.id).toBe('keep');
  });
  it('bỏ qua, save đã xong', () => {
    const { t } = make();
    t.skip();
    expect([t.step, t.signal('cast')]).toEqual([null, false]);
    expect(createTutor({ ...newSave(), tutored: true }).step).toBeNull();
  });
  it('save cũ', () => {
    expect(loadSave(JSON.stringify({ v: 2, log: { tang: { n: 1, bestCm: 20 } } })).tutored).toBe(true);
    expect(loadSave(JSON.stringify({ v: 1, taught: ['jump'] })).tutored).toBe(true);
    expect(loadSave(JSON.stringify({ v: 2, coins: 3 })).tutored).toBe(false);
    expect(loadSave(JSON.stringify({ v: 2, settings: { quality: 'low' } })).settings).toMatchObject({ auto: false, shake: true });
    expect(loadSave(JSON.stringify({ v: 2, settings: { quality: 'high' } })).settings.auto).toBe(true);
    expect([newSave().settings, newSave(true).settings]).toMatchObject([{ quality: 'high', auto: true }, { quality: 'medium', auto: true }]);
    const s = { ...newSave(), tutored: true, ended: true, settings: { ...newSave().settings, quality: 'medium' as const, shake: false } };
    expect(loadSave(JSON.stringify(s))).toEqual(s);
  });
});
