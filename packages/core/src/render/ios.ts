// Né hai lỗi đồ hoạ của iOS: shader của n8ao làm sập GPU, và kiểu context còn hỏng sau khi sập.
import type { N8AOPostPass } from 'n8ao';
import { iosName } from './loss.ts';

/**
 * Shader dựng depth mip atlas của n8ao (từ 2.1.0) đọc mảng uniform `levels` bằng biến vòng lặp, GPU iPhone sập ngay ở những khung đầu.
 * Đổi sang chỉ số hằng, đúng dạng đã chạy thử trên iPhone 12 Pro. null = shader đã khác, không vá được.
 */
export function constLevels(src: string): string | null {
  const n = Number(/#define DEPTH_MIP_LEVELS (\d+)/.exec(src)?.[1]);
  if (!n) return null;
  const pick = Array.from({ length: n - 1 }, (_, i) => `if (i == ${i}) return levels[${i}];`).join(' ');
  const out = src.replace(/levels\[level\]/g, 'lv(level)').replaceAll('levels[max(below, 0)]', 'lv(max(below, 0))');
  if (out === src || /levels\[(?!DEPTH_MIP_LEVELS\])/.test(out) || !out.includes('void main()')) return null;
  return out.replace('void main()', `vec4 lv(int i) { ${pick} return levels[${n - 1}]; }\nvoid main()`);
}
/** Gọi ngay sau khi tạo pass, trước khi shader được biên dịch. */
export function fixAo(pass: N8AOPostPass): void {
  const m = pass.depthMipAtlas?.quad.material, fixed = m && constLevels(m.fragmentShader);
  if (fixed) m.fragmentShader = fixed; else console.warn('n8ao đã đổi shader depth mip atlas, không vá được: iPhone có thể sập GPU');
}

/** Kiểu context để tạo renderer. Trên iOS, sau một lần sập GPU thì kiểu đang dùng hỏng tới khi tắt hẳn trình duyệt, kiểu kia vẫn sống. */
export function pickPower(ua: string, alive: (p: WebGLPowerPreference) => boolean): WebGLPowerPreference {
  return iosName(ua) && !alive('high-performance') ? 'default' : 'high-performance';
}
/** Thử trên canvas nháp, cùng thuộc tính với context của game: tạo, vẽ, đọc lại một điểm. */
export function contextAlive(powerPreference: WebGLPowerPreference): boolean {
  const gl = document.createElement('canvas').getContext('webgl2', { alpha: true, antialias: false, stencil: false, depth: false, powerPreference });
  if (!gl) return false;
  const px = new Uint8Array(4);
  gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const ok = !gl.isContextLost() && px[3] === 255;
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return ok;
}
