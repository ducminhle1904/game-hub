// Phiên chơi chung ở trình duyệt: nối máy chủ, giữ phòng và người chơi khác, đồng hồ bám server và đàn cá chạy bằng snapshot.
import { Net } from '@hub/core/net/client.ts';
import { Remotes } from '@hub/core/net/predict.ts';
import { GIVE_UP, INTERP } from '../../shared/coop.ts';
import type { ClientMsg, CoopEvent, FishState, PState, RoomInfo, RoomListing, ServerMsg, Shared } from '../../shared/coop.ts';
import { createFollower } from '../sim/clock.ts';
import { LEGEND_IDS } from '../sim/legends.ts';
import { SPECIES } from '../sim/data.ts';
import type { BaitId, School, SchoolEvent } from '../contracts.ts';
import type { Mate } from './contracts.ts';

/** giây chờ trả lời khi xin vào phòng */
const JOIN_WAIT = 8;

export interface SessionHooks {
  profile(): { name: string; skin: number };
  /** mồi đang dùng, gửi kèm cú quăng */ bait(): BaitId;
  /** vừa vào phòng (hoặc nối lại): đã có snapshot đầu tiên. mine = tư thế server còn giữ, chỉ có khi tải lại trang */ joined(mine: PState | null): void;
  /** rời phòng hoặc mất máy chủ; lý do để báo người chơi */ left(why: string | null): void;
  /** rớt mạng rồi nối lại: server đã bỏ trận đang dở */ reconnected(): void;
  events(e: CoopEvent): void;
  chat(id: number, name: string, text: string): void;
  room(): void;
}

export interface Session {
  /** đang ở trong phòng và đã có snapshot */ readonly on: boolean;
  readonly up: boolean; readonly ping: number; readonly now: number;
  readonly id: number; readonly room: RoomInfo | null; readonly shared: Shared | null; readonly lan: string[];
  readonly list: RoomListing[]; readonly error: string | null; readonly busy: boolean;
  readonly mates: readonly Mate[];
  readonly clock: ReturnType<typeof createFollower>;
  readonly school: School & { /** con cá máy mình đang tính, không nội suy đè */ own: number; how: { res: 'landed' | 'snapped' | 'escaped'; net: number } };
  /** lần hỏi danh sách phòng gần nhất có được trả lời không */ readonly online: boolean;
  refresh(): void; /** đóng sảnh khi chưa vào được phòng nào */ cancel(): void; create(settings: object): void; join(code: string): void; leave(): void;
  setProfile(name: string, skin: number): void;
  send(m: ClientMsg): void;
  /** gọi mỗi khung: nội suy người và cá */ frame(dt: number): void;
}

