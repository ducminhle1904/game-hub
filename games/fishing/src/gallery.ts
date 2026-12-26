// Bảng xem trước toàn bộ model đã gộp: /gallery.html?f=props | actors | ../kaykit/med [&n=<regex tên>: chỉ xem các món đó, phóng to] [&r=<độ>: xoay]
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const q = new URLSearchParams(location.search), f = q.get('f') ?? 'props', only = q.get('n'), turn = (Number(q.get('r') ?? 0) * Math.PI) / 180;
const W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true }); r.setSize(W, H); r.setClearColor(0x8fb8c4);
const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/models/polypizza/${f}.glb`);
const items = g.scene.children.filter((o) => !only || new RegExp(`^(${only})$`).test(o.name)), cols = only ? Math.ceil(Math.sqrt(items.length)) : f === 'props' ? 13 : 8, rows = Math.ceil(items.length / cols), s = new THREE.Scene();
const cam = new THREE.OrthographicCamera(0, cols, 0, -rows, -50, 50);
s.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6)); const d = new THREE.DirectionalLight(0xfff0dd, 2.5); d.position.set(2, 4, 5); s.add(d);
items.forEach((o, i) => {
  const mix = new THREE.AnimationMixer(o), clip = g.animations.find((a) => a.name.startsWith(o.name + '|Idle') || a.name === o.name + '|Swimming_Normal'); if (clip) { mix.clipAction(clip).play(); mix.update(0.3); }
  const h = new THREE.Group(); h.add(o); h.rotation.set(0.45, 0.7 + turn, 0); h.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(h, true), z = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = 0.8 / Math.max(z.x, z.y);
  const x = i % cols, y = Math.floor(i / cols); h.scale.setScalar(k); h.position.set(x + 0.5 - c.x * k, -(y + 0.45) - c.y * k, -c.z * k); s.add(h);
  const e = document.createElement('b'); e.textContent = o.name; e.style.left = `${((x + 0.5) / cols) * W}px`; e.style.top = `${((y + 0.88) / rows) * H}px`; document.querySelector('#l')!.append(e);
});
r.render(s, cam); document.title = 'ready';
