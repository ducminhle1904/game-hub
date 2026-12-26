// Điều khiển chạm trong trận: cần đi, vùng kéo, các nút quanh ngón cái. Ô kỹ năng và ô vũ khí của HUD cũng là nút, tạo ở ui/game.ts.
// Mọi thứ đổ vào Controls, phần còn lại của game không biết ngón nào vừa chạm đâu. Vị trí và hình ở ui/touch.css.
import { createTouchLayer, type HoldButton, type TouchLayer } from '@hub/core/input/touch.ts';
import { DragTracker, stickVec } from '@hub/core/input/logic.ts';
import { el, text } from '@hub/core/ui/dom.ts';
import type { Controls } from './controls.ts';
import { icon } from './ui/icons.ts';

/** vai của người chơi trên màn này; watch = đã chết hoặc khán giả */
export type Role = 'prop' | 'hunter' | 'watch';
const CAM = 1.3, THROW_R = 60, TWIST = 1 / 0.0065; // main.ts nhân dragX với 0.0065 rad

export interface Pad {
  readonly layer: TouchLayer;
  role(r: Role): void;
  locked(on: boolean): void;
  /** giây hồi lướt, 0 = sẵn sàng */ dash(sec: number): void;
  /** nhãn của đồ tương tác trong tầm, null = không có */ use(label: string | null): void;
  /** Nút kỹ năng phải ném: chạm nhanh thì ném theo hướng đang nhìn, kéo ra để chọn hướng, kéo ra rồi rút về thì thôi. */
  throwButton(cls: string, label: string, code: string, ...kids: Node[]): HoldButton;
}

export function createPad(ctl: Controls): Pad {
  const layer = createTouchLayer(document.body); // ui/game.ts dời vào dưới HUD
  let role: Role | null = null, multi = false; // null = chưa đặt vai: vai đầu tiên là 'watch' (vào giữa trận) cũng phải ghi ra data-role
  const look = layer.drag('t-look', { onTap: (x, y) => ctl.tapAt(x, y) }), walk = layer.stick('t-walk');
  // Món đồ nằm dưới vùng cần đi vẫn chạm chọn được
  const t = new DragTracker();
  walk.el.addEventListener('pointerdown', (e) => { t.cancel(); t.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); });
  walk.el.addEventListener('pointermove', (e) => t.move(e.pointerId, e.clientX, e.clientY));
  walk.el.addEventListener('pointerup', (e) => { if (t.up(e.pointerId, e.timeStamp)) ctl.tapAt(e.clientX, e.clientY); });
  walk.el.addEventListener('pointercancel', () => t.cancel());

  const key = (cls: string, label: string, code: string, ...kids: Node[]) => layer.button(cls, { label, onDown: () => ctl.press(code) }, ...kids);
  const pulse = (cls: string, label: string, p: Controls['jump'], ...kids: Node[]) =>
    layer.button(cls, { label, onDown: () => { if (!ctl.busy()) p.down(); }, onUp: (cut) => { if (cut) p.clear(); else p.up(); } }, ...kids);
  const dashText = el('b'), useText = el('span'), lockIc = el('span', 't-ic', icon('unlock'));
  const fire = layer.button('t-btn t-fire', { label: 'Bắn', drag: true }, icon('hunter'));
  pulse('t-btn t-jump', 'Nhảy', ctl.jump, icon('jump'));
  const dash = pulse('t-btn t-dash', 'Lướt', ctl.dash, icon('dash'), dashText);
  key('t-btn t-reload', 'Nạp đạn', 'KeyR', icon('reload'));
  const lock = key('t-btn t-lock', 'Khoá hướng', 'KeyZ', lockIc);
  const turn = (cls: string, label: string, d: number, ic: string) => layer.button(`t-btn t-turn ${cls}`, { label, onDown: () => { ctl.wheel += d; } }, icon(ic));
  const turns = [turn('t-left', 'Xoay sang trái', -1, 'turnLeft'), turn('t-right', 'Xoay sang phải', 1, 'turnRight')];
  const use = key('t-btn t-use', 'Tương tác', 'KeyE', icon('hand'), useText);
  use.el.hidden = true;

  ctl.poll = (dt) => {
    ctl.walk.x = walk.v.x; ctl.walk.y = walk.v.y;
    // Đã đặt hai ngón thì tới khi nhấc hết mới dời tâm lại, để nhấc lệch nhau không hất tâm đi
    if (look.count > 1) multi = true;
    const d = look.take(), f = fire.take(), cam = multi || role !== 'hunter';
    if (!look.count) multi = false;
    if (cam) { ctl.dragX += d.dx * CAM - d.twist * TWIST; ctl.pinch(d.pinch); }
    const dx = f.dx + (cam ? 0 : d.dx), dy = f.dy + (cam ? 0 : d.dy);
    if (role === 'hunter' && (dx || dy)) ctl.nudgeAim(dx, dy, dt);
    ctl.trigger(fire.held, fire.takePress());
  };

  return {
    layer,
    role(r) {
      if (r === role) return;
      role = r; layer.release(); ctl.pull = null; layer.root.dataset.role = r;
      if (r === 'hunter') { ctl.mx = innerWidth / 2; ctl.my = innerHeight * 0.28; } // phía trước nhân vật
    },
    locked(on) { lock.el.classList.toggle('ok', on); lockIc.replaceChildren(icon(on ? 'lock' : 'unlock')); for (const b of turns) b.el.hidden = !on; },
    dash(sec) { text(dashText, sec > 0 ? String(sec) : ''); dash.el.classList.toggle('wait', sec > 0); },
    use(label) { use.el.hidden = label === null; if (label !== null) text(useText, label); },
    throwButton(cls, label, code, ...kids) {
      let out = false; const v = { x: 0, y: 0 };
      const b = layer.button(cls, {
        label, drag: true, onDown: () => { out = false; ctl.pull = null; },
        // hướng ném đi kèm lần nhấn này, main.ts đọc xong thì xoá
        onUp: (cut) => { if (cut) ctl.pull = null; else if (ctl.pull || !out) ctl.press(code); },
      }, ...kids);
      b.el.addEventListener('pointermove', () => {
        if (!b.held) return;
        stickVec(b.pull.x, b.pull.y, THROW_R, 0.3, v);
        if (v.x || v.y) { out = true; ctl.pull = v; } else ctl.pull = null;
      });
      return b;
    },
  };
}
