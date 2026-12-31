// Bảng chương: mỗi chương có tầng, trùm, diện mạo và lời riêng. Số tầng hiện ra là 1..n trong chương.
import type { EnemyKind } from './types.ts';

export type ChapterId = 1 | 2;
export const CHAPTER_IDS = [1, 2] as const satisfies readonly ChapterId[];
/** khoá của bảng `LOOKS` phía client */
export type LookId = 'crypt' | 'rite' | 'throne' | 'tide' | 'sleep' | 'lantern';
export interface ChapterDef {
  name: string; blurb: string;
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
};
export const lastFloor = (ch: ChapterId): number => CHAPTERS[ch].floors.length;

/** chương đi tiếp được sau khi thắng chương này; không có thì đã hết */
export const nextChapter = (ch: ChapterId): ChapterId | undefined => CHAPTER_IDS.find((c) => c === ch + 1);

/** `?thu=c2:<tầng>`: phòng thử của chương 2, vào thẳng tầng đó */
export const testsChapter2 = (force?: string): boolean => !!force?.startsWith('c2');
/** tầng bắt đầu của `?thu=c2:<tầng>`, còn lại là 1 */
export const testFloor = (force?: string): number => Math.min(lastFloor(2), Math.max(1, Number(/^c2:(\d+)$/.exec(force ?? '')?.[1] ?? 1)));
