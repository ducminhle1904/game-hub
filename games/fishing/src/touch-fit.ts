// Màn cảm ứng chật: khi thông báo, thẻ cá, chat gặp nút, bảng việc hay đồng hồ thì bớt dòng cũ trước, để không bao giờ đè nhau.
// Dòng bị bớt tự hiện lại khi có chỗ. Chat bị bớt vẫn đọc được khi mở ô gõ.

/** Theo thứ tự bỏ trước. Trong mỗi nhóm, dòng cũ bỏ trước dòng mới. */
const LINES = ['.co-chat:not(.typing) li', '.co-card', '.toast', '.hint'];
/** Thứ luôn phải thấy. */
const FIXED = '.g-round, .g-pill, .g-top, .key, .rodtag, .prompt, .speed, .boss, .fight, .tutor, .quests, .co-left > *, .co-job > *, .co-giant > *, .co-action, .co-vote';
/** đáy bảng việc cách thông báo chừng này px */
const GAP = 4;

const seen = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? r : null; };
const hit = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

export function settle(root: HTMLElement): void {
  const lines = LINES.map((s) => [...root.querySelectorAll<HTMLElement>(s)]), all = lines.flat();
  for (const e of all) e.classList.remove('g-drop');
  // thông báo bắt đầu ngay dưới bảng việc (cao thấp tuỳ việc), khi hai thứ chung một cột
  const notices = root.querySelector<HTMLElement>('.notices')!; notices.style.removeProperty('top');
  if (!all.length) return;
  const box = notices.getBoundingClientRect(); let top = box.top;
  for (const e of root.querySelectorAll('.co-job > *, .co-giant > *, .boss')) { const r = seen(e); if (r && r.right > box.left && r.left < box.right) top = Math.max(top, r.bottom + GAP); }
  if (top > box.top) notices.style.top = `calc(${Math.round(top)}px - var(--safe-t))`;

  const fixed = [...root.querySelectorAll(FIXED)].map(seen).filter((r) => r !== null);
  const clash = () => {
    const now = all.map(seen);
    return now.some((a, i) => a && (a.bottom > innerHeight || fixed.some((b) => hit(a, b)) || now.some((b, j) => b && j > i && hit(a, b))));
  };
  // Giữ dòng mới nhất của mỗi nhóm tới cùng. Bí quá thì gợi ý nhường trước vì nó ở lại lâu, lát nữa có chỗ sẽ hiện lại
  const drop = [...lines.slice(0, 3).flatMap((l) => l.slice(0, -1)), ...lines[3], ...lines.slice(0, 3).flatMap((l) => l.slice(-1))];
  for (const e of drop) { if (!clash()) return; e.classList.add('g-drop'); }
}
