// Sự kiện trận đấu ra tiếng nào, ở đâu. Thuần để test được không cần loa.
import type { SoundKey } from '../contracts.ts';
import { atkSound, WEAPONS, type WeaponHits } from '../weapons.ts';
import { DEBT, LITTER } from '../../../shared/fox.ts';
import { CUES } from '../../../shared/tricks.ts';
import type { ClassId, Elem, EnemyKind, GameEvent, Slot, V2 } from '../../../shared/types.ts';

export type Cue = [k: SoundKey, at: V2 | null, vol?: number, rate?: number, o?: { /** hẹn sau từng này giây */ delay?: number; /** tên để tắt giữa chừng */ tag?: string }];
export interface CueCtx {
  clsOf(id: number): ClassId; at(id: number, foe: boolean): V2 | null; me: number;
  /** đếm nốt để đi theo thang âm */ notes?: number; /** suy đòn trúng là của vũ khí nào; `now` giây */ hits?: WeaponHits; now?: number; swings?: number; /** loài quái theo id và vùng báo trước đang chờ, giữ giữa các sự kiện */ foes: Map<number, EnemyKind>; /** giờ server của sự kiện */ server?: number; /** vòm Gánh Trời đang đỡ, theo id người gánh; `until` theo `now` */ domes?: Map<number, { x: number; z: number; r: number; until: number }>; /** tắt tiếng có tên bắt đầu bằng `tag` */ stop?(tag: string): void; teles: Map<number, { x: number; z: number; big: boolean; /** cú đáp của quái nhảy bổ */ leap?: boolean }>;
}

const CAST: Record<Elem, SoundKey> = { fire: 'castFire', ice: 'castIce', shock: 'castShock' };
export function skill(cls: ClassId, s: Slot, n: number, el: Elem | undefined): SoundKey {
  if (s === 'a') return atkSound(cls, n, el);
  if (cls === 'warrior') return ({ b: 'shieldUp', q: 'bash', r: 'warcry' } as const)[s];
  if (cls === 'mage') return s === 'b' ? 'swapElem' : s === 'r' ? 'sunCall' : CAST[el ?? 'fire'];
  if (cls === 'heracles') return s === 'b' ? (n ? 'throw' : 'carry') : s === 'q' ? 'clubSmash' : 'dome';
  if (cls === 'orpheus') return ({ b: 'lyre', q: 'lyre', r: 'echo' } as const)[s];
  if (cls === 'perseus') return ({ b: 'cloak', q: 'mirror', r: 'plunge' } as const)[s];
  if (cls === 'odysseus') return ({ b: 'oil', q: 'creak', r: 'creak' } as const)[s];
  if (cls === 'circe') return ({ b: 'pour', q: 'hex', r: 'growl' } as const)[s];
  if (cls === 'medusa') return s === 'r' ? (n ? 'gorgon' : 'unveil') : s === 'q' ? 'asps' : 'snake';
  if (cls === 'healer') return ({ b: 'tether', q: 'spring', r: 'dawn' } as const)[s];
  return ({ b: 'apple', q: 'mark', r: 'rain' } as const)[s];
}

const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 3 / 2, 5 / 4, 9 / 8];
const CUE_KEY: Record<(typeof CUES)[number]['id'], SoundKey> = { drip: 'cueDrip', chain: 'cueChain', fire: 'cueFire', wind: 'cueWind', rat: 'cueRat', choir: 'cueChoir' };