export function createSession(h: SessionHooks): Session {
  const net = new Net<ClientMsg, ServerMsg>('fishing');
  let online = true, asking = false, sent = '', sentAt = 0;
  let up = false, id = 0, room: RoomInfo | null = null, shared: Shared | null = null, on = false, lan: string[] = [];
  let list: RoomListing[] = [], error: string | null = null, want = '', creating: object | null = null, busy = false, busyT = 0, downT = 0, frameAt = 0, leaving = false, resumed = false, lost = false;
  const remotes = new Remotes<PState>({ interp: INTERP, snap: 6, hold: INTERP });
  const mates: Mate[] = [], cache = new Map<number, Mate>();
  const clock = createFollower({ hour: 17, weather: 'clear' });

  // ─── đàn cá ───
  const agents: FishState[] = [], byId = new Map<number, FishState>();
  const frames: { t: number; f: Map<number, FishState> }[] = [];
  let mine: SchoolEvent[] = [], omen: { id: (typeof LEGEND_IDS)[number]; x: number; z: number; k: number } | null = null;
  const school: Session['school'] = {
    agents, own: 0, how: { res: 'landed', net: 0 },
    get omen() { return omen; },
    update() { const out = mine; mine = []; return out; },
    twitch() { send({ t: 'twitch' }); return []; },
    strike() { send({ t: 'strike' }); return null; },
    splash(x, z) { send({ t: 'cast', x, z, bait: h.bait() }); },
    release(fish) { send({ t: 'end', fish, ...school.how }); school.own = 0; },
    setChum() {},
  };
  function clearFish() { agents.length = 0; byId.clear(); frames.length = 0; mine = []; school.own = 0; omen = null; }
  function pushFish(t: number, list: FishState[]) {
    frames.push({ t, f: new Map(list.map((f) => [f.id, f])) });
    if (frames.length > 6) frames.shift();
    const last = frames[frames.length - 1].f;
    for (let i = agents.length - 1; i >= 0; i--) if (!last.has(agents[i].id) && agents[i].id !== school.own) { byId.delete(agents[i].id); agents.splice(i, 1); }
    for (const f of list) if (!byId.has(f.id)) { const a = { ...f }; byId.set(f.id, a); agents.push(a); }
  }
  function moveFish(at: number) {
    if (!frames.length) return;
    let i = frames.length - 1;
    while (i > 0 && frames[i].t > at) i--;
    const A = frames[i], B = frames[i + 1], k = B ? Math.min(1, Math.max(0, (at - A.t) / (B.t - A.t))) : 0;
    const last = frames[frames.length - 1].f;
    for (const a of agents) {
      const now = last.get(a.id);
      if (!now || a.id === school.own) continue;
      const p = A.f.get(a.id) ?? now, n = B?.f.get(a.id) ?? p;
      a.state = now.state; a.by = now.by; a.speed = now.speed;
      a.x = p.x + (n.x - p.x) * k; a.y = p.y + (n.y - p.y) * k; a.z = p.z + (n.z - p.z) * k;
      a.heading = p.heading + Math.atan2(Math.sin(n.heading - p.heading), Math.cos(n.heading - p.heading)) * k;
      // Cá mắc câu của người khác: vẽ như cá đang bơi ở đúng chỗ máy họ tính (fishview chỉ có một model 'hooked' cho trận của mình)
      if (a.state === 'hooked' && a.by !== id) {
        const f = cache.get(a.by)?.f;
        a.state = 'wander'; a.speed = 3;
        if (f && f.fish === a.id) { a.x = f.x; a.y = f.y; a.z = f.z; a.heading = f.h; }
      }
    }
  }

  // ─── tin nhắn ───
  function send(m: ClientMsg) {
    // Đứng yên thì tư thế không đổi: chỉ nhắc lại mỗi giây, đỡ tốn lượt gọi
    if (m.t === 'me') {
      // làm tròn như server làm: số lẻ li ti (nhún theo sóng) không tính là đổi
      const raw = JSON.stringify(m, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)), t = performance.now();
      if (raw === sent && t - sentAt < 950) return;
      sent = raw; sentAt = t;
    }
    net.send(m);
  }
  function ask() {
    if (!up) return;
    if (creating) send({ t: 'create', settings: creating });
    else if (want) send({ t: 'join', code: want });
  }
  function reset() { net.close(); up = false; sent = ''; leaving = false; room = null; shared = null; on = false; want = ''; creating = null; busy = false; lost = false; remotes.clear(); mates.length = 0; cache.clear(); clearFish(); }
  function drop(why: string | null) {
    const was = !!room;
    reset();
    if (was) h.left(why);
  }
  function onMsg(m: ServerMsg) {
    switch (m.t) {
      case 'welcome':
        id = m.id; lan = m.lan; resumed = m.resumed;
        // Bỏ phòng lúc mất mạng rồi tạo phòng khác: server còn giữ chỗ cũ thì trả lại
        if (m.resumed && creating) { leaving = true; send({ t: 'leave' }); ask(); } else { if (!m.resumed && room) want = room.code; ask(); }
        break;
      case 'room':
        if (!m.room) { if (leaving) leaving = false; else if (room && !busy) drop('Bạn đã rời phòng.'); break; }
        if (leaving) break;
        // Bỏ phòng lúc mất mạng rồi vào phòng khác: server trả lại chỗ cũ trước, chờ phòng vừa xin
        if (want && m.room.code !== want) { resumed = false; break; }
        net.follow(m.room.code);
        room = m.room; want = ''; creating = null; error = null;
        h.room();
        break;
      case 's': {
        if (!room) break;
        // Đổi đảo: đàn cá là đàn mới
        if (shared && shared.isle !== m.w.isle) clearFish();
        shared = m.w;
        remotes.push(m.now, m.p);
        clock.follow(m.w.hour, m.w.weather, m.w.day);
        if (m.f) pushFish(m.now, m.f);
        omen = m.w.legend;
        if (!on) {
          on = true; busy = false; lost = false;
          h.joined(resumed ? (m.p.find((p) => p.id === id) ?? null) : null);
          resumed = false;
        }
        break;
      }
      case 'ev':
        for (const e of m.l) {
          if ((e.e === 'interest' || e.e === 'nibble' || e.e === 'bite' || e.e === 'missed' || e.e === 'spook') && e.by === id) {
            const a = byId.get(e.fish.id);
            if (a) mine.push({ type: e.e, fish: a, by: id });
            else if (SPECIES[e.fish.species]) mine.push({ type: e.e, fish: e.fish, by: id });
          }
          if (e.e === 'hooked' && e.by === id) {
            let a = byId.get(e.fish.id);
            if (!a) { a = { ...e.fish }; byId.set(a.id, a); agents.push(a); }
            Object.assign(a, e.fish); school.own = a.id;
            h.events({ ...e, fish: a });
          } else h.events(e);
        }
        break;
      case 'chat': h.chat(m.id, m.name, m.text); break;
      case 'pong': break;
      case 'error':
        busy = false; creating = null;
        if (room && want) { drop(`Phòng đã đóng: ${m.msg}`); break; }
        if (!room) reset();
        want = ''; error = m.msg;
        h.left(null);
        break;
    }
  }

  net.onState = (v) => {
    up = v;
    if (!v) { if (room) lost = true; return; }
    const p = h.profile();
    sent = '';
    send({ t: 'hello', name: p.name || 'Người câu', skin: p.skin, token: net.token });
  };
  net.onMsg = (m) => {
    onMsg(m);
    // Nối lại đúng phòng cũ: trận đang dở server đã bỏ
    if (lost && m.t === 's' && on) { lost = false; downT = 0; h.reconnected(); }
  };
  net.onTaken = () => drop('Phòng đã mở ở tab khác.');

  const s: Session = {
    get on() { return on; }, get up() { return up; }, get ping() { return net.ping; }, get now() { return net.time; },
    get id() { return id; }, get room() { return room; }, get shared() { return shared; }, get lan() { return lan; },
    get list() { return list; }, get error() { return error; }, get busy() { return busy; },
    mates, clock, school,
    get online() { return online; },
    async refresh() {
      if (asking) return;
      asking = true;
      try {
        const res = await fetch('/api/rooms', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
        const data = (await res.json()) as { rooms: { game: string; code: string; host: string; players: number; info: { isle: RoomListing['isle'] } }[] };
        list = data.rooms.filter((r) => r.game === 'fishing').map((r) => ({ code: r.code, host: r.host, players: r.players, isle: r.info.isle }));
        online = true;
      } catch { online = false; list = []; }
      asking = false;
    },
    create(settings) { reset(); error = null; busy = true; busyT = 0; creating = settings; net.open(null); },
    join(code) { reset(); error = null; busy = true; busyT = 0; want = code; net.open(code); },
    cancel() { if (!room) { reset(); error = null; } },
    leave() { send({ t: 'leave' }); drop(null); },
    setProfile(name, skin) { send({ t: 'profile', name: name || 'Người câu', skin }); },
    send,
    frame(dt) {
      // Vào phòng (link, F5) lúc server tắt thì cứ chờ; tạo phòng thì báo để người chơi bấm lại
      if (busy && (busyT += dt) > JOIN_WAIT && (up || creating)) { reset(); error = 'Máy chủ không trả lời, thử lại nhé.'; }
      if (!room) return;
      // Giờ thật, vì dt bị chặn trên khi máy chậm. Tab ẩn thì không có khung hình: khoảng đó không tính, để lúc hiện lại còn kịp nối
      const t = performance.now() / 1000;
      downT = up ? 0 : downT + Math.min(1, t - frameAt);
      frameAt = t;
      if (downT > GIVE_UP) { downT = 0; drop('Mất máy chủ. Bạn chơi tiếp một mình.'); return; }
      const view = net.view;
      mates.length = 0;
      for (let i = 0; i < room.players.length; i++) {
        const p = room.players[i];
        if (p.id === id) continue;
        const at = remotes.at(p.id, view), latest = remotes.latest.get(p.id);
        if (!at || !latest) continue;
        let m = cache.get(p.id);
        if (!m) cache.set(p.id, (m = {} as Mate));
        // vị trí nội suy, việc đang làm lấy bản mới nhất
        Object.assign(m, latest);
        m.x = at.x; m.y = at.y; m.z = at.z; m.yaw = at.yaw; m.name = p.name; m.skin = p.skin; m.away = p.away; m.order = i;
        mates.push(m);
      }
      moveFish(view - INTERP);
    },
  };
  return s;
}
