// Đèo, kiệu hoa, đồ của Kẻ Cướp Dâu và Kẻ Lăn Đá: public/models/dungeon/pass.glb, chỉ tải khi vào tầng 2 của chương 4.
// Dựng ở dungeon/pass/*.py; tên node, gốc xoay và chỗ gắn ghi ở đầu từng file. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('pass'), 'pass.glb', 'pass', { level: 'high', quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8 });
credit('pass.glb', 'tự dựng bằng Blender ở `pass/*.py`, CC0 1.0');
