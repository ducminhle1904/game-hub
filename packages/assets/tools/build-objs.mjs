// Đồ tương tác trong tầng: public/models/dungeon/objs.glb. Mỗi file dungeon/objs/*.py dựng vài món.
// Tên node = tên hình trong games/dungeon/client/src/render/stage-objs.ts, dấu chấm đổi thành gạch dưới.
import { built, save } from './dungeon/pack.mjs';

await save(built('objs'), 'objs.glb', 'objs');
