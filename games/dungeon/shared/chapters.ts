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
  /** danh hiệu khi gục một mình ở từng tầng trước tầng cuối, để chưa tới trùm thì không nhắc tới nó; thiếu = `lost` */ falls?: string[];
  /** lời kết thêm theo số phận con cọp, kèm ảnh (tên ô icon) */ ends?: Record<Fate, { won: string; lost: string; pic: string }>;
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
    name: 'Rừng Rậm', blurb: 'Chuông đã im, hồn lạc không biết theo ai. Qua rừng cọp, xuôi sông, tới làng trong luỹ tre.',
    floors: [{ look: 'grove', build: 'grove' }, { look: 'river', build: 'river' }, { look: 'village', build: 'village' }],
    boss: 'treant', won: 'Hạ Mộc Tinh', lost: 'Gục dưới gốc chiên đàn', falls: ['Gục giữa rừng cọp', 'Gục giữa dòng Bạch Hạc'], node: 'treant',
    ends: {
      saved: { won: 'Ông Ba Mươi ngoái lại từ bìa rừng, rồi mới đi. Ơn chưa trả hết, còn gặp lại.', lost: 'Từ bìa rừng vọng lại tiếng gầm, như gọi các ngươi dậy.', pic: 'tiger_back' },
      slain: { won: 'Rừng im, không một tiếng chim. Món nợ vẫn còn đó.', lost: 'Các ngươi ngã xuống. Rừng không một tiếng động.', pic: 'fang' },
    },
  },
};
export const lastFloor = (ch: ChapterId): number => CHAPTERS[ch].floors.length;

/** danh hiệu khi gục một mình ở tầng này */
export const fallOf = (o: { chapter: ChapterId; floor: number }): string => CHAPTERS[o.chapter].falls?.[o.floor - 1] ?? CHAPTERS[o.chapter].lost;
/** lời kết theo số phận con cọp; chưa chọn hay chương không có thì thôi */
export const endOf = (o: { chapter: ChapterId; win: boolean; fate?: Fate }): { text: string; pic: string } | undefined => {
  const e = o.fate && CHAPTERS[o.chapter].ends?.[o.fate];
  return e && { text: o.win ? e.won : e.lost, pic: e.pic };
};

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
