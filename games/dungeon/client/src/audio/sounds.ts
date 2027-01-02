// Nguồn của từng tiếng: mẫu CC0 trong /sfx (khoá của manifest.json), tiếng tổng hợp, hoặc cả hai chồng lên nhau.
import type { SoundKey } from '../contracts.ts';
import type { Layer } from './synth.ts';

export interface Source {
  file?: string; /** file riêng trong /dungeon-audio/sfx, đã cân độ to và có vang sẵn; nhiều tên thì bốc một */ own?: string | string[]; /** cao độ và âm lượng của mẫu */ rate?: number; vol?: number;
  synth?: Layer[];
  /** hệ số độ to chung, chỉnh theo số đo để các vũ khí ngang nhau */ gain?: number;
  /** số tiếng cùng loại chồng nhau tối đa, mặc định 3 */ max?: number;
  /** hai tiếng cùng loại cách nhau ít nhất từng này giây: cả đám cùng nổ chỉ kêu một lần */ gap?: number;
  /** dài đúng theo nhịp chiêu: không xê cao độ ngẫu nhiên */ fixed?: boolean;
}

type NewKey = Extract<SoundKey, 'quake' | 'dome' | 'skyfall' | 'domeBlock' | 'tossUp' | 'tossDown' | 'fangLash' | 'asps' | 'unveil' | 'gorgon' | 'idolBreak' | 'beat' | 'beatRing' | 'river' | 'train' | 'rupture' | 'resonate' | 'wire' | 'slam' | 'infuse'>;

/** bù master 0,8 và phần bộ nén nâng lên, để ra loa đúng độ to của file */
const OWN_GAIN = 1.25;

/** cú gõ ngắn 300-900 Hz: loa nhỏ mất dải trầm vẫn nghe thấy cú nặng */
const knockMid = (g: number, at = 0): Layer => ({ w: 'tri', f: 620, to: 340, at, dur: 0.09, d: 28, g });

const note = (f: number, at: number, dur: number, g = 0.3, w: Layer['w'] = 'sine'): Layer => ({ w, f, at, dur, g, d: 5 });
const chord = (fs: number[], step: number, dur: number, g = 0.25, w: Layer['w'] = 'sine') => fs.map((f, i) => note(f, i * step, dur, g, w));
const hiss = (dur: number, lp: number, g: number, d = 8, hp?: number, a?: number): Layer => ({ w: 'noise', dur, lp, hp, g, d, a });
/** tiếng xương khô: mấy nhịp gõ ngắn lệch nhau */
const rattle = (n: number, gap: number, f: number, g = 0.35): Layer[] => Array.from({ length: n }, (_, i) => ({ w: 'tri' as const, f: f * (1 + ((i * 7) % 5) * 0.13), to: f * 0.6, at: i * gap, dur: 0.06, d: 50, g }));

/** chuông của Kẻ Dắt Hồn: bồi âm lệch kiểu chuông thật, ngân dài */
const toll: Layer[] = ([[110, 0.3, 1], [220, 0.22, 1.3], [262, 0.14, 1.6], [330, 0.08, 2], [523, 0.05, 2.6]] as const).map(([f, g, d]) => ({ w: 'sine', f, to: f * 0.995, dur: 3, a: 0.01, d, g, vib: [3, 0.004] }));

