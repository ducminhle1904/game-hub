// Mực Khổng Lồ: cả nhóm cùng mắc dây vào một con. Thuần, chạy ở server.
import type { GiantAction, GiantLine, GiantState } from '../../shared/coop.ts';
import { clamp, damp } from '@hub/core/math.ts';

export interface GiantInput { reel: boolean; lower: boolean }
export interface GiantEvent { k: 'snap' | 'phase' | 'win' | 'gone'; /** người đứt dây; 0 = cả nhóm */ id: number }
export interface Giant {
  readonly state: GiantState;
  /** những người từng mắc dây, thắng thì được thưởng */ readonly veterans: ReadonlySet<number>;
  /** quăng trúng: mắc thêm dây; false nếu đã có dây hoặc mực đã đi */ join(id: number): boolean;
  leave(id: number): void;
  step(dt: number, inputs: ReadonlyMap<number, GiantInput>): GiantEvent[];
}

/** giây: trồi lên, giới hạn trận, không còn dây thì bỏ đi, báo trước */
const RISE = 2, LIMIT = 150, IDLE = 12, WARN = 1;
/** nghỉ giữa hai đòn theo hiệp: đòn dày dần */
const CALM: [number, number][] = [[3.6, 4.6], [2.8, 3.6], [2, 2.8]];
const ACT = { lunge: 2.4, dive: 2.2, heave: 4.5, tired: 3.2 };
/** máu mất mỗi giây một dây cuốn, trước khi chia theo số người */
const DMG = { roll: 0.0078, tired: 0.019, lunge: 0.0165 };
/** phần máu mỗi lần gỡ được heave */
const HEAVE_DMG = 0.048, HEAVE_SEC = 1.6, HEAVE_ALONE = 2.8;
/** phần máu mực hồi lại mỗi lần đứt một dây, để cuốn bừa không thắng được */
const SNAP_HEAL = 0.04;
const WEAR_AT = 0.75, WEAR = 5, MEND = 0.03;

/** crew: số người trong phòng lúc mực nổi lên, máu tính theo số này. */
export function createGiant(spot: { x: number; z: number }, rng: () => number = Math.random, crew = 2): Giant {
  const lines: GiantLine[] = [], veterans = new Set<number>(), events: GiantEvent[] = [];
  const warn = { action: 'lunge' as GiantAction, k: 0 };
  const state: GiantState = { kind: 'squid', dir: 0, x: spot.x, y: -3, z: spot.z, h: 0, k: 0, hp: 1, phase: 0, action: 'roll', warn: null, target: 0, heave: 0, lines, left: LIMIT };
  const size = Math.max(2, crew);
  const rand = (a: number, b: number) => a + (b - a) * rng();
  let time = 0, timer = rand(...CALM[0]), idle = 0, done = false, last: GiantAction = 'roll';

  const calm = () => { state.action = 'roll'; state.target = 0; state.heave = 0; timer = rand(...CALM[state.phase]); };
  /** Chọn đòn kế, không lặp đòn vừa dùng; lunge thì chọn luôn người bị nhắm để báo trước. */
  function telegraph() {
    const all: GiantAction[] = ['lunge', 'dive', 'heave'], pool = all.filter((a) => a !== last);
    warn.action = last = pool[Math.floor(rng() * pool.length)];
    warn.k = 0; state.warn = warn; timer = WARN;
    state.target = warn.action === 'lunge' && lines.length ? lines[Math.floor(rng() * lines.length)].id : 0;
  }
  function finish(k: 'win' | 'gone') { done = true; state.warn = null; events.push({ k, id: 0 }); }

  return {
    state, veterans,
    join(id) {
      if (done || lines.some((l) => l.id === id)) return false;
      lines.push({ id, tension: 0.2, wear: 0 });
      veterans.add(id);
      return true;
    },
    leave(id) {
      const i = lines.findIndex((l) => l.id === id);
      if (i >= 0) lines.splice(i, 1);
      if (state.target === id) state.target = 0;
    },
    step(dt, inputs) {
      events.length = 0;
      if (done) return events;
      time += dt;
      state.left = Math.max(0, LIMIT - time);
      state.k = Math.min(1, time / RISE);
      state.h += dt * (state.action === 'roll' ? 0.25 : 0.6);
      state.x = spot.x + Math.sin(time * 0.31) * 2;
      state.z = spot.z + Math.sin(time * 0.23) * 1.5;
      state.y += ((state.action === 'dive' ? -3.5 : -3 + 2.8 * state.k) - state.y) * damp(3, dt);
      idle = lines.length || !veterans.size ? 0 : idle + dt;
      if (idle >= IDLE || time >= LIMIT) { finish('gone'); return events; }

      // ── Đòn ──
      if (state.k >= 1 && lines.length) {
        timer -= dt;
        if (state.warn) {
          warn.k = clamp(1 - timer / WARN, 0, 1);
          if (timer <= 0) { state.action = warn.action; state.warn = null; timer = ACT[warn.action as keyof typeof ACT]; }
        } else if (timer <= 0) {
          if (state.action === 'roll') telegraph();
          else calm();
        }
      }

      // ── Từng dây ──
      let pulling = 0;
      const act = state.action;
      for (const l of lines) {
        const i = inputs.get(l.id), reel = !!i?.reel, mine = act === 'lunge' && state.target === l.id;
        let goal = act === 'dive' || mine ? (reel ? 1.15 : 0.4) : act === 'heave' ? (reel ? 0.7 : 0.2) : act === 'lunge' ? (reel ? 0.6 : 0.2) : reel ? (act === 'tired' ? 0.45 : 0.55) : 0.18;
        if (i?.lower) goal -= 0.1;
        l.tension = clamp(l.tension + (goal - l.tension) * damp(goal > l.tension ? 4 : 5, dt), 0, 1);
        l.wear = clamp(l.wear + dt * (l.tension > WEAR_AT ? (l.tension - WEAR_AT) * WEAR : -MEND), 0, 1);
        if (reel) {
          pulling++;
          // Dây căng quá thì chỉ ghì chứ không làm mực đuối
          const d = l.tension > WEAR_AT ? 0 : act === 'roll' ? DMG.roll : act === 'tired' ? DMG.tired : act === 'lunge' && !mine ? DMG.lunge : 0;
          state.hp -= (d * dt * state.k * (lines.length > 1 ? 2 : 2.5)) / size;
        }
      }
      // Gỡ: mọi dây cùng cuốn một lúc, buông ra thì tụt dần
      if (act === 'heave') {
        const all = lines.length > 0 && pulling === lines.length;
        state.heave = clamp(state.heave + (all ? dt / (lines.length > 1 ? HEAVE_SEC : HEAVE_ALONE) : -dt), 0, 1);
        if (state.heave >= 1) {
          state.hp -= (HEAVE_DMG * Math.min(lines.length, size)) / size;
          state.action = 'tired'; state.heave = 0; timer = ACT.tired;
        }
      }
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].wear < 1) continue;
        events.push({ k: 'snap', id: lines[i].id });
        if (state.target === lines[i].id) state.target = 0;
        lines.splice(i, 1);
        state.hp = Math.min(1, state.hp + (SNAP_HEAL * 2) / size);
      }
      if (state.hp <= 0) { state.hp = 0; finish('win'); return events; }
      const phase = state.hp > 2 / 3 ? 0 : state.hp > 1 / 3 ? 1 : 2;
      if (phase > state.phase) { state.phase = phase; events.push({ k: 'phase', id: 0 }); }
      return events;
    },
  };
}
