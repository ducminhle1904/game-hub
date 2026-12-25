// Đồ nhỏ thật đi xuyên được, đồ giả cùng loại thì sao? Biến hình thật qua server rồi cho thợ săn đi thẳng qua. npx tsx soft.mts
import { MAPS, buildMap } from '../../shared/maps/index.ts'; import { DT } from '../../shared/config.ts'; import { shapesOf } from '../../shared/catalog.ts';
import { World, newMove } from '../../shared/world.ts'; import { Room, newPlayerId } from '../../server/room.ts'; import { Player } from '../../server/player.ts'; import { setDisguise } from '../../server/abilities.ts';
const prov: any = { ids: MAPS.map((m) => m.id), build: buildMap }; let n = 0, tell = 0, ctl = 0, ctlN = 0; const by: Record<string, number> = {};
for (const M of MAPS) {
  const clock = { now: 0 }, room = new Room('T', prov, clock, { map: M.id, fill: 0, hideTime: 10, huntTime: 420 } as any), ps = [0, 1].map((i) => { const p = new Player(newPlayerId(), 'P' + i, 0, false, () => {}); room.join(p); return p; }); room.start(); const g = room.game, map = buildMap(M.id, 7);
  const [h, p] = ps; h.team = 'hunter'; p.team = 'prop'; g.spawn(h, 0); g.spawn(p, 1); while ((g.phase as string) !== 'hunt') { clock.now += DT; room.tick(); }
  g.map = { ...map, placed: [], blocks: [], solids: [], interact: [], zones: [], movers: [], pickups: [] } as any; g.world = new World(g.map); const seen = new Set<string>();
  for (const q of map.placed) { if (!q.prop || seen.has(q.m + q.solid)) continue; seen.add(q.m + q.solid); const soft = !(q.solid && shapesOf(q.m).length);
    Object.assign(p, { m: newMove({ x: 0, y: 0, z: 0 }), alive: true, lock: true }); setDisguise(g, p, null); setDisguise(g, p, q.m, q); h.m = newMove({ x: -3, y: 0, z: 0 }); h.alive = true; let up = 0;
    const ex = (g as any).fakeSolids?.() ?? null; void ex; for (let k = 0; k < 70; k++) { h.queue?.push?.({ q: k, b: 0, mx: 1, mz: 0, yaw: 0 }); clock.now += DT; room.tick(); up = Math.max(up, h.m.y); }
    const stop = h.m.x < 2 || up > 0.05; if (soft) { n++; if (stop) { tell++; by[q.m] = 1; } } else { ctlN++; if (stop) ctl++; } } }
console.log(`món thật đi xuyên được: ${n} (loại × map); người giả dạng món đó mà cản/nâng thợ săn: ${tell}`, Object.keys(by).slice(0, 12).join('; ')); console.log(`đối chứng, món thật chắn đường: ${ctlN}; người giả dạng cũng chắn: ${ctl}`);
