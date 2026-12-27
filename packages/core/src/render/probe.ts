// Đọc alpha điểm giữa của khung vừa vẽ mà không bắt luồng chính chờ GPU: chép vào bộ đệm ở khung này, có kết quả thì lấy ở khung sau.
import type * as THREE from 'three';

/** ghi sẵn vào bộ đệm: còn nguyên nghĩa là lệnh đọc không chạy, không kết luận được gì */
const MARK = new Uint8Array([1, 2, 3, 4]);

export function alphaProbe(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4);
  let buf: WebGLBuffer | null = null, sync: WebGLSync | null = null;
  return {
    get busy() { return sync !== null; },
    /** Gọi ngay sau khi vẽ xong khung: trình duyệt xoá canvas khi đưa lên màn hình. */
    ask() {
      buf ??= gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, MARK, gl.STREAM_READ);
      renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    },
    /** Gọi trước khi vẽ khung sau. null = chưa có, hoặc không đọc được. */
    take(): number | null {
      if (!sync) return null;
      const s = gl.clientWaitSync(sync, 0, 0);
      if (s === gl.TIMEOUT_EXPIRED) return null;
      gl.deleteSync(sync); sync = null;
      if (s === gl.WAIT_FAILED) return null;
      px.set(MARK);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return px.every((v, i) => v === MARK[i]) ? null : px[3];
    },
    /** mất context: bộ đệm cũ không dùng được nữa */
    reset() { buf = sync = null; },
  };
}
