// Vẽ tay cầm theo mô tả từ màn hình. Nút đang giữ không bị dựng lại: chỉ món nào đổi cấu trúc mới bỏ và thêm.
import { createTouchLayer, type HoldButton, type Stick } from '@hub/core/input/touch.ts';
import { stickVec } from '@hub/core/input/logic.ts';
import { onInterrupt } from '@hub/core/input/interrupt.ts';
import { isTyping } from '@hub/core/input/mode.ts';
import type { createFeel } from '@hub/core/pad/feel.ts';
import type { PadLink } from '@hub/core/pad/phone.ts';
import type { PadButton, PadPic, PadUi } from '@hub/core/pad/ui.ts';
import { cooldown, el, text } from '@hub/core/ui/dom.ts';

type Play = Extract<PadUi, { v: 'play' }>;
type Choose = Extract<PadUi, { v: 'choose' }>;
/** vòng đo: tâm 158, bán kính 138, cung 270 độ; một đơn vị pathLength là một độ */
const ARC = (cls: string) => `<circle class="${cls}" cx="158" cy="158" r="138" pathLength="360" transform="rotate(135 158 158)"/>`;

function picture(p: PadPic): HTMLElement {
  const n = el('i', 'pic');
  n.style.backgroundImage = `url("${encodeURI(p.src)}")`;
  n.style.backgroundSize = `${p.cols * 100}% ${p.rows * 100}%`;
  n.style.backgroundPosition = `${((p.i % p.cols) / (p.cols - 1 || 1)) * 100}% ${(Math.floor(p.i / p.cols) / (p.rows - 1 || 1)) * 100}%`;
  return n;
}
/** thay con chỉ khi mô tả của nó đổi */
function swap(box: HTMLElement, key: string, make: () => (Node | false | undefined)[]): void {
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.replaceChildren(...make().filter((n): n is Node => !!n));
}

interface Key { b: HoldButton; face: HTMLElement; ring: SVGSVGElement | null; cd: HTMLElement; until: number; total: number }

