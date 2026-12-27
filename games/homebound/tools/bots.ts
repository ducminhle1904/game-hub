// Bot chơi trọn vòng bằng input như người: đi lối mòn, bắn quái, cứu nhau, khiêng lõi về. Dùng cho sim.ts và test.
import { wrap } from '@hub/core/math.ts';
import { BODY, CORE, DT, FOE } from '../shared/config.ts';
import { PATH } from '../shared/map.ts';
import { BTN } from '../shared/types.ts';
import type { GameEvent, Input, V2 } from '../shared/types.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';

const LEN = PATH.slice(1).map((b, i) => Math.hypot(b.x - PATH[i].x, b.z - PATH[i].z));
/** chiều dài dọc lối tới hình chiếu của p */
function along(p: V2): number {
  let best = Infinity, s = 0, at = 0;
  for (let i = 0; i < LEN.length; i++) {
    const a = PATH[i], b = PATH[i + 1], t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / LEN[i] ** 2));
    const d = Math.hypot(p.x - a.x - (b.x - a.x) * t, p.z - a.z - (b.z - a.z) * t);
    if (d < best) { best = d; at = s + LEN[i] * t; }
    s += LEN[i];
  }
  return at;
}
function point(s: number): V2 {
  for (let i = 0; i < LEN.length; i++) {
    if (s <= LEN[i] || i === LEN.length - 1) {
      const a = PATH[i], b = PATH[i + 1], t = Math.min(1, Math.max(0, s / LEN[i]));
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    }
    s -= LEN[i];
  }
  return PATH[0];
}

/** số giả ngẫu nhiên tất định trong -0,5..0,5 */
const jitter = (now: number, id: number) => { const x = Math.sin(Math.floor(now * 4) * 12.9898 + id * 78.233) * 43758.5453; return x - Math.floor(x) - 0.5; };

interface Bot { p: Player; q: number; seen: number; stuck: number; side: number; lx: number; lz: number }
export interface Result { done: boolean; time: number; downs: number; slips: number }

export function setup(size: number, seed: number) {
  const clock = { now: 1 }, room = new Room('TEST', clock, seed), events: GameEvent[] = [];
  const players = Array.from({ length: size }, (_, i) => {
    const p = new Player(i + 1, `bot${i + 1}`, i, false);
    room.join(p);
    return p;
  });
  // không ai nối thật nên đọc sự kiện ngay tại nguồn
  const ev = room.game.ev.bind(room.game);
  room.game.ev = (e) => { events.push(e); ev(e); };
  const tick = () => { clock.now += DT; room.tick(); };
  return { clock, room, game: room.game, players, events, tick };
}

