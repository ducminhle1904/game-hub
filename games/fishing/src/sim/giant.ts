// Trùm của đảo: cả nhóm cùng mắc dây vào một con. Thuần, chạy ở server.
import { GIANTS, type GiantAction, type GiantLine, type GiantState } from '../../shared/coop.ts';
import type { IsleId } from '../contracts.ts';
import { clamp, damp } from '@hub/core/math.ts';

export interface GiantInput { reel: boolean; lower: boolean; /** -1..1, dùng cho đòn turn */ steer?: number; /** số lần nhấp chuột cộng dồn, dùng cho đòn freeze */ taps?: number }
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
const ACT = { lunge: 2.4, dive: 2.2, heave: 4.5, tired: 3.2, freeze: 4.5, heat: 1.5, turn: 4.5 };
/** máu mất mỗi giây một dây cuốn, trước khi chia theo số người */
const DMG = { roll: 0.0078, tired: 0.019, lunge: 0.0165, heat: 0.03 };
/** phần máu mỗi lần gỡ được heave */
const HEAVE_DMG = 0.048, HEAVE_SEC = 1.6, HEAVE_ALONE = 2.8;
/** phần máu mực hồi lại mỗi lần đứt một dây, để cuốn bừa không thắng được */
const SNAP_HEAL = 0.04;
const WEAR_AT = 0.75, WEAR = 5, MEND = 0.03;
/** freeze: mỗi người đập cần ngần này nhịp; server chỉ tính tối đa TAP_RATE nhịp mỗi giây, dồn được TAP_BURST vì gói tin tới từng cụm */
const TAPS = 6, TAP_RATE = 8, TAP_BURST = 3;
/** heat: số nhịp; giây ân hạn đầu nhịp chưa phạt ai, để bù trễ mạng */
const BEATS = 4, GRACE = 0.35;
/** turn: giây ghì đúng phía để lật; ghì quá mức này mới tính; tiến độ tụt chậm khi có người lỡ tay */
const TURN_SEC = 1.8, STEER = 0.4, TURN_SLIP = 0.4;

