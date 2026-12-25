// Client giả: mở server riêng, tạo phòng có bot, chơi 1 vòng ngắn, in thống kê.
// Chạy: npx tsx tools/simclient.ts [--port 5293] [--map apartment] [--fill 12] [--hunt 20] [--level 1]
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { buildMap } from '../shared/maps/index.ts';
import { World, hitSolid, newMove, step } from '../shared/world.ts';
import { bodyOf, sizeOf } from '../shared/catalog.ts';
import { BTN, F } from '../shared/types.ts';
import type { ClientMsg, Decoy, Input, MoveState, ServerMsg, SnapPlayer } from '../shared/types.ts';

const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const port = +arg('port', '5293'), map = arg('map', 'apartment'), fill = +arg('fill', '12'), huntTime = +arg('hunt', '20'), level = +arg('level', '1');

const server = spawn(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('../../../apps/server/index.ts', import.meta.url))], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
let serverErr = '';
server.stderr.on('data', (d) => (serverErr += d));
process.on('exit', () => server.kill());
await new Promise<void>((ok, fail) => { server.stdout.once('data', () => ok()); server.once('exit', () => fail(new Error(serverErr))); });
/** Giây CPU server đã dùng. */
const cpuSec = () => execFileSync('ps', ['-o', 'cputime=', '-p', String(server.pid)]).toString().trim().split(':').reduce((s, v) => s * 60 + +v, 0);

const stats = { snaps: 0, bytes: 0, errors: [] as string[], events: {} as Record<string, number>, err: [] as number[] };
const clients: WebSocket[] = [];
let cpu0 = 0, t0 = 0;

