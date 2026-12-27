// Hai tay đang phải làm gì trong trận: nguồn duy nhất cho lời nhắc. Thuần: không DOM, không three.js.
import type { Fight } from '../contracts.ts';
import { RED } from '../sim/fight.ts';

/** giữ chuột trái, thả ra, nhấp từng nhịp ngắn, bấm liên tục */
export type Hand = 'hold' | 'free' | 'pulse' | 'tap';
/** side -1 = trái (A), 1 = phải (D); lower = hạ cần (S); soon = mới báo trước, chưa bắt đầu */
export interface Hands { hand: Hand; side: -1 | 0 | 1; lower: boolean; soon: boolean }
/** người rê chuột cần được nhắc việc gì: cách bấm chuột trái, hay ghìm sang bên nào */
export type Nag = Exclude<Hand, 'free'> | 'left' | 'right';

/** Có trễ: vào vùng đỏ thì thả, chờ dây xuống nửa đồng hồ mới giữ lại. */
export function steady(prev: Hand, tension: number): Hand {
  return tension > RED || (prev === 'free' && tension >= 0.5) ? 'free' : 'hold';
}

/** prev = tay của khung trước; gọi mỗi khung thì đưa `out` dùng lại để khỏi cấp phát. */
export function fightHands(f: Fight, prev: Hand, out: Hands = { hand: 'hold', side: 0, lower: false, soon: false }): Hands {
  const a = f.warn ? f.warn.action : f.action;
  let hand: Hand = a === 'jump' || a === 'puff' || a === 'dive' ? 'free' : a === 'anchor' || a === 'thrash' ? 'pulse' : steady(prev, f.tension);
  // dây sắp chùng tới sổng thì giữ lại, dù đang được bảo thả
  if (hand === 'free' && f.slack > 0.45 && f.tension < 0.2) hand = 'hold';
  out.hand = hand;
  out.side = a !== 'pull' ? 0 : f.pull > 0.1 ? -1 : f.pull < -0.1 ? 1 : 0;
  out.lower = a === 'jump';
  out.soon = !!f.warn;
  return out;
}
