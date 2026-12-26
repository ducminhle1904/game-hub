// Màn cảm ứng chật: khi thông báo, thẻ cá, chat gặp nút, bảng việc hay đồng hồ thì bớt dòng cũ trước, để không bao giờ đè nhau.
// Dòng bị bớt tự hiện lại khi có chỗ. Chat bị bớt vẫn đọc được khi mở ô gõ.

/** Theo thứ tự bỏ trước. Trong mỗi nhóm, dòng cũ bỏ trước dòng mới. */
const LINES = ['.co-chat:not(.typing) li', '.co-card', '.toast', '.hint'];
/** Thứ luôn phải thấy. */
const FIXED = '.g-round, .g-pill, .g-top, .key, .rodtag, .prompt, .speed, .boss, .fight, .tutor, .quests, .co-left > *, .co-job > *, .co-giant > *, .co-action, .co-vote';
/** Chữ lớn thoáng hiện: tự tìm chỗ trống. Bảng tên đảo chọn trước vì nó đứng lâu hơn. */
const BIG = ['.isle-banner', '.shout'];
/** Hết chỗ thì những thứ này ẩn tạm tới khi hô xong, theo thứ tự. */
const YIELD = ['.isle-banner', '.co-left > *'];
/** Chữ lớn tránh những thứ này; thông báo và chat thì ngược lại, chúng nhường chữ lớn. */
const SOLID = `${FIXED}, .purse, .luck, .clock, .charge, .touch-base, .g-emotes, .co-chat.typing, .catch .stamp, .shop .ledger, .co-lobby, .sheet, .album, .sea, .scroll, .map-cap, .isle-bar p, .ui button, .ui input, .ui .home`;
/** cỡ chữ thử lần lượt so với cỡ trong CSS */ const SIZES = [1, 0.85, 0.72, 0.6, 0.5, 0.42];
/** hoạt ảnh ui-shout: nảy to nhất 118%, trôi lên lúc tan, nghiêng 2 độ nên dài thì chiếm thêm chiều cao, cao thì chiếm thêm bề ngang */ const POP = 1.2, RISE = 1.3, TILT = 0.05;
/** px giữa hai chỗ thử */ const STEP = 8;
/** đáy bảng việc cách thông báo chừng này px */
const GAP = 4;

const seen = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? r : null; };
const hit = (a: Box, b: Box) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

type Box = { left: number; top: number; right: number; bottom: number };
const placed = new WeakMap<HTMLElement, { key: string; box: Box }>();

