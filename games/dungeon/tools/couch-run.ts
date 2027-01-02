// Một lượt 3 tầng chơi qua đúng đường tay cầm: bot nghĩ như thường, nhưng chỉ tới được game bằng cần và nút.
// Điểm ngắm của bot bị bỏ: Drive phải tự ngắm. Camera và dây vô hình như màn hình thật.
import { PadView } from '@hub/core/pad/wire.ts';
import type { Pad, PadHost } from '@hub/core/pad/screen.ts';
import { PAD } from '../client/src/couch/drive.ts';
import { CouchNet } from '../client/src/couch/net.ts';
import { Bot } from '../server/bots.ts';
import type { Game } from '../server/game.ts';
import type { Player } from '../server/player.ts';
import { CHAPTERS } from '../shared/chapters.ts';
import type { ChapterId } from '../shared/chapters.ts';
import { CLASSES, DT, RAFT } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import type { ClassId, Input, ObjDef, ServerMsg } from '../shared/types.ts';
import type { World } from '../shared/world.ts';
import { phone } from '../tests/couch-phone.ts';
import { STUCK, type RunResult } from './run.ts';

const YAW = Math.PI / 4;
/** bit của Input -> số nút trong gói */
const NUMS: [number, number][] = [[BTN.A, PAD.main], [BTN.DASH, PAD.dash], [BTN.B, PAD.b], [BTN.Q, PAD.q], [BTN.R, PAD.r], [BTN.USE, PAD.act]];
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));

export function setupPads(classes: ClassId[], seed: number, level: 0 | 1 | 2 = 1, chapter: ChapterId = 1) {
  const pads = new Map<number, Pad>();
  const host: PadHost = { code: 'BOTS', url: '', pads, onChange: () => {}, onMsg: () => {}, close: () => {} };
  const net = new CouchNet(() => host, { seed: () => seed, force: CHAPTERS[chapter].hidden && `c${chapter}` });
  let world: World | null = null;
  const events: Extract<ServerMsg, { t: 's' }>['ev'] & object = [];
  net.onMsg = (m) => { if (m.t === 's') events.push(...(m.ev ?? [])); };
  net.ctx = () => {
    const g = game();
    world = g?.world ?? null;
    return { world, camYaw: YAW, aspect: 16 / 9, objs: g ? { [Symbol.iterator]: () => g.objs.values() as Iterator<ObjDef> } : [], live: !!world };
  };
  const game = (): Game | undefined => (net as unknown as { lane: { rooms: Map<string, { game: Game }> } | null }).lane?.rooms.values().next().value?.game;
  net.open();

  const phones = classes.map((_, i) => {
    const view = new PadView(), p = phone((b) => view.feed(b));
    p.send();
    pads.set(i + 1, { id: i + 1, name: `Bot${i + 1}`, skin: 0, route: 'direct', view, send: () => {}, show: () => {}, stats: () => ({ got: 0, lost: 0, rtt: null }) });
    return p;
  });
  host.onChange();
  const pick = (i: number, id: string) => host.onMsg(pads.get(i + 1)!, { t: 'pick', id } as { t: string });
  classes.forEach((c, i) => pick(i, c));
  if (level !== 1 || chapter !== 1) net.send({ t: 'settings', settings: { level, chapter } });
  phones[0].tap(PAD.go);
  net.tick(DT);
  const g = game()!;
  const seats = [...net.seats.values()];
  const bots = seats.map((s, i) => new Bot(g, (net as unknown as { lane: { rooms: Map<string, { players: Map<number, Player> }> } }).lane.rooms.values().next().value!.players.get(s.id)!, seed * 7 + i));
  const held = classes.map(() => 0), seen: string[] = [];

  /** một Input bot muốn gửi -> thao tác trên điện thoại */
  const hands = (k: number, bot: Bot, want: Input) => {
    const ph = phones[k], p = bot.p, s = Math.sin(YAW), c = Math.cos(YAW), press = want.b & ~held[k];
    let x = want.mx * c - want.mz * s, y = -want.mx * s - want.mz * c;
    // đứng yên mà muốn quay mặt đi chỗ khác (bắn cần gạt, đốt chậu): đẩy nhẹ cần về phía đó, như người thật
    if (!want.mx && !want.mz && want.b & (BTN.A | BTN.B) && !g.foes.size && turn(p.m.yaw, want.yaw) > 0.2) {
      x = (Math.sin(want.yaw) * c - Math.cos(want.yaw) * s) * 0.15;
      y = (-Math.sin(want.yaw) * s - Math.cos(want.yaw) * c) * 0.15;
    }
    ph.stick(x, y);
    for (const [bit, n] of NUMS) {
      if (press & bit) ph.press(n);
      else if (held[k] & bit && !(want.b & bit)) ph.release(n);
    }
    held[k] = want.b;
  };

  // lane giới hạn tin theo giờ thật; mô phỏng chạy nhanh hơn nên giờ cũng phải là giờ giả lập
  let wall = Date.now();
  const tick = () => {
    const real = Date.now;
    Date.now = () => wall;
    wall += DT * 1000;
    if (g.phase === 'draft') {
      const offers = (g as unknown as { draft: { offers: Map<number, string[]> } }).draft.offers;
      seats.forEach((s, i) => { if (!s.draft?.done.includes(s.id)) pick(i, String(bots[i].pickBoon(offers.get(s.id) ?? []))); });
    } else bots.forEach((b, i) => hands(i, b, b.think()));
    net.tick(DT);
    // người ở bàn thờ đọc to cho cả nhóm
    for (const s of seats) {
      const raw = s.seer && JSON.stringify(s.seer);
      if (raw && !seen.includes(raw)) { seen.push(raw); if (seen.length > 8) seen.shift(); for (const b of bots) b.hear(raw); }
    }
    Date.now = real;
  };
  return { net, g, bots, phones, events, tick };
}

