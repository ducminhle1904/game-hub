// Né lỗi đồ hoạ của iOS: kiểu context còn hỏng sau khi GPU sập.
import { iosName } from './loss.ts';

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
