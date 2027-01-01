// Hội đêm, đồ của Đô Vật và Kẻ Đeo Mặt Nạ: public/models/dungeon/fair.glb, chỉ tải khi vào tầng 1 của chương 4.
// Dựng ở dungeon/fair/*.py; tên node, gốc xoay và chỗ gắn ghi ở đầu từng file. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('fair'), 'fair.glb', 'fair', { level: 'high', quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8 });
credit('fair.glb', 'tự dựng bằng Blender ở `fair/*.py`, CC0 1.0');
