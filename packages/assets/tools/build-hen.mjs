// Con gà (người và quái bị khói hoá gà): public/models/dungeon/hen.glb, chỉ tải ở tầng có khói của chương 4. Vẽ bằng render/hens.ts.
// Dựng ở dungeon/hen/hen.py; tên node và gốc xoay ghi ở đầu file đó. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('hen'), 'hen.glb', 'hen', { level: 'high', quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8 });
credit('hen.glb', 'tự dựng bằng Blender ở `hen/*.py`, CC0 1.0');