export const SOURCES: Record<SoundKey, Source> = {
  note: { gain: 1.17, synth: [note(523, 0, 0.35, 0.22, 'tri'), note(1046, 0, 0.2, 0.07)], max: 3 },
  lyre: { synth: chord([523, 659, 784, 1047], 0.06, 0.7, 0.14, 'tri'), max: 2 },
  snake: { synth: [hiss(0.28, 9000, 0.3, 9, 3500, 0.04)], max: 2 },
  cloak: { synth: [hiss(0.5, 2200, 0.35, 5, 300, 0.15)], max: 2 },
  parry: { synth: [note(1976, 0, 0.5, 0.2, 'tri'), note(2637, 0.03, 0.4, 0.13)], max: 2 },
  plunge: { synth: [{ w: 'sine', f: 1500, to: 220, dur: 0.4, d: 2, g: 0.22 }], max: 2 },
  snap: { synth: [hiss(0.08, 5000, 0.6, 30, 900, 0.002), { w: 'tri', f: 420, to: 130, dur: 0.18, d: 14, g: 0.5 }], max: 2 },
  creak: { synth: [{ w: 'saw', f: 95, to: 140, dur: 0.5, d: 2, g: 0.16, vib: [17, 0.12], lp: 900 }, { w: 'saw', f: 130, to: 80, at: 0.55, dur: 0.5, d: 3, g: 0.16, vib: [13, 0.15], lp: 900 }], max: 1 },
  pig: { synth: [{ w: 'saw', f: 520, to: 760, dur: 0.09, d: 8, g: 0.22, vib: [30, 0.08], lp: 2400 }, { w: 'saw', f: 680, to: 430, at: 0.1, dur: 0.12, d: 10, g: 0.2, lp: 2000 }], max: 1 },
  growl: { synth: [{ w: 'saw', f: 110, to: 70, dur: 0.45, d: 4, g: 0.3, vib: [28, 0.2], lp: 700 }, hiss(0.4, 700, 0.2, 5, 120, 0.05)], max: 2 },
  apple: { synth: [note(1568, 0.3, 0.25, 0.2, 'tri'), note(2093, 0.42, 0.3, 0.16, 'tri'), note(2637, 0.52, 0.25, 0.1)], max: 2 },
  // ── vũ khí: ra đòn ──
  spear: { own: 'spear', gain: OWN_GAIN, max: 2 },
  spearSweep: { gain: 1.16, file: 'wDraw', rate: 0.7, vol: 0.6, synth: [hiss(0.34, 2200, 0.55, 7, 300, 0.1), { w: 'sine', f: 520, to: 180, dur: 0.3, d: 6, g: 0.2 }], max: 2 },
  staff: { gain: 0.68, synth: [{ w: 'sine', f: 196, to: 220, dur: 0.38, a: 0.06, d: 5, g: 0.4 }, { w: 'sine', f: 392, dur: 0.3, a: 0.08, d: 6, g: 0.14 }, hiss(0.3, 1200, 0.16, 7, 300, 0.12)], max: 2 },
  hunt: { gain: 1.24, synth: [{ w: 'tri', f: 760, to: 520, dur: 0.09, d: 30, g: 0.45 }, hiss(0.16, 9000, 0.28, 20, 3000, 0.03)], max: 3 },
  club: { gain: 0.75, file: 'wCloth', rate: 0.6, synth: [hiss(0.32, 600, 0.75, 5, 80, 0.14)], max: 2 },
  clubSmash: { gain: 0.49, file: 'wCloth', rate: 0.45, synth: [hiss(0.4, 420, 0.8, 4, 60, 0.18), { w: 'sine', f: 85, to: 45, at: 0.12, dur: 0.35, d: 6, g: 0.65 }], max: 2 },
  fang: { gain: 1.75, synth: [hiss(0.24, 12000, 0.34, 5, 6000, 0.14), { w: 'saw', f: 300, to: 90, at: 0.23, dur: 0.08, d: 30, g: 0.35, lp: 1500 }], max: 2 },
  harpe: { gain: 1.14, file: 'wSlice', rate: 1.5, vol: 0.6, synth: [hiss(0.1, 12000, 0.3, 30, 5000, 0.02), { w: 'sine', f: 3400, to: 2600, dur: 0.12, d: 22, g: 0.12 }], max: 2 },
  ithaca: { gain: 0.76, file: 'wCreak', rate: 1.6, vol: 0.5, synth: [{ w: 'saw', f: 150, to: 62, at: 0.07, dur: 0.22, d: 12, g: 0.5, lp: 900 }, { w: 'noise', at: 0.07, dur: 0.05, d: 60, g: 0.3, lp: 2500 }], max: 3 },
  wand: { gain: 1.15, synth: [note(1319, 0, 0.24, 0.16), note(1397, 0.05, 0.22, 0.13), note(1976, 0.1, 0.2, 0.09), ...rattle(4, 0.035, 2600, 0.08)], max: 2 },
  // ── vũ khí: trúng ──
  hitSpear: { own: 'hitSpear', gain: OWN_GAIN },
  hitFire: { gain: 1.26, synth: [hiss(0.28, 1600, 0.65, 10, 120, 0.02), { w: 'saw', f: 160, to: 60, dur: 0.16, d: 16, g: 0.25, lp: 600 }] },
  hitIce: { gain: 1.15, file: 'wGlass', rate: 1.3, vol: 0.6, synth: [...chord([3136, 2489], 0.025, 0.14, 0.12), hiss(0.1, 12000, 0.22, 35, 6000)] },
  hitZap: { gain: 1.47, synth: [{ w: 'square', f: 2200, to: 300, dur: 0.1, d: 18, g: 0.26, vib: [90, 0.6] }, hiss(0.08, 9000, 0.35, 30, 2500)] },
  hitBowl: { gain: 0.72, synth: [note(880, 0, 0.5, 0.3), note(2380, 0, 0.3, 0.08), note(1320, 0.01, 0.35, 0.06)] },
  hitThud: { gain: 1.39, file: 'wPlank', rate: 1.65, vol: 0.9, synth: [{ w: 'tri', f: 300, to: 180, dur: 0.06, d: 50, g: 0.3 }] },
  hitClub: { gain: 0.30, file: 'wWood', rate: 0.75, synth: [{ w: 'sine', f: 95, to: 38, dur: 0.3, d: 9, g: 0.8 }, knockMid(0.3)] },
  hitString: { synth: [{ w: 'tri', f: 1046, dur: 0.3, d: 9, g: 0.3 }, { w: 'sine', f: 2092, dur: 0.18, d: 14, g: 0.08 }], max: 3 },
  hitBite: { gain: 0.72, file: 'wSoft', rate: 1.5, synth: [{ w: 'noise', dur: 0.09, d: 30, g: 0.45, lp: 1100 }, { w: 'sine', f: 700, to: 160, at: 0.03, dur: 0.18, d: 12, g: 0.34, vib: [40, 0.45] }] },
  hitSlice: { gain: 0.81, file: 'wSlice', rate: 0.9, vol: 0.7, synth: [{ w: 'noise', dur: 0.16, d: 9, g: 0.32, lp: 7000, hp: 2200, a: 0.03 }, ...rattle(2, 0.05, 900, 0.14)] },
  hitDeep: { gain: 0.47, file: 'wChop', rate: 0.85, synth: [{ w: 'sine', f: 140, to: 50, dur: 0.2, d: 14, g: 0.6 }, hiss(0.14, 900, 0.3, 20, 100, 0.01)] },
  hitPop: { gain: 0.79, synth: [{ w: 'sine', f: 260, to: 1100, dur: 0.07, d: 20, g: 0.5 }, note(2637, 0.07, 0.14, 0.1), note(3520, 0.11, 0.12, 0.07)] },
  // ── chiêu tách riêng ──
  warcry: { file: 'wMetal', rate: 0.55, vol: 0.5, synth: [...[0, 0.24, 0.48].map((at, i): Layer => ({ w: 'saw', f: 220 - i * 8, to: 165, at, dur: 0.42, a: 0.05, d: 5, g: 0.34 - i * 0.09, lp: 1500, vib: [26, 0.05] })), note(1046, 0.05, 0.9, 0.07, 'tri')], max: 2 },
  lionRoar: { synth: [{ w: 'saw', f: 88, to: 44, dur: 1.4, a: 0.18, d: 1.4, g: 0.55, lp: 520, vib: [31, 0.16] }, hiss(1.3, 900, 0.5, 2, 90, 0.25), { w: 'sine', f: 60, to: 36, dur: 1.2, a: 0.2, d: 1.8, g: 0.4 }], max: 2 },
  echo: { synth: [...[1319, 1047, 880, 698, 587, 440].map((f, i) => note(f, i * 0.11, 0.7, 0.16 - i * 0.012, 'tri')), { w: 'sine', f: 220, dur: 1.5, a: 0.5, d: 1.5, g: 0.18, vib: [4, 0.012] }], max: 2 },
  pour: { file: 'wGlass', rate: 0.7, vol: 0.5, synth: [{ w: 'sine', f: 300, to: 620, dur: 0.4, d: 4, g: 0.3, vib: [17, 0.35] }, hiss(0.4, 1500, 0.2, 5, 300, 0.05)], max: 2 },
  hex: { synth: [{ w: 'sine', f: 440, to: 1760, dur: 0.35, d: 3, g: 0.26, vib: [12, 0.12] }, ...rattle(6, 0.045, 1700, 0.1)], max: 2 },
  petrify: { file: 'hitWorld', rate: 0.6, synth: [hiss(0.5, 600, 0.5, 6, 60, 0.02), { w: 'sine', f: 140, to: 55, dur: 0.35, d: 8, g: 0.5 }], max: 2 },
  // ── bộ chiêu mới, phản ứng mới: dựng bằng build-dungeon-kit-audio.py ──
  ...Object.fromEntries((Object.entries({
    quake: { max: 2 }, dome: { max: 2, fixed: true }, skyfall: { max: 2 }, domeBlock: { max: 2, gap: 0.15 }, tossUp: { max: 2, gap: 0.08 }, tossDown: { max: 2, gap: 0.08 },
    fangLash: { max: 2 }, asps: { max: 2, fixed: true }, unveil: { max: 1, fixed: true }, gorgon: { max: 1 }, idolBreak: { max: 2, gap: 0.1 },
    beat: { max: 2, fixed: true }, beatRing: { max: 2, fixed: true }, river: { max: 2, fixed: true }, train: { max: 2, fixed: true },
    rupture: { max: 2, gap: 0.12 }, resonate: { max: 2, gap: 0.12 }, wire: { max: 2, gap: 0.12 }, slam: { max: 2, gap: 0.12 }, infuse: { max: 1, gap: 0.2 },
  } as const)).map(([k, o]) => [k, { own: k, gain: OWN_GAIN, ...o }])) as Record<NewKey, Source>,
  uiHover: { file: 'uiHover', vol: 0.5, gain: 2.82, max: 2 }, uiClick: { own: 'uiClick', gain: OWN_GAIN }, uiBack: { file: 'uiBack', gain: 2.82 }, uiOpen: { file: 'uiOpen' },
  uiError: { file: 'uiError' }, uiReady: { file: 'uiReady' }, chat: { file: 'chat' },
  pick: { gain: 0.5, file: 'pickup', synth: chord([660, 880, 1320], 0.06, 0.4) },

  swing: { file: 'swing', max: 2 }, swingHeavy: { file: 'swing', rate: 0.72, synth: [hiss(0.25, 900, 0.5, 10, 120, 0.05), { w: 'sine', f: 110, to: 40, at: 0.13, dur: 0.25, d: 9, g: 0.6 }] },
  shieldUp: { file: 'shield', vol: 0.7 }, shieldHit: { file: 'hitWorld', rate: 1.3, synth: [note(520, 0, 0.2, 0.3, 'tri'), note(1310, 0, 0.15, 0.15)] },
  shieldBreak: { file: 'breakMetal' }, bash: { file: 'breakMetal', rate: 0.8, vol: 0.6, synth: [{ w: 'sine', f: 150, to: 50, dur: 0.3, d: 8, g: 0.8 }] },
  /** trống đám rước ở tầng đèn */ drum: { synth: [{ w: 'sine', f: 110, to: 52, dur: 0.5, d: 7, g: 0.7 }, { w: 'noise', dur: 0.08, d: 40, g: 0.25, lp: 700 }, { w: 'sine', f: 96, to: 48, at: 0.36, dur: 0.45, d: 8, g: 0.42 }, knockMid(0.3), knockMid(0.18, 0.36)], max: 1 },
  bow: { file: 'bow', max: 3 },
  light: { synth: [{ w: 'sine', f: 880, to: 1500, dur: 0.22, d: 10, g: 0.35 }, note(2200, 0.02, 0.18, 0.12)] },
  castFire: { gain: 1.18, synth: [hiss(0.35, 1800, 0.55, 7, 150, 0.04), { w: 'saw', f: 220, to: 90, dur: 0.3, d: 9, g: 0.25, lp: 800 }] },
  castIce: { synth: [...chord([1760, 2350, 2960], 0.03, 0.25, 0.14), hiss(0.2, 9000, 0.15, 14, 4000)] },
  castShock: { gain: 0.85, synth: [{ w: 'square', f: 900, to: 120, dur: 0.18, d: 9, g: 0.35, vib: [70, 0.5] }, hiss(0.15, 7000, 0.3, 20, 1500)] },
  swapElem: { file: 'swap', rate: 1.25, vol: 0.7 },
  /** gọi xe: rít dâng lên trong lúc vệt nắng đầy; xe lao đi là `chariot` */ sunCall: { synth: [{ w: 'saw', f: 180, to: 720, dur: 0.62, a: 0.45, g: 0.18, lp: 2200 }, hiss(0.62, 1200, 0.3, 0.6, 200, 0.5), ...chord([587, 740, 880], 0.12, 0.35, 0.1)], max: 2 },
  rain: { file: 'bow', rate: 0.8, synth: [hiss(1.4, 5000, 0.25, 1, 1200, 0.2), ...rattle(10, 0.12, 900, 0.18)], max: 2 },
  spring: { synth: [...chord([523, 659, 784, 1047], 0.07, 0.6, 0.18), hiss(0.6, 2500, 0.18, 4, 600, 0.1)] },
  dawn: { file: 'heal', synth: chord([392, 523, 659, 784, 1047, 1319], 0.08, 1.2, 0.18, 'tri'), max: 2 },
  tether: { synth: [{ w: 'sine', f: 520, to: 660, dur: 0.4, a: 0.1, d: 3, g: 0.22, vib: [9, 0.03] }], max: 2 },
  oil: { file: 'breakGlass', vol: 0.7, synth: [{ w: 'sine', f: 180, to: 80, dur: 0.3, d: 8, g: 0.4, at: 0.05, vib: [22, 0.2] }] },
  mark: { synth: [note(1175, 0, 0.14, 0.3, 'square'), note(1760, 0.09, 0.2, 0.25, 'tri')] },
  dash: { own: 'dash', gain: OWN_GAIN },

  hitBone: { file: 'hitProp', rate: 1.2, vol: 0.7, synth: rattle(2, 0.03, 700, 0.25) },
  hitHeavy: { file: 'hitProp', rate: 0.75, synth: [{ w: 'sine', f: 130, to: 45, dur: 0.22, d: 10, g: 0.8 }, knockMid(0.3)] },
  hitBlock: { own: 'hitBlock', gain: OWN_GAIN },
  crit: { file: 'hitmark', synth: [note(1568, 0, 0.25, 0.3, 'tri'), note(2349, 0.04, 0.25, 0.2)] },
  freeze: { synth: [...chord([2637, 2093, 1568], 0.05, 0.45, 0.18), hiss(0.5, 9000, 0.2, 6, 3000)] },
  shatter: { file: 'breakGlass', synth: [hiss(0.3, 8000, 0.4, 12, 1200), { w: 'sine', f: 120, to: 45, dur: 0.25, d: 9, g: 0.6 }] },
  conduct: { synth: [{ w: 'square', f: 300, to: 1400, dur: 0.35, d: 5, g: 0.35, vib: [55, 0.6] }, hiss(0.4, 8000, 0.4, 7, 1800)] },
  blaze: { file: 'flashBoom', rate: 0.8, vol: 0.5, synth: [hiss(0.9, 1400, 0.55, 3.5, 90, 0.1)] },
  boom: { file: 'barrelBoom', synth: [knockMid(0.3)] },
  // cú nổ mà fx.ts hẹn giờ: Vòng bùa của Medea
  burstFire: { file: 'grenadeBoom', rate: 1.2, vol: 0.55, synth: [hiss(0.5, 1600, 0.45, 6, 90)] },
  burstIce: { file: 'breakGlass', rate: 0.75, vol: 0.5, synth: [{ w: 'sine', f: 170, to: 50, dur: 0.35, d: 8, g: 0.6 }, hiss(0.4, 9000, 0.25, 8, 2500)] },
  burstShock: { synth: [{ w: 'square', f: 1300, to: 70, dur: 0.3, d: 8, g: 0.4, vib: [65, 0.5] }, hiss(0.3, 8000, 0.45, 12, 1000), { w: 'sine', f: 130, to: 40, dur: 0.35, d: 8, g: 0.6 }] },
  chariot: { file: 'flashBoom', rate: 0.9, vol: 0.6, synth: [hiss(0.7, 2200, 0.6, 3, 200, 0.04), { w: 'saw', f: 300, to: 90, dur: 0.55, d: 4, g: 0.3, lp: 1400 }, ...rattle(7, 0.06, 420, 0.3)], max: 2 },
  thunder: { file: 'barrelBoom', rate: 0.85, vol: 0.8, synth: [{ w: 'square', f: 1600, to: 60, dur: 0.35, d: 7, g: 0.4, vib: [65, 0.5] }, hiss(0.9, 5000, 0.5, 4, 120), { w: 'sine', f: 90, to: 32, dur: 0.8, d: 4, g: 0.8 }], max: 2 },

  /** Ma Trành ru lúc chỉ tay: năm nốt ngũ cung kéo dài, run nhẹ */ hush: { synth: [330, 392, 440, 392, 294].map((f, i) => ({ w: 'sine' as const, f, to: f * 0.985, at: i * 0.5, dur: 0.75, a: 0.16, d: 1.6, g: 0.24, vib: [5, 0.02] as [number, number] })), max: 2 },

  // Hội Cầu Đêm: gỗ lim đặc nên tiếng thấp và ngắn; trống cái ba hồi; cáo cười gằn lên cao; câu hát ngũ cung không lời
  ballHit: { file: 'wWood', rate: 0.6, vol: 0.9, synth: [{ w: 'sine', f: 150, to: 58, dur: 0.26, d: 11, g: 0.85 }, { w: 'tri', f: 410, to: 240, dur: 0.07, d: 40, g: 0.4 }], max: 3 },
  ballKnock: { file: 'wWood', rate: 0.85, vol: 0.6, synth: [{ w: 'sine', f: 190, to: 90, dur: 0.16, d: 18, g: 0.5 }], max: 3 },
  goalDrum: { synth: [0, 0.2, 0.4, 0.52, 0.64].flatMap((at, i): Layer[] => [{ w: 'sine', f: i < 2 ? 118 : 104, to: 46, at, dur: 0.75, d: 5, g: 0.8 }, { w: 'noise', at, dur: 0.07, lp: 900, d: 45, g: 0.35 }]), max: 1 },
  foxLaugh: { synth: [0, 0.13, 0.25, 0.36, 0.47].map((at, i): Layer => ({ w: 'saw', f: 620 + i * 70, to: 430 + i * 40, at, dur: 0.11, a: 0.015, d: 9, g: 0.24, lp: 2200, vib: [26, 0.07] })), max: 1 },
  whiteSong: { synth: [[587, 0, 0.9], [659, 0.8, 0.5], [784, 1.25, 1.2], [659, 2.35, 0.5], [587, 2.8, 0.5], [494, 3.25, 1.5]].map(([f, at, dur]): Layer => ({ w: 'sine', f: f * 0.985, to: f, at, dur, a: 0.18, d: 0.9, g: 0.2, vib: [5.2, 0.014] })), max: 1 },

  // Đèo Rước Dâu: chùm chuông đồng nhỏ lắc nhẹ; đá tảng lăn ì ầm nhỏ dần; đá nghiến đá
  suzu: { synth: [0, 0.07, 0.15, 0.26].map((at, i): Layer => ({ w: 'sine', f: [1760, 2093, 1976, 2349][i], to: [1750, 2080, 1965, 2335][i], at, dur: 0.5, d: 9, g: 0.13, vib: [34, 0.006] })), max: 1 },
  rockRoll: { synth: [hiss(1.7, 260, 0.9, 1.1, 90, 0.05), ...[0, 0.16, 0.33, 0.52, 0.74, 1, 1.3].map((at, i): Layer => ({ w: 'sine', f: 86 - i * 4, to: 40, at, dur: 0.2, d: 12, g: 0.6 - i * 0.05 }))], max: 2 },
  stoneGrind: { synth: [hiss(0.9, 420, 0.5, 2, 140, 0.08), { w: 'saw', f: 58, to: 50, dur: 0.8, a: 0.08, d: 2, g: 0.22, lp: 300, vib: [17, 0.05] }], max: 1 },

  // Hang Cáo: nắp lư lách cách rồi phụt khói; gà cục tác; khúc hát ngắn hơn bài ở tầng 1, leo dần cho thấy sắp trọn
  censer: { synth: [...rattle(6, 0.11, 1250, 0.2), hiss(0.8, 1800, 0.22, 0.8, 500, 0.6)], max: 3 },
  smoke: { synth: [hiss(0.75, 1500, 0.65, 4, 120, 0.02), { w: 'sine', f: 170, to: 60, dur: 0.3, d: 9, g: 0.5 }], max: 3 },
  cluck: { synth: [0, 0.1, 0.19, 0.3].map((at, i): Layer => ({ w: 'saw', f: i === 3 ? 760 : 520, to: i === 3 ? 980 : 400, at, dur: i === 3 ? 0.2 : 0.06, a: 0.008, d: i === 3 ? 7 : 26, g: 0.24, lp: 2600, vib: [34, 0.06] })), max: 3 },
  crow: { synth: [{ w: 'saw', f: 430, to: 560, dur: 0.1, d: 10, g: 0.18, lp: 2400, vib: [30, 0.05] }, hiss(0.22, 2600, 0.25, 12, 400)], max: 2 },
  lureSong: { synth: [[587, 0, 0.5], [659, 0.45, 0.45], [784, 0.9, 0.45], [880, 1.35, 0.45], [988, 1.75, 0.8]].map(([f, at, dur]): Layer => ({ w: 'sine', f: f * 0.985, to: f, at, dur, a: 0.1, d: 1.2, g: 0.24, vib: [6, 0.018] })), max: 1 },
  // Hồ Tinh: khúc hát của cảnh hoá gà (cao, rung sâu, hai bè lệch nhau), tiếng kêu lúc hở, rèm kiệu rách
  foxSong: { synth: [[587, 0, 0.55], [698, 0.4, 0.4], [880, 0.7, 0.5], [1047, 1.05, 0.9]].flatMap(([f, at, dur]): Layer[] => [{ w: 'sine', f: f * 0.97, to: f, at, dur, a: 0.09, d: 1, g: 0.26, vib: [6.5, 0.022] }, { w: 'tri', f: f * 0.5, to: f * 0.505, at, dur, a: 0.14, d: 1, g: 0.12, vib: [4, 0.02] }]), max: 1 },
  foxYelp: { synth: [{ w: 'saw', f: 720, to: 1180, dur: 0.1, a: 0.01, d: 6, g: 0.26, lp: 3000, vib: [30, 0.06] }, { w: 'saw', f: 1180, to: 420, at: 0.09, dur: 0.42, a: 0.01, d: 5, g: 0.3, lp: 2600, vib: [22, 0.1] }], max: 2 },
  curtainRip: { synth: [hiss(0.34, 5200, 0.6, 7, 900, 0.01), { w: 'noise', at: 0.06, dur: 0.5, lp: 1500, hp: 200, d: 5, g: 0.5 }, { w: 'sine', f: 120, to: 44, dur: 0.5, d: 7, g: 0.7 }], max: 1 },
  foxSpit: { synth: [{ w: 'saw', f: 880, to: 540, dur: 0.14, a: 0.01, d: 10, g: 0.2, lp: 2600, vib: [28, 0.08] }, hiss(0.5, 2200, 0.3, 3, 300, 0.25)], max: 3 },

  // Giếng Ngập: nước ào dâng (báo trước), nước ập tới, trụ ngân điện
  surge: { synth: [hiss(1.5, 1400, 0.55, 0.6, 120, 1.1), { w: 'sine', f: 70, to: 150, dur: 1.5, a: 0.8, g: 0.25 }], max: 1 },
  flood: { synth: [hiss(1.1, 2600, 0.5, 3, 200, 0.05), { w: 'sine', f: 120, to: 45, dur: 0.5, d: 6, g: 0.4 }], max: 1 },
  charge: { synth: [{ w: 'saw', f: 98, to: 104, dur: 1.6, a: 0.3, d: 0.8, g: 0.2, lp: 900, vib: [30, 0.04] }, { w: 'sine', f: 784, dur: 1.2, a: 0.2, d: 2, g: 0.08, vib: [12, 0.02] }], max: 2 },

  boneStep: { synth: rattle(2, 0.05, 380, 0.15), max: 2 },
  boneRise: { synth: [...rattle(8, 0.07, 420, 0.3), hiss(0.6, 500, 0.3, 3, 60, 0.15)] },
  boneDie: { own: 'boneDie', gain: OWN_GAIN },
  foeSwing: { file: 'swing', rate: 0.85, vol: 0.7, synth: rattle(3, 0.03, 500, 0.2) },
  foeShoot: { own: 'arrow', gain: OWN_GAIN },
  // mõ gỗ: gõ dồn dần
  muyu: { synth: [0, 0.34, 0.62, 0.86, 1.06, 1.22, 1.36].map((at) => ({ w: 'tri' as const, f: 520, to: 340, at, dur: 0.12, d: 22, g: 0.6 })), max: 2 },
  wake: { synth: [...rattle(4, 0.08, 460, 0.3), { w: 'saw', f: 90, to: 190, dur: 0.45, a: 0.2, g: 0.25, lp: 700 }] },
  stir: { synth: [{ w: 'sine', f: 300, to: 420, dur: 0.3, a: 0.08, d: 5, g: 0.25 }], max: 2 },
  // gõ ống tre hai nhịp, cả luỹ cọt kẹt dồn lên, tới 0,8 giây thì vọt khỏi đất
  // Mộc Tinh: đất chuyển, thân gỗ vặn mình, quả lăn, quả đập vào tre (trễ đúng quãng lăn tới vách), tim lộ
  rootDig: { synth: [hiss(0.95, 420, 0.5, 1.4, 40, 0.3), { w: 'saw', f: 62, to: 42, dur: 0.95, a: 0.2, d: 1.5, g: 0.34, lp: 260 }], max: 2 },
  woodCreak: { synth: [{ w: 'saw', f: 150, to: 92, dur: 1, a: 0.2, d: 1.4, g: 0.28, lp: 620, vib: [13, 0.16] }, ...rattle(5, 0.17, 300, 0.2)], max: 2 },
  fruitRoll: { synth: [{ ...hiss(0.9, 300, 0.6, 1, 30, 0.1), at: 1.1 }, ...rattle(7, 0.13, 140, 0.5).map((l) => ({ ...l, at: l.at! + 1.1 }))], max: 1 },
  fruitBonk: { synth: [{ w: 'tri', f: 250, to: 120, at: 0.43, dur: 0.26, d: 15, g: 0.8 }, { w: 'sine', f: 95, to: 45, at: 0.43, dur: 0.3, d: 9, g: 0.7 }, { ...hiss(0.2, 2600, 0.4, 14, 300), at: 0.43 }], max: 1 },
  heartOpen: { synth: [hiss(0.16, 2600, 0.45, 16, 300), ...chord([392, 587, 784, 1175], 0.07, 1.1, 0.22, 'tri'), { w: 'sine', f: 98, to: 62, dur: 0.5, d: 6, g: 0.5 }], max: 1 },
  bamboo: { synth: [note(392, 0, 0.16, 0.5, 'tri'), note(588, 0, 0.09, 0.25), note(392, 0.13, 0.14, 0.3, 'tri'), ...Array.from({ length: 9 }, (_, i): Layer => ({ w: 'tri', f: 210 + ((i * 5) % 4) * 46, to: 150, at: 0.28 + i * 0.055, dur: 0.06, d: 38, g: 0.1 + i * 0.022 })), hiss(0.5, 1500, 0.22, 1, 200, 0.45), { w: 'sine', f: 120, to: 48, at: 0.8, dur: 0.28, d: 10, g: 0.75 }, ...[0, 0.03, 0.06, 0.1].map((t, i): Layer => ({ w: 'tri', f: 330 + i * 70, to: 240, at: 0.8 + t, dur: 0.14, d: 22, g: 0.32 })), { ...hiss(0.35, 3200, 0.4, 9, 300), at: 0.8 }], max: 2 },
  soulTurn: { synth: [{ w: 'sine', f: 620, to: 430, dur: 0.35, a: 0.05, d: 5, g: 0.22, vib: [7, 0.03] }], max: 2 },
  soulHome: { synth: [...chord([523, 659, 784, 1047], 0.11, 1, 0.2, 'tri'), hiss(0.9, 2400, 0.1, 3, 700, 0.2)] },
  /** báo đòn của quái trên sàn */ warn: { own: 'warn', gain: OWN_GAIN },
  foeCast: { synth: [{ w: 'saw', f: 160, to: 520, dur: 0.6, a: 0.3, g: 0.3, lp: 1400, vib: [11, 0.1] }] },
  skullFuse: { synth: [0, 0.14, 0.26, 0.36, 0.44, 0.51].map((at, i) => note(900 + i * 90, at, 0.06, 0.35, 'square')) },
  stagger: { file: 'anvil', rate: 0.8, synth: [{ w: 'sine', f: 600, to: 150, dur: 0.6, d: 3, g: 0.3, vib: [8, 0.1] }] },
  /** cọp gầm gừ, gọi Ma Trành */
  roar: { synth: [{ w: 'saw', f: 130, to: 90, dur: 0.9, a: 0.08, d: 2, g: 0.5, lp: 900, vib: [24, 0.08] }, hiss(0.8, 700, 0.35, 3, 80, 0.1)] },
  bossRoar: { own: 'bossRoar', gain: OWN_GAIN, max: 1 },
  bossSlam: { own: 'bossSlam', gain: OWN_GAIN, max: 2 },
  bossSplit: { file: 'breakWood', rate: 0.6, synth: rattle(16, 0.06, 360, 0.3), max: 1 },
  bossJoin: { synth: [...rattle(14, 0.055, 520, 0.25), { w: 'saw', f: 60, to: 240, dur: 0.9, a: 0.6, g: 0.3, lp: 900 }], max: 1 },
  bossDie: { file: 'barrelBoom', rate: 0.5, synth: [...rattle(24, 0.07, 450, 0.25), { w: 'saw', f: 200, to: 35, dur: 2, d: 1, g: 0.45, lp: 800 }], max: 1 },
  bossCrash: { file: 'grenadeBoom', rate: 0.7, synth: [...rattle(6, 0.04, 380, 0.3), { w: 'sine', f: 90, to: 30, dur: 0.8, d: 4, g: 0.8 }], max: 1 },
  bossBlast: { own: 'bossBlast', gain: OWN_GAIN, max: 1 },

  hurt: { own: 'hurt', gain: OWN_GAIN, max: 2 }, down: { own: 'down', gain: OWN_GAIN }, ghost: { file: 'ghost', vol: 0.7 },
  revive: { own: 'revive', gain: OWN_GAIN },
  heal: { synth: chord([988, 1319], 0.08, 0.3, 0.2), max: 2 },
  heart: { gain: 0.5, file: 'pickup', synth: chord([784, 1175], 0.07, 0.3) },
  step: { own: ['step_0', 'step_1', 'step_2', 'step_3', 'step_4', 'step_5'], gain: 1.08, max: 2 },
  stepGrass: { file: 'stepGrass', gain: 1.08, max: 2 }, stepWood: { file: 'stepWood', gain: 0.74, max: 2 },

  doorLock: { file: 'gate', rate: 0.8 }, doorOpen: { own: 'doorOpen', gain: OWN_GAIN }, plate: { file: 'switch', rate: 0.8 },
  mirror: { file: 'switch', rate: 1.2, synth: [note(1400, 0, 0.3, 0.15, 'tri')] },
  crystal: { synth: chord([1047, 1319, 1568, 2093], 0.09, 1, 0.2) },
  lever: { file: 'lever' },
  brazier: { synth: [hiss(0.8, 1200, 0.55, 3, 100, 0.08), { w: 'sine', f: 110, to: 70, dur: 0.4, d: 6, g: 0.4 }] },
  spike: { file: 'trapSnap' }, chest: { file: 'door', rate: 1.3, synth: chord([659, 831, 988, 1319], 0.08, 0.5, 0.2) },
  carry: { file: 'knock', vol: 0.8 }, throw: { file: 'throw' }, break: { file: 'breakWood' },
  // cây đổ: rìu vào gỗ (sau trầm dần), gỗ xé trước khi đổ, thân nện đất kèm lá, cây con bật lên
  chop: { file: 'knock', rate: 0.62, vol: 0.9, synth: [{ w: 'sine', f: 190, to: 70, dur: 0.16, d: 16, g: 0.7 }, hiss(0.07, 2600, 0.45, 40, 500)], max: 3 },
  timberCrack: { file: 'breakWood', rate: 0.62, synth: [...[0, 0.1, 0.17, 0.34, 0.42, 0.6, 0.66, 0.7].map((at, i): Layer => ({ w: 'noise', at, dur: 0.06, lp: 2400 - i * 140, hp: 300, d: 45, g: 0.7 })), { w: 'saw', f: 70, to: 150, dur: 1, a: 0.5, d: 0.6, g: 0.22, lp: 620, vib: [19, 0.18] }], max: 2 },
  timberFall: { file: 'grenadeBoom', rate: 0.6, vol: 0.6, synth: [{ w: 'sine', f: 84, to: 30, dur: 0.6, d: 6, g: 0.95 }, hiss(0.9, 3800, 0.4, 4, 900, 0.03), ...rattle(5, 0.05, 260, 0.3)], max: 2 },
  sprout: { synth: [hiss(0.4, 2400, 0.25, 7, 600, 0.12), { w: 'sine', f: 260, to: 560, dur: 0.35, a: 0.12, d: 4, g: 0.2 }], max: 2 },
  grunt: { synth: [{ w: 'saw', f: 105, to: 68, dur: 0.34, a: 0.03, d: 6, g: 0.55, lp: 620, vib: [34, 0.22] }, { w: 'saw', f: 88, to: 60, at: 0.4, dur: 0.4, a: 0.03, d: 5, g: 0.5, lp: 560, vib: [31, 0.22] }], max: 2 },
  stairs: { file: 'gate', rate: 0.6, synth: chord([262, 330, 392], 0.15, 0.8, 0.2, 'tri'), max: 1 },
  solved: { synth: chord([523, 659, 784, 1047, 1319], 0.1, 0.8, 0.25, 'tri'), max: 1 },
  roomClear: { file: 'bell', vol: 0.6, synth: chord([392, 523, 784], 0.12, 0.7, 0.22, 'tri'), max: 1 },
  wipe: { own: 'wipe', gain: OWN_GAIN, max: 1 }, win: { own: 'win', gain: OWN_GAIN, max: 1 },
  ping: { synth: [note(1047, 0, 0.18, 0.3, 'tri'), note(1397, 0.1, 0.25, 0.3, 'tri')], max: 2 },
  camp: { file: 'stove', synth: [hiss(1.2, 900, 0.3, 2, 100, 0.2), ...chord([330, 392, 494], 0.18, 0.9, 0.18, 'tri')], max: 1 },

  bell: { synth: toll, max: 1 },
  taken: { synth: [{ w: 'saw', f: 320, to: 45, dur: 0.9, d: 2, g: 0.4, lp: 900 }, hiss(0.8, 700, 0.4, 2, 80, 0.3)] },
  back: { synth: chord([392, 587, 784], 0.07, 0.5, 0.22, 'tri') },
  // sáu tiếng dẫn đường: khác nhau về nhịp và dải âm để loa laptop vẫn phân biệt được
  cueDrip: { synth: [0, 0.38, 0.62].map((at): Layer => ({ w: 'sine', f: 700, to: 1900, at, dur: 0.09, d: 22, g: 0.6 })), max: 2 },
  cueChain: { synth: [0, 0.07, 0.2, 0.25, 0.41, 0.52, 0.6, 0.78].flatMap((at, i): Layer[] => [{ w: 'square', f: 2100 + (i % 3) * 430, at, dur: 0.07, d: 45, g: 0.25 }, { w: 'noise', at, dur: 0.05, hp: 3000, d: 60, g: 0.4 }]), max: 2 },
  cueFire: { synth: [{ w: 'noise', dur: 1.1, lp: 500, a: 0.1, d: 0.8, g: 0.6 }, ...[0.05, 0.13, 0.31, 0.36, 0.55, 0.72, 0.77, 0.95].map((at): Layer => ({ w: 'noise', at, dur: 0.035, hp: 1500, d: 80, g: 0.8 }))], max: 2 },
  cueWind: { synth: [{ w: 'noise', dur: 1.3, lp: 1100, hp: 350, a: 0.6, g: 0.6 }, { w: 'sine', f: 620, to: 980, dur: 1.3, a: 0.6, g: 0.18, vib: [5, 0.04] }], max: 2 },
  cueRat: { synth: [0, 0.09, 0.17, 0.42, 0.5, 0.59].map((at, i): Layer => ({ w: 'tri', f: 3200 + (i % 3) * 300, to: 4300, at, dur: 0.055, d: 18, g: 0.4 })), max: 2 },
  cueChoir: { synth: [440, 554, 659].map((f): Layer => ({ w: 'saw', f, dur: 1.4, a: 0.45, d: 0.6, g: 0.16, lp: 1400, vib: [5.5, 0.012] })), max: 2 },
  gateOk: { synth: chord([659, 988, 1319], 0.08, 0.45, 0.25, 'tri') },
  gateBad: { synth: [{ w: 'square', f: 180, to: 90, dur: 0.5, d: 4, g: 0.4, lp: 900 }] },
  guide: { synth: chord([1319, 1760], 0.12, 0.6, 0.22) },
  knock: { file: 'knock', rate: 0.7, synth: [0, 0.22].map((at): Layer => ({ w: 'sine', f: 170, to: 80, at, dur: 0.14, d: 18, g: 0.8 })) },
  coffinBreak: { file: 'breakWood', rate: 0.7, synth: rattle(7, 0.04, 300) },
  snuff: { synth: [hiss(0.45, 3500, 0.45, 9, 900), { w: 'sine', f: 500, to: 120, dur: 0.3, d: 8, g: 0.3 }] },
  unmask: { synth: [{ w: 'saw', f: 200, to: 900, dur: 0.6, d: 2, g: 0.4, lp: 2500, vib: [30, 0.2] }, ...rattle(6, 0.05, 700, 0.25)] },
  puff: { synth: [hiss(0.25, 2500, 0.4, 12, 500, 0.03)] },
  swap: { synth: [{ w: 'sine', f: 400, to: 1200, dur: 0.25, g: 0.3 }, { w: 'sine', f: 1200, to: 400, at: 0.12, dur: 0.25, g: 0.3 }] },
  clothOn: { synth: [hiss(0.3, 1500, 0.45, 8, 200, 0.08)] },
  clothOff: { synth: [hiss(0.22, 3000, 0.35, 12, 500, 0.02)] },
  cross: { synth: [{ w: 'sine', f: 180, to: 720, dur: 0.8, a: 0.3, d: 1.5, g: 0.35, vib: [13, 0.08] }, hiss(0.8, 1200, 0.2, 2, 200, 0.4)] },
  grate: { file: 'gate', rate: 1.2, synth: rattle(5, 0.06, 900, 0.2) },
  whisper: { synth: [hiss(1.4, 2600, 0.3, 1, 900, 0.5), { w: 'sine', f: 233, to: 220, dur: 1.4, a: 0.5, g: 0.25, vib: [6, 0.03] }] },
  heartbeat: { synth: [0, 0.24, 1, 1.24].map((at): Layer => ({ w: 'sine', f: 110, to: 55, at, dur: 0.2, d: 14, g: 0.85 })), max: 1 },
};
