// LUẬT HAI BỘ SEED. Chỉnh trên một bộ, chấm trên bộ khác, để không khớp quá vào vài ván đã nhìn.
//  1. TUNE (1 tới 20): chạy bao nhiêu lần cũng được, để tìm lỗi và chỉnh số. Mọi phép kiểm mặc định dùng bộ này.
//  2. SCORE (4001 tới 4020; bộ 1001 cháy ở vòng 3, bộ 2001 cháy khi đổi sang bản đồ cảng, bộ 3001 dừng giữa chừng vì sửa luật hẹn hò sau khi đã thấy hai cỡ hiện đại đạt): chỉ để chấm, chạy bằng `--score`, sau khi đã chỉnh xong.
//  3. Đã nhìn kết quả chấm rồi sửa lõi thì bộ đó cháy: tăng SCORE.from thêm 1000 rồi mới chấm lại.
// Mỗi lần chấm ghi một dòng vào SO-CHAM.txt kèm mã băm của lõi. Chấm lại cùng bộ bằng lõi khác thì phép kiểm báo cháy.
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
export const TUNE = { from: 1, n: 20 }, SCORE = { from: 4001, n: 20 };
const HERE = import.meta.dirname, BOOK = `${HERE}/SO-CHAM.txt`;
/** mã băm của mọi file quyết định lịch sử */
export const code = (): string => { const h = createHash('sha256'); for (const d of ['core', 'era', 'citygen']) for (const f of readdirSync(`${HERE}/../${d}`).filter((x) => x.endsWith('.ts')).sort()) h.update(f).update(readFileSync(`${HERE}/../${d}/${f}`)); return h.digest('hex').slice(0, 12); };
/** `--score`: bộ chấm. Còn lại: bộ chỉnh, bắt đầu từ `--from` */
export const pick = (n: number, from: number, score: boolean): number[] => {
  const S = score ? SCORE : TUNE, a = score ? S.from : from; if (a < S.from || a + n > S.from + S.n) throw new Error(`seed ${a} tới ${a + n - 1} nằm ngoài bộ ${score ? 'chấm' : 'chỉnh'} ${S.from} tới ${S.from + S.n - 1}`);
  if (score && existsSync(BOOK) && readFileSync(BOOK, 'utf8').split('\n').some((l) => l.includes(`bộ ${S.from} `) && !l.includes(code()))) console.log(`CHÁY BỘ: bộ ${S.from} đã chấm bằng lõi khác. Kết quả dưới đây không còn là chấm mù; đổi SCORE.from\n`);
  return Array.from({ length: n }, (_, i) => a + i);
};
export const book = (what: string, result: string): void => appendFileSync(BOOK, `${new Date().toISOString().slice(0, 16)} lõi ${code()} bộ ${SCORE.from} | ${what} | ${result}\n`);
