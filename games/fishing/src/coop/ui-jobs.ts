// HUD nhiệm vụ chung: thẻ đơn hàng và nồi canh ở cột trái, bảng việc bất chợt trên đỉnh. update() chỉ chạm DOM khi giá trị đổi.
import type { Words } from '../contracts.ts';
import type { CoopHud } from './contracts.ts';
import { MATE_COLORS } from './contracts.ts';
import { CHEST, JOBS, ORDER } from '../../shared/coop.ts';
import type { OrderLine } from '../../shared/coop.ts';
import { SPECIES } from '../sim/data.ts';
import { fishSvg } from '../ui/icons.ts';
import { el, num, put } from '../ui/util.ts';

type Tone = 'go' | 'stop' | 'idle';
type Cue = [text: Words, tone: Tone];
/** cùng một object mỗi lần, để so được bằng === */
const SPOT_IT: Words = { keys: 'Bạn thấy ánh nhẫn: chỉ chỗ cho bạn bè (G)', touch: 'Bạn thấy ánh nhẫn: nhìn vào đó rồi chạm Chỉ chỗ' }, DIG: Words = { keys: 'Giữ E để đào', touch: 'Giữ nút Đào' }, DIGGING: Words = { keys: 'Đang đào, giữ chặt E!', touch: 'Đang đào, giữ chặt!' };

