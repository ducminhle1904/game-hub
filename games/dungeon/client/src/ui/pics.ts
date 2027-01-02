// Ảnh chụp sẵn từ model thật, xếp trong một tấm /icons/dungeon.webp: ô vuông, nền trong suốt, COLS cột, thứ tự ô = thứ tự tên.
// Đổi danh sách hay đổi model thì chụp lại bằng tools/pics.mjs.
import { el } from '@hub/core/ui/dom.ts';
import { BOONS, CLASSES, CLASS_IDS } from '../../../shared/config.ts';
import type { ClassId, Elem, Slot } from '../../../shared/types.ts';

export const COLS = 10;
/** idle: bình thường · hurt: vừa trúng đòn · weak: sắp gục · down: nằm · ghost: hồn ma */
export const MOODS = ['idle', 'hurt', 'weak', 'down', 'ghost'] as const;
export type Mood = (typeof MOODS)[number];
const ELEMS: Elem[] = ['fire', 'ice', 'shock'], SLOT_IDS: Slot[] = ['a', 'b', 'q', 'r'];
export const PICS: readonly string[] = [
  // chiêu: cận cảnh vũ khí hoặc hiệu ứng; chiêu theo nguyên tố của Medea có ba bản
  ...CLASS_IDS.flatMap((c) => SLOT_IDS.flatMap((s) => (CLASSES[c].elem && (s === 'a' || s === 'q') ? ELEMS.map((e) => `skill_${c}_${s}_${e}`) : [`skill_${c}_${s}`]))),
  ...Object.keys(BOONS).map((b) => `boon_${b}`),
  ...CLASS_IDS.flatMap((c) => MOODS.map((m) => `face_${c}_${m}`)),
  // sáu biểu cảm theo thứ tự EMOTES, cả người
  ...CLASS_IDS.flatMap((c) => [0, 1, 2, 3, 4, 5].map((n) => `emote_${c}_${n}`)),
  ...ELEMS.map((e) => `elem_${e}`),
  'soul_on', 'soul_off', 'dash', 'heart', 'king', 'carry_crate', 'carry_oil', 'carry_barrel',
  // thêm ở cuối để các ô cũ đứng nguyên
  'turtle', 'keeper', 'tiger', 'treant', 'tiger_back', 'fang',
  // chương 4: mặt Hồ Tinh, rồi ba ảnh kết (cọp cúi đầu, tấm da trải, cổng giữa hồ)
  'fox', 'tiger_bow', 'hide', 'lake',
];
export const ROWS = Math.ceil(PICS.length / COLS);
const at = new Map(PICS.map((n, i) => [n, i]));

/** đặt ảnh cho một phần tử `.pic`; tên lạ thì để trống */
export function setPic(e: HTMLElement, name: string): void {
  const i = at.get(name);
  e.style.backgroundPosition = i === undefined ? '-100% -100%' : `${((i % COLS) / (COLS - 1)) * 100}% ${(Math.floor(i / COLS) / (ROWS - 1)) * 100}%`;
}
/** size theo COLS, ROWS; kích thước ô do CSS nơi dùng đặt (hình vuông) */
export function pic(name: string, cls = ''): HTMLElement {
  const e = el('span', `pic ${cls}`);
  e.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
  setPic(e, name);
  return e;
}
export const skillPic = (c: ClassId, s: Slot, el?: Elem | null): string => (CLASSES[c].elem && (s === 'a' || s === 'q') ? `skill_${c}_${s}_${el ?? 'fire'}` : `skill_${c}_${s}`);

/** chân dung sảnh: một dải ảnh tĩnh theo thứ tự CLASS_IDS, cắt thành từng ảnh (tools/pics.mjs xuất) */
export async function faces(): Promise<Record<ClassId, string>> {
  const res = await fetch('/icons/dungeon-faces.webp');
  if (!res.ok) throw new Error(`dungeon-faces.webp: ${res.status}`);
  const sheet = await createImageBitmap(await res.blob()), w = sheet.width / CLASS_IDS.length;
  const out = await Promise.all(CLASS_IDS.map(async (c, i) => {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = sheet.height;
    canvas.getContext('2d')!.drawImage(sheet, -i * w, 0);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok));
    return [c, png ? URL.createObjectURL(png) : ''] as const;
  }));
  sheet.close();
  return Object.fromEntries(out) as Record<ClassId, string>;
}
