import { describe, expect, it } from 'vitest';
import { fallText, helpFor } from '../client/src/fallen.ts';
import { PF, type SnapPlayer } from '../shared/types.ts';

const who = (id: number, st = 0, ho?: SnapPlayer['ho']) => ({ id, st, ho });
const { DOWN, GHOST, AWAY } = PF;

describe('lời lúc gục', () => {
  it('bạn gục: chỉ bảo chờ khi thật sự còn người đứng; không thì nói tốn lửa hồn hay đã hết', () => {
    const say = (souls: number, ...rest: ReturnType<typeof who>[]) => fallText(1, 1, [who(1, DOWN), ...rest], souls, 'An', 'E');
    const wait = 'Bạn gục rồi, chờ đồng đội tới cứu.', pay = 'Bạn gục rồi, tốn một lửa hồn để đứng dậy.';
    expect([say(3), say(1)], 'một mình').toEqual([pay, 'Bạn gục rồi, đã hết lửa hồn.']);
    expect([say(3, who(2)), say(3, who(2, DOWN), who(3))], 'còn người đứng').toEqual([wait, wait]);
    expect([say(3, who(2, DOWN), who(3, GHOST)), say(3, who(2, AWAY)), say(3, who(2, PF.STUCK, 'coffin'))], 'gục hết, rớt mạng, trong quan tài').toEqual([pay, pay, pay]);
  });
  it('người khác gục: chỉ bảo lại gần cứu khi có người cứu được', () => {
    const say = (me: number, ...all: ReturnType<typeof who>[]) => fallText(2, me, [who(2, DOWN), ...all], 3, 'Bình', me ? 'E' : 'nút Cứu');
    expect(say(1, who(1))).toBe('Bình gục, lại gần giữ E để cứu.');
    expect(say(1, who(1, DOWN), who(3))).toBe('Bình cũng gục rồi.');
    expect(say(1, who(1, DOWN))).toBe('Bình gục, không còn ai đứng để cứu.');
    // màn chung: không ai là "bạn"
    expect([say(0, who(1)), say(0), say(0, who(1, DOWN))]).toEqual(['Bình gục, lại gần giữ nút Cứu để cứu.', 'Bình gục, không còn ai đứng để cứu.', 'Bình gục, không còn ai đứng để cứu.']);
  });
  it('kẻ giả dạng không lộ: máy khách chỉ thấy cờ FAKE, lời vẫn là chờ đồng đội', () => {
    expect(helpFor(1, [who(1, DOWN), who(2, PF.FAKE)])).toBe(true);
  });
});
