// Nhiệm vụ chung cả phòng: đơn hàng, việc bất chợt và nồi canh. Thuần, chạy ở server.
// Mọi hàm đọc địa hình của đảo hiện tại nên phải gọi trong withIsle.
import { clamp, damp } from '@hub/core/math.ts';
import { CHEST, CRATE, ISLE_PAY, JOB_GAP, JOBS, ORDER, POT, RING } from '../../shared/coop.ts';
import type { CoopEvent, GiantLine, Job, JobKind, Order, OrderLine, PotState, Pose } from '../../shared/coop.ts';
import type { Catch, IsleId, Lure, SpeciesId } from '../contracts.ts';
import { validWater } from './cast.ts';
import { SPECIES } from './data.ts';
import { kgOf } from './economy.ts';
import { DECKS, groundAt, heightAt, ISLE, OBSTACLES, onDeck, POI } from './island.ts';

/** Người đang online, đúng những gì luật cần biết. */
export interface Member { id: number; pose: Pose | null; lure: Lure | null; fight: unknown }
export interface Missions {
  /** null khi dưới 2 người hoặc đang nghỉ giữa hai đơn */ readonly order: Order | null;
  readonly job: Job | null;
  readonly pot: PotState;
  /** busy: đang có mực hoặc thanh mực đầy, không mở việc mới */ step(dt: number, busy: boolean): void;
  /** con cá vừa lên bờ; share: người kéo cùng và người vợt */ landed(by: number, share: readonly number[], c: Catch, night: boolean): void;
  /** quăng xuống (x, z); true = trúng thùng hàng, lát nữa gọi hook */ cast(id: number, x: number, z: number): boolean;
  hook(id: number): void;
  /** thu dây, rời phòng: gỡ dây khỏi thùng */ leave(id: number): void;
  addPot(id: number, species: SpeciesId): void;
  /** đi đảo: bỏ đơn và việc; all = làm lại cả nồi */ reset(all?: boolean): void;
  // Lệnh thử máy
  start(k: JobKind): void; finishOrder(): void; cool(): void;
}

// Sức căng và độ mòn dây kéo thùng, cùng cảm giác với sim/giant.ts
const WEAR_AT = 0.75, WEAR = 5, MEND = 0.03;
/** giây hai người cuốn để thùng về tới cầu (chưa kể lúc sóng giật); giây trôi ra hết cỡ khi buông */
const HAUL_SEC = 20, DRIFT_SEC = 45;
/** giây: nghỉ giữa hai đợt sóng, báo trước, giật */
const CALM: [number, number] = [4, 6], WARN = 1, SURGE: [number, number] = [1.5, 2];

/** Mặt đất để đi, giống walkY trong rig/player.ts (file đó kéo theo three nên không import được). */
function walkY(x: number, z: number): number {
  const g = groundAt(x, z);
  return Math.abs(x) <= 1.3 && z > -8.2 && z < -5 ? Math.max(g, 1 - (z + 8.2) * 0.3) : g;
}
/** Chỗ không chôn: đồ do world/ bày chắn kín mà server không biết (đo trên bản dựng thật, đổi cảnh đảo thì đo lại), và quanh rương trang trí. [x, z, bán kính] */
const BLOCKED: Partial<Record<IsleId, [number, number, number][]>> = { bay: [[14, -1.4, 1.8], [-2.1, 19.2, 4]], ruins: [[4.5, 6.7, 3.5]], frost: [[11.5, 14.1, 0.6], [13, 16.1, 0.6], [16, 19.6, 0.6]] };
const chestSpots = new Map<IsleId, { x: number; z: number }[]>();
/** Chỗ chôn được: loang từ chỗ vào game theo đúng luật đi bộ, trên cạn, cách xa chỗ đó ít nhất 14 m, không sát vật cản. */
export function chestCandidates(): { x: number; z: number }[] {
  let out = chestSpots.get(ISLE);
  if (out) return out;
  chestSpots.set(ISLE, (out = []));
  const G = 0.5, from = POI.spawn, seen = new Set<string>();
  const clear = (x: number, z: number, pad: number) => OBSTACLES.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r + pad);
  const queue: [number, number][] = [[0, 0]];
  seen.add('0,0');
  for (let h = 0; h < queue.length; h++) {
    const [i, j] = queue[h], x = from.x + i * G, z = from.z + j * G, y = walkY(x, z);
    if (!onDeck(x, z) && heightAt(x, z) > 0.15 && Math.hypot(x - from.x, z - from.z) >= 14 && clear(x, z, 1) && !BLOCKED[ISLE]?.some(([a, b, r]) => Math.hypot(x - a, z - b) <= r)) out.push({ x, z });
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj, nx = from.x + a * G, nz = from.z + b * G, key = `${a},${b}`;
      if (seen.has(key) || Math.hypot(nx, nz) > 45 || (!onDeck(nx, nz) && walkY(nx, nz) < -0.35) || !clear(nx, nz, 0.3) || walkY(nx, nz) - y > 0.6) continue;
      seen.add(key);
      queue.push([a, b]);
    }
  }
  return out;
}

