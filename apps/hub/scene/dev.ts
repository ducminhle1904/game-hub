// Trang xem thử: ?night=1&n=6&focus=<id>&shot=1 (shot: ẩn chữ, để chụp ảnh tĩnh)
import * as THREE from 'three';
import { createSea } from './index.ts';

const q = new URLSearchParams(location.search), games = ['dungeon', 'fishing', 'homebound', 'prop-hunt'];
const n = Number(q.get('n') ?? games.length), shot = q.has('shot');
const ids = Array.from({ length: n }, (_, i) => games[i] ?? `trong-${i}`);

// đếm draw call, tam giác của cả khung (gồm bóng đổ và hậu kỳ) ngay ở WebGL
let calls = 0, tris = 0;
const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...a: number[]) => void>;
for (const [name, at] of [['drawElements', 1], ['drawArrays', 2], ['drawElementsInstanced', 1], ['drawArraysInstanced', 2]] as const) {
  const f = gl[name];
  gl[name] = function (...a) { calls++; tris += (a[at] / 3) * (name.endsWith('Instanced') ? a[a.length - 1] : 1); f.apply(this, a); };
}

const start = performance.now();
const view = await createSea(document.querySelector('canvas')!, ids);
const first = performance.now() - start;
view.night(q.has('night') && q.get('night') !== '0');
const hud = document.querySelector<HTMLElement>('#hud')!;
const tags = ids.map((id) => { const d = document.createElement('div'); d.className = 'tag'; d.textContent = id; if (!shot) document.body.append(d); return d; });
let frames = 0, since = performance.now();
const stats = { first: Math.round(first), fps: 0, calls: 0, tris: 0 };
Object.assign(window, { stats, view, THREE });
view.onFrame = () => {
  ids.forEach((id, i) => { const a = view.anchors.get(id)!; tags[i].style.transform = `translate(${a.x}px, ${a.y}px) translate(-50%, -100%)`; });
  frames++; stats.calls = calls; stats.tris = Math.round(tris); calls = tris = 0;
  const now = performance.now();
  if (now - since > 500) { stats.fps = Math.round((frames * 1000) / (now - since)); frames = 0; since = now; }
  hud.textContent = `${stats.calls} draw call, ${(stats.tris / 1000).toFixed(1)}k tam giác, ${stats.fps} FPS, khung đầu ${stats.first} ms`;
};
view.onHover = (id) => view.focus(id);
view.onPick = (id) => void view.enter(id);
view.focus(q.get('focus'));
if (shot) hud.remove();
document.title = 'ready';
