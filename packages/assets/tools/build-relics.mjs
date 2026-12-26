// Di vật của các phép: public/models/dungeon/relics.glb. Node boon_<id> và phần tự sáng boon_<id>Glow cùng gốc.
// Dựng ở dungeon/relics/*.py. Biến môi trường: xem dungeon/pack.mjs.
import { built, save } from './dungeon/pack.mjs';

await save(built('relics'), 'relics.glb', 'relics');
