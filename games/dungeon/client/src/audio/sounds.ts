// Nguồn của từng tiếng: mẫu CC0 trong /sfx (khoá của manifest.json), tiếng tổng hợp, hoặc cả hai chồng lên nhau.
import type { SoundKey } from '../contracts.ts';
import type { Layer } from './synth.ts';

export interface Source {
  file?: string; /** cao độ và âm lượng của mẫu */ rate?: number; vol?: number;
  synth?: Layer[];
  /** số tiếng cùng loại chồng nhau tối đa, mặc định 3 */ max?: number;
}

const note = (f: number, at: number, dur: number, g = 0.3, w: Layer['w'] = 'sine'): Layer => ({ w, f, at, dur, g, d: 5 });
const chord = (fs: number[], step: number, dur: number, g = 0.25, w: Layer['w'] = 'sine') => fs.map((f, i) => note(f, i * step, dur, g, w));
const hiss = (dur: number, lp: number, g: number, d = 8, hp?: number, a?: number): Layer => ({ w: 'noise', dur, lp, hp, g, d, a });
/** tiếng xương khô: mấy nhịp gõ ngắn lệch nhau */
const rattle = (n: number, gap: number, f: number, g = 0.35): Layer[] => Array.from({ length: n }, (_, i) => ({ w: 'tri' as const, f: f * (1 + ((i * 7) % 5) * 0.13), to: f * 0.6, at: i * gap, dur: 0.06, d: 50, g }));

/** chuông của Kẻ Dắt Hồn: bồi âm lệch kiểu chuông thật, ngân dài */
const toll: Layer[] = ([[110, 0.3, 1], [220, 0.22, 1.3], [262, 0.14, 1.6], [330, 0.08, 2], [523, 0.05, 2.6]] as const).map(([f, g, d]) => ({ w: 'sine', f, to: f * 0.995, dur: 3, a: 0.01, d, g, vib: [3, 0.004] }));

