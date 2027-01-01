// Bè, sông, hạc, Ếch Ương và đồ của Kẻ Chống Sào: public/models/dungeon/river.glb, chỉ tải khi vào tầng 2 của chương 3.
// Dựng ở dungeon/river/*.py; tên node, gốc xoay và chỗ gắn ghi ở đầu từng file. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('river'), 'river.glb', 'river', { level: 'high', quantizePosition: 12 });
credit('river.glb', 'tự dựng bằng Blender ở `river/*.py`, CC0 1.0');
