// Chạy toàn bộ test ở máy rồi gắn commit status `local-test` cho workflow Deploy đọc.
import { execFileSync, spawnSync } from 'node:child_process';

const fail = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const dirty = () => git('status', '--porcelain', '--untracked-files=normal');

const before = dirty();
if (before) fail(`Cây git còn thay đổi chưa commit, hãy commit hoặc cất đi rồi chạy lại:\n${before}`);
const sha = git('rev-parse', 'HEAD');

// một chuỗi lệnh + shell: trên Windows pnpm là file .cmd
const test = spawnSync('pnpm test', { shell: true, stdio: 'inherit' });
if (test.status !== 0) fail('Test hỏng, không gắn status.');

if (git('rev-parse', 'HEAD') !== sha) fail('HEAD đã đổi trong lúc chạy test, không gắn status. Chạy lại.');
const after = dirty();
if (after) fail(`Cây git đã đổi trong lúc chạy test, không gắn status:\n${after}`);

const post = spawnSync(
  'gh',
  [
    'api', `repos/{owner}/{repo}/statuses/${sha}`,
    '-f', 'state=success',
    '-f', 'context=local-test',
    '-f', 'description=pnpm test xanh ở máy người deploy',
    '--silent',
  ],
  { stdio: 'inherit' },
);
if (post.status !== 0) fail('Test xanh nhưng không gắn được status. Đã push commit và `gh auth login` chưa?');
console.log(`✓ Đã gắn local-test = success cho ${sha}`);
