// Hai tay lúc kéo chung (trùm, thùng hàng, kéo cùng). Thuần: không DOM, không three.js.
import type { GiantState } from '../../shared/coop.ts';
import type { FishAction } from '../contracts.ts';
import { RED } from '../sim/fight.ts';
import { steady, type Hand, type Hands } from '../ui/cue.ts';

const blank = (): Hands => ({ hand: 'hold', side: 0, lower: false, soon: false });
const set = (out: Hands, hand: Hand, soon: boolean, side: Hands['side'] = 0) => { out.hand = hand; out.side = side; out.lower = false; out.soon = soon; return out; };

/** Dây của mình trong trận trùm. me = id của mình; prev = tay khung trước; đưa `out` dùng lại để khỏi cấp phát. */
export function giantHands(g: Readonly<GiantState>, me: number, tension: number, prev: Hand, out: Hands = blank()): Hands {
  const a = g.warn ? g.warn.action : g.action, soon = !!g.warn, mine = g.target === me;
  const hand: Hand = a === 'freeze' ? ((mine && g.lines.length > 1) || soon ? 'free' : 'tap')
    : a === 'heat' ? (mine ? 'hold' : 'free')
    : a === 'lunge' ? (mine ? 'free' : 'hold')
    : a === 'turn' || a === 'dive' ? 'free'
    : a === 'roll' ? steady(prev, tension) : 'hold';
  return set(out, hand, soon, a === 'turn' ? (g.dir < 0 ? -1 : 1) : 0);
}

/** Dây vào thùng hàng trôi. Chỉ có một dây thì vẫn giữ: thùng không về nhưng cũng không trôi ra. */
export function crateHands(j: { surge: boolean; warn: number }, out: Hands = blank()): Hands {
  return set(out, j.surge || j.warn > 0 ? 'free' : 'hold', !j.surge && j.warn > 0);
}

/** Kéo cùng bạn: thả khi cá vùng hoặc dây đỏ. */
export function helpHands(action: FishAction, warn: FishAction | null, tension: number, out: Hands = blank()): Hands {
  const wild = (a: FishAction) => a === 'pull' || a === 'dive' || a === 'puff' || a === 'jump' || a === 'thrash';
  const now = tension > RED || wild(action), next = !now && !!warn && wild(warn);
  return set(out, now || next ? 'free' : 'hold', next);
}
