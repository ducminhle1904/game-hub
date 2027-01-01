// Chạy nhiều ván song song: mỗi ván một tiến trình con, chính là file đang chạy gọi lại với tham số `--job`.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
export const isJob = process.argv[2] === '--job';
export const jobArgs = (): string[] => process.argv.slice(3);
/** gửi xong mới thoát: gói lớn đi không đồng bộ */
export const reply = (x: unknown): void => { process.send!(x, undefined, undefined, () => process.exit(0)); };
/** chừa lõi cho việc khác trên máy */
export const pool = async <T>(jobs: string[][], width = Number(process.env.WIDTH) || Math.max(1, Math.min(6, availableParallelism() - 3))): Promise<T[]> => {
  const out: T[] = [], todo = jobs.map((_, i) => i);
  await Promise.all(Array.from({ length: Math.min(width, jobs.length) }, async () => {
    for (let i = todo.shift(); i !== undefined; i = todo.shift()) out[i] = await new Promise<T>((ok, no) => {
      const c = fork(process.argv[1], ['--job', ...jobs[i!]], { execArgv: process.execArgv }); let got: T;
      c.on('message', (m) => { got = m as T; }); c.on('exit', (code) => (code === 0 ? ok(got) : no(new Error(`ván ${jobs[i!].join(' ')} hỏng, mã ${code}`))));
    });
  }));
  return out;
};
export const flag = (name: string, def: number): number => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : def; };
