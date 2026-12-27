// Trạng thái một người chơi, phía server.
import { Player as BasePlayer } from '@hub/core/server/player.ts';
import { VITALS } from '../shared/config.ts';
import { N_ITEMS } from '../shared/data.ts';
import type { Act, Input, MoveState } from '../shared/types.ts';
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
  /** giờ tự tỉnh, 0 = đang đứng */ wake = 0;
  /** 0..1 đang được cứu */ rev = 0;
  /** ba lô, theo ITEMS */ pack: number[] = Array<number>(N_ITEMS).fill(0);
  /** việc đang giữ E */ act: Act | null = null;

  get down(): boolean { return this.wake > 0; }
  /** còn đứng và đang nối */
  get active(): boolean { return !this.wake && !this.awaySince; }

  refill(): void {
    this.hp = this.o2 = this.en = VITALS.max;
    this.wake = this.rev = this.cool = 0; this.act = null;
  }
  resumed(): void { this.queue = []; this.last = null; this.lastQ = 0; this.ack = 0; this.held = 0; }
}
