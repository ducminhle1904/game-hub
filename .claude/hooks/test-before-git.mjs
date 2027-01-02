// Hook PreToolUse: chặn `git commit` / `git push` khi `pnpm test` hỏng ở checkout mà lệnh nhắm tới.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync, writeSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

const block = (message) => {
  writeSync(2, `✗ ${message}\n`);
  process.exit(2);
};

// Tách lệnh thành các đoạn từ (cắt ở ; & | xuống dòng), giữ riêng ( ) để biết `cd` trong subshell.
const split = (command) => {
  const parts = [];
  let words = [];
  let word = null;
  const endWord = () => {
    if (word !== null) words.push(word);
    word = null;
  };
  const endPart = (paren) => {
    endWord();
    if (words.length) parts.push(words);
    words = [];
    if (paren) parts.push(paren);
  };
  // nối dòng của bash (\) và PowerShell (`)
  const text = command.replace(/[\\`]\r?\n/g, ' ');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const close = c === '"' || c === "'" ? text.indexOf(c, i + 1) : -1;
    if (c === '"' || c === "'") {
      word ??= '';
      if (close < 0) continue; // nháy lẻ: bỏ qua, không nuốt phần còn lại của lệnh
      let end = i + 1;
      for (; end < text.length && text[end] !== c; end++) {
        if (c === '"' && text[end] === '\\' && '"\\'.includes(text[end + 1])) end++;
        word += text[end];
      }
      i = end;
    } else if (c === '\\' && ` "'`.includes(text[i + 1])) word = (word ?? '') + text[++i];
    else if (';&|\n`'.includes(c)) endPart();
    else if (c === '(' || c === ')') endPart(c);
    else if (/[\s<>]/.test(c)) endWord();
    else word = (word ?? '') + c;
  }
  endPart();
  return parts;
};

// null = không xác định được (biến shell, `cd -`, thư mục chưa có...)
const move = (from, to) => {
  if (to === '-' || /[$%`]/.test(to)) return null;
  let path = to.replace(/^~(?=$|[\\/])/, homedir());
  if (process.platform === 'win32') path = path.replace(/^\/([a-z])(?=$|\/)/i, '$1:/');
  if (from === null && !isAbsolute(path)) return null;
  const next = resolve(from ?? '/', path);
  return existsSync(next) && statSync(next).isDirectory() ? next : null;
};

// Thư mục của mỗi lệnh git commit / push trong chuỗi lệnh.
const targets = (command, cwd) => {
  const found = [];
  const stack = [];
  let dir = cwd;
  for (const words of split(command)) {
    if (words === '(') stack.push(dir);
    else if (words === ')') dir = stack.length ? stack.pop() : dir;
    if (typeof words === 'string') continue;

    if (/^(cd|chdir|sl|set-location|pushd|push-location)$/i.test(words[0])) {
      const to = words.slice(1).find((w) => w === '-' || !w.startsWith('-'));
      dir = move(dir, to ?? '~');
      continue;
    }
    if (/^(popd|pop-location)$/i.test(words[0])) dir = null;

    // lệnh lồng trong `bash -c "..."`, `pwsh -Command "..."`, "$(...)"
    const shell = words.some((w) => /(^|[\\/])(bash|sh|zsh|pwsh|powershell|cmd|eval|iex)(\.exe)?$/i.test(w));
    for (const w of words) if (/\s/.test(w) && (shell || w.includes('$('))) found.push(...targets(w, dir));

    words.forEach((w, start) => {
      if (!/(^|[\\/])git(\.exe)?$/i.test(w)) return;
      let at = dir;
      let i = start + 1;
      for (; words[i]?.startsWith('-'); i++) {
        const option = words[i];
        if (option === '-C') at = move(at, words[++i] ?? '-');
        else if (/^--(git-dir|work-tree)/.test(option)) at = null;
        if (/^(-c|--git-dir|--work-tree|--namespace|--config-env)$/.test(option)) i++;
      }
      const sub = words[i];
      const deletes = words.slice(i + 1).some((a) => a === '--delete' || a === '-d');
      if (sub === 'commit' || (sub === 'push' && !deletes)) found.push(at);
    });
  }
  return found;
};

const git = (cwd, args, env) =>
  execFileSync('git', args, { cwd, env: { ...process.env, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// Gốc checkout game-hub chứa dir; false = repo khác; null = không phải repo git.
const hubRoot = (dir) => {
  if (!dir || !existsSync(dir)) return null;
  let root;
  try {
    root = git(dir, ['rev-parse', '--show-toplevel']);
  } catch {
    return null;
  }
  const manifest = join(root, 'package.json');
  return existsSync(manifest) && JSON.parse(readFileSync(manifest, 'utf8')).name === 'game-hub' && root;
};

// Mã băm nội dung cây làm việc (cả file mới chưa bị ignore), tính trên bản sao index.
const treeHash = (root, gitDir) => {
  const temp = mkdtempSync(join(tmpdir(), 'test-before-git-'));
  try {
    const index = join(temp, 'index');
    const real = join(gitDir, 'index');
    if (existsSync(real)) {
      const { atime, mtime } = statSync(real);
      copyFileSync(real, index);
      utimesSync(index, atime, mtime); // giữ mtime để git không bỏ sót file vừa sửa
    }
    git(root, ['add', '-A'], { GIT_INDEX_FILE: index });
    return git(root, ['write-tree'], { GIT_INDEX_FILE: index });
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
};

const check = (root) => {
  const gitDir = git(root, ['rev-parse', '--absolute-git-dir']);
  const passed = join(gitDir, 'test-before-git');
  const hash = treeHash(root, gitDir);
  if (existsSync(passed) && readFileSync(passed, 'utf8') === hash) return;

  // một chuỗi lệnh + shell: trên Windows pnpm là file .cmd
  const test = spawnSync('pnpm test', { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (test.status !== 0) {
    const output = stripVTControlCharacters(`${test.stdout}${test.stderr}${test.error?.message ?? ''}`);
    block(`Test hỏng ở ${root}, đã chặn lệnh git. Sửa test rồi chạy lại.\n${output.slice(-4000)}`);
  }
  if (treeHash(root, gitDir) === hash) writeFileSync(passed, hash);
};

try {
  const { tool_input, cwd } = JSON.parse(readFileSync(0, 'utf8'));
  const command = tool_input?.command ?? '';
  if (!/git/i.test(command)) process.exit(0);
  // quét thêm từng dòng: nháy lẻ trong heredoc hay chú thích không được che mất lệnh git ở dòng sau
  let dirs = targets(command, cwd);
  if (!dirs.length) dirs = command.split('\n').flatMap((line) => targets(line, cwd));

  const roots = new Set();
  for (const dir of dirs) {
    let root = hubRoot(dir);
    if (root === null) {
      root = hubRoot(cwd) || hubRoot(process.env.CLAUDE_PROJECT_DIR);
      if (!root) block(`Không xác định được thư mục của lệnh git để chạy test: ${command}`);
    }
    if (root) roots.add(root);
  }
  roots.forEach(check);
} catch (error) {
  block(`Hook test-before-git lỗi, chặn cho an toàn: ${error.stack ?? error}`);
}
