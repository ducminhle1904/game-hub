import type { Env, FishAgent, LegendId, Lure, School, SchoolEvent, SpeciesId } from '../contracts.ts';
import { isActive } from './active.ts';
import { validWater } from './cast.ts';
import { SPECIES } from './data.ts';
import { kgOf } from './economy.ts';
import { coastR, depthAt, ISLE } from './island.ts';

interface Fish extends FishAgent { tx: number; tz: number; timer: number; cool: number; nibbles: number; age: number; gone: boolean; orbit: number; /** giờ hẹn cắn (huyền thoại, hướng dẫn), 0 = không hẹn */ biteAt: number; /** mồi sai: lại gần rồi bỏ đi */ wrong: boolean }

const NOTICE = 7;
/** Cá sống quanh người chơi trong vòng này; cá mới bơi vào từ xa hơn FRESH; trôi quá LOST thì bỏ. */
const AREA = 38, FRESH = 14, LOST = 46, CAP = 26;
const ALL = Object.values(SPECIES);
/** Mồi rơi cách xoáy nước trong khoảng này thì huyền thoại để ý. */
const OMEN_R = 5;
const committed = (f: Fish) => f.state === 'approach' || f.state === 'nibble' || f.state === 'bite';
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const turnTo = (f: Fish, dx: number, dz: number, max: number) => {
  const d = wrap(Math.atan2(dx, -dz) - f.heading);
  f.heading = wrap(f.heading + Math.min(max, Math.max(-max, d)));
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
  let px = 0, pz = 0, census = 0, isle = ISLE, born = false;
  const twitches: number[] = [];
  let nextId = 1, time = 0, wait = 0, delay = 0, lx = 0, lz = 0, inWater = false, splashT = -99, sx = 0, sz = 0, bait: Lure['bait'] = 'worm';
  let boss: Fish | null = null, omen: { id: LegendId; x: number; z: number; k: number } | null = null, easy = false, lureAt = 0;
  const resting = new Map<SpeciesId, number>();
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
      if ((!r && (d > AREA || d < min)) || (r && !clearPath(cx, cz, x, z))) continue;
      f.tx = x; f.tz = z;
      return true;
    }
    return false;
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
      tx: 0, tz: 0, timer: 0, cool: 0, nibbles: 0, age: rand(0, 20), gone: false, orbit: rand(0, 6.28), biteAt: 0, wrong: false,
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
      ok = validWater(f.tx, f.tz) && Math.hypot(f.tx - px, f.tz - pz) >= min;
      if (!ok) f.orbit += 0.55;
    }
    if (!ok && !zonePoint(f, 0, 0, 0, min)) return;
    f.x = f.tx; f.z = f.tz;
    f.y = Math.max(-depthAt(f.x, f.z) + 0.3, -rand(0.6, 2));
    agents.push(f);
  }
  /** Đối chiếu đàn cá với giờ, thời tiết và chỗ người chơi. */
  function populate(env: Env) {
    want.clear(); have.clear();
    let total = 0;
    // Chia suất theo vòng: loài nào đang hoạt động cũng có ít nhất một con
    for (let round = 1; round <= 4; round++) for (const sp of ALL) {
      if (total >= CAP || sp.count < round || !isActive(sp, env, ISLE)) continue;
      want.set(sp.id, round); total++;
    }
    for (let i = agents.length - 1; i >= 0; i--) {
      const f = agents[i];
      if (f === boss) continue;
      if (f.gone || f.state === 'hooked' || committed(f)) { if (!f.gone) have.set(f.species, (have.get(f.species) ?? 0) + 1); continue; }
      if (Math.hypot(f.x - px, f.z - pz) > LOST) { agents.splice(i, 1); continue; }
      const n = (have.get(f.species) ?? 0) + 1;
      // Hết giờ: bơi đi xa rồi mới biến mất
      if (n > (want.get(f.species) ?? 0)) { flee(f, px, pz); f.gone = true; f.timer = 8; }
      else have.set(f.species, n);
    }
    for (const [id, n] of want) {
      if (time < (block.get(id) ?? 0)) continue;
      for (let k = have.get(id) ?? 0; k < n && agents.length - (boss ? 1 : 0) < CAP; k++) spawn(id, born ? FRESH + 0.5 : 5);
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
      if (!boss) spawn(omen.id, 0);
    } else {
      if (boss) { flee(boss, px, pz); boss.gone = true; boss.timer = 3; boss = null; }
      omen.k -= dt / 3;
      if (omen.k <= 0) omen = null;
    }
  }

  function flee(f: Fish, fromX: number, fromZ: number) {
    f.state = 'flee'; f.timer = 2.5; f.cool = 8;
    f.tx = f.x * 2 - fromX; f.tz = f.z * 2 - fromZ;
  }
  function spook(f: Fish, out: SchoolEvent[]) { flee(f, lx, lz); out.push({ type: 'spook', fish: f }); delay = wait + rand(1, 2.5); }

  /** Tiến một bước nếu còn là nước; bị chặn thì quay đầu dần. */
  function swim(f: Fish, v: number, dt: number): boolean {
    const nx = f.x + Math.sin(f.heading) * v * dt, nz = f.z - Math.cos(f.heading) * v * dt;
    f.speed = v;
    if (validWater(nx, nz)) { f.x = nx; f.z = nz; return true; }
    f.heading = wrap(f.heading + 3 * dt);
    f.speed = 0;
    return false;
  }

  function pick(luck: number): Fish | null {
    let total = 0, chosen: Fish | null = null;
    for (const f of agents) {
      if (f.state !== 'wander' || f.cool > 0 || f.gone || f === boss || (easy && SPECIES[f.species].rarity > 1)) continue;
      const sp = SPECIES[f.species], d = Math.hypot(f.x - lx, f.z - lz);
      if (d > NOTICE || sp.taste[bait] <= 0 || !clearPath(f.x, f.z, lx, lz)) continue;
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
  function curious(): Fish | null {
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
    const sp = SPECIES[f.species];
    f.age += dt;
    f.cool = Math.max(0, f.cool - dt);
    const bottom = -depthAt(f.x, f.z);
    let ty = -1.3 + 0.7 * Math.sin(f.age * 0.23 + f.id);
    if (f.state === 'wander') {
      f.timer -= dt;
      if (sp.legend) {
        f.orbit += dt * 0.35;
        f.tx = sp.legend.spot.x + Math.cos(f.orbit) * 4; f.tz = sp.legend.spot.z + Math.sin(f.orbit) * 4;
      } else if (sp.rarity === 5) {
        f.orbit += dt * 0.12;
        orbitAt(f);
      } else if (f.timer <= 0 || Math.hypot(f.tx - f.x, f.tz - f.z) < 0.6) {
        f.timer = rand(4, 9);
        if (Math.hypot(f.x - px, f.z - pz) > AREA || !zonePoint(f, f.x, f.z, 7)) zonePoint(f);
      }
      let dx = f.tx - f.x, dz = f.tz - f.z;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      for (const o of agents) {
        const ex = f.x - o.x, ez = f.z - o.z, d = Math.hypot(ex, ez);
        if (o !== f && d < 1.4 && d > 0.01) { const k = (1.4 - d) / d; dx += ex * k; dz += ez * k; }
      }
      turnTo(f, dx, dz, 1.8 * dt);
      if (!swim(f, sp.speed * (0.8 + 0.2 * Math.sin(f.age * 0.7)), dt)) f.timer = Math.min(f.timer, 0.3);
    } else if (f.state === 'flee') {
      f.timer -= dt;
      turnTo(f, f.tx - f.x, f.tz - f.z, 6 * dt);
      swim(f, sp.speed + 2.2 * Math.min(1, Math.max(0, f.timer / 2.5)), dt);
      ty = f.gone ? -6 : -2;
      if (f.timer <= 0 && !f.gone) { f.state = 'wander'; f.timer = 0; }
    } else if (f.state === 'approach') {
      f.timer += dt;
      const dx = lx - f.x, dz = lz - f.z, d = Math.hypot(dx, dz);
      // Chậm dần khi tới gần, nhưng đến trong khoảng 4 s
      const v = Math.max(Math.min(sp.speed * 1.2, 0.25 + d * 0.5), d / Math.max(0.6, (easy ? 2 : 4) - f.timer));
      const move = Math.min(v, Math.max(0, d - 0.3) / dt);
      turnTo(f, dx, dz, (d < 1.5 ? 10 : 4) * dt);
      // Đường đã kiểm tra là thẳng: đi thẳng tới mồi, đầu quay dần
      if (d > 0.3) { f.x += (dx / d) * move * dt; f.z += (dz / d) * move * dt; }
      f.speed = move;
      ty = -0.6;
      if (f.wrong && d <= 1.3) spook(f, events);
      else if (d <= 0.32) {
        f.state = 'nibble'; f.speed = 0;
        f.timer = rand(0.3, 0.7); f.nibbles = f.biteAt ? (easy ? 1 : 2) : 1 + Math.floor(rng() * 3);
      }
    } else if (f.state === 'nibble') {
      turnTo(f, lx - f.x, lz - f.z, 4 * dt);
      ty = -0.5;
      f.timer -= dt;
      if (f.timer <= 0) {
        if (f.nibbles-- > 0) {
          events.push({ type: 'nibble', fish: f });
          // Có giờ hẹn thì chia đều thời gian còn lại
          f.timer = f.biteAt ? Math.max(0.4, (f.biteAt - time) / (f.nibbles + 1)) : rand(0.5, 1.4);
        } else { f.state = 'bite'; f.timer = easy ? 2 : 1.1 - (sp.rarity - 1) * 0.1125; events.push({ type: 'bite', fish: f }); }
      }
    } else if (f.state === 'bite') {
      ty = -0.5;
      f.timer -= dt;
      if (f.timer <= 0) { events.push({ type: 'missed', fish: f }); flee(f, lx, lz); delay = wait + rand(1.5, 3); }
    }
    const floor = -depthAt(f.x, f.z) + 0.3, goal = Math.max(floor, Math.min(-0.4, ty));
    f.y += (goal - f.y) * Math.min(1, dt * 1.5);
    // Nước quá nông thì nằm giữa cột nước
    f.y = floor > -0.4 ? Math.min(bottom, floor - 0.3) / 2 : Math.min(-0.4, Math.max(floor, f.y));
  }

  return {
    agents,
    get omen() { return omen; },
    update(dt, lure, luck, env, focus, legend, gentle) {
      events.length = 0;
      for (const e of pending) events.push(e);
      pending.length = 0;
      time += dt;
      easy = gentle;
      px = focus.x; pz = focus.z;
      if (isle !== ISLE) { isle = ISLE; agents.length = 0; born = false; inWater = false; block.clear(); census = 0; boss = null; omen = null; }
      if ((census -= dt) <= 0) { census = 0.5; populate(env); }
      haunt(dt, gentle ? null : legend);
      let busy = false, hooked = false;
      for (const f of agents) { if (committed(f)) busy = true; if (f.state === 'hooked') hooked = true; }
      if (!lure) {
        if (inWater) for (const f of agents) if (committed(f)) { f.state = 'wander'; f.timer = 0; f.cool = 2; }
        inWater = false;
      } else {
        bait = lure.bait;
        if (!inWater || Math.hypot(lure.x - lx, lure.z - lz) > 0.5) {
          wait = 0;
          const attracted = time - splashT < 1 && agents.some((f) => { const d = Math.hypot(f.x - sx, f.z - sz); return d >= 1.5 && d <= 4; });
          delay = gentle ? rand(0.5, 1) : attracted ? rand(0.8, 2) : rand(1.2, 3.5);
          lureAt = time;
        }
        inWater = true; lx = lure.x; lz = lure.z;
        if (!busy && !hooked) {
          wait += dt;
          // Mồi gần xoáy nước: chỉ huyền thoại được để ý trước
          const lair = boss && SPECIES[boss.species].legend!;
          const called = !!boss && boss.state === 'wander' && boss.cool <= 0 && Math.hypot(lx - lair!.spot.x, lz - lair!.spot.z) <= OMEN_R;
          if (wait >= delay) {
            const f = called ? boss : pick(luck) ?? (gentle || wait >= 5.5 ? curious() : null);
            if (f) {
              f.state = 'approach'; f.timer = 0; f.wrong = called && lair!.bait !== bait;
              f.biteAt = called ? lureAt + rand(8, 13) : gentle ? Math.max(time + 2.5, lureAt + rand(4.5, 6.5)) : 0;
              events.push({ type: 'interest', fish: f });
            }
            else delay = wait + 0.5;
          }
        }
      }
      for (let i = agents.length - 1; i >= 0; i--) {
        const f = agents[i];
        // Cá đang rời đi: khuất xa hoặc đã lặn đủ lâu
        if (f.gone && f.timer <= 0 && (f.y < -2.5 || f.timer < -6 || Math.hypot(f.x - px, f.z - pz) > 20)) { agents.splice(i, 1); continue; }
        if (f.state !== 'hooked') step(f, dt);
      }
      return events;
    },
    twitch() {
      twitched.length = 0;
      if (!inWater) return twitched;
      twitches.push(time);
      while (twitches[0] < time - 2.5) twitches.shift();
      const f = agents.find(committed);
      if (twitches.length > 3) {
        if (f && f.state !== 'bite') spook(f, twitched);
        delay = Math.max(delay, wait + 2);
      } else if (!f) delay = Math.max(wait, delay - 1.5);
      else if (f.state === 'nibble') f.timer = Math.max(0.15, f.timer - 0.5);
      return twitched;
    },
    splash(x, z) {
      splashT = time; sx = x; sz = z;
      for (const f of agents) {
        if (f.state === 'hooked' || f.gone || f === boss || Math.hypot(f.x - x, f.z - z) >= 1.2) continue;
        flee(f, x, z);
        pending.push({ type: 'spook', fish: f });
      }
    },
    strike() {
      const f = agents.find(committed);
      if (!f) return null;
      if (f.state === 'bite') { f.state = 'hooked'; return f; }
      spook(f, pending);
      return null;
    },
    release(id, escaped) {
      const i = agents.findIndex((f) => f.id === id);
      if (i < 0) return;
      const f = agents[i];
      if (f.gone) return;
      block.set(f.species, time + 6);
      // Huyền thoại: sổng thì 60 s sau quay lại, đã bắt thì nghỉ 6 phút
      if (f === boss) { resting.set(f.species, time + (escaped ? 60 : 360)); boss = null; }
      if (escaped) { flee(f, lx, lz); f.gone = true; f.timer = 3; }
      else agents.splice(i, 1);
    },
  };
}
