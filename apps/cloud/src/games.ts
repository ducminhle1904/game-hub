// Game có chơi chung; thêm game thì thêm vào đây và apps/server/index.ts.
import type { GameDef } from '@hub/core/server/lane.ts';
import { padDef } from '@hub/core/server/pads.ts';
import { dungeon } from '@hub/dungeon/server/def.ts';
import { fishing } from '@hub/fishing/server/def.ts';
import { homebound } from '@hub/homebound/server/def.ts';
import { propHunt } from '@hub/prop-hunt/server/def.ts';

export const GAMES: Record<string, GameDef<any, any>> = Object.assign(Object.create(null), { [fishing.id]: fishing, [propHunt.id]: propHunt, [dungeon.id]: dungeon, [homebound.id]: homebound, [padDef.id]: padDef });
