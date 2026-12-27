// Phía màn hình: giữ phòng tay cầm, nhận gói từ đường thẳng hoặc đường dự phòng.
import { Net } from '../net/client.ts';
import type { CommonClientMsg, CommonServerMsg } from '../net/protocol.ts';
import type { PadRoomInfo } from '../server/pads.ts';
import { Peer, hasRtc } from './peer.ts';
import type { PadData } from './peer.ts';
import { UiGate } from './ui.ts';
import type { PadUi } from './ui.ts';
import { PadView, decode, encode, fromText, toText } from './wire.ts';

export interface PadStats { got: number; lost: number; /** ms khứ hồi do điện thoại báo về */ rtt: { p50: number; p95: number; max: number; n: number } | null }
export interface Pad { readonly id: number; readonly name: string; readonly skin: number; /** null = đang mất kết nối */ readonly route: 'direct' | 'relay' | null; readonly view: PadView; send(m: { t: string }): void; /** tay cầm hiện gì; gọi mỗi khung cũng được, chỉ gửi khi đổi */ show(ui: PadUi): void; /** số liệu 10 giây gần nhất */ stats(): PadStats }
export interface PadHost { readonly code: string | null; /** địa chỉ cho QR, null khi chưa có mã */ readonly url: string | null; readonly pads: ReadonlyMap<number, Pad>; onChange: () => void; onMsg: (p: Pad, m: { t: string }) => void; close(): void }

export function padUrl(code: string, lan: string[], loc: { protocol: string; hostname: string; host: string; port: string }): string {
  let host = loc.host;
  // Điện thoại không vào được localhost: lấy IP LAN nhưng giữ cổng của trang
  if ((loc.hostname === 'localhost' || loc.hostname === '127.0.0.1') && lan[0]) host = new URL(lan[0]).hostname + (loc.port ? `:${loc.port}` : '');
  return `${loc.protocol}//${host}/pad/?room=${code}`;
}

/** ms không có gói thì nhả hết; cửa sổ số liệu */
const QUIET = { direct: 500, relay: 3000 }, WINDOW = 10_000;
const KEY = 'pad.room';

type ClientMsg = CommonClientMsg | { t: 'sig'; to: number; d: PadData };
type ServerMsg = CommonServerMsg<PadRoomInfo> | { t: 'sig'; from: number; d: PadData };

/** số thứ tự mô tả: tăng dần, qua cả lần tải lại màn hình */
let order = Date.now();

class ScreenPad implements Pad {
  readonly gate = new UiGate();
  readonly view = new PadView();
  readonly id: number; name = ''; skin = 0; away = false;
  peer: Peer | null = null;
  hi: number | null = null;
  private relay: (d: PadData) => void;
  private heard = 0; private via: 'direct' | 'relay' = 'relay';
  private seq = -1; private log: { at: number; gap: number }[] = [];
  private rtt: PadStats['rtt'] = null; private rttAt = 0;

  constructor(id: number, relay: (d: PadData) => void) { this.id = id; this.relay = relay; }
  get route(): Pad['route'] { return this.peer?.open ? 'direct' : this.away ? null : 'relay'; }
  send(m: { t: string }): void { this.deliver({ m }); }
  show(ui: PadUi): void { this.gate.set(ui, performance.now()); this.flush(); }
  flush(): void {
    const route = this.route, ui = route && this.gate.take(performance.now(), route === 'direct');
    if (ui) this.deliver({ ui, u: ++order });
  }
  private deliver(d: PadData): void { if (!this.peer?.send(d)) this.relay(d); }
  stats(): PadStats {
    const now = performance.now();
    this.trim(now);
    return { got: this.log.length, lost: Math.max(0, this.log.reduce((s, e) => s + e.gap, 0)), rtt: now - this.rttAt < WINDOW ? this.rtt : null };
  }
  report(rtt: NonNullable<PadStats['rtt']>): void { this.rtt = rtt; this.rttAt = performance.now(); }
  reset(hi: number): void {
    this.hi = hi; this.view.reset(); this.seq = -1; this.log = []; this.rtt = null;
    this.peer?.close(); this.peer = null;
    this.gate.resend();
  }
  packet(data: unknown, via: 'direct' | 'relay'): void {
    const p = decode(data);
    if (!p || p.kind !== 1) return;
    const now = performance.now(), d = (p.seq - this.seq) & 0xffff;
    this.log.push({ at: now, gap: this.seq < 0 || d === 0 ? 0 : d < 0x8000 ? d - 1 : -1 }); // tới muộn thì trừ lại phần đã tính là mất
    if (this.seq < 0 || d < 0x8000) this.seq = p.seq;
    this.trim(now);
    this.heard = now; this.via = via;
    this.view.feed(p);
    if (!p.echo) return;
    const back = encode({ ...p, kind: 2 });
    if (via === 'relay') this.relay({ k: toText(back) }); else this.peer?.sendInput(back);
  }
  expire(now: number): void { if (this.heard && now - this.heard > QUIET[this.via]) { this.heard = 0; this.view.clear(); } }
  private trim(now: number): void { while (this.log.length && now - this.log[0].at > WINDOW) this.log.shift(); }
}

