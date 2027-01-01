// Ảnh của người mức C: một mảng ảnh, mỗi người một lớp, nên bao nhiêu khuôn mặt cũng một vật liệu. Nạp trọn ở màn tải để lúc người lại gần không phải nạp gì.
import * as THREE from 'three';

export interface Photos { tex: THREE.DataArrayTexture; /** dáng nào ở lớp nào */ layer: Record<string, number>; /** MB trên GPU, kể cả ảnh thu nhỏ dần */ mb: number }
/** cạnh ảnh theo mức đồ hoạ. 25 người: 35 MB, 19,8 MB, 7,7 MB; trần 40, 20, 8 */ export const PHOTO = { high: 512, medium: 384, low: 240 } as const;
export async function loadPhotos(urls: Record<string, string>, size: number): Promise<Photos> {
  const files = [...new Set(Object.values(urls))], data = new Uint8Array(size * size * 4 * files.length), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high';
  const pics = await Promise.all(files.map(async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`Không tải được ảnh người ${u}: ${r.status}`); return createImageBitmap(await r.blob()); }));
  pics.forEach((p, i) => {
    g.clearRect(0, 0, size, size); g.drawImage(p, 0, 0, size, size); const own = g.getImageData(0, 0, size, size).data;
    // chỗ khoét lỗ ở tóc: canvas làm mất màu dưới alpha 0, viền tóc sẽ đen khi lọc ảnh. Lấy màu loang từ mép ra
    if (own.some((v, k) => k % 4 === 3 && v < 128)) { g.globalCompositeOperation = 'destination-over'; for (const s of [1, 2, 4, 8]) for (const [x, y] of [[s, 0], [-s, 0], [0, s], [0, -s]]) g.drawImage(c, x, y); g.globalCompositeOperation = 'source-over'; const wide = g.getImageData(0, 0, size, size).data; for (let k = 0; k < own.length; k += 4) if (own[k + 3] < 128) { own[k] = wide[k]; own[k + 1] = wide[k + 1]; own[k + 2] = wide[k + 2]; } }
    data.set(own, i * size * size * 4); p.close();
  });
  const tex = new THREE.DataArrayTexture(data, size, size, files.length); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
  return { tex, layer: Object.fromEntries(Object.entries(urls).map(([k, u]) => [k, files.indexOf(u)])), mb: (data.length * 4) / 3 / 1e6 };
}
