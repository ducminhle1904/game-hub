// cho Node chạy thẳng mã của game: node --import ./games/city/tools/hook.mjs <file.ts>
import { registerHooks } from 'node:module'; const core = new URL('../../../packages/core/src/', import.meta.url).href;
registerHooks({ resolve(s, c, n) { return s.startsWith('@hub/core/') ? { url: core + s.slice(10), shortCircuit: true } : n(s, c); } });
