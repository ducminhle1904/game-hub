// Bot chơi Sông Bạch Hạc: lái tới cửa đúng ở câu đố; trong trận thì lùa đá vào quái, né đá, sang vớt hàng, ném thùng nổ. Trả true là đã lo xong lượt này.
import { BTN } from '../../shared/types.ts';
import { ENEMIES, LEVEL, MOVE, RAFT, THROW } from '../../shared/config.ts';
import { GATES, course, forkAt, leftBehind, lockDist, middle, rockDmg } from '../../shared/raft.ts';
import type { FloorRoom, V2 } from '../../shared/types.ts';
import type { Bot } from '../bots.ts';
import type { Foe } from '../sim.ts';

type Side = -1 | 0 | 1;
const SIDES: Side[] = [0, -1, 1];
/** đứng giữa ván lái: cách tâm bè chừng này */
const PLANK = RAFT.w / 2 - RAFT.board / 2;
/** ngại bỏ chỗ đang đứng để đi lái: một mình thì phải đáng mới đi */
const COST = [0.6, 0.2, 0.15, 0.15];
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);
/** người bị chọn ra lái một bên: nửa nhóm, ai gần ván đó nhất */
const crew = (b: Bot, c: V2, side: Side) => [...b.team()].sort((p, q) => Math.abs(p.m.x - c.x - side * PLANK) - Math.abs(q.m.x - c.x - side * PLANK) || p.id - q.id).slice(0, Math.ceil(b.team().length / 2));

export function play(b: Bot): boolean {
  const g = b.g, p = b.p, r = g.active, q = g.raft;
  if (!r && g.floor.raft && p.life === 'up') return reboard(b);
  if (!r || !q || p.life !== 'up' || g.all().some((x) => x.life === 'down' && !x.awaySince)) return false;
  const c = middle(r);
  if (r.puzzle) { fork(b, r, c); return true; }
  if (b.dodge()) return true;
  if (haul(b, r)) return true;
  if (!b.steer || q.end) return false;
  if (g.now >= b.helmAt) { b.helmAt = g.now + 0.35; b.helm = choose(b, r, c); }
  if (!b.helm || !crew(b, c, b.helm).includes(p)) return false;
  b.fight(r);
  const x = c.x + b.helm * PLANK, d = x - p.m.x;
  // vẫn đánh, chỉ chân là bước về ván
  if (Math.abs(d) > 1.2) { b.out.mx = Math.sign(d); b.out.mz *= 0.6; if (!g.world.free(p.m.x + Math.sign(d) * 0.8, p.m.z, MOVE.radius)) b.go(x, p.m.z + 2, 0.5); }
  else b.out.mx *= 0.3;
  return true;
}

/** Bè chờ vì còn rương trên bãi: bot không quay lại lấy, một người bước xuống rồi lên lại cho bè đi. */
function reboard(b: Bot): boolean {
  const g = b.g, p = b.p, { rooms, dir } = g.floor.raft!, r = g.floor.rooms.find((k) => k.id === rooms.find((id) => !g.done.has(id)));
  if (!r || b.team()[0] !== p || !leftBehind(g.floor, g.objs.values(), r.id)) return false;
  const c = middle(r), on = Math.abs(p.m.x - c.x) < RAFT.w / 2 && Math.abs(p.m.z - c.z) < RAFT.d / 2;
  if (!on) { b.boardAt = 0; return false; }
  // lên đủ lâu mà bè chưa đi mới quay xuống; ra hẳn ngoài mép bè rồi `travel` tự đưa lên lại
  if (!b.boardAt) b.boardAt = g.now + 6;
  if (g.now < b.boardAt) return false;
  b.go(r.doors.map((id) => g.obj(id)).find((d) => (d.z - c.z) * dir < 0)?.x ?? c.x, c.z - dir * (RAFT.d / 2 + 2), 0.5);
  return true;
}

