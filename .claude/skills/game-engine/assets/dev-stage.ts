// Trang xem cảnh: /<id>/dev-stage.html?q=low|medium|high&mood=day|dusk|night&cam=x,y,z,tới x,y,z
// Mỗi thứ của engine có một món làm mẫu: cỏ, lá xuyên sáng, sàn soi bóng, đèn có quầng và bóng đổ. Thay bằng cảnh thật của game.
import * as THREE from 'three';
import { vivid } from '@hub/core/render/env.ts';
import { blob, box, cyl, merge, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import { buildGrass } from '@hub/core/render/grass.ts';
import { gloss } from '@hub/core/render/mirror.ts';
import { rng, smooth } from '@hub/core/math.ts';
import { MOODS, createGfx, type Quality } from './render/gfx.ts';

const q = new URLSearchParams(location.search), mood = MOODS[(q.get('mood') ?? 'day') as keyof typeof MOODS];
const gfx = createGfx(document.querySelector('canvas')!, (p) => grass.amount(p.grass));
/** vật liệu chung: màu ở đỉnh. Thứ tự vá: phần riêng của game, `vivid`, rồi `gloss` */
const solid = (roughness: number) => vivid(new THREE.MeshStandardMaterial({ vertexColors: true, roughness }), 1.08);
/** có tên thì `scenes.mjs --parts` chỉ ra được vật nào tốn */
const add = (name: string, g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; gfx.scene.add(o); return o; };

// mỗi món một `rng` riêng: dùng chung thì thêm món này là món kia đổi dáng
// đất thoai thoải, lối mòn là màu đất trần
const path = (x: number, z: number) => Math.abs(x - 1.6 * Math.sin(z * 0.16) + 0.5), DIRT = new THREE.Color(0xc2a582), LAWN = new THREE.Color(0x86a95c), c = new THREE.Color(), soil = rng(7);
const ground = new THREE.PlaneGeometry(90, 90, 120, 120).rotateX(-Math.PI / 2), at = ground.attributes.position, tint = new Float32Array(at.count * 3);
for (let i = 0; i < at.count; i++) {
  const x = at.getX(i), z = at.getZ(i);
  at.setY(i, (0.8 * Math.sin(x * 0.13) * Math.cos(z * 0.11) + 0.5) * smooth(7, 20, Math.hypot(x, z)));
  c.copy(DIRT).lerp(LAWN, smooth(0.8, 1.7, path(x, z))).multiplyScalar(0.94 + 0.12 * soil()).toArray(tint, i * 3);
}
ground.setAttribute('color', new THREE.BufferAttribute(tint, 3)); ground.computeVertexNormals();
add('đất', ground, solid(0.9)).castShadow = false;
const grass = buildGrass({ on: ground, density: 14, height: 0.3, width: 0.09, seed: 3, vivid: 1.08, grow: (p) => (Math.hypot(p.x, p.z) > 26 || (Math.abs(p.x - 4) < 2.7 && Math.abs(p.z) < 2.2) ? 0 : smooth(1.2, 2.2, path(p.x, p.z))) });
grass.mesh.name = 'cỏ'; gfx.scene.add(grass.mesh);

// đồ đứng yên gộp một lưới: một lệnh vẽ
add('đồ gỗ', merge([
  place(box(1, 1, 1, 0xc98b4a), 3.2, 0.72, -0.7, 0.3), place(box(0.8, 0.8, 0.8, 0xb5743a), 4.3, 0.62, -0.9, -0.2), place(cyl(0.42, 0.36, 0.9, 14, 0xd05a3f), 5.4, 0.67, 0.5),
  place(cyl(0.2, 0.3, 2.6, 9, 0x7a5233), -4, 1.3, -1.6), place(cyl(0.05, 0.07, 2.4, 8, 0x4d4a5e), 2, 1.2, 1.7), place(box(0.4, 0.06, 0.4, 0x4d4a5e), 2, 2.62, 1.7),
]), solid(0.6));
const leaves = solid(0.8); leaves.defines = { ...leaves.defines, LEAFY: '0.5' }; // lá mỏng: nắng xuyên qua, sáng lên khi nhìn ngược nắng
add('lá', smoothByAngle(merge([place(blob(1.5, 2, 0x6d9c4e, rng(1), 0.12), -4, 3.4, -1.6), place(blob(1.1, 2, 0x82ad56, rng(2), 0.12), -2.9, 2.8, -1.2), place(blob(1, 2, 0x5c8a48, rng(3), 0.12), -5, 2.7, -2.1)]), 50), leaves);
add('sàn', place(box(5, 0.22, 4, 0x9a6b42), 4, 0.11, 0), gloss(solid(0.5), { amount: 0.35, rim: 0.85, blur: 0.35, far: 6 }));

// Đèn: vật tự sáng quá ngưỡng bloom thì có quầng loá, `PointLight` tự có quầng trong không khí và bóng đổ. Ban ngày để cường độ 0, đừng gỡ ra: đổi số đèn là đứng hình
const bulb = add('bóng đèn', new THREE.SphereGeometry(0.13, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc27a).multiplyScalar(0.8 + 2.2 * mood.lamps) }));
const lamp = new THREE.PointLight(0xffa850, 16 * mood.lamps, 10, 1.8); bulb.position.set(2, 2.48, 1.7); bulb.castShadow = false; lamp.position.copy(bulb.position); gfx.scene.add(lamp);

gfx.mood(mood); gfx.setQuality((q.get('q') ?? 'high') as Quality); addEventListener('resize', gfx.pipe.resize);
const cam = q.get('cam')?.split(',').map(Number) ?? [-3.5, 2.6, 9.5, 0.6, 1.2, 0], focus = new THREE.Vector3(cam[3], cam[4], cam[5]);
gfx.camera.position.set(cam[0], cam[1], cam[2]); gfx.camera.lookAt(focus);
await gfx.pipe.settle({ all: true }); // sau khi cảnh, đèn, camera đã ở đúng chỗ
document.title = 'ready'; // scenes.mjs, film.mjs, ingame.mjs đợi dòng này
let last = performance.now();
requestAnimationFrame(function frame(t) { const dt = Math.min(0.05, Math.max(0, t - last) / 1000); last = t; grass.time.value += dt; gfx.render(dt, focus); requestAnimationFrame(frame); });
