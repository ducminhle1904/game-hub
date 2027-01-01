import fs from 'node:fs';
let s = fs.readFileSync('__REPO__/games/city/tools/bake.mjs', 'utf8');
s = s.replace("    for (let i = 0; i < on.length; i++) if (!seen[i]) on[i] = 1;", "$&\n    console.log('plane', k, s, at.toFixed(2), g[0][0].cell, 'grid', w, h, 'tris', g.length, 'on', on.reduce((a, b) => a + b, 0), 'U', U.join(' '), 'V', V.join(' ')); if (++globalThis.PN > 22) process.exit();");
s = 'globalThis.PN = 0;\n' + s;
fs.writeFileSync('__REPO__/games/city/tools/_dbg.mjs', s);