/** Chọn bên để lái: thử cả ba cách rồi lấy cách đá trúng nhiều quái và ít người nhất. */
function choose(b: Bot, r: FloorRoom, c: V2): Side {
  // một mình thì Kẻ Chống Sào kéo huỷ hết: lo hạ nó đã
  if (b.g.alive().length === 1 && [...b.g.foes.values()].some((f) => f.kind === 'poler' && !f.dead)) return 0;
  const g = b.g, q = g.raft!, foe = rockDmg(g.size), plan = course(g.floor, r.id), warn = lockDist(RAFT.rock.warn * LEVEL.windup[g.level]);
  const rock = plan.rocks.find((k) => q.dist < k.at - warn), left = rock ? (rock.at - warn - q.dist) / RAFT.speed : 99;
  if (rock && left < RAFT.rock.wake) {
    let best: Side = 0, top = -Infinity;
    for (const side of SIDES) {
      const team = crew(b, c, side), walk = side ? Math.max(0, ...team.map((p) => Math.abs(c.x + side * (RAFT.w / 2 - RAFT.board) - p.m.x) * (side * (p.m.x - c.x) > RAFT.w / 2 - RAFT.board ? 0 : 1))) / MOVE.speed : 0;
      const off = side ? Math.max(-RAFT.half, Math.min(RAFT.half, q.off + side * RAFT.steer * Math.max(0, left - walk))) : q.off - Math.sign(q.off) * Math.min(Math.abs(q.off), RAFT.back * left);
      const lane = c.x + rock.x - off;
      let score = (side ? -COST[Math.min(4, g.alive().length) - 1] : 0) - (Math.abs(off) > RAFT.half - RAFT.near ? 0.4 : 0);
      for (const f of g.foes.values()) {
        if (f.dead) continue;
        const near = team.reduce((a, p) => (dist(p.m, f) < dist(a.m, f) ? p : a), team[0]), to = side ? c.x + side * PLANK : near.m.x;
        // quái đánh gần thì chạy theo người
        const melee = ENEMIES[f.kind].reach < 5, step = melee ? Math.min(Math.abs(to - f.x), ENEMIES[f.kind].speed * (left + 0.5)) : 0, x = f.x + Math.sign(to - f.x) * step;
        if (Math.abs(x - lane) < RAFT.rock.w / 2 + f.r) score += f.hp <= foe ? 1 : 0.6;
      }
      // kéo đá qua chỗ đồng đội đứng thì có người không kịp né
      for (const p of g.alive()) if (Math.abs((side && team.includes(p) ? c.x + side * PLANK : p.m.x) - lane) < RAFT.rock.w / 2 + 0.5) score -= 0.5;
      if (score > top) { top = score; best = side; }
    }
    return best;
  }
  const box = plan.goods.find((k) => q.dist < k.at && k.at - q.dist < RAFT.goods.see);
  if (box && q.off * box.side < RAFT.goods.reach + 0.5) return box.side;
  return 0;
}

/** Thùng nổ, bình dầu trên bè: người gần nhất bốc lên ném vào chỗ đông quái. */
function haul(b: Bot, r: FloorRoom): boolean {
  const g = b.g, p = b.p, live = [...g.foes.values()].filter((f) => !f.dead && f.spawn <= g.now);
  const count = (f: Foe) => live.filter((e) => dist(e, f) < 3).length;
  const mark = live.reduce<Foe | null>((a, f) => (!a || count(f) > count(a) ? f : a), null);
  if (p.carry >= 0) {
    if (!mark) return false;
    if (dist(p.m, mark) > THROW.range - 0.5) b.go(mark.x, mark.z, THROW.range - 1);
    else { b.face(mark.x, mark.z); b.tap(BTN.A); }
    return true;
  }
  if (!mark || count(mark) < 2 || live.some((f) => dist(f, p.m) < 3.5)) return false;
  const o = [...g.objs.values()].find((k) => (k.kind === 'barrel' || k.kind === 'oil') && k.st === 0 && k.room === r.id);
  if (!o || b.team().some((q) => q !== p && dist(q.m, o) < dist(p.m, o)) || dist(p.m, o) > 9) return false;
  if (b.go(o.x, o.z, 1.6)) { b.face(o.x, o.z); b.tap(BTN.USE); }
  return true;
}

function fork(b: Bot, r: FloorRoom, c: V2): void {
  const g = b.g, q = g.raft!, c0 = course(g.floor, r.id), k = c0.forks[forkAt(c0, q.dist)];
  const want = k && !q.end ? k.mid + GATES[k.gate] - q.off : 0, side = Math.abs(want) > 1 ? Math.sign(want) : 0;
  b.go(c.x + side * PLANK, c.z + (b.team().indexOf(b.p) - 1.5) * 1.5, 0.6);
}
