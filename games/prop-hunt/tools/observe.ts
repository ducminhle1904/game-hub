// "Người quan sát": vào xem một trận bot, soi snapshot xem prop đứng yên có rung không, và chỗ trốn có hợp lý không.
// Chạy: npx tsx tools/observe.ts [số trận mỗi map]
import { DT } from '../shared/config.ts';
import { MAPS, buildMap } from '../shared/maps/index.ts';
import { F } from '../shared/types.ts';
import type { ServerMsg, SnapPlayer } from '../shared/types.ts';
import { newPlayerId } from '@hub/core/server/player.ts';
import { Room } from '../server/room.ts';
import { Player } from '../server/player.ts';

const per = Number(process.argv[2] ?? 4), maps = { ids: MAPS.map((m) => m.id), build: buildMap };
let segments = 0, samples = 0, jitter = 0, spots = 0, door = 0, alone = 0, aligned = 0, grouped = 0, unhidden = 0;
const places = new Map<string, Set<string>>();
for (const map of maps.ids) for (let r = 0; r < per; r++) {
  const clock = { now: 0 };
  const room = new Room('OBS', maps, clock, { map, fill: 7, rounds: 1 });
  room.start();
  const still = new Map<number, { n: number; key: string }>();
  let snap: SnapPlayer[] = [];
  room.join(new Player(newPlayerId(), 'xem', 0, false, (s) => {
    const m = JSON.parse(s) as ServerMsg;
    if (m.t !== 's') return;
    snap = m.p;
    for (const p of m.p) {
      // LOCK + chạm đất = bot đang đứng im (trên không = đang rơi/bị hất); bỏ qua 1 giây đầu
      if (!(p.f & F.LOCK) || !(p.f & F.GROUND) || p.f & (F.DEAD | F.STUN)) { still.delete(p.id); continue; }
      const key = `${p.x},${p.y},${p.z},${p.yaw},${p.d}`, s0 = still.get(p.id);
      if (!s0) { still.set(p.id, { n: 1, key }); continue; }
      s0.n++;
      if (s0.n === 30) { s0.key = key; segments++; }
      else if (s0.n > 30) { samples++; if (s0.key !== key) { jitter++; if (process.env.VERBOSE) console.log(map, s0.n, s0.key, "->", key, p.f, clock.now.toFixed(2)); s0.n = 0; } }
    }
  }));
  const g = room.game, m = g.map;
  let looked = false;
  while (g.phase === 'hide' || g.phase === 'hunt') {
    clock.now += DT; room.tick();
    if (looked || (g.phase as string) !== 'hunt') continue;
    looked = true;
    for (const s of snap) {
      const p = room.players.get(s.id)!;
      if (p.team !== 'prop') continue;
      if (!s.d || !(s.f & F.LOCK)) { unhidden++; continue; }
      spots++;
      if (m.interact.some((i) => (i.kind === 'door' && Math.hypot(i.x - s.x, i.z - s.z) < 2) || (i.kind === 'teleport' && Math.hypot(i.x - s.x, i.z - s.z) < 2.2))
        || m.zones.some((z) => z.kind === 'pad' && Math.abs(z.x - s.x) < z.hx && Math.abs(z.z - s.z) < z.hz)) door++;
      const same = m.placed.filter((q) => q.m === s.d && Math.hypot(q.x - s.x, q.z - s.z) < 6);
      if (same.length) {
        grouped++;
        if (same.some((q) => { const a = s.yaw - (q.r * Math.PI) / 180; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.02; })) aligned++;
      } else if (!m.placed.some((q) => q.solid && Math.hypot(q.x - s.x, q.z - s.z) < 3)) alone++;
      const set = places.get(`${map}`) ?? new Set();
      places.set(map, set.add(`${Math.round(s.x)},${Math.round(s.z)}`));
    }
  }
}
console.log(`đứng im: ${segments} đoạn, ${samples} snapshot so sánh, rung = ${jitter}`);
console.log(`chỗ trốn lúc bắt đầu săn: ${spots} (chưa nấp: ${unhidden}), ở cửa/cổng/bệ: ${door}, có món cùng loại gần: ${grouped}, thẳng hàng: ${aligned}, trơ trọi: ${alone}`);
console.log(`chỗ khác nhau: ${[...places.values()].reduce((n, s) => n + s.size, 0)}/${spots}`);