export function createMissions(rng: () => number, clock: { now: number }, emit: (e: CoopEvent) => void, online: () => readonly Member[]): Missions {
  const rand = (a: number, b: number) => a + (b - a) * rng();
  const pick = <T>(a: readonly T[]) => a[Math.floor(rng() * a.length)];
  const pot: PotState = { by: [], kinds: [], cool: 0 };
  let order: Order | null = null, orderN = 0, orderAt = 0;
  let job: Job | null = null, jobN = 0, jobAt = -1, last: JobKind | null = null, spin = 0;
  // thùng: hướng trôi và khoảng cách xa nhất tính từ đầu cầu; đồng hồ sóng. nhẫn: tâm vòng bơi.
  const crate = { dx: 0, dz: -1, len: 10, z0: -25, timer: 0 }, ring = { x: 0, z: 0, t: 0 };
  /** các trận đang kéo lúc hết giờ: đợi chúng xong rồi mới xử thua */ let overtime: unknown[] | null = null;

  const say = (k: 'new' | 'line' | 'done' | 'late', line = -1, share: number[] = [], all = false, coins = 0) => emit({ e: 'order', k, line, share, all, coins });
  const tell = (k: 'start' | 'step' | 'hook' | 'snap' | 'win' | 'lose', id = 0, share: number[] = [], coins = 0, bait = 0) =>
    emit({ e: 'job', k, job: job!.k, id, share, coins, bait });

  // ── Đơn hàng ──
  function makeOrder(crew: number): Order {
    // Cá thường của đảo, ăn cả ngày và không kén trời, để đơn nào cũng làm được
    const pool = Object.values(SPECIES).filter((s) => !s.legend && s.rarity <= 3 && s.sky === 'any' && s.when === 'any' && s.isles.includes(ISLE));
    // Ngưỡng nặng: trung vị của cỡ khá ở từng loài, chừng một phần ba số cá vượt được
    const heavy = pool.map((s) => kgOf(s.id, s.cm[0] + (s.cm[1] - s.cm[0]) * 0.45)).sort((a, b) => a - b)[Math.floor(pool.length / 2)];
    const kinds: OrderLine['kind'][] = ['species', 'big', 'night', 'kinds'];
    kinds.splice(Math.floor(rng() * kinds.length), 1);
    const lines = kinds.map((kind): OrderLine => {
      const s = kind === 'species' ? pick(pool) : null;
      return {
        kind, species: s && s.id, min: kind === 'big' ? Math.max(0.1, Math.floor(heavy * 10) / 10) : 0,
        goal: kind === 'kinds' ? Math.min(crew + 2, pool.length) : s?.rarity === 3 ? crew : crew + 1, have: 0,
      };
    });
    return { n: ++orderN, lines, by: [], ends: clock.now + ORDER.sec, reward: Math.round((rand(80, 160) * ISLE_PAY[ISLE]) / 5) * 5 };
  }
  /** loài đã tính cho dòng 'kinds' */
  const counted = new Set<SpeciesId>();
  function closeOrder() { order = null; orderAt = clock.now + ORDER.gap; }
  function payOrder() {
    const o = order!, share = online().map((p) => p.id), all = share.every((id) => o.by.includes(id));
    say('done', -1, share, all, Math.round(o.reward * (all ? ORDER.all : 1)));
    closeOrder();
  }
  function count(by: number, share: readonly number[], c: Catch, night: boolean) {
    const o = order!;
    let used = false;
    o.lines.forEach((l, i) => {
      if (l.have >= l.goal) return;
      const ok = l.kind === 'species' ? c.species === l.species : l.kind === 'big' ? c.kg >= l.min : l.kind === 'night' ? night : !counted.has(c.species);
      if (!ok) return;
      if (l.kind === 'kinds') counted.add(c.species);
      used = true;
      if (++l.have >= l.goal) say('line', i);
    });
    if (!used) return;
    for (const id of [by, ...share]) if (!o.by.includes(id)) o.by.push(id);
    if (o.lines.every((l) => l.have >= l.goal)) payOrder();
  }

  // ── Việc bất chợt ──
  const endZ = () => Math.min(...DECKS.map((d) => d.z0));
  /** Vùng nước trước cầu, cách chỗ vào game [lo, hi] m (cần tre quăng tới), quanh đó pad m vẫn là nước. */
  function waterSpot(lo: number, hi: number, pad: number): { x: number; z: number } {
    for (let i = 0; i < 300; i++) {
      const x = rand(-9, 9), z = rand(-40, -26), d = Math.hypot(x - POI.spawn.x, z - POI.spawn.z);
      if (d >= lo && d <= hi && [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]].every(([a, b]) => validWater(x + a, z + b))) return { x, z };
    }
    return { x: 0, z: endZ() - 7 };
  }
  function placeCrate(j: Extract<Job, { k: 'crate' }>) {
    const d = CRATE.dock + j.far * (crate.len - CRATE.dock);
    j.x = crate.dx * d; j.z = crate.z0 + crate.dz * d;
  }
  function start(k: JobKind) {
    const ids = online().map((p) => p.id), now = clock.now;
    if (ids.length < 2) return;
    const base = { n: ++jobN, ends: now + JOBS[k].sec };
    last = k; jobAt = -1;
    if (k === 'rush') job = { ...base, k, ...waterSpot(7, 12, 2), have: 0, goal: Math.round(ids.length * 1.5) };
    else if (k === 'relay') job = { ...base, k, ids: ids.length === 2 ? [...ids, ...ids] : ids, i: 0 };
    else if (k === 'crate') {
      const x = rand(-4, 4), z = -rand(9, 11);
      crate.z0 = endZ(); crate.len = Math.hypot(x, z); crate.dx = x / crate.len; crate.dz = z / crate.len; crate.timer = rand(...CALM);
      job = { ...base, k, x: 0, y: 0, z: 0, far: 1, warn: 0, surge: false, lines: [] };
      placeCrate(job);
    } else if (k === 'ring') {
      const s = waterSpot(6, 13, 1.5);
      ring.x = s.x; ring.z = s.z; ring.t = 0;
      job = { ...base, k, x: s.x + 1.2, z: s.z, spotter: ids[spin++ % ids.length], by: 0 };
    } else job = { ...base, k, ...pick(chestCandidates()), dig: 0, on: 0 };
    tell('start');
  }
  function end(k: 'win' | 'lose', id = 0) {
    if (k === 'win') tell(k, id, online().map((p) => p.id), Math.round(JOBS[job!.k].coins * ISLE_PAY[ISLE]), JOBS[job!.k].bait);
    else tell(k, id);
    job = null;
  }
  function leave(id: number) {
    if (job?.k !== 'crate') return;
    const i = job.lines.findIndex((l) => l.id === id);
    if (i >= 0) job.lines.splice(i, 1);
  }
  /** Lượt của người vắng thì bỏ qua; hết lượt là thắng. */
  function turns(j: Extract<Job, { k: 'relay' }>) {
    const here = online();
    while (j.i < j.ids.length && !here.some((p) => p.id === j.ids[j.i])) { j.i++; j.ends = clock.now + JOBS.relay.sec; }
    if (j.i >= j.ids.length) end('win');
  }

  /** Trận của người liên quan tới việc: thay phiên chỉ tính người tới lượt, nhẫn chỉ người đang nhử, đàn cá tính mọi người. */
  const reeling = (j: Job): unknown[] => online().filter((p) => p.fight && (j.k === 'rush' || (j.k === 'relay' && p.id === j.ids[j.i]) || (j.k === 'ring' && p.id === j.by))).map((p) => p.fight);
  function stepCrate(j: Extract<Job, { k: 'crate' }>, dt: number) {
    const here = online();
    for (let i = j.lines.length - 1; i >= 0; i--) if (!here.some((p) => p.id === j.lines[i].id)) j.lines.splice(i, 1);
    // ── Sóng giật: chỉ tính khi đã có dây ──
    if (j.lines.length) crate.timer -= dt;
    if (crate.timer <= 0) {
      if (j.surge) { j.surge = false; crate.timer = rand(...CALM); }
      else if (j.warn) { j.warn = 0; j.surge = true; crate.timer = rand(...SURGE); }
      else { j.warn = 0.01; crate.timer = WARN; }
    }
    if (j.warn) j.warn = clamp(1 - crate.timer / WARN, 0.01, 1);
    let pulling = 0;
    for (const l of j.lines) {
      const i = here.find((p) => p.id === l.id)!.pose, reel = i?.k === 'giant' && i.reel;
      let goal = j.surge ? (reel ? 1.15 : 0.3) : reel ? 0.55 : 0.18;
      if (i?.lower) goal -= 0.1;
      l.tension = clamp(l.tension + (goal - l.tension) * damp(goal > l.tension ? 4 : 5, dt), 0, 1);
      l.wear = clamp(l.wear + dt * (l.tension > WEAR_AT ? (l.tension - WEAR_AT) * WEAR : -MEND), 0, 1);
      if (reel) pulling++;
    }
    for (let i = j.lines.length - 1; i >= 0; i--) if (j.lines[i].wear >= 1) { tell('snap', j.lines[i].id); j.lines.splice(i, 1); }
    // Một người chỉ ghì được thùng tại chỗ, từ hai người mới kéo về; buông hết thì trôi ra
    if (pulling >= 2 && !j.surge) j.far -= (dt / HAUL_SEC) * (1 + 0.1 * (pulling - 2));
    else if (!pulling) j.far = Math.min(1, j.far + dt / DRIFT_SEC);
    if (j.far <= 0) { j.far = 0; placeCrate(j); end('win'); } else placeCrate(j);
  }
  function stepRing(j: Extract<Job, { k: 'ring' }>, dt: number) {
    const here = online(), q = here.find((p) => p.id === j.by);
    if (j.by && !(q && (q.lure || q.fight))) j.by = 0;
    if (!here.some((p) => p.id === j.spotter)) j.spotter = here.find((p) => p.id !== j.by)!.id;
    if (!j.by) {
      ring.t += dt;
      j.x = ring.x + Math.cos(ring.t * 0.4) * 1.2; j.z = ring.z + Math.sin(ring.t * 0.4) * 1.2;
      return;
    }
    const at = q!.fight ? q!.pose?.f : q!.lure;
    if (at) { j.x = at.x; j.z = at.z; }
  }
  function stepChest(j: Extract<Job, { k: 'chest' }>, dt: number) {
    j.on = online().filter((p) => p.pose?.k === 'dig' && Math.hypot(p.pose.x - j.x, p.pose.z - j.z) <= CHEST.r).length;
    j.dig = clamp(j.dig + (j.on >= 2 ? dt : -dt) / CHEST.sec, 0, 1);
    if (j.dig >= 1 - 1e-6) end('win');
  }

  return {
    get order() { return online().length >= 2 ? order : null; },
    get job() { return job; },
    pot,
    start,
    finishOrder() {
      if (!order || online().length < 2) return;
      for (const l of order.lines) l.have = l.goal;
      payOrder();
    },
    cool() { pot.cool = 0; },
    step(dt, busy) {
      const here = online(), now = clock.now, duo = here.length >= 2;
      if (pot.cool && now >= pot.cool) pot.cool = 0;
      // Đủ mọi người (kể cả vì người chưa góp vừa rời) thì nồi chín
      if (duo && pot.by.length && here.every((p) => pot.by.includes(p.id))) {
        const sec = POT.base + POT.each * pot.kinds.length;
        emit({ e: 'pot', k: 'served', id: pot.by[pot.by.length - 1], species: pot.kinds[pot.kinds.length - 1], sec });
        pot.by = []; pot.kinds = []; pot.cool = now + POT.cool;
      }
      if (!duo) {
        // Còn một mình: đơn ẩn đi, giữ tiến độ và ngừng đếm hạn; việc đang làm thì huỷ
        if (order) order.ends += dt;
        job = null; jobAt = -1;
        return;
      }
      if (order && now >= order.ends) { say('late'); closeOrder(); }
      if (!order && now >= orderAt) { order = makeOrder(here.length); counted.clear(); say('new'); }

      if (!job) {
        if (busy) jobAt = -1;
        else if (jobAt < 0) jobAt = now + rand(...JOB_GAP);
        else if (now >= jobAt) start(pick((Object.keys(JOBS) as JobKind[]).filter((k) => k !== last)));
        return;
      }
      if (job.k === 'relay') turns(job);
      if (!job) return;
      if (now < job.ends) overtime = null;
      else {
        overtime ??= reeling(job);
        if (!here.some((p) => overtime!.includes(p.fight))) return end('lose');
      }
      if (job.k === 'crate') stepCrate(job, dt);
      else if (job.k === 'ring') stepRing(job, dt);
      else if (job.k === 'chest') stepChest(job, dt);
    },
    landed(by, share, c, night) {
      if (online().length < 2) return;
      if (order) count(by, share, c, night);
      const j = job;
      if (!j) return;
      if (j.k === 'rush') {
        j.have++;
        tell('step', by);
        if (j.have >= j.goal) end('win', by);
      } else if (j.k === 'relay' && j.ids[j.i] === by) {
        j.i++; j.ends = clock.now + JOBS.relay.sec;
        tell('step', by);
        turns(j);
      } else if (j.k === 'ring' && j.by === by) end('win', by);
    },
    cast(id, x, z) {
      leave(id);
      if (job?.k === 'ring' && id !== job.spotter) {
        const near = Math.hypot(x - job.x, z - job.z) <= RING.castR;
        if (job.by === id && !near) job.by = 0;
        else if (!job.by && near) { job.by = id; job.x = x; job.z = z; tell('step', id); }
      }
      return job?.k === 'crate' && Math.hypot(x - job.x, z - job.z) <= CRATE.castR;
    },
    hook(id) {
      if (job?.k !== 'crate' || job.lines.some((l: GiantLine) => l.id === id)) return;
      job.lines.push({ id, tension: 0.2, wear: 0 });
      tell('hook', id);
    },
    leave,
    addPot(id, species) {
      if (online().length < 2 || pot.cool || pot.by.includes(id)) return;
      pot.by.push(id);
      if (!pot.kinds.includes(species)) pot.kinds.push(species);
      emit({ e: 'pot', k: 'add', id, species, sec: 0 });
    },
    reset(all = false) {
      order = null; orderAt = 0; job = null; jobAt = -1;
      if (all) { pot.by = []; pot.kinds = []; pot.cool = 0; }
    },
  };
}
