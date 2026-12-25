// Nhạc soạn sẵn dạng dữ liệu. Giai điệu: mỗi ô 8 móc đơn, "-" ngân tiếp, "." lặng.
import type { IsleId } from '../contracts.ts';

export type Inst = 'uke' | 'marimba' | 'celesta' | 'hang' | 'flute' | 'brass' | 'bass' | 'pad';
export type Drum = 'kick' | 'shaker' | 'rim' | 'tom' | 'taiko';
export type SongId = IsleId | 'legend' | 'ending';
export interface Song {
  bpm: number; chords: string[]; melody: string[];
  lead: Inst; alt: Inst; comp: Inst;
  /** đệm: các bước (móc đơn) rải hoà âm; "s" quạt cả chùm */ arp: string;
  /** bè trầm: 8 bước, r = gốc, f = quãng năm */ bass: string;
  /** bộ gõ: 16 bước */ drums: Partial<Record<Drum, string>>;
  pad: number;
}

const bay: Song = {
  bpm: 84, lead: 'marimba', alt: 'uke', comp: 'uke', arp: 's..s.ss.', bass: 'r...f...', pad: 0.5,
  drums: { shaker: '..x...x...x...x.', rim: '....x.......x...' },
  chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G', 'F', 'G', 'Em', 'Am', 'F', 'C', 'Dm', 'G'],
  melody: [
    'E5 - G5 - E5 D5 C5 -', 'D5 - - B4 D5 - G5 -', 'E5 - A5 - G5 E5 C5 -', 'F5 - E5 D5 C5 - - .',
    'E5 - G5 - C6 - B5 A5', 'G5 - - D5 B4 - D5 -', 'A5 - G5 F5 E5 - F5 -', 'G5 - - - . . D5 E5',
    'A5 - - G5 F5 - A5 -', 'B5 - A5 G5 D5 - - .', 'G5 - E5 - B4 - E5 G5', 'A5 - - E5 C5 - - .',
    'F5 - A5 - C6 - A5 F5', 'E5 - G5 - E5 D5 C5 -', 'D5 - F5 - A5 - F5 D5', 'G5 - - - . . . .',
  ],
};
const frost: Song = {
  bpm: 66, lead: 'celesta', alt: 'celesta', comp: 'celesta', arp: '..x...x.', bass: 'r.......', pad: 1,
  drums: {},
  chords: ['Am', 'Fmaj7', 'Am', 'Fmaj7', 'Dm', 'Am', 'Fmaj7', 'Em', 'C', 'G', 'Am', 'Em', 'Fmaj7', 'C', 'Dm', 'Em'],
  melody: [
    'E5 - - - A5 - - -', 'C6 - - - A5 - E5 -', '. . A5 B5 C6 - - -', 'A5 - - - - - . .',
    'F5 - A5 - D6 - - -', 'C6 - B5 A5 E5 - - -', 'F5 - - A5 E6 - - -', 'B5 - - - - - . .',
    'G5 - - - C6 - E6 -', 'D6 - - - B5 - - .', 'C6 - - B5 A5 - E5 -', 'G5 - - - . . . .',
    'A5 - C6 - E6 - - -', 'E6 - D6 - C6 - G5 -', 'F5 - A5 - D6 - A5 -', 'B5 - - - - - . .',
  ],
};
const ember: Song = {
  bpm: 92, lead: 'marimba', alt: 'marimba', comp: 'marimba', arp: 'x.x.x.x.', bass: 'r..r..f.', pad: 0.4,
  drums: { taiko: 'x.......x.....x.', tom: '......x.......xx', shaker: '..x...x...x...x.' },
  chords: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'A', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'Bb', 'A', 'A'],
  melody: [
    'D5 - . D5 F5 - E5 D5', 'A4 - - . D5 E5 F5 -', 'F5 - . F5 D5 - Bb4 -', 'E5 - D5 E5 G5 - - .',
    'A5 - . A5 F5 - E5 D5', 'F5 E5 D5 - A4 - - .', 'G5 - . G5 Bb5 - A5 G5', 'A5 - - - E5 - C#5 -',
    'D5 - F5 - Bb5 - A5 F5', 'G5 - E5 - C5 - E5 G5', 'A5 - - F5 D5 - E5 F5', 'D5 - - - . . A4 D5',
    'Bb5 - A5 G5 D5 - G5 -', 'F5 - - D5 Bb4 - D5 F5', 'E5 - C#5 E5 A5 - - -', 'E5 - - - . . . .',
  ],
};
const ruins: Song = {
  bpm: 72, lead: 'flute', alt: 'hang', comp: 'hang', arp: 'x..x..x.', bass: 'r.......', pad: 0.6,
  drums: { rim: '......x.......x.' },
  chords: ['Dm', 'G', 'Dm', 'G', 'Am', 'G', 'Dm', 'Dm', 'F', 'G', 'Am', 'G', 'F', 'G', 'C', 'Dm'],
  melody: [
    'A5 - - - F5 - E5 -', 'D5 - - B4 D5 - - .', 'F5 - A5 - D6 - C6 A5', 'B5 - - - - - . .',
    'C6 - A5 - E5 - A5 -', 'B5 - G5 - D5 - - .', 'F5 - E5 D5 A4 - D5 E5', 'D5 - - - . . . .',
    'A5 - - B5 C6 - A5 -', 'B5 - - - G5 - D5 -', 'E5 - A5 - C6 - B5 A5', 'G5 - - - - - . .',
    'C6 - B5 A5 F5 - A5 -', 'B5 - D6 - B5 - G5 -', 'E5 - G5 - C6 - - -', 'A5 - - - . . . .',
  ],
};
const legend: Song = {
  bpm: 138, lead: 'brass', alt: 'brass', comp: 'marimba', arp: 'xxxxxxxx', bass: 'rrfrrrfr', pad: 0.7,
  drums: { taiko: 'x.....x.x.......', tom: '............x.xx', kick: 'x...x...x...x...', shaker: 'x.x.x.x.x.x.x.x.', rim: '....x.......x...' },
  chords: ['Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A', 'F', 'C', 'Gm', 'Dm', 'Bb', 'C', 'Dm', 'A'],
  melody: [
    'D5 - - A4 D5 - F5 -', 'F5 - - D5 Bb4 - D5 F5', 'G5 - - E5 C5 - E5 G5', 'A5 - - - - - F5 -',
    'D5 - - A4 D5 - F5 A5', 'Bb5 - - - A5 - F5 -', 'G5 - E5 - G5 - C6 -', 'A5 - - - - - . .',
    'C6 - - A5 F5 - A5 -', 'G5 - - E5 C5 - G5 -', 'Bb5 - - G5 D5 - G5 -', 'A5 - - - F5 - D5 -',
    'D5 - F5 - Bb5 - - -', 'E5 - G5 - C6 - - -', 'D6 - - - A5 - F5 -', 'E5 - A5 - C#6 - - -',
  ],
};
// đoạn kết: giai điệu của vịnh, hoà tấu đầy
const ending: Song = { ...bay, bpm: 76, lead: 'flute', alt: 'marimba', arp: 'x.x.x.x.', pad: 1, drums: { shaker: '..x...x...x...x.', kick: 'x.......x.......' } };

