// Số liệu của Kẻ Dắt Hồn và các trò tách người. Chỉnh cân bằng ở đây, luật nằm trong server/tricks/.
import type { ChapterId } from './chapters.ts';
import type { TrickId } from './types.ts';

/** Tiếng dẫn đường: nghe lúc bị dắt đi, dò ngược lại để về. `text` là phụ đề, `color` là màu cổng khi phát tiếng. */
export const CUES = [
  { id: 'drip', text: 'nước nhỏ giọt', color: 0x58c8ff }, { id: 'chain', text: 'xích kéo lê', color: 0xb8c0d0 }, { id: 'fire', text: 'lửa cháy', color: 0xff8a36 },
  { id: 'wind', text: 'gió rít', color: 0x9affc8 }, { id: 'rat', text: 'chuột chạy', color: 0xd8b070 }, { id: 'choir', text: 'tiếng hát xa', color: 0xc89aff },
] as const;

export const BLIND = {
  /** giây rung chuông trước khi bắt */ warn: 2,
  /** giây bị dắt đi; ba tiếng phát đều trong lúc này */ led: 6, cues: 3,
  /** tầm nhìn lúc tới, thêm mỗi con quái chết, tầm nhìn trong mê lộ (m) */ sight: 3.6, perKill: 1.5, mazeSight: 6,
  /** giây kể từ lúc tới nơi: cổng đúng tự sáng, hết giờ được thả về không thưởng */ help: 50, limit: 75,
  /** quái phòng giam theo class (Asclepius, Medea ít hơn): số lính mỗi đợt */ waves: { warrior: [3, 3], archer: [3, 2], mage: [2, 3], healer: [2, 2], heracles: [3, 3], orpheus: [2, 2], medusa: [2, 2], perseus: [3, 2], odysseus: [2, 2], circe: [2, 2] },
  /** bước nhầm cổng */ wrongDmg: 10,
  /** đồng đội bấm G chỉ cổng: giây sáng, giây hồi mỗi người */ guide: 2.5, guideCd: 6,
  /** không bắt người dưới mức máu này */ minHp: 0.35,
  /** trọng số thêm mỗi mét đứng xa tâm nhóm */ stray: 0.35,
} as const;
export const COFFIN = { count: 4, hp: 40, /** phá nhầm */ minions: 2, /** máu khi được cứu */ backHp: 0.5, /** giây tối đa bị nhốt */ limit: 40, knockCd: 0.7 } as const;
export const CRYPT = { /** dập đủ nến thì khiên vua mất chừng này giây */ open: 24, minions: 3, hold: 0.8, limit: 45, sight: 5 } as const;
export const MIMIC = { /** xác suất người trở về là giả */ chance: 0.5, /** giây tới lúc đánh lén */ patience: 18, warn: 0.9, dmg: 34, /** đứng sau nhóm */ gap: 3, /** giữ E ở gương để cứu */ hold: 1.2 } as const;
export const ILLUSION = { dur: 22, count: 5, /** đồng đội đứng gần thì ảo giác tan */ near: 2.4 } as const;
export const SENSES = { sight: 5.5, /** chạm nhau trong tầm này để đổi, giây chờ giữa hai lần */ touch: 1.3, cd: 3, /** một mình thì tự đổi sau chừng này giây */ solo: 12 } as const;
export const VEIL = { /** bóng ẩn, lính thường mỗi đợt */ lurkers: 2, minions: 2, every: 14, fallDmg: 14 } as const;
export const WHISPER = { cost: 1, /** cần còn ít nhất chừng này lửa hồn mới mời */ minSouls: 2, boon: 'pact', dmg: 1.35 } as const;

/** Trò nào được ra ở phòng đánh nào: director bốc một trò cho mỗi phòng, không lặp trong lượt khi còn trò mới. Theo chương, khoá `n:i`: `n` = tầng, `i` = phòng đánh thứ mấy của tầng. */
export const DECK: Record<ChapterId, Record<string, TrickId[]>> = {
  1: { '1:1': ['blind'], '2:0': ['illusion', 'senses'], '2:1': ['blind', 'coffin'], '3:0': ['coffin', 'senses', 'illusion'], '3:boss': ['crypt'] },
  2: {},
  3: {},
  4: {},
};
