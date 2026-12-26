// Kiểm tra và kẹp gói tin riêng của game câu (tin chung do core đọc). Không bao giờ ném lỗi.
import { clamp } from '@hub/core/math.ts';
import { int, isObj, num } from '@hub/core/server/validate.ts';
import type { Obj } from '@hub/core/server/validate.ts';
import { BAITS, RODS, SPECIES } from '../src/sim/data.ts';
import { kgOf, valueOf } from '../src/sim/economy.ts';
import { ISLE_IDS } from '../src/sim/island.ts';
import { LEGEND_IDS } from '../src/sim/legends.ts';
import type { BaitId, Catch, FishAction, IsleId, LegendId, RodId, SpeciesId, Weather } from '../src/contracts.ts';
import type { ClientMsg, FightPose, Pose, PoseKind } from '../shared/coop.ts';

const KINDS: PoseKind[] = ['walk', 'charge', 'wait', 'fight', 'help', 'giant', 'dig', 'busy'];
const ACTIONS: FishAction[] = ['rest', 'pull', 'dive', 'puff', 'jump', 'anchor', 'thrash', 'tired'];
const WEATHERS: Weather[] = ['clear', 'cloudy', 'rain', 'storm', 'fog'];

const n = (v: unknown, lo: number, hi: number, d = 0) => (num(v) ? clamp(v, lo, hi) : d);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);
/** toạ độ ngang trong thế giới */
const at = (v: unknown) => n(v, -100, 100);
const spot = (m: Obj) => (num(m.x) && num(m.z) ? { x: at(m.x), z: at(m.z) } : null);

function fightPose(v: unknown): FightPose | null {
  if (!isObj(v)) return null;
  const fish = int(v.fish, 0, 1e9);
  if (fish === null || !num(v.x) || !num(v.z)) return null;
  return {
    fish, x: at(v.x), y: n(v.y, -20, 5), z: at(v.z), h: n(v.h, -10, 10), dist: n(v.dist, 0, 200), tension: n(v.tension, 0, 1), stamina: n(v.stamina, 0, 1),
    action: oneOf(ACTIONS, v.action) ? v.action : 'rest', warn: oneOf(ACTIONS, v.warn) ? v.warn : null, pull: n(v.pull, -1, 1),
  };
}
function pose(v: unknown): Pose | null {
  if (!isObj(v) || !num(v.x) || !num(v.y) || !num(v.z)) return null;
  const l = v.lure, b = v.boat;
  return {
    x: at(v.x), y: n(v.y, -20, 50), z: at(v.z), yaw: num(v.yaw) && Math.abs(v.yaw) < 1e4 ? v.yaw : 0, pitch: n(v.pitch, -2, 2), v: n(v.v, 0, 20),
    k: oneOf(KINDS, v.k) ? v.k : 'walk', rod: typeof v.rod === 'string' && Object.hasOwn(RODS, v.rod) ? (v.rod as RodId) : 'bamboo',
    reel: v.reel === true, steer: n(v.steer, -1, 1), lower: v.lower === true,
    lure: isObj(l) && num(l.x) && num(l.z) ? { x: at(l.x), y: n(l.y, -20, 50), z: at(l.z) } : null,
    boat: isObj(b) && num(b.x) && num(b.z) ? { x: at(b.x), z: at(b.z), h: n(b.h, -1e4, 1e4), v: n(b.v, -20, 20) } : null,
    aboard: int(v.aboard, 0, 1e9) ?? 0, help: int(v.help, 0, 1e9) ?? 0, f: fightPose(v.f), crew: int(v.crew, 0, 1e6) ?? 0, taps: int(v.taps, 0, 1e6) ?? 0,
  };
}
const species = (v: unknown): SpeciesId | null => (typeof v === 'string' && Object.hasOwn(SPECIES, v) ? (v as SpeciesId) : null);
/** Con cá đem tặng: kẹp cỡ và cân theo loài, giá tính lại, không tin số máy gửi. */
function gift(v: unknown): Catch | null {
  const id = isObj(v) ? species(v.species) : null;
  if (!id || !isObj(v)) return null;
  const sp = SPECIES[id], cm = n(v.cm, sp.cm[0], sp.cm[1], sp.cm[0]);
  return { species: id, cm, kg: n(v.kg, kgOf(id, sp.cm[0]), sp.kgMax, kgOf(id, cm)), value: valueOf(id, cm) };
}
export function parseSettings(s: unknown): { isle: IsleId; hour: number; day: number; weather: Weather } {
  const o: Obj = isObj(s) ? s : {};
  return { isle: oneOf(ISLE_IDS, o.isle) ? o.isle : 'bay', hour: n(o.hour, 0, 24, 17) % 24, day: Math.floor(n(o.day, 0, 1e9, 0)), weather: oneOf(WEATHERS, o.weather) ? o.weather : 'clear' };
}
export function parseGame(m: Obj): ClientMsg | null {
  switch (m.t) {
    case 'me': {
      const p = pose(m.p);
      return p && { t: 'me', p, legends: Array.isArray(m.legends) ? LEGEND_IDS.filter((id: LegendId) => (m.legends as unknown[]).includes(id)) : [], luck: m.luck === true };
    }
    case 'cast': { const s = spot(m); return s && typeof m.bait === 'string' && Object.hasOwn(BAITS, m.bait) ? { t: 'cast', ...s, bait: m.bait as BaitId } : null; }
    case 'reel': case 'twitch': case 'strike': return { t: m.t };
    case 'end': {
      const fish = int(m.fish, 0, 1e9), res = m.res;
      return fish !== null && (res === 'landed' || res === 'snapped' || res === 'escaped') ? { t: 'end', fish, res, net: int(m.net, 0, 1e9) ?? 0 } : null;
    }
    case 'scoop': { const to = int(m.to, 0, 1e9); return to === null ? null : { t: 'scoop', to }; }
    case 'missed': { const from = int(m.from, 0, 1e9); return from === null ? null : { t: 'missed', from }; }
    case 'chum': case 'point': { const s = spot(m); return s && { t: m.t, ...s }; }
    case 'emote': { const e = int(m.n, 0, 3); return e === null ? null : { t: 'emote', n: e }; }
    case 'pot': { const s = species(m.species); return s && { t: 'pot', species: s }; }
    case 'gift': { const to = int(m.to, 0, 1e9), c = gift(m.c); return to === null || !c ? null : { t: 'gift', to, c }; }
    case 'sail': return oneOf(ISLE_IDS, m.isle) ? { t: 'sail', isle: m.isle } : null;
    case 'vote': return { t: 'vote', on: m.on === true };
    default: return null;
  }
}
