// Nạp 2 file GLB đã gộp và phát hình học / nhân vật theo tên.
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { vivid } from '@hub/core/render/env.ts';
import type { Actor, Assets } from './contracts.ts';
import { caustics } from './world/caustics.ts';

export async function loadAssets(onProgress: (k: number) => void): Promise<Assets> {
  const part = [0, 0];
  const load = (f: string, i: number, bytes: number) => loadGltf(`/models/polypizza/${f}.glb`, (loaded) => { part[i] = Math.min(1, loaded / bytes); onProgress((part[0] + part[1]) / 2); });
  const [props, actors] = await Promise.all([load('props', 0, 1.6e6), load('actors', 1, 8e5)]);
  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  // caustics gán đè onBeforeCompile nên phải vá trước rồi mới bọc vivid; bản clone() phải tự gọi lại vivid
  caustics(solid); vivid(solid);
  const geos = new Map<string, THREE.BufferGeometry>();
  props.scene.updateMatrixWorld(true);
  props.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    // giải lượng tử về float để gộp hình học với nhau được
    const src = o.geometry as THREE.BufferGeometry, g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) {
      const a = src.getAttribute(k), out = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); }
      g.setAttribute(k, new THREE.BufferAttribute(out, 3));
    }
    g.setIndex(src.index); g.applyMatrix4(o.matrixWorld);
    geos.set(o.name || o.parent!.name, g);
  });
  const actor = (name: string): Actor => {
    const src = actors.scene.getObjectByName(name);
    if (!src) throw new Error(`Không có nhân vật "${name}"`);
    const root = clone(src);
    root.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = solid; o.castShadow = true; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(root);
    let cur: THREE.AnimationAction | null = null;
    return {
      root, mixer,
      play(clip, fade = 0.2) {
        const c = actors.animations.find((a) => a.name === `${name}|${clip}`);
        if (!c) throw new Error(`"${name}" không có clip "${clip}"`);
        const next = mixer.clipAction(c); if (next === cur) return;
        next.reset().play(); if (cur) next.crossFadeFrom(cur, fade, false); cur = next;
      },
    };
  };
  return { solid, actor, prop(name) { const g = geos.get(name); if (!g) throw new Error(`Không có prop "${name}"`); return g; } };
}
