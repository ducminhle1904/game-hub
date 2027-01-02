// Một lượt của một chương do bot chơi, không qua mạng. balance.ts và test dùng chung.
import { DT, RAFT } from '../shared/config.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import type { ChapterId } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import type { ClassId, Fate, GameEvent, RunStats } from '../shared/types.ts';
import { Bot } from '../server/bots.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';

export interface RunResult {
  size: number; seed: number; win: boolean; time: number; floors: number[]; boss: number; wipes: number;
  /** mô tả chỗ kẹt, rỗng = không kẹt */ stuck: string; deaths: string[]; /** chỗ mất từng lửa hồn */ lost: string[]; stats: RunStats[];
  /** tầng lúc hết lượt, số phận con cọp */ at: number; fate?: Fate;
}
/** không tiến triển quá ngần này giây thì coi là kẹt */
export const STUCK = 60;

export function setupRun(classes: ClassId[], seed: number, level: 0 | 1 | 2 = 1, force?: string, couch = false, chapter: ChapterId = 1) {
  const clock = { now: 0 };
  // chương còn ẩn chỉ vào được bằng phòng thử
  if (CHAPTERS[chapter].hidden) force ??= `c${chapter}`;
  const room = new Room('BOTS', buildFloor, clock, { level, chapter }, { seed: () => seed, force, couch });
  const bots: Bot[] = [];
  classes.forEach((cls, i) => {
    let bot: Bot | null = null;
    const p = new Player(i + 1, `Bot${i + 1}`, 0, false, (s) => bot?.hear(s));
    room.join(p);
    room.handle(p, { t: 'cls', c: cls });
    bot = new Bot(room.game, p, seed * 7 + i);
    bots.push(bot);
  });
  const g = room.game, events: GameEvent[] = [];
  // bỏ việc đóng gói snapshot cho nhanh, chỉ giữ sự kiện
  const raw = g as unknown as { sendSnapshot(): void; events: { e: GameEvent }[]; dirty: Set<number>; draft: { offers: Map<number, string[]> } };
  raw.sendSnapshot = () => { events.push(...raw.events.map((q) => q.e)); raw.events.length = 0; raw.dirty.clear(); };
  room.handle(bots[0].p, { t: 'start' });
  const tick = () => {
    clock.now += DT;
    if (g.phase === 'draft') for (const b of bots) room.handle(b.p, { t: 'pick', i: b.pickBoon(raw.draft.offers.get(b.p.id) ?? []) });
    else for (const b of bots) if (!b.p.awaySince) room.handle(b.p, { t: 'in', i: [b.think()] });
    room.tick();
  };
  return { room, g, clock, bots, events, tick };
}

export function play(classes: ClassId[], seed: number, level: 0 | 1 | 2 = 1, limit = 30 * 60, couch = false, chapter: ChapterId = 1, vote?: Fate | 'none'): RunResult {
  // chương 4: số phận con cọp có sẵn từ đầu lượt, không phải bầu
  const t = setupRun(classes, seed, level, chapter === 4 && vote ? `c4:1:${vote}` : undefined, couch, chapter), { g, clock, events } = t;
  const res: RunResult = { size: classes.length, seed, win: false, time: 0, floors: [], boss: 0, wipes: 0, stuck: '', deaths: [], lost: [], stats: [], at: 1 };
  if (vote !== 'none') for (const b of t.bots) b.vote = vote;
  let floor = 1, floorAt = 0, progress = 0, mark = '', bossAt = 0;
  while (g.running && clock.now < limit) {
    const room = g.active?.name ?? 'đường đi', souls = g.souls;
    t.tick();
    if (g.souls < souls) res.lost.push(`T${g.n} ${room}`);
    for (const e of events) {
      if (e.k === 'down') res.deaths.push(`T${g.n} ${g.active?.name ?? 'đường đi'}`);
      else if (e.k === 'wipe') res.wipes++;
      else if (e.k === 'boss' && e.what === 'intro') bossAt = clock.now;
      else if (e.k === 'boss' && e.what === 'dead') res.boss = clock.now - bossAt;
    }
    events.length = 0;
    if (g.n !== floor || !g.running) { res.floors.push(clock.now - floorAt); floor = g.n; floorAt = clock.now; }
    // tiến triển = sang tầng, xong phòng, đổi phòng, quái bớt máu, giữ xong một phiến mượn chân, bè qua một ngã sông, hoặc cửa hang của kiệu mở thêm
    let hp = 0;
    if (g.active && !g.active.puzzle) for (const f of g.foes.values()) hp += Math.ceil(f.hp / 20);
    const held = g.active?.puzzle?.kind === 'lure' ? g.active.puzzle.plates.filter((id) => g.obj(id).st === 2).length : 0;
    const now = `${g.n}/${g.done.size}/${g.active?.id}/${hp}/${g.souls}/${held}/${g.active?.puzzle && g.raft ? Math.floor(g.raft.dist / RAFT.fork.len) : ''}/${g.floor.kieu ? g.obj(g.floor.kieu.gate.stairs).v : ''}`;
    if (now !== mark) { mark = now; progress = clock.now; }
    else if (clock.now - progress > STUCK) {
      res.stuck = `tầng ${g.n}, ${g.active?.name ?? 'đường đi'}, seed ${seed}, quái ${[...g.foes.values()].map((f) => `${f.kind}@${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' ')}, người ${t.bots.map((b) => `${b.p.cls}:${b.p.life}@${b.p.m.x.toFixed(1)},${b.p.m.z.toFixed(1)}`).join(' ')}`;
      break;
    }
  }
  if (!g.running && !res.floors.length) res.floors.push(clock.now);
  res.win = g.won; res.at = g.n; res.fate = g.fate;
  res.time = clock.now;
  res.stats = t.bots.map((b) => ({ id: b.p.id, name: b.p.name, cls: b.p.cls, ...b.p.stats }));
  return res;
}
