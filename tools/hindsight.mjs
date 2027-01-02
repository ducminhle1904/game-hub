// Nối máy này vào bộ nhớ Hindsight chung của dự án. Cách dùng: docs/HINDSIGHT.md
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const PLUGIN = '@vectorize-io/hindsight-coding-agents@0.10.1';
const BANK = 'coding-agent::game-hub';

const fail = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};
const readJson = (file) => {
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fail(`${file} không phải JSON hợp lệ, hãy sửa rồi chạy lại.`);
  }
};
// một chuỗi lệnh + shell: trên Windows npx và claude là file .cmd
const run = (command) => spawnSync(command, { shell: true, stdio: 'inherit' }).status === 0;

const apiUrl = process.env.HINDSIGHT_API_URL?.trim().replace(/\/+$/, '');
const apiToken = process.env.HINDSIGHT_API_KEY?.trim();
if (!apiUrl || !apiToken) fail('Thiếu HINDSIGHT_API_URL hoặc HINDSIGHT_API_KEY, xem docs/HINDSIGHT.md.');

// worktree nào cũng trỏ về bản checkout chính, plugin tự nhận các worktree của nó
const repo = dirname(execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim());
const folder = resolve(process.argv[2] ?? repo).replaceAll('\\', '/');
if (!existsSync(folder)) fail(`Không có thư mục ${folder}.`);

const configFile = join(homedir(), '.hindsight', 'coding-agent.json');
const old = readJson(configFile);
const oldUrl = old.apiUrl?.replace(/\/+$/, '');
if ((oldUrl && oldUrl !== apiUrl) || (old.serverMode && old.serverMode !== 'self-hosted'))
  fail(`${configFile} đang dùng server Hindsight khác, không ghi đè.`);

const res = await fetch(`${apiUrl}/v1/default/banks`, {
  headers: { Authorization: `Bearer ${apiToken}` },
  signal: AbortSignal.timeout(20_000),
}).catch((error) => fail(`Không gọi được server: ${error.message}`));
if (!res.ok) fail(`Server từ chối, HTTP ${res.status}. Kiểm tra lại HINDSIGHT_API_KEY.`);

// máy mới: chỉ ghi nhớ dự án này và không lưu các lệnh đã chạy; máy đã có cấu hình thì giữ lựa chọn cũ
const base = Object.keys(old).length ? old : { optInOnly: true, retainActions: false };
const config = {
  ...base,
  serverMode: 'self-hosted',
  apiUrl,
  apiToken,
  mapPathToBank: { ...old.mapPathToBank, [folder]: BANK },
};
mkdirSync(dirname(configFile), { recursive: true });
writeFileSync(configFile, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });

if (!run(`npx -y ${PLUGIN} install claude-code`)) fail('Cài plugin hỏng.');

// bộ cài 0.10.1 không gọi được claude.cmd trên Windows nên bỏ qua bước MCP
const mcpName = config.mcpServerName ?? 'hindsight';
if (!readJson(join(homedir(), '.claude.json')).mcpServers?.[mcpName]) {
  const server = join(homedir(), '.hindsight', 'coding-agents', 'dist', 'mcp-server.js').replaceAll('\\', '/');
  if (!run(`claude mcp add --scope user ${mcpName} --env HINDSIGHT_MCP_HARNESS=claude-code -- node "${server}"`))
    fail('Không đăng ký được MCP. Đã cài Claude Code chưa?');
}
console.log(`✓ ${folder} dùng bộ nhớ ${BANK}. Mở phiên Claude Code mới để bắt đầu.`);
