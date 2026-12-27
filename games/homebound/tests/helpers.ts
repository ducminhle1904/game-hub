// Đồ dùng chung cho test: bản đồ phẳng và cách đẩy input.
import { Core } from '../server/core.ts';
import { Foes } from '../server/foes.ts';
import { buildMap } from '../shared/map.ts';
import type { Circle, MapData } from '../shared/map.ts';
import type { Input } from '../shared/types.ts';
import { World } from '../shared/world.ts';
import { setup } from '../tools/bots.ts';
import type { Player } from '../server/player.ts';

export const flat = (solids: Circle[] = []): MapData => ({ ...buildMap(1), height: () => 0, solids, nests: [{ x: 40, z: 40 }], core: { x: 30, z: 0 } });
export const input = (q: number, o: Partial<Input> = {}): Input => ({ q, b: 0, mx: 0, mz: 0, yaw: 0, pit: 0, v: 0, ...o });

/** phòng trên đất phẳng, không quái */
export function arena(size: number, solids: Circle[] = []) {
  const t = setup(size, 1), g = t.game;
  g.world = new World(flat(solids));
  g.core = new Core(g.world);
  g.foes = new Foes(g);
  g.foes.list = [];
  let q = 0;
  /** chạy sec giây, mỗi tick mỗi người một input */
  const run = (sec: number, each: (p: Player, k: number) => Partial<Input> = () => ({})) => {
    for (let n = Math.round(sec * 60); n > 0; n--) {
      t.players.forEach((p, k) => { if (!p.awaySince) g.input(p, [input(++q, each(p, k))]); });
      t.tick();
    }
  };
  return { ...t, run };
}
