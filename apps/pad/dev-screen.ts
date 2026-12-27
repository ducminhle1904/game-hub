// Trang đo cho màn hình lớn (chỉ bản dev). Mốc đạt: khứ hồi/2 p95 dưới 20 ms và không mất cú bấm nào.
import '@hub/core/ui/fonts.ts';
import { renderSVG } from 'uqr';
import { openPads, type Pad } from '@hub/core/pad/screen.ts';
import type { PadUi } from '@hub/core/pad/ui.ts';
import { el, text } from '@hub/core/ui/dom.ts';

/** đèn theo số nút trong gói */
const NAMES = ['Đánh', 'Lướt', 'Chiêu 1', 'Chiêu 2', 'Chiêu 3', 'Nút 6', 'Nút 7'];
const BUZZ = { tick: 'Khẽ', tap: 'Chạm', hit: 'Trúng', heavy: 'Mạnh', ready: 'Sẵn sàng' };
const LIMIT = 20;
const $ = (id: string) => document.getElementById(id)!;
/** got: cú bấm nhận được; told: số điện thoại báo; base: số đã báo trước khi bắt đầu đếm */
interface Tally { got: number; told: number | null; base: number; /** thẻ đã chọn */ pick?: string; /** ms hết hồi, độ căng dây của mẫu */ until: number; v: number }

// ---- mẫu tay cầm ----
const pic = (i: number) => ({ src: '/apps/pad/dev-atlas.webp', cols: 10, rows: 10, i });
const DUNGEON = { bg: '#1b1230', zone: '#2a1d47', well: '#3b2a61', me: '#9a6cf0' };
const SEA = { bg: '#176073', zone: '#1f7186', well: '#114b5b', me: '#ff8a5b' };
const MODES = { do: 'Đo', mage: 'Pháp sư', fish: 'Kéo cá', choose: 'Chọn phép', wait: 'Chờ' };
let mode: keyof typeof MODES | 'custom' = 'do', act = true;
const COOL = 25_000;
function sample(pad: Pad, t: Tally, now: number): PadUi {
  if (mode === 'custom') return (window as unknown as { custom: PadUi }).custom;
  if (mode === 'wait') return { v: 'note', theme: DUNGEON, title: 'Chờ mọi người', text: 'Nhìn lên màn hình lớn' };
  if (mode === 'choose') return { v: 'choose', theme: DUNGEON, title: 'Chọn phép', picked: t.pick, list: [
    { id: 'lua', label: 'Lửa', desc: 'Đốt cháy cả đám đứng gần', pic: pic(8) },
    { id: 'bang', label: 'Băng', desc: 'Làm chậm và đóng băng quái', pic: pic(11) },
    { id: 'set', label: 'Sét', desc: 'Nhảy từ con này sang con khác', pic: pic(7) },
  ] };
  if (mode === 'fish') return { v: 'play', theme: SEA, who: { name: pad.name }, stick: 'side', menu: 1, big: true, buttons: [{ i: 0, slot: 'main', label: 'Giữ\nđể cuốn', gauge: { v: t.v, warn: 0.82 } }] };
  const mage = mode === 'mage';
  const ui: PadUi = { v: 'play', theme: DUNGEON, who: mage ? { name: pad.name, pic: pic(42), bar: 0.72 } : { name: pad.name }, stick: 'all', buttons: [
    { i: 0, slot: 'main', label: mage ? 'Tia phép' : 'Đánh', aim: true, ...(mage && { pic: pic(4) }) },
    { i: 1, slot: 'a', label: 'Lướt', ...(mage && { pic: pic(86) }) },
    { i: 2, slot: 'b', label: mage ? 'Vòng lửa' : 'Chiêu 1', ...(mage && { pic: pic(8) }) },
    { i: 3, slot: 'c', label: mage ? 'Đổi hệ' : 'Chiêu 2', ...(mage && { pic: pic(7) }) },
    { i: 4, slot: 'd', label: mage ? 'Sao băng' : 'Chiêu 3', ...(mage && { pic: pic(11), cd: { left: Math.max(0, t.until - now), total: COOL } }) },
  ] };
  if (mage) { ui.menu = 5; if (act) ui.buttons.push({ i: 6, slot: 'act', label: 'Giữ để cứu An', pic: pic(50) }); }
  return ui;
}
const tally = new Map<number, Tally>();
const cards = new Map<number, ReturnType<typeof card>>();
const host = openPads();
for (const [key, label] of Object.entries(MODES)) {
  const b = el('button', '', label);
  b.addEventListener('click', () => setMode(key as keyof typeof MODES));
  b.dataset.mode = key;
  $('modes').append(b);
}
function setMode(next: typeof mode): void {
  mode = next;
  // vào mẫu thì trông như bản duyệt: còn 9 giây hồi, dây căng 64%
  for (const t of tally.values()) { t.until = performance.now() + 9000; t.v = 0.64; t.pick = undefined; }
  for (const b of $('modes').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.mode === next));
}
$('act').addEventListener('click', () => { act = !act; });