function think(t: ReturnType<typeof setup>, bot: Bot, rank: number): Input {
  const { game } = t, p = bot.p, m = p.m, c = game.core;
  const i: Input = { q: ++bot.q, b: 0, mx: 0, mz: 0, yaw: m.yaw, pit: 0, v: game.now - 0.1 };
  if (p.down) return i;
  const dist = (a: V2) => Math.hypot(a.x - m.x, a.z - m.z);
  const go = (to: V2, stop = 0.2) => {
    const d = dist(to);
    if (d <= stop) return;
    i.mx = (to.x - m.x) / d; i.mz = (to.z - m.z) / d;
  };
  const tap = () => { if (!(p.held & BTN.USE)) i.b |= BTN.USE; };
  const carrying = c.holds(p.id), duo = carrying && !!c.b;

  // quái gần nhất nhìn thấy được
  let foe = null, near = 12;
  for (const f of game.foes.list) {
    const d = dist(f);
    if (f.st === 5 || d >= near) continue;
    const dx = f.x - m.x, dy = f.y + FOE.h / 2 - m.y - BODY.muzzle, dz = f.z - m.z, l = Math.hypot(dx, dy, dz);
    if (game.world.rayGround({ x: m.x, y: m.y + BODY.muzzle, z: m.z }, { x: dx / l, y: dy / l, z: dz / l }, l) < l - FOE.r) continue;
    near = d; foe = f;
  }
  bot.seen = foe ? bot.seen + DT : 0;
  const threat = !!foe && near < (carrying ? 8 : 13);

  const downed = t.players.find((q) => q !== p && q.down && dist(q.m) < 25);
  const helper = downed && t.players.filter((q) => !q.down).sort((a, b) => Math.hypot(a.m.x - downed.m.x, a.m.z - downed.m.z) - Math.hypot(b.m.x - downed.m.x, b.m.z - downed.m.z))[0] === p;
  /** hai người đầu khiêng, còn lại hộ tống */
  const porter = rank < 2;

  if (threat) {
    // người khiêng đôi cứ đi, để người hộ tống lo; không có hộ tống thì đặt xuống mà bắn
    if (carrying && (t.players.length === rank + 1 || !duo || near < 5)) tap();
    if (bot.seen > 0.45) {
      const at = game.foes.past(foe!, i.v), dx = at.x - m.x, dz = at.z - m.z;
      // tay người: lệch ngắm đổi 4 lần mỗi giây
      i.yaw = Math.atan2(dx, dz) + jitter(game.now, p.id) * 0.14;
      i.pit = Math.atan2(at.y + FOE.h / 2 - m.y - BODY.muzzle, Math.hypot(dx, dz));
      if (!carrying) i.b |= BTN.FIRE;
    }
    // lùi ra khi quái áp sát
    if (near < 4 && !duo) go({ x: m.x * 2 - foe!.x, z: m.z * 2 - foe!.z });
  }
  if (helper && !(threat && near < 7)) {
    if (carrying) tap();
    else if (dist(downed!.m) > 1.4) go(downed!.m);
    else { i.mx = i.mz = 0; i.b |= BTN.USE; }
  } else if (!threat || duo) {
    if (carrying) {
      if (t.players.length > 1 && !duo) {
        // chờ người thứ hai tới đỡ
      } else {
        // đủ xa để không đứng lại ở chỗ lối gập góc
        go(point(along(c) - 5));
        if (along(c) < 2) go(game.world.map.dock);
        if (duo) {
          // giữ khoảng cách vừa tay, người sau bám theo người trước
          const mate = game.host.players.get(c.a === p.id ? c.b : c.a)!, d = dist(mate.m), k = (d - CORE.rest) * 1.2;
          if (d > 0.01) { i.mx += ((mate.m.x - m.x) / d) * k; i.mz += ((mate.m.z - m.z) / d) * k; }
        }
      }
    } else if (porter) {
      if (dist(c) < CORE.grab - 0.2 && Math.abs(m.y - c.y) < 1.5) { if (!c.b) tap(); }
      else if (dist(c) < 6) go(c);
      else go(point(along(m) + (along(c) > along(m) ? 3 : -3)));
      // đi đường xa thì chạy
      if (dist(c) > 8) i.b |= BTN.RUN;
    } else {
      const lead = t.players[0];
      if (dist(lead.m) > 3) { go(point(along(m) + Math.sign(along(lead.m) - along(m)) * 3)); if (dist(lead.m) < 7) go(lead.m); if (dist(lead.m) > 8) i.b |= BTN.RUN; }
    }
  }
  // kẹt vào đá thì lách ngang một lúc
  const moved = Math.hypot(m.x - bot.lx, m.z - bot.lz);
  bot.lx = m.x; bot.lz = m.z;
  if ((i.mx || i.mz) && moved < 0.008) { if ((bot.stuck += DT) > 0.5) { bot.stuck = -0.6; bot.side = -bot.side; } } else if (bot.stuck > 0) bot.stuck = 0;
  if (bot.stuck < 0) {
    bot.stuck = Math.min(0, bot.stuck + DT);
    const a = Math.atan2(i.mx, i.mz) + (bot.side * Math.PI) / 2;
    i.mx = Math.sin(a); i.mz = Math.cos(a);
  }
  const l = Math.hypot(i.mx, i.mz);
  if (l > 1) { i.mx /= l; i.mz /= l; }
  i.yaw = wrap(i.yaw);
  return i;
}

export function play(size: number, seed: number, maxSec = 600): Result {
  const t = setup(size, seed);
  const bots: Bot[] = t.players.map((p) => ({ p, q: 0, seen: 0, stuck: 0, side: 1, lx: 0, lz: 0 }));
  const start = t.clock.now;
  while (!t.game.core.docked && t.clock.now - start < maxSec) {
    bots.forEach((b, rank) => t.game.input(b.p, [think(t, b, rank)]));
    t.tick();
  }
  return {
    done: !!t.game.core.docked, time: t.clock.now - start,
    downs: t.events.filter((e) => e.e === 'down').length,
    slips: t.events.filter((e) => e.e === 'drop' && e.why === 'strain').length,
  };
}
