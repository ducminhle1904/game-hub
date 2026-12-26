// Cảnh "Trại trước cổng hầm": public/models/dungeon/camp.glb, mỗi model một node, màu ở đỉnh, chung vật liệu `solid`.
// Đồ nhặt từ pack KayKit và poly.pizza; đồ tự dựng ở dungeon/models/*.py.
// Dùng: node tools/build-camp.mjs [thư mục chứa các repo KayKit]. Biến môi trường: xem dungeon/pack.mjs.
import path from 'node:path';
import { RAW, bake, built, ground, io, picked, root, save } from './dungeon/pack.mjs';

// pack -> [thư mục, hệ số phóng, tên]. Bộ lục giác (med) tỉ lệ bàn cờ nên mỗi món một hệ số cho hợp người cao 2,3.
const PACKS = {
  hall: ['Halloween-Bits-1.0', 'tree_dead_large tree_dead_medium tree_dead_small fence fence_broken fence_pillar gravestone gravemarker_A grave_A lantern_standing post_lantern skull_candle skull bone_A bone_B ribcage path_A path_B path_C bench'],
  dun: ['Dungeon-Remastered-1.0', 'torch_lit banner_red banner_blue barrel_large box_small chest_gold coin_stack_medium sword_shield rubble_large keg stool wall wall_pillar pillar_decorated floor_tile_large torch_mounted coin_stack_large coin_stack_small coin candle_triple banner_triple_red'],
  gear: ['Character-Pack-Adventures-1.0', 'sword_2handed shield_badge spellbook_open mug_full arrow_bundle'],
  med: ['Medieval-Hexagon-Pack-1.0', 'tent weaponrack rock_single_A rock_single_C rock_single_D resource_lumber'],
};
const SCALE = { med_tent: 4.8, med_weaponrack: 7, med_rock_single_A: 5, med_rock_single_C: 4, med_rock_single_D: 4, med_resource_lumber: 2.6, polypizza_bonfire1: 1.6 };

const models = await picked(PACKS, SCALE, process.argv[2]);
const poly = await io.read(path.join(root, 'public/models/polypizza/props.glb'));
for (const n of ['bonfire1', 'log']) {
  const name = `polypizza_${n}`;
  models.push([name, ground(await bake(poly.getRoot().listNodes().filter((x) => x.getName() === n && x.getMesh())), SCALE[name] ?? 1)]);
}
// rương mở nắp cho kho báu: nắp là node con, gốc ở bản lề
const chest = await io.read(path.join(process.argv[2] ?? RAW, 'Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf/chest_gold.glb'));
const nodes = chest.getRoot().listNodes();
nodes.find((x) => x.getName() === 'chest_gold_lid').setRotation([-Math.sin(0.95), 0, 0, Math.cos(0.95)]);
models.push(['chestOpen', ground(await bake(nodes), 1)]);
models.push(...built('models'));
await save(models, 'camp.glb', 'camp');
