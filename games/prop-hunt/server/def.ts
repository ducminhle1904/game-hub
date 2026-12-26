// Định nghĩa game, không dính gì tới Node: server LAN và Cloudflare cùng dùng.
import type { GameDef } from '@hub/core/server/lane.ts';
import { DT } from '../shared/config.ts';
import { MAPS, buildMap } from '../shared/maps/index.ts';
import type { MapProvider } from './game.ts';
import { Player } from './player.ts';
import { Room } from './room.ts';
import { parseGame } from './protocol.ts';

export const define = (maps: MapProvider): GameDef<Player, Room> => ({
  id: 'prop-hunt', dt: DT, parse: parseGame,
  player: (id, name, skin, out) => new Player(id, name, skin, false, out),
  room: (code, clock, settings) => new Room(code, maps, clock, settings),
});
export const propHunt = define({ ids: MAPS.map((x) => x.id), build: buildMap });
