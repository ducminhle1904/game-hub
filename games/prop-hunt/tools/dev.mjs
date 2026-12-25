// Chạy server game (5191, tự nạp lại) và Vite (5190) cùng lúc.
import { spawn } from 'node:child_process';
const run = (cmd, args, env = {}) => spawn(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });
const kids = [run('npx', ['tsx', 'watch', 'server/index.ts'], { PORT: '5191' }), run('npx', ['vite'])];
const stop = () => { for (const k of kids) k.kill(); process.exit(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
for (const k of kids) k.on('exit', stop);
