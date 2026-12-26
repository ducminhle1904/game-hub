// Định nghĩa game, không dính gì tới Node: server LAN, Cloudflare và bản chơi một mình trong trình duyệt cùng dùng.
import type { GameDef } from '@hub/core/server/lane.ts';
import { DT } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { Player } from './player.ts';
import { parseGame } from './protocol.ts';
import { Room } from './room.ts';

/** force: ép một trò hay câu đố khi chơi thử một mình (`?thu=blind`) */
export const makeDungeon = (force?: string): GameDef<Player, Room> => ({
  id: 'dungeon', dt: DT, parse: parseGame,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock, settings) => new Room(code, buildFloor, clock, settings, { force }),
});
export const dungeon = makeDungeon();
