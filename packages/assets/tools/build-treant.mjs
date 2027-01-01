// Mộc Tinh, rễ trồi và luống đất nứt: public/models/dungeon/treant.glb, chỉ tải khi vào tầng 3 của chương 3.
// Dựng ở dungeon/treant/*.py; tên node, gốc xoay và chỗ gắn ghi ở đầu từng file. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('treant'), 'treant.glb', 'treant', { level: 'high', quantizePosition: 12 });
credit('treant.glb', 'tự dựng bằng Blender ở `treant/*.py`, CC0 1.0');