/** kiệu đổi trạng thái: kêu như nhau ở đèo và ở trận Hồ Tinh */
const KIEU_CUE: Record<'go' | 'stop' | 'back' | 'mark' | 'turn' | 'end' | 'roar' | 'wait', [SoundKey, number, number?] | null> = { go: ['suzu', 0.5], stop: ['woodCreak', 0.9, 0.8], back: ['cueChain', 0.8, 0.8], mark: ['suzu', 0.6, 1.25], turn: ['stoneGrind', 0.7], end: ['suzu', 1, 0.8], roar: ['roar', 1, 0.8], wait: null };
const FOX_DEBT: Partial<Record<number, [SoundKey, number, number]>> = { [DEBT.sing]: ['foxSong', 1, 1], [DEBT.growl]: ['roar', 0.6, 1.5], [DEBT.lunge]: ['foxYelp', 0.8, 0.7], [DEBT.cloak]: ['cloak', 1, 0.8], [DEBT.fang]: ['solved', 0.9, 0.8], [DEBT.bow]: ['roar', 0.5, 0.75] };
function foxCues(e: Extract<GameEvent, { k: 'fox' }>): Cue[] {
  const p = { x: e.x, z: e.z };
  if (e.what === 'debt') { if (e.n === DEBT.burst) return [['curtainRip', null, 1], ['lionRoar', null, 0.9]]; const q = FOX_DEBT[e.n]; return q ? [[q[0], e.n === DEBT.sing || e.n === DEBT.fang ? null : p, q[1], q[2]]] : []; }
  if (e.what === 'kieu') { if (e.n === LITTER.home) return [['foxLaugh', null, 0.9]]; const k = KIEU_CUE[(['wait', 'go', 'stop', 'back'] as const)[e.n]]; return k ? [[k[0], p, k[1], k[2]]] : []; }
  return ({ toss: [['foxLaugh', p, 0.7, 1.1]], open: [['foxYelp', p, 1]], ring: [['lionRoar', p, 1]], hide: [['smoke', p, 1, 1.3]], flee: [['foxYelp', p, 0.9, 1.4], ['flood', null, 0.8]] } as Partial<Record<typeof e.what, Cue[]>>)[e.what] ?? [];
}
/** ba nhịp đầu của Giữ Nhịp đi lên dần */
const BEAT = [1, 9 / 8, 5 / 4];
/** còn dưới từng này giây là tin huỷ (`until` <= giờ lúc phát tin, giờ vẽ trễ hơn một chút) */
const CANCELLED = 0.3;

