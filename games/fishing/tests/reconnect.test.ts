// Rớt mạng rồi nối lại: phiên thật ở trình duyệt (session.ts) nói chuyện với phòng thật ở server (lane), giờ giả nên chạy tức thì.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { lane } from '@hub/core/server/lane.ts';
import type { Link } from '@hub/core/server/lane.ts';
import { fishing } from '../server/def.ts';
import { AWAY, GIVE_UP } from '../shared/coop.ts';
import { createSession } from '../src/coop/session.ts';

const FRAME = 50;
/** cut: đường truyền đứt; refuse: đứt thì trình duyệt biết ngay, không thì gói tin mất hút */
let server: ReturnType<typeof lane>, cut = false, refuse = true, doc: { hidden: boolean }, shown: (() => void)[] = [];
const socks = new Set<Sock>();
class Sock {
  static OPEN = 1; readyState = 0; link: Link | null = null;
  onopen: (() => void) | null = null; onclose: ((e: { code: number }) => void) | null = null; onmessage: ((e: { data: string }) => void) | null = null;
  constructor() {
    socks.add(this);
    setTimeout(() => {
      if (cut) { if (refuse) this.end(1006); return; }
      if (!socks.has(this)) return;
      this.readyState = 1;
      const me = this;
      this.link = server.connect({ get open() { return me.readyState === 1; }, backlog: () => 0, close: (code = 1006) => me.end(code), send: (data) => { if (!cut) setTimeout(() => { if (me.readyState === 1 && !cut) me.onmessage?.({ data }); }, 5); } });
      this.onopen?.();
    }, 20);
  }
  send(s: string) { if (!cut) setTimeout(() => this.link?.message(s), 5); }
  close() { this.end(1000); }
  end(code: number) { if (!socks.delete(this)) return; this.readyState = 3; this.onclose?.({ code }); const l = this.link; if (!cut || refuse) l?.closed(); }
}

/** Trôi `sec` giây: server chạy, tab đang hiện thì mỗi khung gọi frame. */
function run(sec: number, ...tabs: { frame(dt: number): void }[]) {
  for (let i = 0; i < (sec * 1000) / FRAME; i++) { vi.advanceTimersByTime(FRAME); server.advance(FRAME / 1000); if (!doc.hidden) for (const s of tabs) s.frame(FRAME / 1000); }
}
function tab() {
  sessionStorage.clear(); // mỗi tab một mã phiên
  const left: (string | null)[] = [], back = { n: 0 };
  const s = createSession({ profile: () => ({ name: 'An', skin: 0 }), bait: () => 'worm', joined() {}, left: (why) => left.push(why), reconnected: () => { back.n++; }, events() {}, chat() {}, room() {} });
  return Object.assign(s, { lefts: left, back });
}
function host() { const s = tab(); s.create({ isle: 'bay', day: 0, hour: 12, weather: 'clear' }); run(1, s); expect(s.on).toBe(true); return s; }
function drop(quiet = false) { cut = true; refuse = !quiet; if (!quiet) for (const s of [...socks]) s.end(1006); }

beforeEach(() => {
  vi.useFakeTimers();
  const kv = new Map<string, string>();
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => kv.get(k) ?? null, setItem: (k: string, v: string) => void kv.set(k, v), clear: () => kv.clear() });
  shown = []; doc = { hidden: false };
  vi.stubGlobal('document', Object.assign(doc, { addEventListener: (_: string, f: () => void) => shown.push(f) }));
  vi.stubGlobal('WebSocket', Sock); vi.stubGlobal('window', globalThis); vi.stubGlobal('location', { protocol: 'http:', host: 'x' }); vi.stubGlobal('addEventListener', () => {});
  server = lane(fishing); cut = false; refuse = true; socks.clear();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

// Khoảng chờ nối lại lệch ngẫu nhiên: thử hai đầu và giữa
for (const quiet of [false, true]) for (const sec of [8, 20, 45]) test.each([0, 0.5, 0.999])(`rớt ${sec} giây${quiet ? ', trình duyệt không hay' : ''}: về đúng phòng, đúng chỗ (lệch %f)`, (luck) => {
  vi.spyOn(Math, 'random').mockReturnValue(luck);
  const s = host(), { code } = s.room!, id = s.id;
  drop(quiet); run(sec, s);
  expect(s.on).toBe(true); expect(s.up).toBe(false);
  cut = false; run(20, s);
  expect(s.up).toBe(true); expect(s.room?.code).toBe(code); expect(s.id).toBe(id);
  expect(s.lefts).toEqual([]); expect(s.back.n).toBe(1);
  expect(server.rooms.get(code)!.players.get(id)!.awaySince).toBe(0);
});

test('server mất hẳn: chờ đủ GIVE_UP giây rồi báo và về chơi một mình, trước khi server hết giữ chỗ', () => {
  const s = host();
  drop(); run(GIVE_UP - 1, s);
  expect(s.on).toBe(true);
  run(2, s);
  expect(s.on).toBe(false); expect(s.lefts).toEqual(['Mất máy chủ. Bạn chơi tiếp một mình.']);
  expect(server.rooms.size).toBe(1);
});

test('máy chậm: vẫn chờ theo giờ thật chứ không theo dt đã bị chặn', () => {
  const s = host();
  drop();
  for (let i = 0; i < (GIVE_UP + 1) * 4; i++) { vi.advanceTimersByTime(250); s.frame(0.05); }
  expect(s.on).toBe(false);
});

test('tab ẩn lâu lúc rớt mạng: khoảng ẩn không tính, hiện lại thì vào lại phòng còn bạn', () => {
  const s = host(), { code } = s.room!;
  // bạn cùng phòng đường truyền vẫn tốt, giữ phòng còn mở
  const mate = server.connect({ open: true, backlog: () => 0, close() {}, send() {} }), say = (m: object) => mate.message(JSON.stringify(m));
  say({ t: 'hello', name: 'Bình', skin: 1 }); say({ t: 'join', code }); setInterval(() => say({ t: 'ping', c: 0 }), 1000);
  drop(); doc.hidden = true;
  run(AWAY + 30); expect(server.rooms.get(code)!.players.size).toBe(1);
  cut = false; doc.hidden = false; for (const f of shown) f();
  run(3, s);
  expect(s.on).toBe(true); expect(s.up).toBe(true); expect(s.room?.code).toBe(code); expect(s.lefts).toEqual([]);
});

test('rời phòng lúc đang đứt: đi được ngay, server trả chỗ khi hết hạn', () => {
  const s = host();
  drop(); run(3, s); s.leave();
  expect(s.on).toBe(false); expect(s.lefts).toEqual([null]);
  run(AWAY - 5, s); expect(server.rooms.size).toBe(1);
  run(4, s); expect(server.rooms.size).toBe(0);
});

test('rời phòng lúc đang đứt rồi vào phòng khác: tới đúng phòng mới, chỗ cũ trả lại', () => {
  const s = host(), old = s.room!.code, b = tab();
  b.create({ isle: 'frost', day: 0, hour: 12, weather: 'clear' }); run(1, s, b);
  const other = b.room!.code;
  drop(); run(2, s, b); s.leave(); cut = false; run(1, b);
  s.join(other); run(1, s, b);
  expect(s.room?.code).toBe(other); expect(s.shared?.isle).toBe('frost');
  expect(server.rooms.has(old)).toBe(false);
});