const clock = (sec: number) => { const s = Math.max(0, Math.ceil(sec)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const lineName = (l: OrderLine) => l.kind === 'species' ? SPECIES[l.species!].name : l.kind === 'big' ? `Cá nặng từ ${num(l.min, l.min % 1 ? 1 : 0)} kg` : l.kind === 'night' ? 'Cá bắt ban đêm' : 'Loài khác nhau';
const nameIn = (s: CoopHud, id: number) => s.room.players.find((p) => p.id === id)?.name ?? 'bạn mình';
const colorIn = (s: CoopHud, id: number) => `#${MATE_COLORS[Math.max(0, s.room.players.findIndex((p) => p.id === id)) % MATE_COLORS.length].toString(16).padStart(6, '0')}`;

function jobCue(s: CoopHud): Cue {
  const j = s.job!;
  if (j.k === 'rush') return ['Quăng vào vùng cá!', 'go'];
  if (j.k === 'relay') return j.ids[j.i] === s.me ? ['TỚI LƯỢT BẠN!', 'go'] : [`Lượt của ${nameIn(s, j.ids[j.i])}, lại kéo giúp!`, 'idle'];
  if (j.k === 'crate') {
    if (!s.line) return ['Quăng dây vào thùng!', 'idle'];
    if (j.surge) return ['SÓNG GIẬT!', 'stop'];
    if (j.warn > 0) return ['SÓNG SẮP GIẬT!', 'idle'];
    return j.lines.length < 2 ? ['Cần thêm người cùng cuốn!', 'idle'] : ['CÙNG CUỐN!', 'go'];
  }
  if (j.k === 'ring') {
    if (j.by) return [j.by === s.me ? 'Nó theo mồi của bạn rồi!' : `Nó theo mồi của ${nameIn(s, j.by)} rồi!`, 'go'];
    if (j.spotter === s.me) return [SPOT_IT, 'go'];
    const who = nameIn(s, j.spotter);
    return [`Chỉ có ${who} thấy nhẫn. Hỏi ${who} rồi quăng vào đó!`, 'idle'];
  }
  if (s.chest === null || s.chest > CHEST.r) return ['Đọc số mét cho nhau để khoanh vùng', 'idle'];
  // server chỉ cho tổng số người đang đào: trừ bạn bè đang đào thì ra mình có đang giữ E không
  let others = 0;
  for (const m of s.mates) if (m.k === 'dig') others++;
  if (j.on <= others) return [DIG, 'go'];
  return j.on < 2 ? ['Cần thêm người đào!', 'idle'] : [DIGGING, 'go'];
}

export function createJobsHud(left: HTMLElement, hud: HTMLElement) {
  const order = el(left, 'div', 'co-box co-order off', `<div class="co-rhead"><b>Đơn hàng chung</b><span class="co-osum"></span><span class="co-otime"></span></div>
    <div class="co-obody"><ul>${'<li><i class="co-oicon"></i><span></span><b></b></li>'.repeat(3)}</ul><p class="co-opay"></p><div class="co-obys"></div><small class="co-oall"></small></div>`);
  const pot = el(left, 'p', 'co-box co-pot off');
  const job = el(hud, 'div', 'co-job off', `<div class="co-hp"><div class="co-rhead"><b></b><span class="co-jprog"></span><span class="co-time"></span></div><i class="co-bar"><em></em></i></div>
    <p class="co-cue" role="status" aria-live="assertive"></p>
    <ol class="co-turns off" aria-label="Thứ tự lượt"></ol>
    <div class="co-box co-far off"><span>Thùng</span><i class="co-bar" role="meter" aria-label="Quãng đường thùng về cầu"><em></em></i><span>Cầu</span></div>
    <div class="co-box co-chest off"><b class="co-m"></b><i class="co-ring" role="meter" aria-label="Tiến độ đào"></i></div>`);
  const q = <T extends Element = HTMLElement>(p: Element, s: string) => p.querySelector<T>(s)!;
  const sumEl = q(order, '.co-osum'), otimeEl = q(order, '.co-otime'), lis = [...order.querySelectorAll<HTMLElement>('li')];
  const payEl = q(order, '.co-opay'), bysEl = q(order, '.co-obys'), allEl = q(order, '.co-oall');
  const jName = q(job, '.co-hp b'), jProg = q(job, '.co-jprog'), jTime = q(job, '.co-time'), jBar = q(job, '.co-hp em'), cue = q(job, '.co-cue');
  const turns = q(job, '.co-turns'), far = q(job, '.co-far'), farBar = q(far, 'em'), chest = q(job, '.co-chest'), meters = q(chest, '.co-m'), ring = q(chest, '.co-ring');

  const last: Record<string, unknown> = {};
  const changed = (k: string, v: unknown) => { if (last[k] === v) return false; last[k] = v; return true; };
  const show = (k: string, e: Element, on: boolean) => { if (changed(k, on)) e.classList.toggle('off', !on); };
  const bar = (k: string, e: HTMLElement, v: number) => { const p = Math.round(Math.min(1, Math.max(0, v)) * 200); if (changed(k, p)) e.style.transform = `scaleX(${p / 200})`; };
  const txt = (k: string, e: Element, v: string) => { if (changed(k, v)) e.textContent = v; };

  function updateOrder(s: CoopHud, compact: boolean) {
    const o = s.order;
    show('order', order, !!o);
    if (!o) return;
    if (changed('compact', compact)) order.classList.toggle('mini', compact);
    let done = 0;
    for (let i = 0; i < lis.length; i++) {
      const l = o.lines[i], li = lis[i];
      show(`l${i}`, li, !!l);
      if (!l) continue;
      const full = l.have >= l.goal;
      if (full) done++;
      // dòng không chỉ đích danh loài thì vẽ bóng cá
      const icon = l.species ?? 'butterfly';
      if (changed(`li${i}`, `${l.kind}:${icon}`)) q(li, '.co-oicon').innerHTML = fishSvg(icon, !l.species);
      txt(`ln${i}`, q(li, 'span'), lineName(l));
      txt(`lc${i}`, q(li, 'b'), `${full ? '✓ ' : ''}${Math.min(l.have, l.goal)}/${l.goal}`);
      if (changed(`ld${i}`, full)) li.classList.toggle('done', full);
    }
    txt('osum', sumEl, `${done}/${o.lines.length}`);
    txt('otime', otimeEl, clock(o.ends - s.now));
    txt('pay', payEl, `Mỗi người ${num(o.reward)} xu`);
    let key = '', all = true;
    for (const p of s.room.players) {
      if (p.away) continue;
      const gave = o.by.includes(p.id);
      all &&= gave;
      key += `${p.id}:${p.name}:${gave};`;
    }
    if (!changed('by', key)) return;
    bysEl.textContent = '';
    for (const p of s.room.players) {
      if (p.away) continue;
      const gave = o.by.includes(p.id), dot = el(bysEl, 'i', gave ? 'on' : '');
      dot.style.setProperty('--c', colorIn(s, p.id));
      dot.title = `${p.name}${gave ? ' đã góp' : ' chưa góp'}`;
    }
    allEl.textContent = all ? `Cả nhóm đã góp: ×${num(ORDER.all, 1)}` : `Ai cũng góp: thưởng ×${num(ORDER.all, 1)}`;
  }

  function updatePot(s: CoopHud) {
    let n = 0, all = 0;
    const wait: string[] = [];
    for (const p of s.room.players) {
      if (p.away) continue;
      all++;
      if (s.pot.by.includes(p.id)) n++; else wait.push(p.name);
    }
    const on = n > 0 && all > 1;
    show('pot', pot, on);
    if (on) txt('potT', pot, `Nồi canh ${n}/${all}${wait.length ? ` · chờ ${wait.join(', ')}` : ''}`);
  }

  function updateJob(s: CoopHud) {
    const j = s.giant ? null : s.job; // mực chiếm chỗ này
    show('job', job, !!j);
    if (changed('jobOn', !!j)) hud.parentElement!.classList.toggle('job', !!j);
    if (!j) return;
    // việc mới thì cho bảng trượt vào lại
    if (changed('n', j.n)) { job.classList.remove('in'); void job.offsetWidth; job.classList.add('in'); }
    if (changed('kind', j.k)) job.dataset.k = j.k;
    const left = j.ends - s.now;
    txt('name', jName, JOBS[j.k].name);
    txt('time', jTime, clock(left));
    bar('time', jBar, left / JOBS[j.k].sec);
    txt('prog', jProg, j.k === 'rush' ? `${j.have}/${j.goal} con` : j.k === 'relay' ? `Lượt ${j.i + 1}/${j.ids.length}` : '');
    const [t, tone] = jobCue(s);
    if (changed('cue', t)) put(cue, t);
    if (changed('tone', tone)) cue.dataset.tone = tone;
    if (changed('warn', j.k === 'crate' && j.warn > 0 && !j.surge)) cue.classList.toggle('warn', j.k === 'crate' && j.warn > 0 && !j.surge);

    show('turns', turns, j.k === 'relay');
    if (j.k === 'relay' && changed('turnsK', `${j.i}|${j.ids.map((id) => `${id}${nameIn(s, id)}`).join()}`)) {
      turns.textContent = '';
      j.ids.forEach((id, i) => {
        const li = el(turns, 'li', i < j.i ? 'past' : i === j.i ? 'now' : '');
        li.textContent = nameIn(s, id);
        li.style.setProperty('--c', colorIn(s, id));
      });
    }
    show('far', far, j.k === 'crate');
    if (j.k === 'crate') bar('farV', farBar, 1 - j.far);
    show('chest', chest, j.k === 'chest');
    if (j.k === 'chest') {
      txt('m', meters, s.chest === null ? '? m' : `${num(s.chest, s.chest < 10 ? 1 : 0)} m`);
      const dig = Math.round(Math.min(1, Math.max(0, j.dig)) * 100);
      if (changed('dig', dig)) { ring.style.setProperty('--p', `${dig}%`); ring.setAttribute('aria-valuenow', String(dig)); }
      show('ringOn', ring, j.on > 0 || dig > 0);
    }
  }

  return {
    update(s: CoopHud, compact: boolean) { updateOrder(s, compact); updatePot(s); updateJob(s); },
    /** rời phòng: quên giá trị cũ */ reset() { for (const k in last) delete last[k]; bysEl.textContent = ''; turns.textContent = ''; },
  };
}
