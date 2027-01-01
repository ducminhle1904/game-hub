// Hang cáo, đồ của Bóng Áo Trắng: public/models/dungeon/den.glb, chỉ tải khi vào tầng 3 của chương 4.
// Dựng ở dungeon/den/*.py; tên node, gốc xoay và chỗ gắn ghi ở đầu từng file. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('den'), 'den.glb', 'den', { level: 'high', quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8 });
credit('den.glb', 'tự dựng bằng Blender ở `den/*.py`, CC0 1.0');
