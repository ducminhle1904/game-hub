// Định nghĩa game, không dính gì tới Node: server LAN và Cloudflare cùng dùng.
import type { GameDef } from '@hub/core/server/lane.ts';
import { DT } from '../shared/coop.ts';
import { Player } from './player.ts';
import { parseGame } from './protocol.ts';
import { Room } from './room.ts';

export const fishing: GameDef<Player, Room> = {
  id: 'fishing', dt: DT, parse: parseGame,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock, settings) => new Room(code, clock, settings),
};