function client(name: string, first: boolean, code: string | null, onCode: (c: string) => void): Promise<void> {
  return new Promise((done) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/prop-hunt`);
    clients.push(ws);
    const send = (m: ClientMsg) => ws.send(JSON.stringify(m));
    let id = 0, world: World | null = null, q = 0, phase = 'lobby', started = false, seen = false;
    let me: MoveState = newMove({ x: 0, y: 0, z: 0 });
    let snap: SnapPlayer[] = [], decoys: Decoy[] = [], team = 'spec';
    let pending: Input[] = [];
    const predicted = new Map<number, MoveState>();
    let heading = Math.random() * 6.28;
    const opts = (self: SnapPlayer) => {
      const extra = team === 'hunter' ? [
        ...snap.filter((p) => p.id !== id && p.d && !(p.f & F.DEAD)).map((p) => hitSolid(p.x, p.y, p.z, p.yaw, sizeOf(p.d!), p.id)),
        ...decoys.map((d) => hitSolid(d.x, d.y, d.z, d.yaw, sizeOf(d.m), d.id)),
      ] : undefined;
      return { body: bodyOf(self.d), hunter: team === 'hunter', extra, frozen: team === 'hunter' && phase === 'hide' };
    };
    let timer: NodeJS.Timeout | null = null, clock = 0;
    const drive = () => {
      const self = snap.find((p) => p.id === id);
      const now = performance.now();
      const n = Math.min(6, Math.floor((now - clock) / (1000 / 60)));
      clock += n * (1000 / 60);
      if (!world || !self || self.f & F.DEAD || !n) return;
      const batch: Input[] = [];
      for (let i = 0; i < n; i++) {
        if (Math.random() < 0.02) heading += (Math.random() - 0.5) * 3;
        const inp = { q: ++q, b: (Math.random() < 0.3 ? BTN.SPRINT : 0) | (Math.random() < 0.01 ? BTN.JUMP : 0) | (Math.random() < 0.003 ? BTN.DASH : 0), mx: Math.sin(heading), mz: Math.cos(heading), yaw: heading };
        batch.push(inp); pending.push(inp);
        step(world, me, inp, opts(self));
        predicted.set(inp.q, { ...me });
      }
      send({ t: 'in', i: batch });
      if (Math.random() < 0.05) {
        const aim = { x: me.x + Math.sin(heading) * 6, y: me.y + 0.6, z: me.z + Math.cos(heading) * 6 };
        if (team === 'hunter') send({ t: 'act', a: Math.random() < 0.8 ? { k: 'fire', w: 0, aim, at: 0 } : { k: 'ability', a: 'scan', aim } });
        else send({ t: 'act', a: { k: 'ability', a: Math.random() < 0.5 ? 'random' : 'decoy', aim } });
      }
    };
    ws.on('open', () => { send({ t: 'hello', name, skin: 0 }); });
    ws.on('error', (e) => stats.errors.push(e.message));
    ws.on('message', (data) => {
      const raw = String(data), m = JSON.parse(raw) as ServerMsg;
      if (m.t === 'welcome') {
        id = m.id;
        send(code ? { t: 'join', code } : { t: 'create', settings: { map, fill, hideTime: 5, huntTime, rounds: 1, whistle: 6, botLevel: level as 0 | 1 | 2 } });
      } else if (m.t === 'room' && m.room) {
        phase = m.room.phase;
        team = m.room.players.find((p) => p.id === id)?.team ?? 'spec';
        if (first && !started && phase === 'lobby') { started = true; onCode(m.room.code); }
        if (phase !== 'lobby') seen = true;
        else if (seen) { if (timer) clearInterval(timer); done(); }
      } else if (m.t === 'round') {
        world = new World(buildMap(m.map, m.seed)); decoys = m.decoys;
        for (const i of m.broken) world.setOn('p', i, false);
        for (const [i, st] of m.used) world.setInteract(i, st);
        if (first) { cpu0 = cpuSec(); t0 = performance.now(); }
        clock = performance.now();
        timer ??= setInterval(drive, 33);
      } else if (m.t === 's') {
        if (first) { stats.snaps++; stats.bytes += raw.length; }
        snap = m.p;
        if (!m.me || !world) return;
        const want = predicted.get(m.ack);
        if (want) { stats.err.push(Math.hypot(want.x - m.me.m.x, want.y - m.me.m.y, want.z - m.me.m.z)); for (const k of predicted.keys()) if (k <= m.ack) predicted.delete(k); }
        // Đồng bộ lại rồi chạy lại các input chưa được xác nhận
        me = { ...m.me.m };
        pending = pending.filter((i) => i.q > m.ack);
        const self = snap.find((p) => p.id === id);
        if (self) for (const i of pending) { step(world, me, i, opts(self)); predicted.set(i.q, { ...me }); }
      } else if (m.t === 'ev') {
        for (const e of m.l) {
          if (first) stats.events[e.e] = (stats.events[e.e] ?? 0) + 1;
          if (e.e === 'decoy') decoys = [...decoys.filter((d) => d.id !== e.decoy.id), e.decoy];
          else if (e.e === 'decoyGone') decoys = decoys.filter((d) => d.id !== e.id);
          else if (e.e === 'break') world?.setOn('p', e.i, false);
          else if (e.e === 'use') world?.setInteract(e.id, e.st);
        }
      } else if (m.t === 'error') stats.errors.push(m.msg);
    });
  });
}

const timeout = setTimeout(() => { console.error('Quá giờ'); process.exit(1); }, (huntTime + 45) * 1000);
let second: Promise<void> | null = null;
let secondReady: () => void;
const joined = new Promise<void>((r) => (secondReady = r));
const first = client('Sim1', true, null, (code) => {
  // 2 người thật + bot: người thứ hai vào trước khi bắt đầu
  second = client('Sim2', false, code, () => {});
  setTimeout(() => { clients[0].send(JSON.stringify({ t: 'start' })); secondReady(); }, 300);
});
await joined;
let cpuPct = 0;
const sample = setInterval(() => { if (t0) cpuPct = ((cpuSec() - cpu0) / ((performance.now() - t0) / 1000)) * 100; }, 1000);
await Promise.all([first, second!]);
clearInterval(sample); clearTimeout(timeout);
const secs = (performance.now() - t0) / 1000, err = stats.err.sort((a, b) => a - b);
const at = (k: number) => err[Math.floor((err.length - 1) * k)]?.toFixed(4);
console.log(`map=${map} fill=${fill} thời gian=${secs.toFixed(1)}s`);
console.log(`snapshot/s=${(stats.snaps / secs).toFixed(1)} byte trung bình=${Math.round(stats.bytes / stats.snaps)}`);
console.log('sự kiện:', JSON.stringify(stats.events));
console.log(`sai số dự đoán (m): n=${err.length} p50=${at(0.5)} p95=${at(0.95)} p99=${at(0.99)} max=${at(1)}`);
console.log(`CPU server: ${cpuPct.toFixed(1)}% một lõi`);
console.log('lỗi:', stats.errors.length ? stats.errors : 'không', serverErr ? '\nstderr server:\n' + serverErr : '');
clients.forEach((c) => c.close()); server.kill();
