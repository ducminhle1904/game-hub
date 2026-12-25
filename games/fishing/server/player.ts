// Người chơi phía server: tư thế client báo lên, mồi đang quăng và trận đang kéo.
import { Player as BasePlayer } from '@hub/core/server/player.ts';
import type { LegendId, Lure } from '../src/contracts.ts';
import type { Pose } from '../shared/coop.ts';

/** Trận kéo (client tính), server chỉ giữ con cá, ai đã giúp bao lâu và ai vừa thò vợt. */
export interface Hooked { fish: number; help: Map<number, number>; scoop: { from: number; at: number } | null }

export class Player extends BasePlayer {
  pose: Pose | null = null;
  legends: LegendId[] = [];
  luck = false;
  lure: Lure | null = null;
  fight: Hooked | null = null;
  /** giờ server sẽ mắc dây vào mực, 0 = không */ hookAt = 0;

  /** Bỏ hết việc đang làm dở; vẫn giữ chỗ đứng để người khác còn thấy. */
  idle(): void {
    this.lure = null; this.fight = null; this.hookAt = 0;
    if (this.pose) Object.assign(this.pose, { k: 'walk', v: 0, reel: false, lower: false, lure: null, help: 0, f: null });
  }
}
