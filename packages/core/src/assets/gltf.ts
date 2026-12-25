// Nạp GLB (nén meshopt), thử lại khi mạng chập chờn, nhớ theo URL.
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export type { GLTF };
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Mạng chập chờn thì thử lại, không để kẹt mãi ở màn hình tải. */
async function retry<T>(f: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i >= 5) throw e; await new Promise((r) => setTimeout(r, 400 * 2 ** i)); }
}
const files = new Map<string, Promise<GLTF>>();
/** `onProgress` nhận số byte đã tải; chỉ lần gọi đầu của mỗi URL được báo. */
export function loadGltf(url: string, onProgress?: (loaded: number) => void): Promise<GLTF> {
  let p = files.get(url);
  if (!p) files.set(url, (p = retry(() => loader.loadAsync(url, onProgress && ((e) => onProgress(e.loaded))))));
  return p;
}
