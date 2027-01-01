// Bài thử cho điện thoại: tự zoom ra vào trong 60 giây, số khung và lỗi hiện ngay trên màn hình, xong thì in bảng kết quả để chụp lại. Không cần bấm gì.
import type { Dev } from './dev-city.ts';

const SEC = 60, LAP = 20, NAMES = ['cả thành phố', 'khu phố', 'con phố', 'vỉa hè'];
export function phoneTest(hud: HTMLElement, dev: Dev): (t: number, gap: number) => void {
  const errors = (window as unknown as { errors: string[] }).errors, band: number[][] = [[], [], [], []], all: number[] = [], n = (v: number, d = 0) => v.toFixed(d).replace('.', ','), gl = dev.gfx.pipe.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); let t0 = -1, tick = 0, done = false, fps = 60;
  document.querySelector('canvas')!.addEventListener('webglcontextlost', () => { errors.push('MẤT GPU: trình duyệt thu hồi khung vẽ'); });
  const at = (k: number) => k * k * (3 - 2 * k); dev.set({ x: -24, z0: 14, snap: true }); // góc phố đông nhất gần quảng trường: có người, xe, cửa hàng
  return (t, gap) => {
    if (t0 < 0) { t0 = t; return; } const s = (t - t0) / 1000; fps += (1000 / Math.max(1, gap) - fps) * 0.08;
    if (s < SEC) { const u = (s % LAP) / LAP, k = u < 0.5 ? u * 2 : 2 - u * 2; dev.set({ z: at(k), snap: true, hour: 12 + (s / SEC) * 10 }); if (s > 1 && gap < 2000) { all.push(gap); band[Math.min(3, Math.round(dev.zoom * 3))].push(gap); } }
    if (s < SEC && ++tick % 12 === 0) hud.textContent = `${n(fps)} khung/giây\ncòn ${n(SEC - s)} giây, đừng chạm vào máy${errors.length ? `\nLỖI: ${errors.join('\n')}` : ''}`;
    if (s >= SEC && !done) {
      done = true; const row = (l: number[]) => { if (!l.length) return '-'; const o = [...l].sort((a, b) => a - b), mean = l.reduce((a, b) => a + b, 0) / l.length; return `${n(1000 / mean)} khung/giây, 1% chậm ${n(o[Math.floor(o.length * 0.99)])} ms, dài nhất ${n(o[o.length - 1])} ms`; }, p = dev.gfx.pipe, c = p.renderer.domElement;
      hud.className = 'done'; hud.textContent = ['XONG. Chụp màn hình này gửi lại nhé.', '', `Cả bài: ${row(all)}`, ...band.map((l, i) => `${NAMES[i]}: ${row(l)}`), '', `Khung trên 33 ms: ${all.filter((g) => g > 34).length}/${all.length}; trên 100 ms: ${all.filter((g) => g > 100).length}`, `Mức ${p.level}, vẽ ${c.width} x ${c.height}, tỉ lệ ${n(p.pixelRatio, 2)}, màn ${innerWidth} x ${innerHeight} @${n(devicePixelRatio, 2)}`, `Mở trang ${n(dev.load / 1000, 1)} giây; ${dev.sim.folk.length} người, ${dev.sim.fleet.length} xe`, `GPU: ${gpu}`, `Máy: ${navigator.userAgent}`, `Lỗi: ${errors.length ? errors.join('\n') : 'không'}`].join('\n');
    }
  };
}
