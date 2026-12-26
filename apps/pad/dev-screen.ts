// Trang đo cho màn hình lớn (chỉ bản dev). Mốc đạt: khứ hồi/2 p95 dưới 20 ms và không mất cú bấm nào.
import '@hub/core/ui/fonts.ts';
import { renderSVG } from 'uqr';
import { openPads, type Pad } from '@hub/core/pad/screen.ts';
import { el, text } from '@hub/core/ui/dom.ts';

const NAMES = ['Đánh', 'Lướt', 'Chiêu 1', 'Chiêu 2', 'Chiêu 3'];
const BUZZ = { tick: 'Khẽ', tap: 'Chạm', hit: 'Trúng', heavy: 'Mạnh', ready: 'Sẵn sàng' };
const LIMIT = 20;
const $ = (id: string) => document.getElementById(id)!;
/** got: cú bấm nhận được; told: số điện thoại báo; base: số đã báo trước khi bắt đầu đếm */
interface Tally { got: number; told: number | null; base: number }
const tally = new Map<number, Tally>();
const cards = new Map<number, ReturnType<typeof card>>();
const host = openPads();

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
    cards.set(id, c); tally.set(id, { got: 0, told: null, base: 0 });
    $('pads').append(c.root);
    pad.send({ t: 'count?' });
  }
  for (const [id, c] of cards) if (!host.pads.has(id)) { c.root.remove(); cards.delete(id); tally.delete(id); }
};
host.onMsg = (pad, m) => {
  const t = tally.get(pad.id), n = (m as { n?: unknown }).n;
  if (!t || m.t !== 'count' || typeof n !== 'number') return;
  // lần báo đầu, hoặc điện thoại tải lại trang nên đếm lại từ đầu
  if (t.told === null) t.base = n - t.got; else if (n < t.told) t.got = t.base = 0;
  t.told = n;
};
$('zero').addEventListener('click', () => { for (const t of tally.values()) { t.got = 0; t.base = t.told ?? 0; } });

const half = (v: number) => Math.round(v / 2);
function frame(): void {
  for (const [id, pad] of host.pads) {
    const c = cards.get(id), t = tally.get(id);
    if (!c || !t) continue;
    for (let i = 0; i < NAMES.length; i++) {
      while (pad.view.takePress(i)) t.got++;
      c.lamps[i].classList.toggle('on', pad.view.held(i));
    }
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
host.onChange();
requestAnimationFrame(frame);
Object.assign(window, { host, tally }); // cho tools/check.mjs