export const SONGS: Record<SongId, Song> = { bay, frost, ember, ruins, legend, ending };

const PC: Record<string, number> = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
const SHAPE: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11] };
const into = (pc: number, lo: number) => lo + ((pc - lo) % 12 + 12) % 12;
export interface Chord { pcs: number[]; /** bè trầm, từ 82 Hz trở lên để không đục */ root: number; /** thế bấm quãng giữa */ voice: number[] }
export function chord(name: string): Chord {
  const [, r, q] = /^([A-G][#b]?)(.*)$/.exec(name)!;
  const pcs = SHAPE[q].map((i) => (PC[r] + i) % 12);
  return { pcs, root: into(PC[r], 40), voice: pcs.map((p) => into(p, 55)).sort((a, b) => a - b) };
}
export interface Note { step: number; midi: number; len: number }
export function parseBar(bar: string): Note[] {
  const out: Note[] = [];
  let last: Note | null = null;
  bar.split(' ').forEach((tok, step) => {
    if (tok === '-') { if (last) last.len++; return; }
    if (tok === '.') { last = null; return; }
    const [, n, o] = /^([A-G][#b]?)(\d)$/.exec(tok)!;
    out.push((last = { step, midi: 12 * (Number(o) + 1) + PC[n], len: 1 }));
  });
  return out;
}
