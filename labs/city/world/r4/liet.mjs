import { EVENTS, NEW } from '../events/data-v2.mjs'; import { readFileSync } from 'node:fs';
const m = JSON.parse(readFileSync(new URL('../r2/map.json', import.meta.url)));
const ids = new Set(EVENTS.map(e=>e.id)); const has = new Set(Object.entries(m).filter(([a,b])=>ids.has(a)&&b&&(Array.isArray(b)?b.length:1)).map(x=>x[0]));
console.log('co', has.size, 'thieu', EVENTS.length-has.size);
for (const e of EVENTS) if (!NEW.has(e.id)) console.log([has.has(e.id)?'*':' ', e.id, e.ten, e.level, e.mood, e.nhip, 'de:'+[...e.can,...e.mot,...e.de].join(' '), e.vai, e.pho].join('|'));