export function cues(e: GameEvent, c: CueCtx): Cue[] {
  const xz = (x: number, z: number): V2 => ({ x, z });
  switch (e.k) {
    case 'proj': case 'projEnd': {
      c.hits?.event(e, c.now ?? 0);
      // đạn của người chơi đã có tiếng chiêu
      if (e.k === 'proj') return e.by < 0 ? [['foeShoot', xz(e.x, e.z)]] : [];
      return e.hit ? [] : [['hitBlock', xz(e.x, e.z), 0.35]];
    }
    case 'skill': {
      c.hits?.event(e, c.now ?? 0);
      const k = skill(c.clsOf(e.id), e.s, e.n, e.el);
      // hai tiếng này phát theo sự kiện riêng 'dome', 'asps'
      if (k === 'dome' || k === 'asps') return [];
      // nốt nhạc lên rồi xuống theo thang ngũ cung; khúc ru trầm hơn
      const rate = k === 'note' ? SCALE[(c.notes = (c.notes ?? -1) + 1) % SCALE.length] : k === 'lyre' && e.s === 'q' ? 0.75 : 1;
      return [[k, xz(e.x, e.z), k === 'note' ? 0.7 : 1, rate]];
    }
    case 'dash': return [['dash', c.at(e.id, false)]];
    case 'tele': {
      if (e.kind === 'ally') return [];
      c.teles.set(e.tid, { x: e.x, z: e.z, big: e.kind === 'danger' && (e.shape.k === 'ring' || (e.shape.k === 'circle' && e.shape.r >= 4)) });
      return e.kind === 'danger' ? [['warn', xz(e.x, e.z), 1, e.el === 'ice' ? 1.3 : 1]] : [['ping', xz(e.x, e.z), 1, e.kind === 'stack' ? 0.8 : 1.25]];
    }
    case 'teleEnd': {
      const t = c.teles.get(e.tid);
      c.teles.delete(e.tid);
      return t && e.hit && t.leap ? [['bossSlam', t, 0.6, 1.3]] : t && e.hit && t.big ? [['bossSlam', t]] : [];
    }
    case 'leap': {
      const t = c.teles.get(e.tid);
      if (t) t.leap = true;
      const p = e.toss ? c.at(e.id, true) : null;
      return e.toss ? [['tossUp', p], ['tossDown', p, 1, 1, { delay: e.t1 - e.t0, tag: `toss:${e.id}` }]] : [];
    }
    case 'quake': return [['quake', xz(e.x + Math.sin(e.yaw) * e.l / 2, e.z + Math.cos(e.yaw) * e.l / 2)]];
    case 'dome': {
      const left = e.until - (c.server ?? 0);
      if (left < CANCELLED) { c.domes?.delete(e.id); c.stop?.(`dome:${e.id}`); return []; }
      c.domes?.set(e.id, { x: e.x, z: e.z, r: e.r, until: (c.now ?? 0) + left });
      return [['dome', xz(e.x, e.z), 1, 1, { tag: `dome:${e.id}` }]];
    }
    case 'skyfall': c.domes?.delete(e.id); c.stop?.(`dome:${e.id}`); return [['skyfall', xz(e.x, e.z)]];
    case 'asps': {
      const n = e.at.length;
      return [['asps', n ? xz(e.at.reduce((s, q) => s + q.x, 0) / n, e.at.reduce((s, q) => s + q.z, 0) / n) : xz(e.x, e.z), 1, 1, { tag: `asps:${e.id}` }]];
    }
    case 'beat': { const p = e.id === c.me ? null : xz(e.x, e.z), v = e.id === c.me ? 1 : 0.7; return [e.n === 3 ? ['beatRing', p, v] : ['beat', p, v, BEAT[e.n]]]; }
    case 'river': return [['river', xz(e.x + Math.sin(e.yaw) * e.l / 2, e.z + Math.cos(e.yaw) * e.l / 2), 1, 1, { tag: `river:${e.id}` }]];
    case 'train':
      if (e.until - (c.server ?? 0) < CANCELLED) { c.stop?.(`train:${e.id}`); return []; }
      return [['train', e.id === c.me ? null : c.at(e.id, false), 1, 1, { tag: `train:${e.id}` }]];
    case 'infuse': return [['infuse', null]];
    case 'zone': return e.kind === 'oil' ? [['oil', xz(e.x, e.z), 0.6]] : e.kind === 'fire' ? [['blaze', xz(e.x, e.z), 0.6]] : e.kind === 'frost' ? [['freeze', xz(e.x, e.z), 0.5]] : [];
    case 'zoneEnd': return [];
    case 'hit': {
      const p = xz(e.x, e.z), mine = e.by === c.me ? 1 : 0.6, cls = c.clsOf(e.by);
      const n = c.hits?.hit(e.by, cls, e.x, e.z, c.now ?? 0) ?? -1, w = WEAPONS[cls];
      const own = w.elem ? w.elem[e.el ?? 'fire'].hit : w.hit, special = e.blocked ? 'hitBlock' : e.crit ? 'crit' : e.heavy ? 'hitHeavy' : null;
      const out: Cue[] = [];
      // lớp chung giữ tín hiệu luật (nặng, chí mạng, khiên); lớp của vũ khí nằm dưới, nhỏ hơn
      if (special || n < 0) out.push([special ?? 'hitBone', p, mine]);
      // một nhát trúng cả đám: một tiếng đủ to và thêm tối đa một tiếng nhỏ
      if (n >= 0 && n < 2) {
        // dây đàn ngân lên một quãng tám so với nốt vừa bắn; còn lại xen ba cao độ cho khỏi như súng máy
        const rate = own === 'hitString' ? SCALE[(c.notes ?? 0) % SCALE.length] : [1, 1.06, 0.95][(c.swings = (c.swings ?? 0) + 1) % 3];
        out.push([own, p, mine * (n ? 0.4 : 1) * (special ? 0.6 : 1), rate]);
      }
      if (e.kill) { out.push(['boneDie', p]); c.foes.delete(e.id); }
      return out;
    }
    case 'react': // bị đập xuống giữa chừng thì thôi tiếng rơi
      if (e.kind === 'slam') c.stop?.(`toss:${e.id}`);
      return e.pylon === 'next' ? [] : [[e.kind, xz(e.x, e.z), e.duo ? 1.15 : 1]];
    case 'hurt': return e.blocked ? [[[...(c.domes ?? [])].some(([id, d]) => { const o = c.at(id, false) ?? d; return (c.now ?? 0) < d.until && Math.hypot(e.x - o.x, e.z - o.z) <= d.r; }) ? 'domeBlock' : 'shieldHit', xz(e.x, e.z)]] : e.id === c.me ? [['hurt', null]] : [['hurt', xz(e.x, e.z), 0.55, 1.1]];
    case 'heal': return e.n >= 3 ? [['heal', e.id === c.me ? null : c.at(e.id, false), 0.6]] : [];
    case 'down': c.domes?.delete(e.id); c.stop?.(`dome:${e.id}`); c.stop?.(`train:${e.id}`); return [['down', c.at(e.id, false)]];
    case 'ghost': return [['ghost', c.at(e.id, false)]];
    case 'up': return [['revive', c.at(e.id, false)]];
    case 'spawn': c.foes.set(e.id, e.kind); return [['boneRise', xz(e.x, e.z), 0.7]];
    case 'eatk': {
      const kind = c.foes.get(e.id), p = c.at(e.id, true);
      // Kẻ Gõ Tre: giơ dùi thì mõ dồn, bị ngắt thì tịt
      if (kind === 'drummer' && e.n) return e.n === 1 ? [['muyu', p, 0.9, 1.15]] : [['hitBlock', p, 0.6]];
      // mặt nạ bung ra
      if (kind === 'masker' && e.n === 2) return [['break', p, 0.7, 1.5]];
      // né ngang không kêu, nhổ lửa mới kêu
      if (kind === 'vixen') return e.n ? [] : [['foxSpit', p]];
      if (kind === 'snatcher' && e.n === 1) return e.dur ? [['throw', p, 0.9, 0.85]] : [['snap', p]];
      if (kind === 'roller') return e.dur ? [['grunt', p, 1, 0.8]] : [];
      if (kind === 'tiger') return e.n === 2 ? [['bossRoar', p, 1, 1.15]] : e.n === 1 ? [['foeSwing', p, 1, 0.7]] : [['swingHeavy', p, 0.8, 0.85]];
      return [[kind === 'boar' ? 'grunt' : kind === 'skull' ? 'skullFuse' : kind === 'caster' ? 'foeCast' : 'foeSwing', p]];
    }
    case 'stagger': return [['stagger', c.at(e.id, true)]];
    case 'boss': return [[({ intro: 'bossRoar', phase: 'bossRoar', split: 'bossSplit', join: 'bossJoin', dead: 'bossDie' } as const)[e.what], c.at(e.id, true)]];
    case 'throw': return [['throw', xz(e.fx, e.fz)]];
    case 'boom': return [['boom', xz(e.x, e.z)]];
    case 'obj': {
      const { kind, st, v, x, z } = e.o;
      const k: SoundKey | null = kind === 'idol' ? (st === 1 ? 'carry' : st === 2 ? 'idolBreak' : null)
        : kind === 'tree' ? (st === 0 ? (v > 0 ? 'chop' : 'sprout') : null) : kind === 'notch' ? (st === 1 ? 'plate' : null) : kind === 'thorn' ? (st === 2 ? 'break' : null) : kind === 'coffin' ? (st === 1 ? 'coffinBreak' : null) : kind === 'grate' ? 'grate'
        // cửa sập đã kêu qua 'room' lúc vào phòng
        : kind === 'door' ? (st === 1 ? null : 'doorOpen')
        : kind === 'crate' || kind === 'oil' || kind === 'barrel' ? (st === 1 ? 'carry' : st === 2 ? 'break' : null)
        : kind === 'lantern' ? (st === 1 ? 'carry' : st === 3 ? 'lever' : null) : kind === 'lock' ? (st === 1 ? 'plate' : null)
        : kind === 'censer' ? (st === 1 ? 'censer' : st === 4 ? 'smoke' : null)
        : kind === 'turn' ? (st === 0 ? 'stoneGrind' : null)
        : kind === 'mirror' ? 'mirror' : kind === 'heart' ? (st === 2 ? 'heart' : null) : kind === 'crack' ? (st === 1 ? 'break' : null)
        : st !== 1 ? null : kind === 'plate' ? 'plate' : kind === 'crystal' ? 'crystal' : kind === 'lever' ? 'lever' : kind === 'brazier' ? 'brazier'
        : kind === 'chest' ? 'chest' : kind === 'camp' ? 'camp' : kind === 'stairs' ? 'stairs' : null;
      return k ? [[k, xz(x, z), k === 'carry' ? 0.5 : 1, k === 'chop' ? 1 - v * 0.08 : undefined]] : [];
    }
    // món đồ đổi trạng thái đã kêu qua 'obj'
    case 'use': return [];
    case 'spike': return [['spike', null]];
    case 'room': return e.what === 'clear' ? [['roomClear', null]] : e.what === 'solved' ? [['solved', null]] : e.what === 'hint' ? [['ping', null]] : e.what === 'wave' ? [['boneRise', null, 0.5]] : [['doorLock', null, 0.5]];
    case 'wipe': c.foes.clear(); c.teles.clear(); c.domes?.clear(); c.stop?.(''); return [['wipe', null]];
    case 'mark': return [['ping', xz(e.x, e.z)]];
    case 'emote': return [['chat', c.at(e.id, false)]];
    case 'treant': { const p = xz(e.x, e.z); return ({ rise: e.n ? [] : [['rootDig', p]], lash: [['woodCreak', p]], sweep: [['woodCreak', p, 0.8, 0.8]], shake: [['woodCreak', p, 0.9, 1.25]], roll: [['fruitRoll', p]], bounce: [['fruitBonk', p]], burst: [['break', p]], wave: [['surge', p]], rake: [['woodCreak', p, 1, 0.7]], open: [['heartOpen', null]], shut: [['grate', p, 0.5, 0.8]], gaze: [['drum', p]], debt: e.n === 1 ? [['roar', null, 1, 0.9]] : e.n === -1 ? [['hush', null]] : [] } satisfies Record<typeof e.what, Cue[]>)[e.what]; }
    case 'ball': return e.id ? [['ballHit', xz(e.x, e.z), e.hot ? 1 : 0.9, e.hot ? 0.8 : 1.12 - Math.min(0.24, Math.hypot(e.vx, e.vz) * 0.017)]] : [];
    case 'kieu': {
      if (e.what === 'rock') return [['rockRoll', xz(e.x, e.z)]];
      const k = KIEU_CUE[e.what];
      return k ? [[k[0], null, k[1], k[2]]] : [];
    }
    case 'goal': return e.v ? [['foxLaugh', null, 0.9]] : [['goalDrum', null, 0.9]];
    case 'fox': if (e.what !== 'hush' && e.what !== 'song' && e.what !== 'sing' && e.what !== 'scene') return foxCues(e); return e.what === 'hush' ? [['puff', xz(e.x, e.z), 1, 0.7]] : e.what === 'song' && e.dur ? [['lureSong', e.n === c.me ? null : xz(e.x, e.z), 0.9]] : e.what === 'song' && e.n! > 0 ? [['puff', xz(e.x, e.z), 0.7, 1.4]] : [];
    case 'hen': return [[e.until ? 'cluck' : 'crow', e.id === c.me ? null : c.at(Math.abs(e.id), e.id < 0), e.id > 0 ? 1 : 0.6]];
    case 'bell': return [['bell', xz(e.x, e.z)]];
    case 'keeper': return [[({ ring: 'bell', hand: 'boneRise', split: 'taken', burst: 'skullFuse', found: 'stagger', grab: 'foeSwing', turn: 'ping', bend: 'cueChain', got: 'snuff', call: 'bell' } as const)[e.what], xz(e.x, e.z)]];
    case 'tiger': { const k = ({ growl: ['roar', 0.9, 0.75], call: ['roar', 1, 0.6], point: ['hush', 1, 1], mute: ['hitBlock', 0.8, 1.3], lure: ['ping', 1, 0.7], crash: ['timberFall', 1, 1.15], fell: ['bossSlam', 0.5, 0.8], free: ['knock', 0.7, 1.3], bow: ['solved', 0.5, 0.8], dig: ['break', 0.8, 0.7], leave: ['puff', 0.8, 0.7], slay: ['swingHeavy', 1, 0.8], die: ['bossDie', 0.35, 0.7] } as Partial<Record<typeof e.what, [SoundKey, number, number]>>)[e.what]; return k ? [[k[0], xz(e.x, e.z), k[1], k[2]]] : []; }
    case 'taken': return [['taken', e.id === c.me ? null : xz(e.x, e.z)]];
    case 'back': return [['back', e.id === c.me ? null : xz(e.x, e.z)]];
    case 'cue': return [[CUE_KEY[CUES[e.n].id], e.led ? null : xz(e.x, e.z)]];
    case 'gate': return [[e.ok ? 'gateOk' : 'gateBad', e.id === c.me ? null : c.at(e.id, false)]];
    case 'guide': return e.id === c.me || e.by === c.me ? [['guide', null]] : [];
    case 'knock': return [['knock', e.id === c.me ? null : c.at(e.id, false)]];
    // nắp vỡ đã kêu qua 'obj'
    case 'crackOpen': return [];
    case 'snuff': return [['snuff', null]];
    case 'unmask': return [['unmask', xz(e.x, e.z)]];
    case 'puff': return [['puff', xz(e.x, e.z)]];
    case 'swap': return [['swap', e.a === c.me || e.b === c.me ? null : c.at(e.a, false)]];
    case 'cloth': return [[e.on ? 'clothOn' : 'clothOff', e.id === c.me ? null : c.at(e.id, false)]];
    case 'cross': return e.id === c.me ? [['cross', null]] : [];
    case 'whisper': return [['whisper', null]];
    // nước: báo trước thì ào, ngập thì ập, cạn thì thôi
    case 'tide': return e.st === 'warn' ? [['surge', null, 0.8]] : e.st === 'flood' ? [['flood', null, 0.7], ['charge', null, 0.7]] : [];
    // bè: vệt đá chốt thì nước réo ở mũi (tiếng quét do `fx.ts` phát cùng khung với hình), cửa sông đúng sai, cập bến
    case 'rock': return [['surge', xz(e.x, e.z), 1, 1.35]];
    case 'raft': return [[({ go: 'flood', stuck: 'bossCrash', dock: 'ping', end: 'grate', catch: 'chest', pass: 'gateOk', whirl: 'gateBad', chest: 'ping' } as const)[e.what], null, e.what === 'go' || e.what === 'stuck' ? 0.5 : 0.8]];
    case 'zap': return [['charge', null, 1], ['castShock', null, 0.6]];
    case 'drift': return [['spring', e.path[0], 0.5, 0.6]];
    case 'trick': return e.on && e.id === c.me && (e.what === 'blind' || e.what === 'coffin' || e.what === 'crypt' || e.what === 'mimic') ? [['heartbeat', null]] : [];
    // gõ, tre cựa mình rồi vọt lên: một tiếng dài đúng nhịp báo trước
    case 'bamboo': return [['bamboo', null]];
    case 'soul': return e.id ? [['soulTurn', c.at(e.id, false)]] : [['soulHome', null]];
    case 'stir': return [['stir', xz(e.x, e.z)]];
    case 'wake': return [['wake', xz(e.x, e.z), 0.8]];
    case 'alarm': return e.dur > 0 ? [['muyu', xz(e.x, e.z)]] : e.ok ? [['bossRoar', xz(e.x, e.z), 0.5, 1.6]] : [['hitBlock', xz(e.x, e.z)]];
    default: return [];
  }
}
