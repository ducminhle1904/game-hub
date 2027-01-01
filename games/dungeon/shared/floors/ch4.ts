// Chương 4, Núi Cáo: mỗi tầng một bộ dựng ở tệp riêng.
import { fair } from './ch4-fair.ts';
import { foxden } from './ch4-foxden.ts';
import { pass } from './ch4-pass.ts';
import type { Builder } from './rooms.ts';

export const CH4: Record<string, Builder> = { fair, pass, foxden };
