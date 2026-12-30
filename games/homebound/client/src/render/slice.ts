// Nơi kế tiếp dựng trong lúc người chơi còn đang chạy ở tàu: việc dài phải cắt nhỏ, không thì khung hình đứng lại chờ.
/** Tạo hàm để `await` giữa các bước: chiếm luồng chính quá `ms` thì nhường một nhịp cho khung hình, chưa thì đi tiếp ngay. */
export function slicer(ms = 6): () => Promise<void> | undefined {
  let from = performance.now();
  return () => (performance.now() - from < ms ? undefined : new Promise<void>((ok) => setTimeout(() => { from = performance.now(); ok(); })));
}
