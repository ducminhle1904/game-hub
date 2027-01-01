import { readFileSync } from 'node:fs'; const b=readFileSync('/private/tmp/city/render/wt/games/city/assets/xe/b.glb'), n=b.readUInt32LE(12), j=JSON.parse(b.subarray(20,20+n)), bin=b.subarray(20+n+8);
console.log(j.extensionsUsed, j.meshes.map(m=>m.name).filter(x=>/tow/.test(x)));
