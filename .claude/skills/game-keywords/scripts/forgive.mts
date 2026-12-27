// Đo độ "tha lỗi" của phím bấm trên luật thật: bấm sớm hay trễ bao nhiêu ms thì game còn nhận.
// Chạy ở gốc repo: pnpm exec tsx .claude/skills/game-keywords/scripts/forgive.mts [--buffer 120]
// --buffer: thử nhớ phím bấy nhiêu ms ở phía tạo Input, không đụng code game. Đường thoáng, chưa tính trễ mạng.
const root = new URL('../../../../', import.meta.url).href, load = (p: string) => import(root + p);
const arg = process.argv.indexOf('--buffer'), BUF = arg < 0 ? 0 : Math.round((+process.argv[arg + 1] || 120) * 0.06);
const HOLD = 4, MAX = 15, ms = (ticks: number) => Math.round((ticks * 1000) / 60);

/** Bấm sớm e tick (0 = đúng lúc), trả những e được nhận liền từ 0 rồi in mức xa nhất. */
function report(name: string, works: (e: number) => boolean): void {
  if (!works(0)) throw new Error(`${name}: bấm đúng lúc mà không nhận, phép đo hỏng`);
  let e = 0; while (e < MAX && works(e + 1)) e++;
  console.log(`${name.padEnd(46)} ${e === MAX ? '≥ ' : ''}${ms(e)} ms`);
}
/** Phím ở tick k: bấm ở tick `at`, giữ HOLD tick; có bộ nhớ thì chờ tới khi `ready` rồi mới gửi. */
function key(at: number) {
  let done = false;
  return (k: number, ready: boolean): boolean => {
    if (!BUF) return k >= at && k < at + HOLD;
    if (done || k < at || k > at + BUF || !ready) return false;
    return (done = true);
  };
}
console.log(BUF ? `Có nhớ phím ${ms(BUF)} ms` : 'Hiện trạng', `(mỗi lần chạm giữ ${ms(HOLD)} ms)`);

{ // Đường Về: nhảy khi vừa chạm đất, nhảy khi vừa bước hụt khỏi mép
  const { World, newMove, step } = await load('games/homebound/shared/world.ts'), { flat, input } = await load('games/homebound/tests/helpers.ts'), { BTN } = await load('games/homebound/shared/types.ts');
  const o = { mode: 'free', px: 0, pz: 0 }, w = new World(flat());
  const fly = (at: number) => { // trả tick chạm đất (at = Infinity) hoặc có nhảy lại không
    const m = newMove({ x: 0, z: 0 }), k1 = key(at); let k = 0, air = false;
    step(w, m, input(0, { b: BTN.JUMP }), o);
    for (k = 1; k < 200; k++) { air = !!m.air; if (!air && at === Infinity) return k; if (step(w, m, input(k, { b: k1(k, !air) ? BTN.JUMP : 0 }), o).jumped) return -1; }
    return 0;
  };
  const land = fly(Infinity);
  report('homebound  nhảy, bấm sớm trước lúc chạm đất', (e) => fly(land - e) === -1);
  const cliff = new World(flat([], { height: (x: number) => (x < 5 ? 1 : 0) }));
  const walk = (at: number) => { const m = { ...newMove({ x: 2, z: 0 }), y: 1 }; for (let k = 0; k < 400; k++) { if (m.air && at === Infinity) return k; if (step(cliff, m, input(k, { mx: 1, b: k === at ? BTN.JUMP : 0 }), o).jumped) return m.x > 0 && m.y > 0.5 ? -1 : 0; } return 0; };
  const off = walk(Infinity); // tick đầu tiên đã ở trên không
  report('homebound  nhảy, bấm trễ sau khi rời mép', (e) => walk(off - 1 + e) === -1);
}
{ // Prop Hunt: có nhảy đôi, phím chỉ ăn ở khung vừa nhấn
  const { newMove, step } = await load('games/prop-hunt/shared/world.ts'), { BTN } = await load('games/prop-hunt/shared/types.ts');
  const edge = 5, w = { map: { gravity: 24, zones: [], bounds: { x0: -50, x1: 50, z0: -50, z1: 50 } }, query: () => [], groundAt: (x: number, _z: number, _r: number, top: number) => (x < edge && top >= 2 ? 2 : 0) };
  const o = { body: { radius: 0.4, height: 1.6 }, hunter: false }, inp = (jump: boolean, mx = 0) => ({ q: 1, b: jump ? BTN.JUMP : 0, mx, mz: 0, yaw: 0 });
  const fly = (at: number) => {
    const m = newMove({ x: 20, y: 0, z: 0 }), k1 = key(at); step(w, m, inp(true), o); m.air = 1;
    for (let k = 1; k < 200; k++) { const g = m.ground; if (g && at === Infinity) return k; if (step(w, m, inp(k1(k, g)), o).jumped) return -1; }
    return 0;
  };
  const land = fly(Infinity);
  report('prop-hunt  nhảy, bấm sớm (đã hết nhảy đôi)', (e) => fly(land - e) === -1);
  const walk = (at: number) => { const m = newMove({ x: 3, y: 2, z: 0 }); for (let k = 0; k < 400; k++) { if (!m.ground && at === Infinity) return k; if (step(w, m, inp(k === at, 1), o).jumped) return m.air ? 1 : -1; } return 0; };
  const off = walk(Infinity);
  report('prop-hunt  bấm trễ mà không tốn nhảy đôi', (e) => walk(off - 1 + e) === -1);
}
{ // Hầm Ngục: bấm chiêu khi còn hồi
  const { arena } = await load('games/dungeon/tests/arena.ts'), { BTN } = await load('games/dungeon/shared/types.ts');
  for (const [s, bit] of [['q', BTN.Q], ['r', BTN.R]]) report(`dungeon    chiêu ${s.toUpperCase()}, bấm sớm trước lúc hồi xong`, (e) => {
    const a = arena(['warrior']), p = a.players[0]; a.run(0.5);
    const until = (p.cd[s] = a.clock.now + 0.5), k1 = key(30 - e);
    for (let k = 1; k < 60; k++) {
      const b = k1(k, a.clock.now + 1 / 60 >= until - 1e-6) ? bit : 0;
      a.room.handle(p, { t: 'in', i: [{ q: k, b, mx: 0, mz: 0, yaw: 0, ax: p.m.x, az: p.m.z + 3 }] }); a.tick();
      if (p.cd[s] !== until) return true;
    }
    return false;
  });
}
