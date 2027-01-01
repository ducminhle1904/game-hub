// Chương 3, Rừng Rậm: mỗi tầng một bộ dựng ở tệp riêng.
import { grove } from './ch3-grove.ts';
import { river } from './ch3-river.ts';
import { village } from './ch3-village.ts';
import type { Builder } from './rooms.ts';

export const CH3: Record<string, Builder> = { grove, river, village };
