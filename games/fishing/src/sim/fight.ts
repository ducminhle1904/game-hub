import type { Fight, FightEvent, FightStyle, FishAction, FishAgent, Rod } from '../contracts.ts';
import { SCOOP_DIST, SCOOP_STAMINA } from '../../shared/coop.ts';
import { SPECIES } from './data.ts';
import { depthAt, DIORAMA_R, onDeck } from './island.ts';
import { clamp, damp } from '@hub/core/math.ts';

/** Thời lượng [min,max], lực kéo, tốc độ rút dây (m/s), lực cộng thêm khi vẫn cuốn. */
interface Style { rest: [number, number]; warn: number; act: [number, number]; force: number; run: number; reelPenalty: number; jump: number }
export const STYLES: Record<FightStyle, Style> = {
  dash: { rest: [0.6, 1.2], warn: 0.45, act: [0.4, 0.7], force: 0.3, run: 0.8, reelPenalty: 0.08, jump: 0.08 },
  zigzag: { rest: [0.8, 1.5], warn: 0.5, act: [2, 3.2], force: 0.36, run: 0.7, reelPenalty: 0.12, jump: 0.08 },
  sprint: { rest: [0.6, 1.2], warn: 0.5, act: [0.9, 1.5], force: 0.3, run: 2.6, reelPenalty: 0.34, jump: 0.08 },
  dive: { rest: [1.1, 1.9], warn: 0.7, act: [2, 3.2], force: 0.34, run: 0.8, reelPenalty: 0.34, jump: 0.06 },
  puff: { rest: [1.3, 2.3], warn: 0.6, act: [1.8, 2.2], force: 0.12, run: 0.2, reelPenalty: 0.62, jump: 0.06 },
  runner: { rest: [1, 1.9], warn: 0.7, act: [2.2, 3.6], force: 0.3, run: 2.4, reelPenalty: 0.24, jump: 0.4 },
  anchor: { rest: [1.2, 2], warn: 0.6, act: [3, 4.2], force: 0.16, run: 0, reelPenalty: 0.5, jump: 0 },
  thrash: { rest: [1, 1.8], warn: 0.55, act: [2.4, 3.4], force: 0.22, run: 0.4, reelPenalty: 0.1, jump: 0.05 },
  leaper: { rest: [0.9, 1.7], warn: 0.6, act: [0.9, 1.6], force: 0.3, run: 1.2, reelPenalty: 0.14, jump: 0.55 },
};
/** Trong trận không giới hạn bán kính như lúc quăng: người câu có thể ngồi thuyền ngoài khơi. */
const swimmable = (x: number, z: number) => depthAt(x, z) > 0.35 && !onDeck(x, z) && Math.hypot(x, z) <= DIORAMA_R + 10;
export const RED = 0.72;
const WEAR = 1.2;
/** Mỗi người cuốn cùng: lúc cá nghỉ kéo nhanh và làm cá mệt thêm, lúc cá vùng làm căng thêm; mỗi người đứng cùng ghì bớt lực cá. */
const CREW_REEL = 0.25, CREW_TIRE = 0.2, CREW_STRAIN = 0.08, CREW_HOLD = 0.06, SCOOP_HEAL = 0.15;
const JUMP_TIME = 0.9, TIRED_TIME = 3.5, LAND = 2.2;