/** Đặt một chữ lớn vào chỗ trống gần chỗ quen của nó nhất, cỡ to nhất còn lọt; chật ngang thì xuống hai dòng. */
function place(e: HTMLElement, solid: readonly Box[]): Box | null {
  const text = e.textContent!, area = e.parentElement!.getBoundingClientRect(), key = [text, area.left, area.top, area.right, area.bottom].join(), old = placed.get(e);
  const free = (b: Box) => b.left >= area.left && b.right <= area.right && b.top >= area.top && b.bottom <= area.bottom && !solid.some((s) => hit(b, s));
  if (old?.key === key && free(old.box)) return old.box; // đang đứng yên được thì đừng nhảy chỗ
  e.removeAttribute('style');
  const base = parseFloat(getComputedStyle(e).fontSize), pop = e.matches('.shout') ? POP : 1, midX = (area.left + area.right) / 2, midY = area.top + area.height * 0.34;
  for (const k of SIZES) for (const two of pop > 1 && text.includes(' ') ? [false, true] : [false]) {
    e.style.fontSize = `${base * k}px`; e.style.whiteSpace = ''; e.style.width = '';
    const line = e.offsetHeight;
    if (two) {
      const full = e.offsetWidth; e.style.whiteSpace = 'normal'; e.style.width = 'min-content'; const word = e.offsetWidth + 1;
      // hẹp nhất mà vẫn chỉ hai dòng
      if (![0.52, 0.58, 0.65, 0.75].some((part) => { e.style.width = `${Math.max(word, Math.ceil(full * part))}px`; return e.offsetHeight <= line * 2.2; })) continue;
    }
    const w = e.offsetWidth, h = e.offsetHeight, W = pop > 1 ? w * POP + h * TILT : w, H = pop > 1 ? h * RISE + w * TILT : h; let best: Box | null = null, far = Infinity;
    for (let top = area.top; top + H <= area.bottom; top += STEP) for (let left = area.left; left + W <= area.right; left += STEP) {
      const d = Math.hypot(left + W / 2 - midX, top + H / 2 - midY); if (d >= far) continue;
      const b = { left, top, right: left + W, bottom: top + H }; if (free(b)) { best = b; far = d; }
    }
    if (!best) continue;
    e.style.left = `${best.left - area.left + (W - w) / 2}px`; e.style.top = `${best.top - area.top + (H - h) / 2}px`;
    placed.set(e, { key, box: best }); return best;
  }
  placed.delete(e); e.style.visibility = 'hidden'; return null; // bảng phủ kín màn: thà không hiện còn hơn đè lên chữ của bảng
}
/** Xếp chữ lớn đang hiện, trả về chỗ chúng chiếm. */
export function placeBig(root: HTMLElement): Box[] {
  for (const e of root.querySelectorAll(YIELD.join())) e.classList.remove('g-drop');
  const [banner, shout] = BIG.map((s) => { const e = root.querySelector<HTMLElement>(s); return e?.textContent && seen(e) ? e : null; }), out: Box[] = [];
  if (!banner && !shout) return out;
  const solid = (): Box[] => [...root.querySelectorAll(SOLID)].filter((e) => getComputedStyle(e).visibility !== 'hidden').map(seen).filter((r) => r !== null);
  const sign = banner && place(banner, solid()); if (sign) out.push(sign);
  if (!shout) return out;
  let b = place(shout, [...solid(), ...out]);
  for (const s of YIELD) {
    if (b) break;
    for (const e of root.querySelectorAll(s)) e.classList.add('g-drop');
    out.length = 0; b = place(shout, solid());
  }
  if (b) out.push(b); else for (const e of root.querySelectorAll(YIELD.join())) e.classList.remove('g-drop');
  return out;
}
/** Về lại chỗ trong CSS: đổi sang chuột và phím. */
export function resetBig(root: HTMLElement): void { for (const e of root.querySelectorAll(BIG.join())) e.removeAttribute('style'); }

export function settle(root: HTMLElement): void {
  const big = placeBig(root), lines = LINES.map((s) => [...root.querySelectorAll<HTMLElement>(s)]), all = lines.flat();
  for (const e of all) e.classList.remove('g-drop');
  // thông báo bắt đầu ngay dưới bảng việc (cao thấp tuỳ việc), khi hai thứ chung một cột
  const notices = root.querySelector<HTMLElement>('.notices')!; notices.style.removeProperty('top');
  if (!all.length) return;
  const box = notices.getBoundingClientRect(); let top = box.top;
  for (const e of root.querySelectorAll('.co-job > *, .co-giant > *, .boss')) { const r = seen(e); if (r && r.right > box.left && r.left < box.right) top = Math.max(top, r.bottom + GAP); }
  if (top > box.top) notices.style.top = `calc(${Math.round(top)}px - var(--safe-t))`;

  const fixed: Box[] = [...[...root.querySelectorAll(FIXED)].map(seen).filter((r) => r !== null), ...big];
  const clash = () => {
    const now = all.map(seen);
    return now.some((a, i) => a && (a.bottom > innerHeight || fixed.some((b) => hit(a, b)) || now.some((b, j) => b && j > i && hit(a, b))));
  };
  // Giữ dòng mới nhất của mỗi nhóm tới cùng. Bí quá thì gợi ý nhường trước vì nó ở lại lâu, lát nữa có chỗ sẽ hiện lại
  const drop = [...lines.slice(0, 3).flatMap((l) => l.slice(0, -1)), ...lines[3], ...lines.slice(0, 3).flatMap((l) => l.slice(-1))];
  for (const e of drop) { if (!clash()) return; e.classList.add('g-drop'); }
}
