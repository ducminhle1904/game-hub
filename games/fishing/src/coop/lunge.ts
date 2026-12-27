import type { GiantState } from '../../shared/coop.ts';

/** Đòn lao chạm ở snapshot đầu tiên hết báo (sim/giant.ts: hết 1 s báo là action = lunge, dây người bị nhắm căng ngay).
 * warned = đòn được báo ở snapshot trước; vào phòng giữa đòn thì chưa thấy báo nên không phát. */
export const lungeLands = (warned: string, g: GiantState | null): boolean => warned === 'lunge' && !!g && !g.warn && g.action === 'lunge';
