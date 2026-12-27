// Trạng thái một người chơi trong trại, phía server.
import { Player as BasePlayer } from '@hub/core/server/player.ts';
import { VITALS } from '../shared/config.ts';
import type { Input, MoveState } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';

export class Player extends BasePlayer {
  m: MoveState = newMove({ x: 0, z: 0 });
  queue: Input[] = [];
  last: Input | null = null;
  ack = 0; lastQ = 0; credit = 0; idle = 0;
  hp = VITALS.max; o2 = VITALS.max; en = VITALS.max;
  /** nút của input trước, để bắt cạnh lên của USE */ held = 0;
  /** giây còn lại tới phát bắn kế, đếm theo input */ cool = 0;
  firedAt = -99; hurtAt = -99;
  /** giờ tự tỉnh ở trại, 0 = đang đứng */ wake = 0;
  /** 0..1 đang được cứu */ rev = 0;
  helping = false;

  get down(): boolean { return this.wake > 0; }
  /** còn đứng và đang nối */
  get active(): boolean { return !this.wake && !this.awaySince; }

  refill(): void {
    this.hp = this.o2 = this.en = VITALS.max;
    this.wake = this.rev = this.cool = 0; this.helping = false;
  }
  resumed(): void { this.queue = []; this.last = null; this.lastQ = 0; this.ack = 0; this.held = 0; }
}
