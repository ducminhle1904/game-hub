// Định nghĩa game, không dính gì tới Node.
import type { GameDef } from '@hub/core/server/lane.ts';
import { DT } from '../shared/config.ts';
import { Player } from './player.ts';
import { parseGame, parseSetup } from './protocol.ts';
import { Room } from './room.ts';

export const homebound: GameDef<Player, Room> = {
  id: 'homebound', dt: DT, parse: parseGame,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock, settings) => new Room(code, clock, undefined, parseSetup(settings)),
};