export function createFight(fish: FishAgent, from: { x: number; z: number }, rod: Rod, rng: () => number = Math.random, gentle = false): Fight {
  const sp = SPECIES[fish.species], styles = sp.legend?.phases ?? [sp.style];
  let phase = 0, style = styles[0], st = STYLES[style];
  const ox = from.x, oz = from.z, start = Math.max(LAND + 1, Math.hypot(fish.x - ox, fish.z - oz));
  const fx = (fish.x - ox) / start || 0, fz = (fish.z - oz) / start || -1, rx = -fz, rz = fx;
  const rand = (a: number, b: number) => a + (b - a) * rng();
  // Cá to kéo mạnh hơn một chút; cần khoẻ đỡ lực
  const size = 0.85 + 0.3 * ((fish.cm - sp.cm[0]) / (sp.cm[1] - sp.cm[0]));
  let pf = ((sp.power * size) / rod.strength) * (gentle ? 0.35 : 1);
  const events: FightEvent[] = [];
  const warnState = { action: 'pull' as FishAction, k: 0 };

  let dist = start, angle = 0, tension = 0.3, stamina = 1, slackT = 0, snapT = 0, fray = 0, cap = 1, combo = 0, hold = 0, gap = 1, yank = 0;
  let action: FishAction = 'rest', warn: typeof warnState | null = null, result: Fight['result'] = null;
  let pull = 0, side = rng() < 0.5 ? -1 : 1, timer = rand(0.6, 1.2), flip = 0, warnT = 0, warnLen = 0, jumpChecked = false;

  const wet = (d: number, a: number) => {
    const c = Math.cos(a), s = Math.sin(a);
    return swimmable(ox + d * (fx * c + rx * s), oz + d * (fz * c + rz * s));
  };
  /** Đặt cá ở điểm nước đầu tiên từ khoảng cách dist ra ngoài (không lên bờ, không chui gầm cầu). */
  function place(dt: number) {
    // Từ dist ra ngoài, hết thì dò ngược vào
    const out = Math.max(0, Math.ceil((start + 8 - dist) / 0.25)), back = Math.ceil(dist / 0.25);
    for (let k = 0; k <= out + back; k++) {
      const d = k <= out ? dist + k * 0.25 : dist - (k - out) * 0.25;
      if (!wet(d, angle)) continue;
      const c = Math.cos(angle), s = Math.sin(angle), dx = fx * c + rx * s, dz = fz * c + rz * s;
      fish.x = ox + d * dx; fish.z = oz + d * dz;
      fish.heading = Math.atan2(dx, -dz) + pull * 0.9;
      break;
    }
    const floor = Math.min(-0.15, -depthAt(fish.x, fish.z) + 0.25);
    if (action === 'jump') fish.y = -0.3 + 1.6 * Math.sin((Math.PI * Math.min(1, JUMP_TIME - timer)) / JUMP_TIME);
    else {
      const goal = action === 'dive' || action === 'anchor' ? -4 : action === 'tired' ? -0.3 : -0.8;
      fish.y += (Math.max(floor, goal) - fish.y) * Math.min(1, dt * 3);
      fish.y = Math.max(floor, fish.y);
    }
  }
  function rest() { action = 'rest'; timer = rand(st.rest[0], st.rest[1]); }
  function begin(a: FishAction) {
    action = a;
    timer = a === 'jump' ? JUMP_TIME : rand(st.act[0], st.act[1]);
    flip = rand(0.7, 1.1);
    jumpChecked = false;
    events.push(a as FightEvent);
  }
  function telegraph(a: FishAction, len: number) {
    warnState.action = a; warnState.k = 0; warn = warnState; warnT = 0; warnLen = len;
    events.push('warn');
  }
  function end(r: NonNullable<Fight['result']>) { result = r; warn = null; events.push(r); }

  return {
    fish,
    get dist() { return dist; }, get angle() { return angle; }, get tension() { return tension; }, get stamina() { return stamina; },
    get action() { return action; }, get warn() { return warn; }, get pull() { return pull; },
    get slack() { return Math.min(1, slackT / 1.6); }, get wear() { return Math.min(1, fray); }, get result() { return result; },
    get phase() { return phase; }, phases: styles.length,
    scoop() {
      if (result) return false;
      if (dist <= SCOOP_DIST && stamina < SCOOP_STAMINA && (action === 'rest' || action === 'tired')) { end('landed'); return true; }
      stamina = Math.min(1, stamina + SCOOP_HEAL);
      return false;
    },
    step(dt, i, crew) {
      events.length = 0;
      if (result) return events;
      const steer = Math.min(1, Math.max(-1, i.steer));

      // ── Hành động của cá ──
      timer -= dt;
      if (action === 'tired') {
        stamina = Math.min(cap, stamina + (cap * dt) / TIRED_TIME / 6);
        if (timer <= 0) { stamina = cap; events.push('recover'); rest(); }
      } else if (stamina <= 0 && phase < styles.length - 1) {
        // Sang hiệp mới: hồi sức, đổi kiểu đánh, nghỉ một nhịp
        style = styles[++phase]; st = STYLES[style]; stamina = 1; pf *= 1.08; fray *= 0.3;
        action = 'rest'; warn = null; combo = 0; timer = 1.2; events.push('phase');
      } else if (stamina <= 0) {
        action = 'tired'; timer = TIRED_TIME; warn = null; cap *= cap === 1 ? 0.45 : 0.7; events.push('tired');
      } else if (warn) {
        warnT += dt;
        warn.k = Math.min(1, warnT / warnLen);
        if (warnT >= warnLen) { const a = warn.action; warn = null; begin(a); }
      } else if (timer <= 0) {
        // Cá hay nhảy: nhảy liền một chùm 2–3 cú
        if (action === 'jump' && combo > 0) { combo--; action = 'rest'; telegraph('jump', 0.45); }
        else if (action !== 'rest') rest();
        else {
          const jump = sp.rarity >= 2 && rng() < st.jump;
          if (jump && style === 'leaper') combo = 1 + Math.floor(rng() * 2);
          if (rng() < 0.6) side = -side;
          const own = style === 'dive' || style === 'puff' || style === 'anchor' || style === 'thrash' ? style : 'pull';
          telegraph(jump ? 'jump' : own, st.warn);
        }
      }
      if (action === 'pull' && style === 'zigzag' && (flip -= dt) <= 0) { side = -side; flip = rand(0.7, 1.1); }
      pull = action === 'pull' ? side : action === 'jump' ? side * 0.5 : action === 'rest' ? side * 0.35 : 0;

      // ── Sức căng ──
      const against = steer * pull < 0 ? Math.abs(steer) : 0, along = steer * pull > 0 ? Math.abs(steer) : 0;
      const lateral = (1 - 0.5 * against) * (1 + 0.55 * along);
      const active = action !== 'rest' && action !== 'tired';
      const anchor = action === 'anchor', thrash = action === 'thrash';
      const tired = action === 'tired';
      let force = tired ? 0.02 : active ? (action === 'jump' ? 0.2 : st.force) : 0.07;
      if (action === 'dive' && i.lower) force += 0.12;
      const mates = crew?.n ?? 0, helping = crew?.reel ?? 0;
      force *= 1 - CREW_HOLD * mates;
      let target = active || tired || i.reel ? force * pf * lateral : 0;
      if (i.reel) {
        const extra = active && action !== 'jump' ? st.reelPenalty * (0.45 + 0.55 * pf) * (1 - 0.3 * against) : 0;
        target += (tired ? 0.25 : 0.4) + extra;
      } else target += 0.02;
      if (i.lower && action === 'jump') target *= 0.5;
      // Bám đáy: nhấp cuốn 0.2–0.6 s rồi thả mới nhổ được; ghì lâu thì căng vọt
      if (i.reel && anchor) {
        if (gap >= 0.15) hold = 0;
        gap = 0; hold += dt;
        target = force * pf + (hold <= 0.6 ? 0.3 : 0.45 + st.reelPenalty * (0.45 + 0.55 * pf));
      } else {
        if (anchor && gap === 0 && hold >= 0.2 && hold <= 0.6) { yank += rod.reel * 0.55; stamina = Math.max(0, stamina - 0.06 / sp.stamina); }
        gap += dt;
        if (anchor) target = 0.12;
      }
      // Lắc đầu: nhấp guồng giữ dây căng vừa
      if (thrash) target = i.reel ? 0.6 + force * pf * lateral : 0.06;
      if (active) target += CREW_STRAIN * helping;
      tension += (target - tension) * damp(target > tension ? 4 : 3, dt);

      if (action === 'jump' && !jumpChecked && timer <= JUMP_TIME - 0.3) {
        jumpChecked = true;
        if (!i.lower) {
          tension += 0.45;
          if (!gentle && rng() < 0.12 * Math.min(2, pf)) end('escaped');
        }
      }
      tension = clamp(tension, 0, 1);

      // ── Khoảng cách, góc, thể lực ──
      let v = 0;
      const hands = (i.reel ? 1 : 0) + (active ? 0 : CREW_REEL * helping);
      if (hands) v -= hands * rod.reel * (tired ? 1.25 : action === 'puff' || anchor ? 0 : action === 'dive' ? 0.15 : active ? 0.3 : 1) / Math.sqrt(Math.max(1, sp.power * 0.8)) * (sp.rarity === 5 ? 0.65 : 1);
      if (active) v += st.run * (i.reel ? 0.45 : 1) * (1 - 0.35 * against);
      const pulled = Math.min(yank, 3 * dt);
      yank -= pulled;
      // Còn hiệp thì chưa kéo vào sát được
      const near = phase < styles.length - 1 ? LAND + 3 : LAND - 0.1;
      dist = Math.min(start + 8, Math.max(Math.min(near, dist), dist + v * dt - pulled));
      const na = Math.min(0.9, Math.max(-0.9, angle + pull * (0.28 - 0.18 * against + 0.1 * along) * dt * (active ? 1.4 : 1)));
      // Trượt: chỉ đổi góc khi điểm mới vẫn là nước (hoặc chỗ cũ vốn đã cạn)
      if (wet(dist, na) || !wet(dist, angle)) angle = na;
      if (!tired) {
        // Chỉ mệt khi dây có lực
        const press = Math.min(1, tension / 0.45) * (active ? 1 : 1 + CREW_TIRE * helping);
        const sweet = thrash && tension >= 0.25 && tension <= 0.6 ? 3 : 1;
        stamina = Math.max(0, stamina - (sweet * dt * press * (active ? 1.5 : 0.8) * (1 + against) * (1 - 0.5 * along) * Math.sqrt(rod.strength)) / (sp.stamina * 9));
      }

      // ── Kết thúc ──
      slackT = thrash && tension < 0.2 ? slackT + dt * 2 : tension < 0.06 && !tired ? slackT + dt : Math.max(0, slackT - dt * 0.3);
      snapT = tension >= 0.995 ? snapT + dt : Math.max(0, snapT - dt * 2);
      // Dây mòn khi nằm lâu trong vùng đỏ: cá càng khoẻ so với cần thì mòn càng nhanh
      if (!gentle) fray += dt * Math.max(0, tension - (thrash ? 0.6 : RED)) * pf * pf * WEAR * (thrash ? 3 : 1);
      if (!result) {
        if (snapT >= (gentle ? 2 : 0.45) || fray >= 1) end('snapped');
        else if (slackT >= (gentle ? 5 : 1.6)) end('escaped');
        else if (dist <= LAND) end('landed');
      }
      place(dt);
      return events;
    },
  };
}
