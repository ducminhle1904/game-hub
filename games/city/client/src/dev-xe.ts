// Phòng xem xe, cùng ánh sáng với thành phố: /games/city/dev-xe.html?raw=<url>|<url>&len=4.5&h=12&cam=x,y,z,x,y,z,fov
// `kit=b|c&show=sedan:0:3,sedan:1`: xe đã nướng, `<tên>:<bậc>:<số màu sơn>:<cờ>`, mỗi chiếc cách nhau `gap` mét; `roll`, `steer`, `v`: bánh lăn, bẻ lái, tốc độ (chân ngựa); `glb`: file khác thay cho assets/xe/b.glb.
// `man=x:z:hướng:động tác[:kg],...`: người cao đúng 1,7 m đứng ở đó (trẻ em 1,2 m nếu có `:kid`), hệ của hàng xe.
// `raw`: file lạ, xem nguyên vật liệu của nó, kéo về dài `len` mét; `<url>@<regex>` chỉ giữ các nút khớp tên. `grey=1`: khối xám, `grey=2`: thêm lưới. Kéo chuột để xoay, cuộn để gần xa.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { carDepth, carPaint, carSkin, COATS, fleetMesh, PAINTS } from './render/fleet.ts';
import { buildCrowd, type Bones } from './render/crowd.ts';
import { loadPhotos } from './render/photos.ts';
import { createGfx, type Kit, type Quality } from './render/gfx.ts';
import { ACTS, CURB, PLACED, type Person, type Sim } from './sim.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? Number(q.get(k)) : d), nums = (k: string) => q.get(k)?.split(',').map(Number) ?? null;
const canvas = document.querySelector('canvas')!, hud = document.querySelector<HTMLElement>('#hud')!; if (q.get('hud') === '0') hud.style.display = 'none';
const gfx = createGfx(canvas), { scene, camera } = gfx; gfx.setQuality((q.get('q') ?? 'high') as Quality); addEventListener('resize', gfx.pipe.resize);
const road = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: num('ground', 0) ? 0x9a968c : 0x4a4d5c, roughness: 0.95 })); road.receiveShadow = true; scene.add(road);
const row = new THREE.Group(); scene.add(row); let x = 0; const said: string[] = [];
for (const u of (q.get('raw') ?? '').split('|').filter(Boolean)) {
  const [url, only] = u.split('@'), o = (await loadGltf(url)).scene; if (only) { const keep = new RegExp(only), drop: THREE.Object3D[] = []; o.traverse((m) => { if (!(m instanceof THREE.Mesh)) return; let p: THREE.Object3D | null = m, hit = false; while (p) { if (keep.test(p.name)) hit = true; p = p.parent; } if (!hit) drop.push(m); }); for (const m of drop) m.removeFromParent(); }
  const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()), k = num('len', 4.5) / Math.max(s.x, s.z), g = new THREE.Group(); let tris = 0; o.traverse((m) => { if (m instanceof THREE.Mesh) { m.castShadow = m.receiveShadow = true; if (q.has('grey')) { m.material = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); if (q.get('grey') === '2') m.add(new THREE.LineSegments(new THREE.WireframeGeometry(m.geometry as THREE.BufferGeometry), new THREE.LineBasicMaterial({ color: 0x101820 }))); } tris += ((m.geometry as THREE.BufferGeometry).index?.count ?? (m.geometry as THREE.BufferGeometry).attributes.position.count) / 3; } });
  g.add(o); o.scale.multiplyScalar(k); if (s.x > s.z && q.get('turn') !== '0') g.rotation.y = -Math.PI / 2; const b = new THREE.Box3().setFromObject(g), d = b.getSize(new THREE.Vector3()); g.position.set(x - b.min.x, -b.min.y, -(b.min.z + b.max.z) / 2); x += d.x + num('gap', 1); row.add(g); said.push(`${tris} tam giác, ${d.x.toFixed(2)} x ${d.z.toFixed(2)} x ${d.y.toFixed(2)}`);
}
if (q.has('kit')) {
  const kit = new Map<string, THREE.BufferGeometry>(); (await loadGltf(q.get('glb') ?? '/games/city/assets/xe/b.glb')).scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.updateMatrixWorld(); kit.set(o.name, (o.geometry as THREE.BufferGeometry).clone()); } });
  const m = carPaint(q.get('kit') === 'c' ? await carSkin() : null), depth = carDepth();
  for (const s of (q.get('show') ?? 'sedan:0').split(',')) { const [name, lod, c, flag] = s.split(':'), g = kit.get(`${name}~${lod ?? 0}`); if (!g) { console.error('không có', s); continue; } const f = fleetMesh(s, g, m, 1), p = (name === 'wagon' ? COATS : PAINTS)[Number(c ?? 0)]; g.computeBoundingBox(); const b = g.boundingBox!, side = q.get('side') === '1', w = side ? b.max.z - b.min.z : b.max.x - b.min.x; f.a.set([x + w / 2, 0, 0, side ? Math.PI / 2 : 0, p.r, p.g, p.b, Number(flag ?? 0), num('roll', 0), num('steer', 0), num('v', 0), said.length + num('plate', 3)]); f.g.instanceCount = 1; f.mesh.castShadow = f.mesh.receiveShadow = true; f.mesh.customDepthMaterial = depth; row.add(f.mesh); x += w + num('gap', 1); said.push(`${s} ${g.index!.count / 3} tam giác ${w.toFixed(2)}`); }
}
row.position.x = -(x - num('gap', 1)) / 2;
let walkers: ((dt: number) => void) | null = null; const men = (q.get('man') ?? '').split(',').filter(Boolean).map((s) => s.split(':'));
if (men.length) {
  const k = q.get('kit') === 'c' ? 'c' : 'b', D = `/games/city/assets/nguoi/${k}/`, kit: Kit = new Map(), [bin, meta] = await Promise.all([fetch(`${D}people.bin`).then((r) => r.arrayBuffer()), fetch(`${D}people.json`).then((r) => r.json() as Promise<Omit<Bones, 'data'>>)]);
  (await loadGltf(`${D}people.glb`)).scene.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; const g = (o.geometry as THREE.BufferGeometry).clone(); for (const n in g.attributes) if ((g.attributes[n] as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) g.setAttribute(n, (g.attributes[n] as THREE.InterleavedBufferAttribute).clone()); o.updateMatrix(); g.applyMatrix4(o.matrix); kit.set((o.userData.name as string | undefined) ?? o.name, g); });
  const photos = k === 'c' ? await loadPhotos({ m: `${D}m.webp`, f: `${D}f.webp` }, 512) : null;
  const age = men.map((m) => (m[4] === 'kid' ? 9 : 30)), crowd = buildCrowd(kit, { ...meta, data: new Uint16Array(bin) }, men.length, age, num('era', 1) as 0 | 1 | 2, num('who', 21), photos); crowd.group.position.y = -CURB; scene.add(crowd.group);
  men.forEach((_, i) => { const name = age[i] === 9 && kit.has('child~0') ? 'child~0' : i & 1 ? 'f~0' : 'm~0', g = kit.get(name)!; g.computeBoundingBox(); crowd.tall[i] = (age[i] === 9 ? 1.2 : 1.7) / g.boundingBox!.max.y; });
  const folk = men.map((m, i) => ({ id: i, state: PLACED, x: Number(m[0]) + row.position.x, z: Number(m[1]), yaw: Number(m[2] ?? 0), act: Math.max(0, ACTS.indexOf((m[3] ?? 'idle') as (typeof ACTS)[number])), inside: -1 }) as Person); let t = 0;
  walkers = (dt) => { t += dt; const p = gfx.pipe.preset, px = (camera.projectionMatrix.elements[5] * canvas.clientHeight * Math.min(devicePixelRatio, p.dpr)) / 2; crowd.update({ folk } as unknown as Sim, t, dt, camera, px * 3, p.near, 1, -1); };
}
let yaw = num('yaw', 0.7), pitch = num('pitch', 0.3), far = num('far', Math.max(7, x * 1.5)); const at = new THREE.Vector3(0, num('y', 0.7), 0), cam = nums('cam'); camera.fov = cam?.[6] ?? num('fov', 34);
canvas.addEventListener('pointermove', (e) => { if (e.buttons) { yaw -= e.movementX * 0.006; pitch = Math.min(1.5, Math.max(0.02, pitch + e.movementY * 0.005)); } }); canvas.addEventListener('wheel', (e) => { e.preventDefault(); far *= Math.exp(e.deltaY * 0.001); }, { passive: false });
function frame(dt: number): void { if (cam) { camera.position.set(cam[0], cam[1], cam[2]); at.set(cam[3], cam[4], cam[5]); } else camera.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * far, at.y + Math.sin(pitch) * far, at.z + Math.cos(yaw) * Math.cos(pitch) * far); camera.lookAt(at); camera.updateMatrixWorld(); walkers?.(dt); gfx.render(dt, at, camera.position.distanceTo(at)); }
gfx.hour(num('h', 12)); frame(0); await gfx.pipe.settle({ all: true }); frame(0); hud.textContent = said.join(' | '); document.title = 'ready'; Object.assign(window, { dev: { gfx, scene, THREE, frame } });
let last = performance.now(); requestAnimationFrame(function loop(t) { frame(Math.min(0.05, (t - last) / 1000)); last = t; requestAnimationFrame(loop); });
