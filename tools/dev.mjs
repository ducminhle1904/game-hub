// Chạy server game (5181, tự nạp lại) và Vite (5180) cùng lúc.
import { spawn } from 'node:child_process';
const { PORT = '5180', SERVER_PORT = '5181' } = process.env;
const run = (args, env) => spawn('pnpm', args, { stdio: 'inherit', env: { ...process.env, ...env } });
const kids = [run(['--filter', '@hub/server', 'dev'], { PORT: SERVER_PORT }), run(['exec', 'vite'], { PORT, SERVER_PORT })];
const stop = () => { for (const k of kids) k.kill(); process.exit(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
for (const k of kids) k.on('exit', stop);