export const SOURCES: Record<SoundKey, Source> = {
  note: { synth: [note(523, 0, 0.35, 0.22, 'tri'), note(1046, 0, 0.2, 0.07)], max: 3 },
  lyre: { synth: chord([523, 659, 784, 1047], 0.06, 0.7, 0.14, 'tri'), max: 2 },
  snake: { synth: [hiss(0.28, 9000, 0.3, 9, 3500, 0.04)], max: 2 },
  petrify: { file: 'hitWorld', rate: 0.6, synth: [hiss(0.5, 600, 0.5, 6, 60, 0.02), { w: 'sine', f: 140, to: 55, dur: 0.35, d: 8, g: 0.5 }], max: 2 },
  uiHover: { file: 'uiHover', vol: 0.5, max: 2 }, uiClick: { file: 'uiClick' }, uiBack: { file: 'uiBack' }, uiOpen: { file: 'uiOpen' },
  uiError: { file: 'uiError' }, uiReady: { file: 'uiReady' }, chat: { file: 'chat' },
  pick: { file: 'pickup', synth: chord([660, 880, 1320], 0.06, 0.4) },

  swing: { file: 'swing', max: 2 }, swingHeavy: { file: 'swing', rate: 0.72, synth: [hiss(0.25, 900, 0.5, 10, 120, 0.05), { w: 'sine', f: 110, to: 40, at: 0.13, dur: 0.25, d: 9, g: 0.6 }] },
  shieldUp: { file: 'shield', vol: 0.7 }, shieldHit: { file: 'hitWorld', rate: 1.3, synth: [note(520, 0, 0.2, 0.3, 'tri'), note(1310, 0, 0.15, 0.15)] },
  shieldBreak: { file: 'breakMetal' }, bash: { file: 'breakMetal', rate: 0.8, vol: 0.6, synth: [{ w: 'sine', f: 150, to: 50, dur: 0.3, d: 8, g: 0.8 }] },
  /** trống đám rước ở tầng đèn */ drum: { synth: [{ w: 'sine', f: 110, to: 52, dur: 0.5, d: 7, g: 0.7 }, { w: 'noise', dur: 0.08, d: 40, g: 0.25, lp: 700 }, { w: 'sine', f: 96, to: 48, at: 0.36, dur: 0.45, d: 8, g: 0.42 }], max: 1 },
  roar: { synth: [{ w: 'saw', f: 130, to: 90, dur: 0.9, a: 0.08, d: 2, g: 0.5, lp: 900, vib: [24, 0.08] }, hiss(0.8, 700, 0.35, 3, 80, 0.1)] },
  bow: { file: 'bow', max: 3 },
  light: { synth: [{ w: 'sine', f: 880, to: 1500, dur: 0.22, d: 10, g: 0.35 }, note(2200, 0.02, 0.18, 0.12)] },
  castFire: { synth: [hiss(0.35, 1800, 0.55, 7, 150, 0.04), { w: 'saw', f: 220, to: 90, dur: 0.3, d: 9, g: 0.25, lp: 800 }] },
  castIce: { synth: [...chord([1760, 2350, 2960], 0.03, 0.25, 0.14), hiss(0.2, 9000, 0.15, 14, 4000)] },
  castShock: { synth: [{ w: 'square', f: 900, to: 120, dur: 0.18, d: 9, g: 0.35, vib: [70, 0.5] }, hiss(0.15, 7000, 0.3, 20, 1500)] },
  swapElem: { file: 'swap', rate: 1.25, vol: 0.7 },
  /** gọi xe: rít dâng lên trong lúc vệt nắng đầy; xe lao đi là `chariot` */ sunCall: { synth: [{ w: 'saw', f: 180, to: 720, dur: 0.62, a: 0.45, g: 0.18, lp: 2200 }, hiss(0.62, 1200, 0.3, 0.6, 200, 0.5), ...chord([587, 740, 880], 0.12, 0.35, 0.1)], max: 2 },
  rain: { file: 'bow', rate: 0.8, synth: [hiss(1.4, 5000, 0.25, 1, 1200, 0.2), ...rattle(10, 0.12, 900, 0.18)], max: 2 },
  spring: { synth: [...chord([523, 659, 784, 1047], 0.07, 0.6, 0.18), hiss(0.6, 2500, 0.18, 4, 600, 0.1)] },
  dawn: { file: 'heal', synth: chord([392, 523, 659, 784, 1047, 1319], 0.08, 1.2, 0.18, 'tri'), max: 2 },
  tether: { synth: [{ w: 'sine', f: 520, to: 660, dur: 0.4, a: 0.1, d: 3, g: 0.22, vib: [9, 0.03] }], max: 2 },
  oil: { file: 'breakGlass', vol: 0.7, synth: [{ w: 'sine', f: 180, to: 80, dur: 0.3, d: 8, g: 0.4, at: 0.05, vib: [22, 0.2] }] },
  mark: { synth: [note(1175, 0, 0.14, 0.3, 'square'), note(1760, 0.09, 0.2, 0.25, 'tri')] },
  dash: { file: 'dash' },

  hitBone: { file: 'hitProp', rate: 1.2, vol: 0.7, synth: rattle(2, 0.03, 700, 0.25) },
  hitHeavy: { file: 'hitProp', rate: 0.75, synth: [{ w: 'sine', f: 130, to: 45, dur: 0.22, d: 10, g: 0.8 }] },
  hitBlock: { file: 'hitWorld', rate: 1.5, vol: 0.7 },
  crit: { file: 'hitmark', synth: [note(1568, 0, 0.25, 0.3, 'tri'), note(2349, 0.04, 0.25, 0.2)] },
  freeze: { synth: [...chord([2637, 2093, 1568], 0.05, 0.45, 0.18), hiss(0.5, 9000, 0.2, 6, 3000)] },
  shatter: { file: 'breakGlass', synth: [hiss(0.3, 8000, 0.4, 12, 1200), { w: 'sine', f: 120, to: 45, dur: 0.25, d: 9, g: 0.6 }] },
  conduct: { synth: [{ w: 'square', f: 300, to: 1400, dur: 0.35, d: 5, g: 0.35, vib: [55, 0.6] }, hiss(0.4, 8000, 0.4, 7, 1800)] },
  blaze: { file: 'flashBoom', rate: 0.8, vol: 0.5, synth: [hiss(0.9, 1400, 0.55, 3.5, 90, 0.1)] },
  boom: { file: 'barrelBoom' },
  // cú nổ mà fx.ts hẹn giờ: Vòng bùa của Medea
  burstFire: { file: 'grenadeBoom', rate: 1.2, vol: 0.55, synth: [hiss(0.5, 1600, 0.45, 6, 90)] },
  burstIce: { file: 'breakGlass', rate: 0.75, vol: 0.5, synth: [{ w: 'sine', f: 170, to: 50, dur: 0.35, d: 8, g: 0.6 }, hiss(0.4, 9000, 0.25, 8, 2500)] },
  burstShock: { synth: [{ w: 'square', f: 1300, to: 70, dur: 0.3, d: 8, g: 0.4, vib: [65, 0.5] }, hiss(0.3, 8000, 0.45, 12, 1000), { w: 'sine', f: 130, to: 40, dur: 0.35, d: 8, g: 0.6 }] },
  chariot: { file: 'flashBoom', rate: 0.9, vol: 0.6, synth: [hiss(0.7, 2200, 0.6, 3, 200, 0.04), { w: 'saw', f: 300, to: 90, dur: 0.55, d: 4, g: 0.3, lp: 1400 }, ...rattle(7, 0.06, 420, 0.3)], max: 2 },
  thunder: { file: 'barrelBoom', rate: 0.85, vol: 0.8, synth: [{ w: 'square', f: 1600, to: 60, dur: 0.35, d: 7, g: 0.4, vib: [65, 0.5] }, hiss(0.9, 5000, 0.5, 4, 120), { w: 'sine', f: 90, to: 32, dur: 0.8, d: 4, g: 0.8 }], max: 2 },

  /** Ma Trành ru lúc chỉ tay: năm nốt ngũ cung kéo dài, run nhẹ */ hush: { synth: [330, 392, 440, 392, 294].map((f, i) => ({ w: 'sine' as const, f, to: f * 0.985, at: i * 0.5, dur: 0.75, a: 0.16, d: 1.6, g: 0.24, vib: [5, 0.02] as [number, number] })), max: 2 },

  // Giếng Ngập: nước ào dâng (báo trước), nước ập tới, trụ ngân điện
  surge: { synth: [hiss(1.5, 1400, 0.55, 0.6, 120, 1.1), { w: 'sine', f: 70, to: 150, dur: 1.5, a: 0.8, g: 0.25 }], max: 1 },
  flood: { synth: [hiss(1.1, 2600, 0.5, 3, 200, 0.05), { w: 'sine', f: 120, to: 45, dur: 0.5, d: 6, g: 0.4 }], max: 1 },
  charge: { synth: [{ w: 'saw', f: 98, to: 104, dur: 1.6, a: 0.3, d: 0.8, g: 0.2, lp: 900, vib: [30, 0.04] }, { w: 'sine', f: 784, dur: 1.2, a: 0.2, d: 2, g: 0.08, vib: [12, 0.02] }], max: 2 },

  boneStep: { synth: rattle(2, 0.05, 380, 0.15), max: 2 },
  boneRise: { synth: [...rattle(8, 0.07, 420, 0.3), hiss(0.6, 500, 0.3, 3, 60, 0.15)] },
  boneDie: { file: 'breakWood', rate: 1.2, synth: rattle(5, 0.05, 620) },
  foeSwing: { file: 'swing', rate: 0.85, vol: 0.7, synth: rattle(3, 0.03, 500, 0.2) },
  foeShoot: { file: 'bow', rate: 0.75, vol: 0.8 },
  // mõ gỗ: gõ dồn dần
  muyu: { synth: [0, 0.34, 0.62, 0.86, 1.06, 1.22, 1.36].map((at) => ({ w: 'tri' as const, f: 520, to: 340, at, dur: 0.12, d: 22, g: 0.6 })), max: 2 },
  wake: { synth: [...rattle(4, 0.08, 460, 0.3), { w: 'saw', f: 90, to: 190, dur: 0.45, a: 0.2, g: 0.25, lp: 700 }] },
  stir: { synth: [{ w: 'sine', f: 300, to: 420, dur: 0.3, a: 0.08, d: 5, g: 0.25 }], max: 2 },
  // gõ ống tre hai nhịp, cả luỹ cọt kẹt dồn lên, tới 0,8 giây thì vọt khỏi đất
  bamboo: { synth: [note(392, 0, 0.16, 0.5, 'tri'), note(588, 0, 0.09, 0.25), note(392, 0.13, 0.14, 0.3, 'tri'), ...Array.from({ length: 9 }, (_, i): Layer => ({ w: 'tri', f: 210 + ((i * 5) % 4) * 46, to: 150, at: 0.28 + i * 0.055, dur: 0.06, d: 38, g: 0.1 + i * 0.022 })), hiss(0.5, 1500, 0.22, 1, 200, 0.45), { w: 'sine', f: 120, to: 48, at: 0.8, dur: 0.28, d: 10, g: 0.75 }, ...[0, 0.03, 0.06, 0.1].map((t, i): Layer => ({ w: 'tri', f: 330 + i * 70, to: 240, at: 0.8 + t, dur: 0.14, d: 22, g: 0.32 })), { ...hiss(0.35, 3200, 0.4, 9, 300), at: 0.8 }], max: 2 },
  soulTurn: { synth: [{ w: 'sine', f: 620, to: 430, dur: 0.35, a: 0.05, d: 5, g: 0.22, vib: [7, 0.03] }], max: 2 },
  soulHome: { synth: [...chord([523, 659, 784, 1047], 0.11, 1, 0.2, 'tri'), hiss(0.9, 2400, 0.1, 3, 700, 0.2)] },
  foeCast: { synth: [{ w: 'saw', f: 160, to: 520, dur: 0.6, a: 0.3, g: 0.3, lp: 1400, vib: [11, 0.1] }] },
  skullFuse: { synth: [0, 0.14, 0.26, 0.36, 0.44, 0.51].map((at, i) => note(900 + i * 90, at, 0.06, 0.35, 'square')) },
  stagger: { file: 'anvil', rate: 0.8, synth: [{ w: 'sine', f: 600, to: 150, dur: 0.6, d: 3, g: 0.3, vib: [8, 0.1] }] },
  bossRoar: { synth: [{ w: 'saw', f: 95, to: 55, dur: 1.6, a: 0.2, d: 1.2, g: 0.6, lp: 700, vib: [17, 0.12] }, hiss(1.5, 500, 0.4, 1.5, 50, 0.3)], max: 1 },
  bossSlam: { file: 'grenadeBoom', rate: 0.65, synth: [{ w: 'sine', f: 90, to: 32, dur: 0.6, d: 5, g: 0.9 }], max: 2 },
  bossSplit: { file: 'breakWood', rate: 0.6, synth: rattle(16, 0.06, 360, 0.3), max: 1 },
  bossJoin: { synth: [...rattle(14, 0.055, 520, 0.25), { w: 'saw', f: 60, to: 240, dur: 0.9, a: 0.6, g: 0.3, lp: 900 }], max: 1 },
  bossDie: { file: 'barrelBoom', rate: 0.5, synth: [...rattle(24, 0.07, 450, 0.25), { w: 'saw', f: 200, to: 35, dur: 2, d: 1, g: 0.45, lp: 800 }], max: 1 },
  bossCrash: { file: 'grenadeBoom', rate: 0.7, synth: [...rattle(6, 0.04, 380, 0.3), { w: 'sine', f: 90, to: 30, dur: 0.8, d: 4, g: 0.8 }], max: 1 },
  bossBlast: { file: 'barrelBoom', rate: 0.55, synth: [{ w: 'sine', f: 95, to: 28, dur: 1.3, d: 2.6, g: 0.9 }, hiss(1.2, 1500, 0.5, 3.5, 40), ...chord([523, 659, 784, 1047], 0.05, 1.4, 0.12, 'tri')], max: 1 },

  hurt: { file: 'hurt', max: 2 }, down: { file: 'death' }, ghost: { file: 'ghost', vol: 0.7 },
  revive: { file: 'heal', synth: chord([523, 784, 1047], 0.1, 0.6) },
  heal: { synth: chord([988, 1319], 0.08, 0.3, 0.2), max: 2 },
  heart: { file: 'pickup', synth: chord([784, 1175], 0.07, 0.3) },
  step: { file: 'stepConcrete', vol: 0.45, max: 2 },

  doorLock: { file: 'gate', rate: 0.8 }, doorOpen: { file: 'door' }, plate: { file: 'switch', rate: 0.8 },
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
  wipe: { file: 'roundLose', rate: 0.85, max: 1 }, win: { file: 'roundWin', max: 1 },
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
