// Tre ngà, tre lam, làng, trống hội, hồn lạc và đồ của Kẻ Gõ Tre: public/models/dungeon/village.glb, chỉ tải khi vào tầng 3 của chương 3.
// Dựng ở dungeon/village/*.py; tên node, gốc xoay và chỗ gắn ghi ở đầu từng file. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('village'), 'village.glb', 'village', { level: 'high', quantizePosition: 12 });
credit('village.glb', 'tự dựng bằng Blender ở `village/*.py`, CC0 1.0');
