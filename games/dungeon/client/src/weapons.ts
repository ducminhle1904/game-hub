// Mười vũ khí của mười tướng: tiếng ra đòn, tiếng trúng, kiểu hình trúng. Thuần, `fx.ts` và `audio/events.ts` cùng đọc.
import { CLASSES } from '../../shared/config.ts';
import type { ClassId, Elem, GameEvent } from '../../shared/types.ts';
import type { SoundKey } from './contracts.ts';

export type HitLook = 'pierce' | 'elem' | 'bloom' | 'stuck' | 'smash' | 'rings' | 'bite' | 'cut' | 'hole' | 'pop';
export interface Weapon { atk: SoundKey; /** nhát nặng trong chuỗi */ heavy?: SoundKey; hit: SoundKey; look: HitLook; /** đổi theo nguyên tố đang cầm */ elem?: Record<Elem, { atk: SoundKey; hit: SoundKey }> }

export const WEAPONS: Record<ClassId, Weapon> = {
  warrior: { atk: 'spear', heavy: 'spearSweep', hit: 'hitSpear', look: 'pierce' },
  mage: { atk: 'castFire', hit: 'hitFire', look: 'elem', elem: { fire: { atk: 'castFire', hit: 'hitFire' }, ice: { atk: 'castIce', hit: 'hitIce' }, shock: { atk: 'castShock', hit: 'hitZap' } } },
  healer: { atk: 'staff', hit: 'hitBowl', look: 'bloom' },
  archer: { atk: 'hunt', hit: 'hitThud', look: 'stuck' },
  heracles: { atk: 'club', heavy: 'clubSmash', hit: 'hitClub', look: 'smash' },
  orpheus: { atk: 'note', hit: 'hitString', look: 'rings' },
  medusa: { atk: 'fang', heavy: 'fangLash', hit: 'hitBite', look: 'bite' },
  perseus: { atk: 'harpe', hit: 'hitSlice', look: 'cut' },
  odysseus: { atk: 'ithaca', hit: 'hitDeep', look: 'hole' },
  circe: { atk: 'wand', hit: 'hitPop', look: 'pop' },
};

export function atkSound(cls: ClassId, n: number, el: Elem | undefined): SoundKey {
  const w = WEAPONS[cls], combo = CLASSES[cls].combo ?? 1;
  if (w.elem) return w.elem[el ?? 'fire'].atk;
  // nhát cuối chuỗi là nhát nặng
  return w.heavy && combo > 1 && n % combo === combo - 1 ? w.heavy : w.atk;
}

/** đòn cận chiến trúng ngay lúc ra tay (server tính cùng tick), cho thêm chút trễ mạng */
const SWING = 0.3;
interface Shot { pid: number; by: number; x: number; z: number; dx: number; dz: number; speed: number; range: number; t0: number; end: number }
interface Swing { t: number; n: number; hits: number }

/**
 * `hit` không nói đòn nào: suy từ `skill` a (cận chiến) và đạn đang bay (bắn xa) của người đó.
 * Lửa, vùng đất, q, r không khớp thì trả null và dùng lớp chung.
 */
export class WeaponHits {
  private swings = new Map<number, Swing>();
  private shots: Shot[] = [];
  event(e: GameEvent, t: number): void {
    if (e.k === 'skill') {
      if (e.s === 'a') { const s = this.swings.get(e.id); this.swings.set(e.id, { t, n: e.n, hits: s && t - s.t < 0.08 ? s.hits : 0 }); }
      // chiêu khác vừa bấm: đòn trúng sau đó không còn chắc là của vũ khí
      else this.swings.delete(e.id);
    } else if (e.k === 'proj' && e.by > 0) {
      this.shots.push({ pid: e.pid, by: e.by, x: e.x, z: e.z, dx: Math.sin(e.yaw), dz: Math.cos(e.yaw), speed: e.speed, range: e.range, t0: t, end: t + e.range / e.speed + 0.25 });
      if (this.shots.length > 48) this.shots.shift();
    } else if (e.k === 'projEnd') { const s = this.shots.find((q) => q.pid === e.pid); if (s) s.end = Math.min(s.end, t + 0.12); }
    else if (e.k === 'wipe') { this.swings.clear(); this.shots.length = 0; }
  }
  /** trúng thứ mấy của nhát này (0 = con đầu), -1 = không phải đòn thường */
  hit(by: number, cls: ClassId, x: number, z: number, t: number): number {
    const s = this.swings.get(by);
    if (!s) return -1;
    if (!CLASSES[cls].shot) return t - s.t <= SWING ? s.hits++ : -1;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const q = this.shots[i];
      if (t > q.end) { this.shots.splice(i, 1); continue; }
      if (q.by !== by) continue;
      const fly = Math.min(q.range, (t - q.t0) * q.speed + 2), along = Math.max(0, Math.min(fly, (x - q.x) * q.dx + (z - q.z) * q.dz));
      if (Math.hypot(x - q.x - q.dx * along, z - q.z - q.dz * along) < 2) return s.hits++;
    }
    return -1;
  }
}
