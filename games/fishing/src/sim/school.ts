import type { Angler, Env, FishAgent, LegendId, Lure, School, SchoolEvent, SpeciesId } from '../contracts.ts';
import { isActive } from './active.ts';
import { validWater } from './cast.ts';
import { SPECIES } from './data.ts';
import { habitat, type Spot } from './habitat.ts';
import { HABITS, rhythm, ROAM, type Habit, type Rhythm } from './habits.ts';
import { kgOf } from './economy.ts';
import { coastR, depthAt, ISLE } from './island.ts';
import { clamp, smooth, wrap } from '@hub/core/math.ts';

interface Fish extends FishAgent { tx: number; tz: number; timer: number; cool: number; nibbles: number; age: number; gone: boolean; orbit: number; /** giờ hẹn cắn (huyền thoại, hướng dẫn), 0 = không hẹn */ biteAt: number; /** mồi sai: lại gần rồi bỏ đi */ wrong: boolean; home: Spot | null; /** giây còn ở lại chỗ này */ stay: number; /** giây còn lại của cú lao săn mồi */ dash: number }

const NOTICE = 7;
/** Cá sống quanh người chơi trong vòng này; cá mới bơi vào từ xa hơn FRESH; trôi quá LOST thì bỏ. */
const AREA = 38, FRESH = 14, LOST = 46, CAP = 26, CAP_MORE = 6;
const ALL = Object.values(SPECIES);
/** Mồi rơi cách xoáy nước trong khoảng này thì huyền thoại để ý. */
const OMEN_R = 5;
/** Vùng mồi chung: tầm để ý, thời gian chờ còn lại, cá đổi đích về vùng khi ở trong tầm PULL. */
const CHUM_NOTICE = 2, CHUM_WAIT = 0.45, CHUM_PULL = 20, CHUM_SHARE = 0.5;
/** Mồi trong vùng: cá lao tới (nhanh gấp mấy lần, giây tới nơi), chỉ rỉa một nhịp ngắn rồi cắn. */
const CHUM_RUSH = 2.5, CHUM_ARRIVE = 1.5, CHUM_NIBBLE = 0.5;
/** giây cá bơi tới mồi bình thường */
const ARRIVE = 4;
/** Đàn khơi, cá đi đôi, cá đuối hay ghé ngang trước mặt người câu (VISIT phần số lần đổi đích), cách VISIT_OUT m về phía biển: đứng cầu phải có cá mà ngắm. */
const VISIT = 0.6, VISIT_OUT = 8, VISIT_R = 4;
/** Trừ loài nằm đáy, cá ở vực sâu cũng không xuống quá mức này, để từ cầu còn thấy. */
const DEEPEST = -2.3;
const habitOf = (id: SpeciesId): Habit => HABITS[id] ?? ROAM;
/** Cá săn lao tới làm cá dưới cỡ này dạt ra trong bán kính SCARE; lao săn thì dạt xa hơn. */
const PREY_CM = 60, SCARE = 4, BURST = 6;
/** Người đi lại, chèo thuyền gần hơn SHY m làm cá ở vùng nông hơn SHALLOW m dạt ra; yên CALM giây thì quay lại. */
const SHY = 6, SHALLOW = 3, CALM = 3;
/** đàn khơi: thấy nhau trong SEE m, giữ cách APART m */
const SEE = 9, APART = 1.2;
/** Trạng thái theo mồi của từng người câu. */
interface Line { id: number; wait: number; delay: number; lx: number; lz: number; inWater: boolean; twitches: number[]; lureAt: number; bait: Lure['bait']; /** con vừa nhả mồi, để bù trễ mạng khi giật */ missed: Fish | null; missedAt: number }
const committed = (f: Fish) => f.state === 'approach' || f.state === 'nibble' || f.state === 'bite';
const turnTo = (f: Fish, dx: number, dz: number, max: number) => {
  const d = wrap(Math.atan2(dx, -dz) - f.heading);
  f.heading = wrap(f.heading + clamp(d, -max, max));
};
function clearPath(ax: number, az: number, bx: number, bz: number): boolean {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
  for (let i = 1; i <= n; i++) if (!validWater(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
  return true;
}

export function createSchool(rng: () => number = Math.random): School {
  const agents: Fish[] = [];
  const events: SchoolEvent[] = [], pending: SchoolEvent[] = [], twitched: SchoolEvent[] = [];
  const want = new Map<SpeciesId, number>(), have = new Map<SpeciesId, number>(), block = new Map<SpeciesId, number>();
  /** người đang xét: cá quanh đây sinh, lượn, bỏ chạy theo người này */
  let px = 0, pz = 0, census = 0, isle = ISLE, born = false, turn = 0;
  let crowd: readonly Angler[] = [];
  const lines = new Map<number, Line>();
  let nextId = 1, time = 0, splashT = -99, sx = 0, sz = 0, chum: { x: number; z: number; r: number } | null = null;
  let boss: Fish | null = null, omen: { id: LegendId; x: number; z: number; k: number } | null = null, easy = false;
  const resting = new Map<SpeciesId, number>();
  const beat: Rhythm = { gather: 0, asleep: 0, risen: 0, hunt: 0 };
  let hour = 12;
  /** chỗ từng người đứng và độ ồn do đi lại 0..1 */
  const feet = new Map<number, { x: number; z: number; noise: number }>();
  const line = (id: number): Line => {
    let l = lines.get(id);
    if (!l) lines.set(id, (l = { id, wait: 0, delay: 0, lx: 0, lz: 0, inWater: false, twitches: [], lureAt: 0, bait: 'worm', missed: null, missedAt: -99 }));
    return l;
  };
  /** Đặt (px,pz) là người gần (x,z) nhất; trả khoảng cách, Infinity nếu không có ai. */
  function near(x: number, z: number): number {
    let best = Infinity;
    for (const a of crowd) { const d = Math.hypot(x - a.x, z - a.z); if (d < best) { best = d; px = a.x; pz = a.z; } }
    return best;
  }
  /** Cách mọi người ít nhất min: cá không hiện ra trước mắt ai. */
  const unseen = (x: number, z: number, min: number) => crowd.every((a) => Math.hypot(x - a.x, z - a.z) >= min);
  const inChum = (x: number, z: number) => !!chum && Math.hypot(x - chum.x, z - chum.z) <= chum.r;
  const rand = (a: number, b: number) => a + (b - a) * rng();

  const inZone = (sp: SpeciesId, x: number, z: number) => {
    const d = depthAt(x, z), [lo, hi] = SPECIES[sp].depth;
    return d >= lo && d <= hi && validWater(x, z);
  };
  /** Điểm trong vùng độ sâu, quanh (cx,cz) bán kính r (phải bơi thẳng tới được), hoặc quanh người chơi nếu r = 0. */
  function zonePoint(f: Fish, cx = 0, cz = 0, r = 0, min = 0): boolean {
    for (let i = 0; i < 300; i++) {
      const x = r ? cx + rand(-r, r) : px + rand(-AREA, AREA), z = r ? cz + rand(-r, r) : pz + rand(-AREA, AREA);
      const d = Math.hypot(x - px, z - pz);
      // Thử mãi không ra đúng độ sâu thì nhận bất cứ vùng nước nào
      if (!(i < 250 ? inZone(f.species, x, z) : !r && validWater(x, z))) continue;
      if ((!r && (d > AREA || !unseen(x, z, min))) || (r && !clearPath(cx, cz, x, z))) continue;
      f.tx = x; f.tz = z;
      return true;
    }
    return false;
  }
  /** Chỗ ở đúng loại: ở gần (cx,cz), bơi thẳng tới được, hợp độ sâu; far > 0 thì phải khuất người ít nhất chừng đó. */
  function findHome(f: Fish, kind: Spot['kind'], cx: number, cz: number, far = 0): Spot | null {
    const [lo, hi] = SPECIES[f.species].depth;
    let total = 0, chosen: Spot | null = null;
    for (const s of habitat()) {
      if (s.kind !== kind || s === f.home || -s.y < lo - 1.5 || -s.y > hi + 1.5) continue;
      const d = Math.hypot(s.x - cx, s.z - cz);
      if (d > AREA || (far && !unseen(s.x, s.z, far))) continue;
      // chỗ gần được ưa hơn hẳn: cá ít khi băng cả vịnh
      const w = 1 / (4 + d * d);
      total += w;
      if (rng() * total < w && (far || clearPath(cx, cz, s.x, s.z))) chosen = s;
    }
    return chosen;
  }
  /** Con dẫn đàn (id nhỏ nhất cùng loài đang bơi gần); null = chính nó dẫn. */
  function leader(f: Fish): Fish | null {
    for (const o of agents) {
      if (o === f) return null;
      if (o.species === f.species && o.state === 'wander' && !o.gone && Math.hypot(o.x - f.x, o.z - f.z) < SEE * 2) return o;
    }
    return null;
  }
  /** Chọn đích mới theo lối sống. */
  function retarget(f: Fish, far: boolean) {
    const h = habitOf(f.species), way = h.way, lead = way === 'school' || way === 'pair' || way === 'graze' ? leader(f) : null;
    if (lead) {
      f.home = lead.home; f.timer = rand(1, 2);
      f.tx = lead.tx + Math.cos(f.id * 2.4) * 1.2; f.tz = lead.tz + Math.sin(f.id * 2.4) * 1.2;
      if (validWater(f.tx, f.tz)) return;
    }
    // ghé ngang: điểm phía ngoài khơi của người gần nhất
    if (!far && (way === 'school' || way === 'pair' || way === 'graze' || way === 'roam') && rng() < VISIT) {
      const out = 1 + VISIT_OUT / (Math.hypot(px, pz) || 1);
      if (zonePoint(f, px * out, pz * out, VISIT_R)) return;
    }
    if (h.home) {
      if (!f.home || far || (f.stay <= 0 && way === 'graze') || !clearPath(f.x, f.z, f.home.x, f.home.z)) {
        f.home = findHome(f, h.home, f.x, f.z) ?? f.home;
        f.stay = rand(14, 30);
      }
      if (f.home && clearPath(f.x, f.z, f.home.x, f.home.z)) {
        const a = rand(0, 6.28);
        // cá hề sát hải quỳ; cá phục nằm cạnh đá; cá gặm, cá đôi lượn quanh cụm san hô
        const r = way === 'hug' ? rand(0.1, 0.6) : way === 'ambush' ? f.home.r + 0.3 : f.home.r * rand(0.4, 1.3);
        f.tx = f.home.x + Math.cos(a) * r; f.tz = f.home.z + Math.sin(a) * r;
        f.timer = way === 'ambush' ? rand(10, 20) : way === 'hug' ? rand(1, 2.5) : rand(2, 5);
        if (validWater(f.tx, f.tz)) return;
      }
      f.timer = rand(4, 9);
    }
    // cá bơn phóng một quãng ngắn rồi nằm im
    if (way === 'flat' && !far && zonePoint(f, f.x, f.z, 3)) return;
    if (!zonePoint(f, f.x, f.z, 7)) zonePoint(f);
  }
  /** Lực đẩy khỏi cá săn và người đi lại, cộng vào hướng bơi; trả độ hoảng 0..1. */
  const push = { x: 0, z: 0 };
  function fright(f: Fish): number {
    push.x = 0; push.z = 0;
    if (easy) return 0;
    let panic = 0;
    if (f.cm < PREY_CM) for (const o of agents) {
      if (habitOf(o.species).way !== 'hunt' || o === f || o.gone) continue;
      const ex = f.x - o.x, ez = f.z - o.z, d = Math.hypot(ex, ez), reach = o.dash > 0 ? BURST : SCARE;
      if (d >= reach || d < 0.01) continue;
      const k = 1 - d / reach, hx = Math.sin(o.heading), hz = -Math.cos(o.heading);
      // đài phun nước: dạt sang hai bên đường bơi của cá săn rồi khép lại sau lưng nó; nó lao thì tản bung ra
      const side = hx * ez - hz * ex > 0 ? 1 : -1;
      const out = o.dash > 0 ? 1 : 0.25;
      push.x += (-hz * side + (ex / d) * out) * k * 4; push.z += (hx * side + (ez / d) * out) * k * 4;
      panic = Math.max(panic, k);
    }
    if (depthAt(f.x, f.z) < SHALLOW) for (const p of feet.values()) {
      const ex = f.x - p.x, ez = f.z - p.z, d = Math.hypot(ex, ez);
      if (d >= SHY || d < 0.01 || p.noise <= 0) continue;
      const k = (1 - d / SHY) * p.noise;
      push.x += (ex / d) * k * 4; push.z += (ez / d) * k * 4;
      panic = Math.max(panic, k);
    }
    return panic;
  }
  /** Tâm đường lượn của cá bậc 5: vùng sâu ngoài khơi, cùng phía đảo với người chơi. */
  function orbitAt(f: Fish) {
    const a = Math.atan2(pz, px), r = Math.min(43, Math.max(39, coastR(a) + 16));
    f.tx = Math.cos(a) * r + Math.cos(f.orbit) * 9; f.tz = Math.sin(a) * r + Math.sin(f.orbit) * 4.5;
  }
  function spawn(species: SpeciesId, min: number) {
    const sp = SPECIES[species], cm = sp.cm[0] + (sp.cm[1] - sp.cm[0]) * rng() ** 1.6;
    const f: Fish = {
      id: nextId++, species, cm, kg: kgOf(species, cm), x: 0, z: 0, y: -1, heading: rand(-3.14, 3.14), speed: sp.speed, state: 'wander',
      tx: 0, tz: 0, timer: 0, cool: 0, nibbles: 0, age: rand(0, 20), gone: false, orbit: rand(0, 6.28), biteAt: 0, wrong: false, by: 0, home: null, stay: 0, dash: 0,
    };
    if (sp.legend) {
      // Hiện lên từ dưới sâu ngay tại xoáy nước
      f.x = f.tx = sp.legend.spot.x; f.z = f.tz = sp.legend.spot.z; f.y = -depthAt(f.x, f.z) + 0.5;
      agents.push(boss = f);
      return;
    }
    let ok = false;
    if (sp.rarity === 5) for (let i = 0; i < 12 && !ok; i++) {
      orbitAt(f);
      ok = validWater(f.tx, f.tz) && unseen(f.tx, f.tz, min);
      if (!ok) f.orbit += 0.55;
    }
    const h = habitOf(species);
    if (!ok && h.home) {
      const lead = h.way === 'pair' || h.way === 'graze' ? agents.find((o) => o.species === species && o.home && unseen(o.home.x, o.home.z, min)) : undefined;
      f.home = lead?.home ?? findHome(f, h.home, px, pz, min);
      // đúng chỗ ở ngay khi hiện ra, không thì bơi vào từ vùng nước hợp độ sâu
      if (f.home && validWater(f.home.x + 0.3, f.home.z)) { f.tx = f.home.x + 0.3; f.tz = f.home.z; f.stay = rand(14, 30); ok = true; }
    }
    if (!ok && (h.way === 'school' || h.way === 'pair')) {
      const mate = agents.find((o) => o.species === species && !o.gone && unseen(o.x, o.z, min + 1));
      if (mate && validWater(mate.x + 0.8, mate.z + 0.5)) { f.tx = mate.x + 0.8; f.tz = mate.z + 0.5; f.heading = mate.heading; ok = true; }
    }
    if (!ok && !zonePoint(f, 0, 0, 0, min)) return;
    f.x = f.tx; f.z = f.tz;
    f.y = Math.max(-depthAt(f.x, f.z) + (h.way === 'flat' || h.way === 'crab' ? 0.08 : 0.3), -rand(0.6, 2));
    agents.push(f);
  }
  /** Đối chiếu đàn cá với giờ, thời tiết và chỗ người chơi. */
  function populate(env: Env) {
    want.clear(); have.clear();
    let total = 0;
    const cap = CAP + CAP_MORE * Math.max(0, crowd.length - 1);
    // Chia suất theo vòng: loài nào đang hoạt động cũng có ít nhất một con
    for (let round = 1; round <= 4; round++) for (const sp of ALL) {
      if (total >= cap || sp.count < round || !isActive(sp, env, ISLE)) continue;
      want.set(sp.id, round); total++;
    }
    for (let i = agents.length - 1; i >= 0; i--) {
      const f = agents[i];
      if (f === boss) continue;
      if (f.gone || f.state === 'hooked' || committed(f)) { if (!f.gone) have.set(f.species, (have.get(f.species) ?? 0) + 1); continue; }
      if (near(f.x, f.z) > LOST) { agents.splice(i, 1); continue; }
      const n = (have.get(f.species) ?? 0) + 1;
      // Hết giờ: bơi đi xa rồi mới biến mất
      if (n > (want.get(f.species) ?? 0)) { flee(f, px, pz); f.gone = true; f.timer = 8; }
      else have.set(f.species, n);
    }
    for (const [id, n] of want) {
      if (time < (block.get(id) ?? 0)) continue;
      for (let k = have.get(id) ?? 0; k < n && crowd.length && agents.length - (boss ? 1 : 0) < cap; k++) {
        const a = crowd[turn++ % crowd.length];
        px = a.x; pz = a.z;
        spawn(id, born ? FRESH + 0.5 : 5);
      }
    }
    born = true;
  }
  /** Xoáy nước hiện dần, cá huyền thoại lượn quanh; hết điều kiện thì tan và cá lặn. */
  function haunt(dt: number, legend: LegendId | null) {
    const want = legend && time >= (resting.get(legend) ?? 0) ? legend : null;
    if (boss && (boss.gone || !agents.includes(boss))) boss = null;
    const busy = !!boss && (committed(boss) || boss.state === 'hooked');
    if (want && !omen) { const { x, z } = SPECIES[want].legend!.spot; omen = { id: want, x, z, k: 0 }; }
    if (!omen) return;
    if (busy || omen.id === want) {
      omen.k = Math.min(1, omen.k + dt / 4);
      if (!boss) { near(omen.x, omen.z); spawn(omen.id, 0); }
    } else {
      if (boss) { near(boss.x, boss.z); flee(boss, px, pz); boss.gone = true; boss.timer = 3; boss = null; }
      omen.k -= dt / 3;
      if (omen.k <= 0) omen = null;
    }
  }

  function flee(f: Fish, fromX: number, fromZ: number) {
    f.state = 'flee'; f.timer = 2.5; f.cool = 8; f.by = 0;
    f.tx = f.x * 2 - fromX; f.tz = f.z * 2 - fromZ;
  }
  function spook(f: Fish, l: Line, out: SchoolEvent[]) { flee(f, l.lx, l.lz); out.push({ type: 'spook', fish: f, by: l.id }); l.delay = l.wait + rand(1, 2.5); }
  /** Cá thôi để ý mồi, quay lại bơi. */
  function drop(id: number) { for (const f of agents) if (f.by === id && committed(f)) { f.state = 'wander'; f.timer = 0; f.cool = 2; f.by = 0; } }
  function release(id: number, escaped: boolean) {
    const i = agents.findIndex((f) => f.id === id);
    if (i < 0) return;
    const f = agents[i];
    if (f.gone) return;
    const l = lines.get(f.by);
    f.by = 0;
    block.set(f.species, time + 6);
    // Huyền thoại: sổng thì 60 s sau quay lại, đã bắt thì nghỉ 6 phút
    if (f === boss) { resting.set(f.species, time + (escaped ? 60 : 360)); boss = null; }
    if (escaped) { flee(f, l?.lx ?? 0, l?.lz ?? 0); f.gone = true; f.timer = 3; }
    else agents.splice(i, 1);
  }

  /** Tiến một bước nếu còn là nước; bị chặn thì quay đầu dần. */
  function swim(f: Fish, v: number, dt: number): boolean {
    const nx = f.x + Math.sin(f.heading) * v * dt, nz = f.z - Math.cos(f.heading) * v * dt;
    f.speed = v;
    if (validWater(nx, nz)) { f.x = nx; f.z = nz; return true; }
    f.heading = wrap(f.heading + 3 * dt);
    f.speed = 0;
    return false;
  }

  function pick({ lx, lz, bait }: Line, luck: number): Fish | null {
    const reach = inChum(lx, lz) ? NOTICE * CHUM_NOTICE : NOTICE;
    let total = 0, chosen: Fish | null = null;
    for (const f of agents) {
      if (f.state !== 'wander' || f.cool > 0 || f.gone || f === boss || (easy && SPECIES[f.species].rarity > 1)) continue;
      const sp = SPECIES[f.species], d = Math.hypot(f.x - lx, f.z - lz);
      if (d > reach || sp.taste[bait] <= 0 || !clearPath(f.x, f.z, lx, lz)) continue;
      let w = sp.taste[bait] ** 2 / (1 + d * 0.2) / Math.sqrt(sp.rarity);
      if (sp.rarity >= 3) w *= 1 + 1.5 * luck;
      const ds = Math.hypot(f.x - sx, f.z - sz);
      if (time - splashT < 8 && ds >= 1.5 && ds <= 4) w *= 3;
      total += w;
      if (rng() * total < w) chosen = f;
    }
    return chosen;
  }
  /** Không có cá gần: gọi một con tò mò từ xa hơn. */
  function curious({ lx, lz, bait }: Line): Fish | null {
    let best: Fish | null = null, score = Infinity, any: Fish | null = null, far = -1;
    for (const f of agents) {
      if (f.state !== 'wander' || f.gone || f === boss || (easy && SPECIES[f.species].rarity > 1)) continue;
      const d = Math.hypot(f.x - lx, f.z - lz), taste = SPECIES[f.species].taste[bait];
      if (SPECIES[f.species].rarity === 5) continue;
      if (d > far) { far = d; any = f; }
      const s = (d + 3) / (taste * taste + 0.01);
      if (f.cool <= 0 && d < 30 && s < score && clearPath(f.x, f.z, lx, lz)) { score = s; best = f; }
    }
    if (best || !any) return best;
    // Bí đường: đưa con ở xa nhất tới một điểm khuất gần mồi
    for (let i = 0; i < 40; i++) {
      const a = rand(0, 6.28), r = rand(3, 6), x = lx + Math.cos(a) * r, z = lz + Math.sin(a) * r;
      if (clearPath(lx, lz, x, z)) { any.x = x; any.z = z; any.y = -depthAt(x, z) + 0.3; any.cool = 0; return any; }
    }
    return null;
  }

  function step(f: Fish, dt: number) {
    const sp = SPECIES[f.species], h = sp.legend ? ROAM : habitOf(f.species), way = h.way;
    const nocturnal = sp.when === 'night' || !!h.nocturnal;
    f.age += dt;
    f.cool = Math.max(0, f.cool - dt);
    f.stay -= dt;
    f.dash = Math.max(0, f.dash - dt);
    const bottom = -depthAt(f.x, f.z), low = way === 'flat' || way === 'crab';
    let ty = -1.3 + 0.7 * Math.sin(f.age * 0.23 + f.id);
    if (!sp.legend) {
      // tầng nước theo lối sống rồi theo nhịp ngày đêm
      if (low) ty = bottom;
      else if (way === 'hug') ty = bottom + 0.45 + 0.15 * Math.sin(f.age * 1.3 + f.id);
      else if (way === 'ambush') ty = bottom + 0.5;
      else if (way === 'graze') ty = bottom + 0.55 + 0.35 * Math.sin(f.age * 0.6 + f.id);
      else if (way === 'school') ty = -1.2 + 0.25 * Math.sin(f.age * 0.3);
      if (!low) {
        if (nocturnal) ty = bottom + 0.35 + (-0.7 - bottom - 0.35) * beat.risen;
        else ty += (bottom + 0.25 - ty) * beat.asleep;
        ty += (-0.6 - ty) * beat.gather * (nocturnal ? 0 : 1);
        // cá mặt trăng nằm phơi sát mặt nước giữa trưa
        if (way === 'bask') ty += (-0.3 - ty) * smooth(9.5, 11, hour) * (1 - smooth(14, 15.5, hour));
        ty = Math.max(ty, DEEPEST);
      }
    }
    if (f.state === 'wander') {
      f.timer -= dt;
      if (sp.legend) {
        f.orbit += dt * 0.35;
        f.tx = sp.legend.spot.x + Math.cos(f.orbit) * 4; f.tz = sp.legend.spot.z + Math.sin(f.orbit) * 4;
      } else if (sp.rarity === 5) {
        f.orbit += dt * 0.12;
        near(f.x, f.z);
        orbitAt(f);
      } else if (f.timer <= 0 || (way !== 'ambush' && way !== 'flat' && Math.hypot(f.tx - f.x, f.tz - f.z) < (way === 'hug' ? 0.2 : 0.6))) {
        f.timer = rand(4, 9);
        const far = near(f.x, f.z) > AREA;
        const lured = !!chum && Math.hypot(f.x - chum.x, f.z - chum.z) < CHUM_PULL && rng() < CHUM_SHARE && zonePoint(f, chum.x, chum.z, chum.r);
        if (!lured) {
          if (far && !h.home) zonePoint(f);
          else retarget(f, far);
        }
      }
      // cá săn thỉnh thoảng lao một quãng (nhiều nhất lúc chạng vạng); chỉ doạ, không ăn ai
      if (way === 'hunt' && !easy && f.dash <= 0 && rng() < dt * (0.02 + 0.1 * beat.hunt)) f.dash = 1.6;
      let dx = f.tx - f.x, dz = f.tz - f.z;
      const l = Math.hypot(dx, dz) || 1, there = l < 0.3 && (way === 'ambush' || way === 'flat');
      dx /= l; dz /= l;
      const apart = way === 'hug' || way === 'pair' ? 0.5 : way === 'school' || way === 'graze' ? APART : 1.4;
      let ax = 0, az = 0, cx = 0, cz = 0, mates = 0;
      for (const o of agents) {
        const ex = f.x - o.x, ez = f.z - o.z, d = Math.hypot(ex, ez);
        if (o === f || d > SEE) continue;
        if (d < apart && d > 0.01) { const k = (apart - d) / d; dx += ex * k; dz += ez * k; }
        // boids: cùng hướng và tụ về giữa đàn
        if (way === 'school' && o.species === f.species && o.state === 'wander' && !o.gone) { ax += Math.sin(o.heading); az -= Math.cos(o.heading); cx += o.x; cz += o.z; mates++; }
      }
      if (mates) { dx += (ax / mates) * 1.5 + (cx / mates - f.x) * 0.25; dz += (az / mates) * 1.5 + (cz / mates - f.z) * 0.25; }
      const panic = fright(f);
      // cá hề hoảng thì rúc vào hải quỳ chứ không bỏ chạy
      if (way === 'hug' && panic > 0.05 && f.home) { dx = f.home.x - f.x; dz = f.home.z - f.z; }
      else { dx += push.x; dz += push.z; }
      let v = sp.speed * (h.pace ?? 1) * (0.8 + 0.2 * Math.sin(f.age * 0.7));
      if (way === 'squid') v *= 0.35 + 3 * Math.max(0, Math.sin(f.age * 2.6 + f.id)) ** 4;
      else if (way === 'flat') v *= 2.2;
      else if (way === 'graze') v *= Math.sin(f.age * 1.1 + f.id) > 0.3 ? 0.25 : 1.1;
      if (!nocturnal && !sp.legend) v *= 1 - 0.55 * beat.asleep;
      if (f.dash > 0) v *= 2.4;
      if (there && panic < 0.05) f.speed = 0;
      else if (way === 'crab') {
        // bò ngang: thân quay vuông góc với hướng đi
        turnTo(f, -dz, dx, 3 * dt);
        const n = Math.hypot(dx, dz) || 1, nx = f.x + (dx / n) * v * (1 + panic) * dt, nz = f.z + (dz / n) * v * (1 + panic) * dt;
        f.speed = v;
        if (validWater(nx, nz)) { f.x = nx; f.z = nz; } else f.timer = Math.min(f.timer, 0.3);
      } else {
        turnTo(f, dx, dz, (way === 'hug' || panic > 0.1 ? 4 : 1.8) * dt);
        if (!swim(f, v * (1 + 1.5 * panic), dt)) f.timer = Math.min(f.timer, 0.3);
      }
    } else if (f.state === 'flee') {
      f.timer -= dt;
      turnTo(f, f.tx - f.x, f.tz - f.z, 6 * dt);
      swim(f, sp.speed + 2.2 * clamp(f.timer / 2.5, 0, 1), dt);
      ty = f.gone ? -6 : -2;
      if (f.timer <= 0 && !f.gone) { f.state = 'wander'; f.timer = 0; }
    } else if (f.state === 'approach') {
      const l = line(f.by), { lx, lz } = l;
      // Huyền thoại và hướng dẫn có giờ hẹn riêng, không vội theo vùng mồi
      const hot = !easy && !f.biteAt && inChum(lx, lz);
      f.timer += dt;
      const dx = lx - f.x, dz = lz - f.z, d = Math.hypot(dx, dz);
      // dáng tới mồi theo tính: cá ngừ rình rồi lao, cá nóc rụt rè nhích từng quãng
      const way = habitOf(f.species).way, nerve = easy || f.biteAt ? 1 : way === 'school' ? (f.timer < 0.8 ? 0.6 : 1.8) : f.species === 'puffer' ? 1.5 + 0.5 * Math.sin(f.timer * 6) : way === 'hug' ? 0.6 : way === 'ambush' ? 0.6 : 1;
      // Chậm dần khi tới gần, nhưng đến trong khoảng 4 s
      const v = Math.max(Math.min(sp.speed * 1.2, 0.25 + d * 0.5) * (hot ? CHUM_RUSH : 1) * nerve, d / Math.max(0.6, (easy ? 2 : hot ? CHUM_ARRIVE : ARRIVE) - f.timer));
      const move = Math.min(v, Math.max(0, d - 0.3) / dt);
      turnTo(f, dx, dz, (d < 1.5 ? 10 : 4) * dt);
      // Đường đã kiểm tra là thẳng: đi thẳng tới mồi, đầu quay dần
      if (d > 0.3) { f.x += (dx / d) * move * dt; f.z += (dz / d) * move * dt; }
      f.speed = move;
      ty = low && d > 1 ? bottom : -0.6;
      if (f.wrong && d <= 1.3) spook(f, l, events);
      else if (d <= 0.32) {
        f.state = 'nibble'; f.speed = 0;
        f.timer = rand(0.3, 0.7) * (hot ? CHUM_NIBBLE : 1); f.nibbles = f.biteAt ? (easy ? 1 : 2) : hot ? 1 : 1 + Math.floor(rng() * 3);
      }
    } else if (f.state === 'nibble') {
      const { lx, lz } = line(f.by);
      const hot = !easy && !f.biteAt && inChum(lx, lz);
      turnTo(f, lx - f.x, lz - f.z, 4 * dt);
      ty = -0.5;
      f.timer -= dt;
      if (f.timer <= 0) {
        if (f.nibbles-- > 0) {
          events.push({ type: 'nibble', fish: f, by: f.by });
          // Có giờ hẹn thì chia đều thời gian còn lại
          f.timer = f.biteAt ? Math.max(0.4, (f.biteAt - time) / (f.nibbles + 1)) : rand(0.5, 1.4) * (hot ? CHUM_NIBBLE : 1);
        } else { f.state = 'bite'; f.timer = easy ? 2 : 1.1 - (sp.rarity - 1) * 0.1125; events.push({ type: 'bite', fish: f, by: f.by }); }
      }
    } else if (f.state === 'bite') {
      ty = -0.5;
      f.timer -= dt;
      if (f.timer <= 0) {
        const l = line(f.by);
        events.push({ type: 'missed', fish: f, by: f.by }); flee(f, l.lx, l.lz); l.delay = l.wait + rand(1.5, 3);
        l.missed = f; l.missedAt = time;
      }
    }
    const floor = -depthAt(f.x, f.z) + (low ? 0.08 : 0.3), top = way === 'bask' ? -0.3 : -0.4, goal = Math.max(floor, Math.min(top, ty));
    f.y += (goal - f.y) * Math.min(1, dt * 1.5);
    // Nước quá nông thì nằm giữa cột nước
    f.y = floor > top ? Math.min(bottom, -depthAt(f.x, f.z)) / 2 : Math.min(top, Math.max(floor, f.y));
  }

  return {
    agents,
    get omen() { return omen; },
    setChum(z) { chum = z; },
    update(dt, anglers, env, legend, gentle) {
      events.length = 0;
      for (const e of pending) events.push(e);
      pending.length = 0;
      time += dt;
      easy = gentle;
      crowd = anglers;
      hour = env.hour;
      rhythm(hour, beat);
      for (const a of anglers) {
        const p = feet.get(a.id);
        if (!p) { feet.set(a.id, { x: a.x, z: a.z, noise: 0 }); continue; }
        const moved = Math.hypot(a.x - p.x, a.z - p.z);
        // đi lại mới ồn; nhảy cóc (đổi đảo, lên thuyền) không tính
        p.noise = moved > 0.5 * dt && moved < 2 ? 1 : Math.max(0, p.noise - dt / CALM);
        p.x = a.x; p.z = a.z;
      }
      for (const id of feet.keys()) if (!anglers.some((a) => a.id === id)) feet.delete(id);
      if (isle !== ISLE) { isle = ISLE; agents.length = 0; born = false; block.clear(); census = 0; boss = null; omen = null; lines.clear(); }
      // Người đã đi: thả cá đang để ý, cá đang mắc câu coi như sổng
      for (const id of lines.keys()) {
        if (anglers.some((a) => a.id === id)) continue;
        drop(id);
        for (let i = agents.length - 1; i >= 0; i--) if (agents[i].by === id) release(agents[i].id, true);
        lines.delete(id);
      }
      // Chưa có ai thì chưa sinh cá: người đầu tiên vào phải thấy đàn cá ngay
      if (crowd.length && (census -= dt) <= 0) { census = 0.5; populate(env); }
      haunt(dt, gentle ? null : legend);
      for (const a of anglers) {
        const l = line(a.id), lure = a.lure;
        if (!lure) {
          if (l.inWater) drop(a.id);
          l.inWater = false;
          continue;
        }
        l.bait = lure.bait;
        if (!l.inWater || Math.hypot(lure.x - l.lx, lure.z - l.lz) > 0.5) {
          l.wait = 0;
          const attracted = time - splashT < 1 && agents.some((f) => { const d = Math.hypot(f.x - sx, f.z - sz); return d >= 1.5 && d <= 4; });
          l.delay = gentle ? rand(0.5, 1) : attracted ? rand(0.8, 2) : rand(1.2, 3.5);
          l.lureAt = time;
        }
        l.inWater = true; l.lx = lure.x; l.lz = lure.z;
        // Đang có con để ý hoặc đang kéo thì thôi gọi thêm
        if (agents.some((f) => f.by === a.id)) continue;
        l.wait += dt;
        const quick = inChum(l.lx, l.lz) ? CHUM_WAIT : 1;
        // Mồi gần xoáy nước: chỉ huyền thoại được để ý trước
        const lair = boss && SPECIES[boss.species].legend!;
        const called = !!boss && boss.state === 'wander' && boss.cool <= 0 && Math.hypot(l.lx - lair!.spot.x, l.lz - lair!.spot.z) <= OMEN_R;
        if (l.wait < l.delay * quick) continue;
        const f = called ? boss : pick(l, a.luck) ?? (gentle || l.wait >= 5.5 * quick ? curious(l) : null);
        if (f) {
          f.state = 'approach'; f.timer = 0; f.by = a.id; f.wrong = called && lair!.bait !== l.bait;
          f.biteAt = called ? l.lureAt + rand(8, 13) : gentle ? Math.max(time + 2.5, l.lureAt + rand(4.5, 6.5)) : 0;
          events.push({ type: 'interest', fish: f, by: a.id });
        }
        else l.delay = (l.wait + 0.5) / quick;
      }
      for (let i = agents.length - 1; i >= 0; i--) {
        const f = agents[i];
        // Cá đang rời đi: khuất xa hoặc đã lặn đủ lâu
        if (f.gone && f.timer <= 0 && (f.y < -2.5 || f.timer < -6 || near(f.x, f.z) > 20)) { agents.splice(i, 1); continue; }
        if (f.state !== 'hooked') step(f, dt);
      }
      return events;
    },
    twitch(id) {
      twitched.length = 0;
      const l = lines.get(id);
      if (!l?.inWater) return twitched;
      l.twitches.push(time);
      while (l.twitches[0] < time - 2.5) l.twitches.shift();
      const f = agents.find((o) => o.by === id && committed(o));
      if (l.twitches.length > 3) {
        if (f && f.state !== 'bite') spook(f, l, twitched);
        l.delay = Math.max(l.delay, l.wait + 2);
      } else if (!f) l.delay = Math.max(l.wait, l.delay - 1.5);
      else if (f.state === 'nibble') f.timer = Math.max(0.15, f.timer - 0.5);
      return twitched;
    },
    splash(x, z) {
      splashT = time; sx = x; sz = z;
      for (const f of agents) {
        if (f.state === 'hooked' || f.gone || f === boss || Math.hypot(f.x - x, f.z - z) >= 1.2) continue;
        const by = f.by;
        flee(f, x, z);
        pending.push({ type: 'spook', fish: f, by });
      }
    },
    strike(id, grace = 0) {
      const l = lines.get(id), f = agents.find((o) => o.by === id && committed(o));
      if (!f) {
        // Vừa nhả mồi trong khoảng bù trễ: vẫn tính là giật trúng
        const m = l?.missed;
        if (!m || time - l.missedAt > grace || !agents.includes(m) || m.state !== 'flee') return null;
        l.missed = null; m.state = 'hooked'; m.by = id;
        return m;
      }
      if (f.state === 'bite') { f.state = 'hooked'; return f; }
      spook(f, l!, pending);
      return null;
    },
    release,
  };
}
