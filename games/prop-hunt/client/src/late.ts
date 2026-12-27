import type { GameEvent, Phase } from '../../shared/types.ts';

export type Late = { e: GameEvent; /** giờ server lúc nhận */ at: number };
/** Câu báo cũ hơn chừng này giây thì không còn đúng lúc. */
const FRESH = 3;
/** Việc để lại dấu trong trận: bỏ là cảnh, dòng hạ gục, đồng hồ hoặc nhịp nhạc sai tới hết vòng. Còn lại là tiếng và hiệu ứng tức thời, qua rồi thì thôi. */
const LASTING: ReadonlySet<GameEvent['e']> = new Set<GameEvent['e']>(['decoy', 'decoyGone', 'trap', 'trapGone', 'pickup', 'pickupGone', 'use', 'break', 'kill', 'respawn', 'whistle', 'announce']);

/** Việc tới trong lúc nạp cảnh: việc nào còn phải áp khi vào chơi, và câu báo mới nhất vẫn còn đúng (câu đầu trận đúng tới hết giờ trốn). */
export function catchUp(list: Late[], phase: Phase, now: number): { apply: Late[]; say: Extract<GameEvent, { e: 'announce' }> | null } {
  let say: Extract<GameEvent, { e: 'announce' }> | null = null;
  for (const { e, at } of list) if (e.e === 'announce' && (e.k === 'hide' ? phase === 'hide' : now - at < FRESH)) say = e;
  return { apply: list.filter((l) => LASTING.has(l.e.e)), say };
}
