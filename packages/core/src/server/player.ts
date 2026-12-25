// Người chơi phía server, phần game nào cũng có. Game kế thừa để thêm trạng thái trong trận.
import type { BaseRoomPlayer } from '../net/protocol.ts';

let nextPlayerId = 1;
export const newPlayerId = () => nextPlayerId++;

export class Player {
  id: number; name: string; skin: number; bot: boolean;
  /** Gửi chuỗi JSON xuống client; bot bỏ trống. */ out: ((s: string) => void) | null;
  ready = false; ping = 0;
  /** giờ server lúc rớt mạng, 0 = đang nối */ awaySince = 0;
  chats: number[] = [];

  constructor(id: number, name: string, skin: number, bot: boolean, out: ((s: string) => void) | null = null) {
    this.id = id; this.name = name; this.skin = skin; this.bot = bot; this.out = out;
  }
  info(): BaseRoomPlayer {
    const { id, name, skin, ready, bot, ping } = this;
    return { id, name, skin, ready, bot, ping, away: this.awaySince > 0 };
  }
  /** Vừa nối lại: client mới đếm lại từ đầu, game bỏ trạng thái input cũ ở đây. */
  resumed(): void {}
}