function card(pad: Pad) {
  const name = el('b'), route = el('span'), dot = el('div', 'dot');
  const lamps = NAMES.map((n) => el('i', '', n));
  const rtt = el('dd'), lost = el('dd'), count = el('dd'), verdict = el('div', 'verdict');
  const buzz = el('div', 'buzz', ...Object.entries(BUZZ).map(([kind, label]) => {
    const b = el('button', '', label);
    b.addEventListener('click', () => pad.send({ t: 'buzz', ...{ kind } }));
    return b;
  }));
  const root = el('section', '', el('header', '', name, route), el('div', 'row', el('div', 'stick', dot), el('div', 'lamps', ...lamps)),
    el('dl', '', el('dt', '', 'Khứ hồi/2 p50 / p95 / max (ms)'), rtt, el('dt', '', 'Gói mất (10 giây)'), lost, el('dt', '', 'Cú bấm nhận / đã bấm'), count), verdict, buzz);
  return { root, name, route, dot, lamps, rtt, lost, count, verdict };
}

host.onChange = () => {
  text($('code'), host.code ?? '····');
  if (host.url && $('url').textContent !== host.url) { $('qr').innerHTML = renderSVG(host.url); text($('url'), host.url); }
  for (const [id, pad] of host.pads) {
    if (cards.has(id)) continue;
    const c = card(pad);
    cards.set(id, c); tally.set(id, { got: 0, told: null, base: 0, until: performance.now() + 9000, v: 0.64 });
    $('pads').append(c.root);
    pad.send({ t: 'count?' });
  }
  for (const [id, c] of cards) if (!host.pads.has(id)) { c.root.remove(); cards.delete(id); tally.delete(id); }
};
host.onMsg = (pad, m) => {
  const t = tally.get(pad.id), n = (m as { n?: unknown }).n;
  if (t && m.t === 'pick') t.pick = (m as { id?: string }).id;
  if (!t || m.t !== 'count' || typeof n !== 'number') return;
  // lần báo đầu, hoặc điện thoại tải lại trang nên đếm lại từ đầu
  if (t.told === null) t.base = n - t.got; else if (n < t.told) t.got = t.base = 0;
  t.told = n;
};
$('zero').addEventListener('click', () => { for (const t of tally.values()) { t.got = 0; t.base = t.told ?? 0; } });

const half = (v: number) => Math.round(v / 2);
let last = performance.now();
function frame(): void {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  for (const [id, pad] of host.pads) {
    const c = cards.get(id), t = tally.get(id);
    if (!c || !t) continue;
    for (let i = 0; i < NAMES.length; i++) {
      while (pad.view.takePress(i)) { t.got++; if (i === 4 && mode === 'mage') t.until = now + COOL; }
      c.lamps[i].classList.toggle('on', pad.view.held(i));
    }
    t.v = Math.max(0, Math.min(1, t.v + (pad.view.held(0) ? 0.4 : -0.3) * dt));
    pad.show(sample(pad, t, now));
    c.dot.style.transform = `translate(${pad.view.x * 40}px,${-pad.view.y * 40}px)`;
    const s = pad.stats(), want = t.told === null ? null : t.told - t.base;
    text(c.name, pad.name);
    text(c.route, pad.route === 'direct' ? 'Nối thẳng' : pad.route === 'relay' ? 'Qua server' : 'Mất kết nối');
    text(c.rtt, s.rtt ? `${half(s.rtt.p50)} / ${half(s.rtt.p95)} / ${half(s.rtt.max)}` : '–');
    text(c.lost, `${s.lost} / ${s.got + s.lost}`);
    text(c.count, `${t.got} / ${want ?? '–'}`);
    // cú bấm đang trên đường thì got và want lệch trong chốc lát
    const state = !s.rtt || !want ? '' : s.rtt.p95 / 2 < LIMIT && t.got === want ? 'ok' : 'bad';
    c.verdict.className = `verdict ${state}`;
    text(c.verdict, state === 'ok' ? 'Đạt' : state === 'bad' ? 'Chưa đạt' : 'Bấm thử để đo');
  }
  requestAnimationFrame(frame);
}
setMode('do');
host.onChange();
requestAnimationFrame(frame);
Object.assign(window, { host, tally, setMode }); // cho tools/check.mjs