export function openPads(): PadHost {
  const net = new Net<ClientMsg, ServerMsg>('pad');
  const pads = new Map<number, ScreenPad>();
  /** mã lần tải trang này: đổi thì điện thoại nối lại đường thẳng */
  const sid = 1 + Math.floor(Math.random() * 1e9);
  const stored = (): string | null => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
  const store = (c: string | null) => { try { if (c) sessionStorage.setItem(KEY, c); else sessionStorage.removeItem(KEY); } catch { /* chặn storage */ } };
  let target = stored(), code: string | null = null, lan: string[] = [], me = 0, greet = false;

  const host = {
    get code() { return code; },
    get url() { return code ? padUrl(code, lan, location) : null; },
    pads,
    onChange: () => {},
    onMsg: (_p: Pad, _m: { t: string }) => {},
    close() {
      clearInterval(timer); clearInterval(flush);
      net.send({ t: 'leave' }); net.close(); store(null);
      for (const p of pads.values()) p.peer?.close();
      pads.clear(); code = null;
    },
  };
  const sig = (to: number, d: PadData) => net.send({ t: 'sig', to, d });
  const fresh = () => {
    store(null); target = code = null;
    for (const p of pads.values()) p.peer?.close();
    pads.clear(); host.onChange();
    net.open(null);
  };

  const data = (p: ScreenPad, d: PadData) => {
    if (d.m && typeof d.m.t === 'string') host.onMsg(p, d.m);
    if (d.rtt) p.report(d.rtt);
  };
  const signal = (p: ScreenPad, d: PadData) => {
    if (typeof d.hi === 'number') {
      if (d.hi !== p.hi) { p.reset(d.hi); sig(p.id, { yo: sid }); host.onChange(); }
      else p.gate.resend(); // điện thoại vừa nối lại: có thể đã lỡ bản mới
    }
    if (typeof d.k === 'string') p.packet(fromText(d.k), 'relay');
    if (typeof d.n === 'number' && hasRtc()) {
      if (d.sdp?.type === 'offer' && p.peer?.n !== d.n) {
        p.peer?.close();
        const peer: Peer = new Peer(d.n, false, {
          signal: (x) => sig(p.id, x),
          input: (b) => p.packet(b, 'direct'),
          data: (x) => data(p, x),
          open: () => { p.gate.resend(); host.onChange(); },
          down: () => { if (p.peer === peer) { p.peer = null; p.gate.resend(); host.onChange(); } },
        });
        p.peer = peer;
      }
      void p.peer?.signal(d);
    }
    data(p, d);
  };

  const room = (r: PadRoomInfo) => {
    // vào nhầm phòng không còn là của mình
    if (r.screen !== me) { net.send({ t: 'leave' }); return fresh(); }
    code = target = r.code; store(r.code); net.follow(r.code);
    const here = new Set<number>();
    for (const q of r.players) {
      if (q.id === me) continue;
      here.add(q.id);
      let p = pads.get(q.id);
      if (!p) { const id = q.id; pads.set(id, (p = new ScreenPad(id, (d) => sig(id, d)))); }
      if (p.away && !q.away) p.gate.resend();
      p.name = q.name; p.skin = q.skin; p.away = q.away;
      if (greet) sig(q.id, { yo: sid });
    }
    greet = false;
    for (const [id, p] of pads) if (!here.has(id)) { p.peer?.close(); pads.delete(id); }
    host.onChange();
  };

  net.onState = (up) => {
    if (!up) return;
    net.send({ t: 'hello', name: 'Màn hình', skin: 0, token: net.token });
    net.send(target ? { t: 'join', code: target } : { t: 'create' });
  };
  net.onMsg = (m) => {
    if (m.t === 'welcome') { me = m.id; lan = m.lan; greet = true; }
    else if (m.t === 'room') { if (m.room) room(m.room); }
    else if (m.t === 'sig') { const p = pads.get(m.from); if (p && m.d && typeof m.d === 'object') signal(p, m.d); }
    else if (m.t === 'error' && target) fresh(); // phòng cũ không còn
  };
  const timer = setInterval(() => {
    const now = performance.now();
    for (const p of pads.values()) p.expire(now);
  }, 100);
  const flush = setInterval(() => { for (const p of pads.values()) p.flush(); }, 30);
  net.open(target);
  return host;
}