/** kẹt = quá `limit` giây giả lập mà chưa xong; `stall` giây đầu tiên đứng im được ghi lại để tìm chỗ */
export function playCouch(classes: ClassId[], seed: number, level: 0 | 1 | 2 = 1, limit = 25 * 60, chapter: ChapterId = 1): RunResult {
  const t = setupPads(classes, seed, level, chapter), { g, events } = t;
  const res: RunResult = { size: classes.length, seed, win: false, time: 0, floors: [], boss: 0, wipes: 0, stuck: '', deaths: [], lost: [], stats: [], at: 1 };
  let floor = 1, floorAt = 0, progress = 0, mark = '', bossAt = 0, stall = '';
  const where = () => `tầng ${g.n}, ${g.active?.name ?? 'đường đi'}, seed ${seed}, quái ${[...g.foes.values()].map((f) => `${f.kind}@${f.x.toFixed(1)},${f.z.toFixed(1)}`).join(' ')}, người ${t.bots.map((b) => `${CLASSES[b.p.cls].name}:${b.p.life}@${b.p.m.x.toFixed(1)},${b.p.m.z.toFixed(1)}`).join(' ')}`;
  while (g.running && t.net.time < limit) {
    t.tick();
    const now = t.net.time;
    for (const e of events) {
      if (e.k === 'down') res.deaths.push(`T${g.n} ${g.active?.name ?? 'đường đi'}`);
      else if (e.k === 'wipe') res.wipes++;
      else if (e.k === 'boss' && e.what === 'intro') bossAt = now;
      else if (e.k === 'boss' && e.what === 'dead') res.boss = now - bossAt;
    }
    events.length = 0;
    if (g.n !== floor || !g.running) { res.floors.push(now - floorAt); floor = g.n; floorAt = now; }
    let hp = 0;
    if (g.active && !g.active.puzzle) for (const f of g.foes.values()) hp += Math.ceil(f.hp / 20);
    const key = `${g.n}/${g.done.size}/${g.active?.id}/${hp}/${g.souls}/${g.active?.puzzle && g.raft ? Math.floor(g.raft.dist / RAFT.fork.len) : ''}`;
    if (key !== mark) { mark = key; progress = now; } else if (!stall && now - progress > STUCK) stall = where();
  }
  if (g.running) res.stuck = stall || where();
  if (!g.running && !res.floors.length) res.floors.push(t.net.time);
  res.win = g.won; res.at = g.n; res.fate = g.fate;
  res.time = t.net.time;
  res.stats = t.bots.map((b) => ({ id: b.p.id, name: b.p.name, cls: b.p.cls, ...b.p.stats }));
  return res;
}
