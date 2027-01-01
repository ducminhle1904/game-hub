// Model chung của Chương 3 và đồ tầng 1: public/models/dungeon/forest.glb. Tự dựng cả, mỗi file dungeon/forest/*.py vài món; gốc toạ độ và cách dùng từng node ghi ở đầu file đó.
// Node `<tên>_glow` là phần tự sáng cùng gốc, tô trắng hoặc màu lửa: game vẽ bằng vật liệu sáng. Đọc bằng loadSolids('forest').
import { built, save } from './dungeon/pack.mjs';
import { credit } from './dungeon/credits.mjs';

await save(built('forest'), 'forest.glb', 'forest', { level: 'high', quantizePosition: 13, quantizeNormal: 8, quantizeColor: 8 });
credit('forest.glb', 'tự dựng bằng Blender ở `forest/*.py`, CC0 1.0');