/** crew: số người trong phòng lúc trùm nổi lên, máu tính theo số này. isle quyết loài và các đòn. */
export function createGiant(spot: { x: number; z: number }, rng: () => number = Math.random, crew = 2, isle: IsleId = 'bay'): Giant {
  const { kind, acts } = GIANTS[isle];
  /** đòn riêng của trùm (cuối danh sách) phải ra trong hai đòn đầu; mực thì để ngẫu nhiên như cũ */
  let special: GiantAction | null = kind === 'squid' ? null : acts[acts.length - 1], asked = 0;
  /** freeze: số nhấp đã thấy lần trước và hạn mức của từng người */
  const taps = new Map<number, { seen: number; left: number }>();
  let beat = 0;
  const lines: GiantLine[] = [], veterans = new Set<number>(), events: GiantEvent[] = [];
  const warn = { action: 'lunge' as GiantAction, k: 0 };
  const state: GiantState = { kind, dir: 0, x: spot.x, y: -3, z: spot.z, h: 0, k: 0, hp: 1, phase: 0, action: 'roll', warn: null, target: 0, heave: 0, lines, left: LIMIT };
  const size = Math.max(2, crew);
  const rand = (a: number, b: number) => a + (b - a) * rng();
  let time = 0, timer = rand(...CALM[0]), idle = 0, done = false, last: GiantAction = 'roll';

  const calm = () => { state.action = 'roll'; state.target = 0; state.heave = 0; state.dir = 0; timer = rand(...CALM[state.phase]); };
  /** Chọn đòn kế, không lặp đòn vừa dùng; lunge thì chọn luôn người bị nhắm để báo trước. */
  function telegraph() {
    const pool = acts.filter((a) => a !== last);
    const pick = pool[Math.floor(rng() * pool.length)];
    warn.action = last = special && ++asked === 2 ? special : pick;
    if (last === special) special = null;
    warn.k = 0; state.warn = warn; timer = WARN;
    const aimed = warn.action === 'lunge' || warn.action === 'freeze' || warn.action === 'heat';
    state.target = aimed && lines.length ? anyone() : 0;
    state.dir = warn.action === 'turn' ? (rng() < 0.5 ? -1 : 1) : 0;
  }
  const anyone = () => lines[Math.floor(rng() * lines.length)].id;
  function begin() {
    state.action = warn.action; state.warn = null; timer = ACT[warn.action as keyof typeof ACT];
    // người bị báo trước đã rời đi: đòn một người thì chọn người khác
    if (!state.target && (warn.action === 'freeze' || warn.action === 'heat')) state.target = anyone();
    taps.clear(); beat = 0;
  }
  /** heat: sang nhịp kế. Nhiều người thì xoay vòng; một dây thì xen nhịp trống. */
  function nextBeat() {
    if (++beat >= BEATS) return calm();
    const i = lines.findIndex((l) => l.id === state.target);
    state.target = lines.length > 1 ? lines[(i + 1) % lines.length].id : state.target ? 0 : lines[0].id;
    state.heave = 0; timer += ACT.heat;
  }
  /** Hết dây của người bị nhắm thì đòn đóng băng không còn gì để gỡ. heat thì nhịp sau tự sang người khác. */
  function untarget(id: number) {
    if (state.target !== id) return;
    state.target = 0;
    if (state.action === 'freeze') calm();
  }
  /** freeze: cộng các nhịp đập mới, so hiệu số nên người vào lại phòng (số nhảy lùi) không làm hỏng. */
  function smash(dt: number, inputs: ReadonlyMap<number, GiantInput>) {
    const alone = lines.length === 1, hitters = Math.max(1, lines.length - 1);
    for (const l of lines) {
      if (l.id === state.target && !alone) continue;
      const n = inputs.get(l.id)?.taps;
      if (n === undefined) continue;
      const s = taps.get(l.id);
      if (!s) { taps.set(l.id, { seen: n, left: TAP_BURST }); continue; }
      s.left = Math.min(TAP_BURST, s.left + dt * TAP_RATE);
      const hit = Math.min(Math.max(0, n - s.seen), Math.floor(s.left));
      s.seen = n; s.left -= hit;
      state.heave = Math.min(1, state.heave + hit / (TAPS * hitters));
    }
    if (state.heave >= 1 - 1e-9) stun();
  }
  /** gỡ được đòn: trùm đuối */
  function stun() { state.action = 'tired'; state.heave = 0; state.target = 0; state.dir = 0; timer = ACT.tired; }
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
      untarget(id);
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
      let broke = 0;
      if (state.k >= 1 && lines.length) {
        timer -= dt;
        if (state.warn) {
          warn.k = clamp(1 - timer / WARN, 0, 1);
          if (timer <= 0) begin();
        } else if (timer <= 0) {
          if (state.action === 'roll') telegraph();
          else if (state.action === 'heat') nextBeat();
          else {
            // băng không vỡ kịp: đứt dây người bị nhắm (vòng đứt dây bên dưới lo phần còn lại)
            if (state.action === 'freeze') broke = state.target;
            calm();
          }
        }
      }

      // ── Từng dây ──
      let pulling = 0, braced = 0;
      if (state.action === 'heat') state.heave = clamp(1 - timer / ACT.heat, 0, 1);
      const grace = state.action === 'heat' && ACT.heat - timer < GRACE;
      const act = state.action;
      for (const l of lines) {
        const i = inputs.get(l.id), reel = !!i?.reel, mine = act === 'lunge' && state.target === l.id;
        let goal = act === 'dive' || mine ? (reel ? 1.15 : 0.4) : act === 'heave' ? (reel ? 0.7 : 0.2) : act === 'lunge' ? (reel ? 0.6 : 0.2) : reel ? (act === 'tired' ? 0.45 : 0.55) : 0.18;
        const aimed = state.target === l.id, side = (i?.steer ?? 0) * state.dir;
        // một dây thì chính người bị đóng băng phải tự nhấp, nên cuốn không bị phạt
        if (act === 'freeze') goal = reel ? (aimed && lines.length > 1 ? 1.15 : 0.5) : 0.25;
        else if (act === 'heat') goal = reel ? (aimed || grace ? 0.55 : 1.15) : 0.2;
        else if (act === 'turn') { goal = side < -STEER ? 1.15 : side > STEER ? 0.55 : 0.3; if (side > STEER) braced++; }
        if (i?.lower) goal -= 0.1;
        l.tension = clamp(l.tension + (goal - l.tension) * damp(goal > l.tension ? 4 : 5, dt), 0, 1);
        l.wear = clamp(l.wear + dt * (l.tension > WEAR_AT ? (l.tension - WEAR_AT) * WEAR : -MEND), 0, 1);
        if (reel) {
          pulling++;
          // Dây căng quá thì chỉ ghì chứ không làm mực đuối
          const d = l.tension > WEAR_AT ? 0 : act === 'roll' ? DMG.roll : act === 'tired' ? DMG.tired : act === 'lunge' && !mine ? DMG.lunge : act === 'heat' && aimed ? DMG.heat : 0;
          state.hp -= (d * dt * state.k * (lines.length > 1 ? 2 : 2.5)) / size;
        }
      }
      // Gỡ: mọi dây cùng cuốn một lúc, buông ra thì tụt dần
      if (act === 'heave') {
        const all = lines.length > 0 && pulling === lines.length;
        state.heave = clamp(state.heave + (all ? dt / (lines.length > 1 ? HEAVE_SEC : HEAVE_ALONE) : -dt), 0, 1);
        if (state.heave >= 1) {
          state.hp -= (HEAVE_DMG * Math.min(lines.length, size)) / size;
          stun();
        }
      }
      if (act === 'freeze' && state.action === 'freeze') smash(dt, inputs);
      // Lật: mọi dây cùng ghì đúng phía
      if (act === 'turn') {
        const all = lines.length > 0 && braced === lines.length;
        state.heave = clamp(state.heave + (all ? dt : -dt * TURN_SLIP) / TURN_SEC, 0, 1);
        if (state.heave >= 1 - 1e-9) {
          state.hp -= (HEAVE_DMG * Math.min(lines.length, size)) / size;
          stun();
        }
      }
      for (let i = lines.length - 1; i >= 0; i--) {
        if (lines[i].id === broke) lines[i].wear = 1;
        if (lines[i].wear < 1) continue;
        events.push({ k: 'snap', id: lines[i].id });
        const id = lines[i].id;
        lines.splice(i, 1);
        untarget(id);
        state.hp = Math.min(1, state.hp + (SNAP_HEAL * 2) / size);
      }
      if (state.hp <= 0) { state.hp = 0; finish('win'); return events; }
      const phase = state.hp > 2 / 3 ? 0 : state.hp > 1 / 3 ? 1 : 2;
      if (phase > state.phase) { state.phase = phase; events.push({ k: 'phase', id: 0 }); }
      return events;
    },
  };
}
