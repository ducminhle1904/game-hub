// Nạp GLB (nén meshopt), thử lại khi mạng chập chờn, nhớ theo URL.
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { readGlb, type OnBytes } from './glb.ts';

export type { GLTF };
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
class Missing extends Error {}
/** Mạng chập chờn thì thử lại, không để kẹt mãi ở màn hình tải. File không có trên máy chủ thì báo ngay. */
async function retry<T>(f: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= 5 || e instanceof Missing) throw e; await new Promise((r) => setTimeout(r, 400 * 2 ** i)); }
}
interface File { gltf: Promise<GLTF>; loaded: number; total: number; subs: Set<OnBytes> }
const files = new Map<string, File>();
/** `onProgress` nhận số byte đã tải và tổng số byte thật của file. File đang tải dở hay đã xong thì báo ngay số hiện có. */
export function loadGltf(url: string, onProgress?: OnBytes): Promise<GLTF> {
  let f = files.get(url);
  if (!f) {
    const n: File = (f = { gltf: null!, loaded: 0, total: 0, subs: new Set() });
    n.gltf = retry(async () => {
      const res = await fetch(url);
      if (res.status === 404) throw new Missing(`${url}: 404`);
      if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
      const buf = await readGlb(res.body, (loaded, total) => { n.loaded = loaded; n.total = total; for (const s of n.subs) s(loaded, total); });
      return loader.parseAsync(buf, '');
    });
    files.set(url, n);
  }
  if (onProgress) { f.subs.add(onProgress); if (f.total) onProgress(f.loaded, f.total); }
  return f.gltf;
}
