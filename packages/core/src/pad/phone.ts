// Phía điện thoại: vào phòng là chạy đường dự phòng ngay, đường thẳng mở xong thì chuyển sang. Hai đường dùng chung seq và bộ đếm.
import { Net } from '../net/client.ts';
import type { CommonClientMsg, CommonServerMsg } from '../net/protocol.ts';
import type { PadRoomInfo } from '../server/pads.ts';
import { Peer, hasRtc } from './peer.ts';
import type { PadData } from './peer.ts';
import { parseUi } from './ui.ts';
import type { PadUi } from './ui.ts';
import { BUTTONS, Pace, decode, encode, fromText, toText } from './wire.ts';

export type PadPhase = 'joining' | 'direct' | 'relay' | 'lost' | 'missing' | 'full' | 'closed';
export interface PadLink { readonly phase: PadPhase; onPhase: (p: PadPhase) => void; onMsg: (m: { t: string }) => void; /** màn hình đổi mô tả tay cầm */ onUi: (ui: PadUi) => void; move(x: number, y: number): void; aim(x: number, y: number): void; press(i: number): void; release(i: number): void; /** nhả hết, cần về giữa */ rest(): void; send(m: { t: string }): void; /** tổng số cú nhấn từ lúc vào */ readonly pressed: number; close(): void }

/** ms giãn cách thử lại đường thẳng; cửa sổ số liệu khứ hồi */
const RETRY = [1000, 2000, 5000, 10_000], WINDOW = 10_000;

type ClientMsg = CommonClientMsg | { t: 'sig'; to: number; d: PadData };
type ServerMsg = CommonServerMsg<PadRoomInfo> | { t: 'sig'; from: number; d: PadData };

