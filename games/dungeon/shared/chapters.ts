// Bảng chương: mỗi chương có tầng, trùm, diện mạo và lời riêng. Số tầng hiện ra là 1..n trong chương.
import type { EnemyKind, Fate } from './types.ts';

export type ChapterId = 1 | 2 | 3;
/** mọi chương có trong code, kể cả chương còn ẩn; chỗ nào cho người chơi thấy hay chọn thì dùng `openChapters` */
export const CHAPTER_IDS = [1, 2, 3] as const satisfies readonly ChapterId[];
/** khoá của bảng `LOOKS` phía client */
export type LookId = 'crypt' | 'rite' | 'throne' | 'tide' | 'sleep' | 'lantern' | 'grove' | 'river' | 'village';
export interface ChapterDef {
  name: string; blurb: string;
  /** đang làm dở: không hiện ở đâu, chỉ vào bằng `?thu=c<chương>:<tầng>`. Bỏ dòng này là mở cho người chơi */ hidden?: true;
  /** theo thứ tự đi xuống; build = tên bộ dựng trong shared/floors/ch<n>.ts */ floors: { look: LookId; build: string }[];
  /** trùm cuối chương */ boss?: EnemyKind;
  /** màn kết: lời khi thắng, danh hiệu khi gục một mình */ won: string; lost: string;
  /** ảnh ở nút cuối đường tải tầng (tên ô icon); thiếu = số tầng */ node?: string;
}
export const CHAPTERS: Record<ChapterId, ChapterDef> = {
  1: {
    name: 'Mộ Vua Xương', blurb: 'Ba tầng mộ cổ, cuối đường là ngai của Vua Xương.',
    floors: [{ look: 'crypt', build: 'gate' }, { look: 'rite', build: 'rites' }, { look: 'throne', build: 'throne' }],
    boss: 'king', won: 'Hạ Vua Xương', lost: 'Gục trước ngai vàng', node: 'king',
  },
  2: {
    name: 'Đường Xuống Âm', blurb: 'Lối đi sâu dưới ngai, nơi người chết còn chưa yên.',
    floors: [{ look: 'tide', build: 'tide' }, { look: 'sleep', build: 'sleep' }, { look: 'lantern', build: 'lantern' }],
    boss: 'keeper', won: 'Hạ Kẻ Dắt Hồn', lost: 'Gục bên Bến Hồn', node: 'king',
  },
  3: {
    name: 'Rừng Rậm', blurb: 'Chuông đã im, hồn lạc không biết theo ai. Qua rừng cọp, xuôi sông, tới làng trong luỹ tre.', hidden: true,
    floors: [{ look: 'grove', build: 'grove' }, { look: 'river', build: 'river' }, { look: 'village', build: 'village' }],
    // node TẠM: chưa chụp mặt Mộc Tinh
    boss: 'treant', won: 'Hạ Mộc Tinh', lost: 'Gục dưới gốc chiên đàn', node: 'king',
  },
};
export const lastFloor = (ch: ChapterId): number => CHAPTERS[ch].floors.length;

/** chương người chơi thấy và chọn được */
export const openChapters = (): ChapterId[] => CHAPTER_IDS.filter((c) => !CHAPTERS[c].hidden);

/** chương đi tiếp được sau khi thắng chương này; không có thì đã hết */
export const nextChapter = (ch: ChapterId): ChapterId | undefined => openChapters().find((c) => c === ch + 1);

/** phòng thử vào thẳng một tầng; fate = số phận con cọp coi như đã chọn */
export interface TestEntry { chapter: ChapterId; floor: number; fate?: Fate }
/** Đọc `?thu=c<chương>[:<tầng>[:saved|slain]]`, kể cả chương còn ẩn; chuỗi khác (ép trò, câu đố) thì không phải phòng thử. Vào sau tầng 1 của chương 3 mà không nói gì thì cọp đã được cứu. */
export function testEntry(force?: string): TestEntry | undefined {
  const m = /^c(\d+)(?::(\d+))?(?::(saved|slain))?$/.exec(force ?? ''), chapter = CHAPTER_IDS.find((c) => String(c) === m?.[1]);
  if (!m || !chapter) return undefined;
  const floor = Math.min(lastFloor(chapter), Math.max(1, Number(m[2] ?? 1)));
  return { chapter, floor, fate: (m[3] as Fate | undefined) ?? (chapter === 3 && floor > 1 ? 'saved' : undefined) };
}
