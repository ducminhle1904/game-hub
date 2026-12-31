// Chương 2, Đường Xuống Âm: mỗi tầng một bộ dựng ở tệp riêng.
import { lantern } from './ch2-lantern.ts';
import type { Builder } from './rooms.ts';
import { tide } from './ch2-tide.ts';
import { sleep } from './ch2-sleep.ts';

export const CH2: Record<string, Builder> = { tide, sleep, lantern };