export function joinPads(code: string, who: { name: string; skin: number }): PadLink {
  const room = code.toUpperCase();
  const net = new Net<ClientMsg, ServerMsg>('pad');
  const pace = new Pace();
  const hi = 1 + Math.floor(Math.random() * 1e9);
  const state = { x: 0, y: 0, ax: 0, ay: 0, held: 0, presses: new Uint8Array(BUTTONS) };
  let seq = 0, pressed = 0, phase: PadPhase = 'joining', end: PadPhase | null = null;
  let screen = 0, inRoom = false, joined = false, away = false, yo: number | null = null;
  let peer: Peer | null = null, session = Math.floor(Math.random() * 1e9), tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined, retry: ReturnType<typeof setTimeout> | undefined;
  let rtts: { at: number; ms: number }[] = [];
  let order = 0;

  const update = () => {
    const next: PadPhase = end ?? (peer?.open ? 'direct' : inRoom && !away ? 'relay' : joined ? 'lost' : 'joining');
    pace.relay = next !== 'direct';
    if (next === phase) return;
    phase = next;
    link.onPhase(next);
  };
  const relay = (d: PadData) => { if (inRoom && !away) net.send({ t: 'sig', to: screen, d }); };
  const send = (d: PadData) => { if (!peer?.send(d)) relay(d); };

  const pump = () => {
    clearTimeout(timer);
    if (end) return;
    const now = performance.now();
    if (pace.wait(now) <= 0) {
      seq = (seq + 1) & 0xffff;
      const b = encode({ kind: 1, echo: pace.echo(seq, now), seq, time: now >>> 0, ...state });
      if (!peer?.sendInput(b)) relay({ k: toText(b) });
      pace.sent(now);
    }
    timer = setTimeout(pump, Math.max(1, pace.wait(performance.now())));
  };
  const changed = (button = false) => { pace.change(button); pump(); };

  const data = (d: PadData) => {
    if (d.m && typeof d.m.t === 'string') link.onMsg(d.m);
    if (typeof d.u !== 'number' || d.u <= order) return;
    const ui = parseUi(d.ui);
    if (ui) { order = d.u; link.onUi(ui); }
  };
  const echoed = (raw: unknown) => {
    const p = decode(raw);
    if (p?.kind === 2) rtts.push({ at: performance.now(), ms: (performance.now() - p.time) >>> 0 });
  };
  const drop = () => { clearTimeout(retry); retry = undefined; peer?.close(); peer = null; };
  const dial = () => {
    drop();
    if (end || !hasRtc() || !inRoom || away) return update();
    const p: Peer = new Peer(++session, true, {
      signal: relay,
      input: echoed,
      data,
      open: () => { tries = 0; update(); changed(true); },
      down: () => {
        if (peer !== p) return;
        peer = null; update(); changed(true);
        retry = setTimeout(dial, RETRY[Math.min(tries++, RETRY.length - 1)]);
      },
    });
    peer = p;
    update();
  };
  /** Chào màn hình rồi gửi trạng thái làm mốc. */
  const greet = () => { relay({ hi }); changed(true); };

  const finish = (p: PadPhase) => {
    if (end) return;
    end = p;
    clearTimeout(timer); clearInterval(report); drop(); net.close();
    document.removeEventListener('visibilitychange', hidden);
    update();
  };

  net.onState = (up) => {
    if (!up) { inRoom = false; return update(); }
    net.send({ t: 'hello', name: who.name, skin: who.skin, token: net.token });
    net.send({ t: 'join', code: room });
  };
  net.onTaken = () => finish('closed');
  net.onMsg = (m) => {
    if (m.t === 'room') {
      if (!m.room) return finish('closed'); // màn hình đã đi hẳn
      const was = { inRoom, away };
      screen = m.room.screen; inRoom = joined = true;
      away = m.room.players.find((q) => q.id === screen)?.away ?? true;
      update();
      if (away) return;
      if (!was.inRoom || was.away) { greet(); if (!peer?.open) dial(); }
    } else if (m.t === 'sig' && m.from === screen) {
      const d = m.d;
      if (!d || typeof d !== 'object') return;
      if (typeof d.yo === 'number' && d.yo !== yo) {
        const reloaded = yo !== null;
        yo = d.yo; greet();
        if (reloaded) dial();
      }
      if (typeof d.k === 'string') echoed(fromText(d.k));
      void peer?.signal(d);
      data(d);
    } else if (m.t === 'error') finish(m.msg === 'Phòng đã đầy' ? 'full' : 'missing');
  };

  const report = setInterval(() => {
    const now = performance.now();
    rtts = rtts.filter((s) => now - s.at <= WINDOW);
    if (!rtts.length) return;
    const ms = rtts.map((s) => s.ms).sort((a, b) => a - b), at = (q: number) => ms[Math.ceil(q * ms.length) - 1];
    send({ rtt: { p50: at(0.5), p95: at(0.95), max: at(1), n: ms.length } });
  }, 1000);

  const link = {
    get phase() { return phase; },
    get pressed() { return pressed; },
    onPhase: (_p: PadPhase) => {},
    onMsg: (_m: { t: string }) => {},
    onUi: (_ui: PadUi) => {},
    move(x: number, y: number) { if (x === state.x && y === state.y) return; state.x = x; state.y = y; changed(); },
    aim(x: number, y: number) { if (x === state.ax && y === state.ay) return; state.ax = x; state.ay = y; changed(); },
    press(i: number) {
      if (!(i >= 0 && i < BUTTONS) || state.held & (1 << i)) return;
      state.held |= 1 << i; state.presses[i]++; pressed++; changed(true);
    },
    release(i: number) { if (!(state.held & (1 << i))) return; state.held &= ~(1 << i); changed(true); },
    rest() { state.x = state.y = state.held = 0; changed(true); },
    send(m: { t: string }) { send({ m }); },
    close() {
      if (end) return;
      link.rest(); net.send({ t: 'leave' }); finish('closed');
    },
  };
  const hidden = () => { if (document.hidden) link.rest(); };
  document.addEventListener('visibilitychange', hidden);
  net.open(room);
  return link;
}
