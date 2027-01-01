// Định nghĩa game, không dính gì tới Node: server LAN, Cloudflare và bản chơi một mình trong trình duyệt cùng dùng.
import type { GameDef } from '@hub/core/server/lane.ts';
import { DT } from '../shared/config.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { Player } from './player.ts';
import type { GameOpts } from './game.ts';
import { parseGame } from './protocol.ts';
import { Room } from './room.ts';

/** opts.force: ép một trò hay câu đố khi chơi thử (`?thu=blind`), hoặc vào thẳng một tầng kể cả của chương còn ẩn (`?thu=c3:1`) */
export const makeDungeon = (opts: GameOpts = {}): GameDef<Player, Room> => ({
  id: 'dungeon', dt: DT, parse: parseGame,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock, settings) => new Room(code, buildFloor, clock, settings, opts),
});
export const dungeon = makeDungeon();