export function createView(link: PadLink, feel: ReturnType<typeof createFeel>, name: string) {
  const who = el('div', 'who'), route = el('div', 'route'), stage = el('div', 'stage'), zone = el('div', 'zone');
  const map = el('div', 'map'), aside = el('div', 'aside');
  const deck = el('div', 'deck', zone, who, route, stage, map, aside);
  document.body.append(deck);
  const layer = createTouchLayer(document.body, { always: true });
  const keys = new Map<string, Key>();
  const buzzTap = () => feel.buzz('tap');
  // chân dung chạm được khi mô tả cho số nút
  let whoKey: number | undefined, whoHeld: number | undefined;
  const whoUp = () => { if (whoHeld !== undefined) { link.release(whoHeld); whoHeld = undefined; } };
  who.addEventListener('pointerdown', () => { if (whoKey !== undefined) { whoUp(); link.press((whoHeld = whoKey)); buzzTap(); } });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) who.addEventListener(t, whoUp);

  let walk: { s: Stick; kind: 'all' | 'side' } | null = null, edge = false;
  const moved = () => {
    if (!walk) return;
    const { x } = walk.s.v, y = walk.kind === 'side' ? Math.min(0, walk.s.v.y) : walk.s.v.y, out = Math.hypot(x, y) > 0.98;
    link.move(x, y);
    if (out && !edge) feel.buzz('tick');
    edge = out;
    const base = walk.s.el.firstElementChild as HTMLElement;
    if (!walk.s.active) base.style.left = base.style.top = ''; // cần về chỗ nghỉ
  };
  function stick(kind: 'all' | 'side' | undefined): void {
    zone.hidden = !kind;
    if (walk?.kind === kind) return;
    if (walk) { layer.remove(walk.s); walk = null; link.move(0, 0); }
    if (!kind) return;
    // theo cạnh dài và ngắn: dựng lúc máy còn dọc vẫn đúng cỡ
    const u = Math.min(Math.max(innerWidth, innerHeight) / 844, Math.min(innerWidth, innerHeight) / 390);
    const s = layer.stick(`walk ${kind}`, { radius: Math.round(Math.max(60, Math.min(110, u * (kind === 'side' ? 100 : 88)))) });
    walk = { s, kind };
    // nghe sau core nên s.v đã cập nhật
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const) s.el.addEventListener(t, moved);
  }

  const aim = { x: 0, y: 0 };
  function create(slot: PadButton['slot'] | 'menu', i: number, aims: boolean): Key {
    const press = () => { link.press(i); buzzTap(); };
    const face = el('span', 'face'), cd = el('span', 'cd');
    let ring: SVGSVGElement | null = null;
    const b = layer.button(`key slot-${slot}`, { label: '', drag: aims, onDown: () => { if (aims) link.aim(0, 0); press(); }, onUp: () => link.release(i) }, face, cd);
    cd.hidden = true;
    if (aims) b.el.addEventListener('pointermove', () => {
      if (!b.held) return;
      stickVec(b.pull.x, b.pull.y, b.el.offsetWidth * 0.5, 0.3, aim);
      // gửi cả lúc về giữa: kéo về giữa rồi nhả là huỷ chiêu
      link.aim(aim.x, aim.y);
    });
    if (slot === 'main') {
      ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ring.setAttribute('viewBox', '0 0 316 316'); ring.setAttribute('class', 'gauge');
      ring.innerHTML = `${ARC('track')}${ARC('fill')}${ARC('warn')}<circle class="tip" cx="296" cy="158" r="19"/>`;
      ring.style.display = 'none';
      b.el.before(ring);
    }
    // Thử rung iPhone: công tắc của Safari rung khi được chạm thật. Công tắc tự nhận ngón vì core giữ con trỏ thì click không tới nó.
    if (slot === 'd' && typeof navigator.vibrate !== 'function') {
      const sw = el('input', 'haptic');
      sw.type = 'checkbox'; sw.setAttribute('switch', ''); sw.tabIndex = -1; sw.setAttribute('aria-hidden', 'true');
      sw.addEventListener('pointerdown', (e) => { e.stopPropagation(); b.el.classList.add('on'); press(); });
      const up = (e: Event) => { e.stopPropagation(); b.el.classList.remove('on'); link.release(i); };
      for (const t of ['pointerup', 'pointercancel'] as const) sw.addEventListener(t, up);
      b.el.append(sw);
    }
    return { b, face, ring, cd, until: 0, total: 0 };
  }
  function drop(id: string, k: Key): void {
    // công tắc rung giữ ngón ngoài core nên nhả tay ở đây
    if (k.b.el.querySelector('.haptic') && k.b.el.classList.contains('on')) link.release(Number(id.split(':')[0]));
    k.ring?.remove(); layer.remove(k.b); keys.delete(id);
  }

  /** hết hồi: báo một lần, chỉ chiêu hồi lâu */
  const ready = (k: Key) => { if (k.until && k.total >= 3000) feel.buzz('ready'); k.until = 0; k.cd.hidden = true; };
  function tick(): void {
    const now = performance.now();
    for (const k of keys.values()) {
      if (!k.until) continue;
      const left = k.until - now;
      if (left <= 0) { ready(k); continue; }
      k.cd.hidden = false;
      k.cd.style.setProperty('--p', `${(1 - left / k.total) * 100}%`);
      text(k.cd, cooldown(left / 1000));
    }
  }
  setInterval(tick, 100);

  function play(ui: Play): void {
    // khoá = phần cấu trúc; nút tạm dừng không có mô tả
    const want = new Map<string, PadButton | undefined>(ui.buttons.map((b) => [`${b.i}:${b.slot}:${!!b.aim}`, b]));
    if (ui.menu !== undefined) want.set(`${ui.menu}:menu:false`, undefined);
    for (const [id, k] of keys) if (!want.has(id)) drop(id, k);
    stick(ui.stick);
    document.body.classList.toggle('solo', !!ui.big);
    document.body.classList.toggle('nostick', !ui.stick);
    for (const [id, b] of want) {
      const [i, slot, aims] = id.split(':');
      let k = keys.get(id);
      if (!k) keys.set(id, (k = create(slot as PadButton['slot'], Number(i), aims === 'true')));
      const node = k.b.el, label = b?.label ?? 'Tạm dừng';
      node.setAttribute('aria-label', b?.note ? `${label}: ${b.note}` : label);
      node.classList.toggle('off', !!b?.off);
      node.classList.toggle('pictured', !!b?.pic);
      swap(k.face, JSON.stringify([b?.pic, label, b?.note]), () => (b ? [b.pic && picture(b.pic), el('span', '', label), b.note ? el('small', 'note', b.note) : undefined] : [el('i', 'pause')]));
      if (k.ring) {
        k.ring.style.display = b?.gauge ? '' : 'none';
        if (b?.gauge) {
          const { v, warn } = b.gauge, [, fill, red, tip] = k.ring.children as unknown as SVGCircleElement[];
          fill.style.strokeDasharray = `${v * 270} 360`; fill.style.opacity = v ? '1' : '0';
          red.style.strokeDasharray = `${(1 - warn) * 270} 360`; red.style.strokeDashoffset = `${-warn * 270}`; red.style.opacity = warn < 1 ? '1' : '0';
          tip.setAttribute('transform', `rotate(${135 + v * 270} 158 158)`);
        }
      }
      if (b?.cd && b.cd.left > 0) { k.until = performance.now() + b.cd.left; k.total = b.cd.total; }
      // màn hình báo hết hồi sớm hơn đồng hồ ở đây một chút thì vẫn tính là hết hồi
      else if (k.until - performance.now() < 300) ready(k); else { k.until = 0; k.cd.hidden = true; }
    }
    tick();
    swap(who, JSON.stringify([ui.who?.pic, ui.who?.name, ui.who?.bar !== undefined]), () => {
      const bar = ui.who?.bar !== undefined && el('span', 'bar', el('i'));
      return [ui.who?.pic ? el('span', 'avatar', picture(ui.who.pic)) : el('i', 'dot'), el('div', '', ui.who?.name || name, bar)];
    });
    const g = ui.grid;
    map.hidden = !g;
    swap(map, JSON.stringify(g ?? null), () => {
      if (!g) return [];
      const board = el('div', 'board', ...Array.from({ length: g.cols * g.rows }, (_, i) => el('i', g.on.includes(i) ? 'on' : '')));
      board.style.gridTemplateColumns = `repeat(${g.cols}, 1fr)`;
      board.style.aspectRatio = `${g.cols} / ${g.rows}`;
      // thu để cả lưới đã xoay vẫn nằm trong khung vuông
      const a = (g.turn * Math.PI) / 180, w = g.cols, h = g.rows;
      const fill = w / Math.max(w * Math.abs(Math.cos(a)) + h * Math.abs(Math.sin(a)), w * Math.abs(Math.sin(a)) + h * Math.abs(Math.cos(a)));
      board.style.width = `${fill * 100}%`;
      board.style.transform = `rotate(${g.turn}deg)`;
      return [board];
    });
    const note = ui.stick ? undefined : ui.aside;
    aside.hidden = !note;
    swap(aside, JSON.stringify(note ?? null), () => (note ? [note.pic && picture(note.pic), el('p', '', note.text)] : []));
    whoKey = ui.who?.i;
    who.classList.toggle('tappable', whoKey !== undefined);
    const fill = who.querySelector<HTMLElement>('.bar i');
    if (fill) fill.style.width = `${(ui.who!.bar ?? 0) * 100}%`;
  }

  function choose(ui: Choose): void {
    swap(stage, JSON.stringify(['choose', ui.title, ui.list]), () => {
      const cards = ui.list.map((c) => {
        const b = el('button', `pick${c.off ? ' off' : ''}`, c.pic && picture(c.pic), el('b', '', c.label), c.desc && el('span', '', c.desc));
        b.type = 'button'; b.dataset.id = c.id;
        b.addEventListener('click', () => { mark(c.id); buzzTap(); link.send({ t: 'pick', ...{ id: c.id } }); });
        return b;
      });
      const grid = el('div', 'cards', ...cards);
      grid.style.setProperty('--cols', String(cards.length > 6 ? Math.ceil(cards.length / 2) : cards.length > 4 ? 3 : cards.length));
      return [el('h1', '', ui.title), grid];
    });
    mark(ui.picked);
  }
  const mark = (id: string | undefined) => { for (const b of stage.querySelectorAll<HTMLElement>('.pick')) b.classList.toggle('picked', b.dataset.id === id); };

  let ui: PadUi | null = null, on = false;
  function draw(): void {
    const playing = ui?.v === 'play';
    who.hidden = !!ui && !playing;
    if (!playing) map.hidden = aside.hidden = true;
    stage.hidden = playing;
    if (!ui) {
      swap(who, 'wait', () => [el('i', 'dot'), el('div', '', name)]);
      swap(stage, 'wait', () => [el('h1', '', 'Nhìn lên màn hình lớn')]);
    } else {
      for (const k of ['bg', 'zone', 'well', 'me'] as const) document.documentElement.style.setProperty(`--${k}`, ui.theme[k]);
      if (ui.v === 'play') play(ui);
      else {
        // không còn tay cầm: bỏ hết, món đang giữ được nhả
        for (const [id, k] of keys) drop(id, k);
        stick(undefined);
        if (ui.v === 'choose') choose(ui);
        else { const n = ui; swap(stage, JSON.stringify(n), () => [n.pic && picture(n.pic), el('h1', '', n.title), n.text ? el('p', '', n.text) : false]); }
      }
    }
    zone.hidden = !playing || !walk;
    layer.enable(on && playing);
    // core nhả cần không kèm sự kiện con trỏ nên đọc lại ở đây
    moved();
    fit();
  }

  // ── Vừa vùng nhìn thấy ──
  const page = document.documentElement.style;
  const clipped = (w: number, h: number) => [...keys.values()].some(({ b }) => {
    const r = b.el.getBoundingClientRect();
    return r.width > 0 && (r.left < -0.5 || r.top < -0.5 || r.right > w + 0.5 || r.bottom > h + 0.5);
  });
  /** khai nút nào thì phải thấy nút đó: tính theo vùng nhìn thấy thật, vẫn lòi ra thì thu cả cụm */
  function fit(): void {
    const w = visualViewport?.width ?? innerWidth, h = visualViewport?.height ?? innerHeight;
    // bàn phím ảo của iPhone thu lại có thể để trang lệch lên
    if (!isTyping()) scrollTo(0, 0);
    page.setProperty('--vw', `${w}px`); page.setProperty('--vh', `${h}px`); page.setProperty('--fit', '1');
    for (let k = 0.94; k > 0.5 && clipped(w, h); k -= 0.06) page.setProperty('--fit', String(k));
  }
  for (const t of ['resize', 'orientationchange'] as const) addEventListener(t, fit);
  visualViewport?.addEventListener('resize', fit); visualViewport?.addEventListener('scroll', fit);
  // đợi bàn phím ảo thu lại
  document.addEventListener('focusout', () => setTimeout(fit, 400));
  onInterrupt(() => { link.rest(); moved(); for (const k of keys.values()) k.b.el.classList.remove('on'); });
  draw();

  return {
    route,
    show(next: PadUi) { ui = next; draw(); },
    /** đang nối được hay không; không thì nhả hết */
    live(v: boolean) { on = v; draw(); },
  };
}
