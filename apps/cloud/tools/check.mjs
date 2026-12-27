// Kiểm bản vừa deploy: node apps/cloud/tools/check.mjs [địa chỉ]
// Trang và API phải trả 200, mỗi game phải tạo được phòng thật (phòng trống tự mất sau đó).
const base = (process.argv[2] ?? 'https://game-hub.ducle7144.workers.dev').replace(/\/$/, '');
const TRIES = 5; // bản mới có thể mất vài giây mới tới mọi nơi

async function page(path) {
  const { status } = await fetch(base + path, { signal: AbortSignal.timeout(10_000) });
  if (status !== 200) throw new Error(`trả về ${status}`);
}

const room = (game) => new Promise((ok, no) => {
  // Worker chỉ nhận Origin cùng tên miền; WebSocket của Node cho gửi kèm headers
  const s = new WebSocket(`${base.replace('http', 'ws')}/ws/${game}?new=1`, { headers: { origin: base } });
  const end = (err) => { clearTimeout(t); s.close(); err ? no(err) : ok(); };
  const t = setTimeout(() => end(new Error('quá 10 giây')), 10_000);
  s.onopen = () => s.send(JSON.stringify({ t: 'hello', name: 'kiem tra', skin: 0 }));
  s.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.t === 'welcome') s.send(JSON.stringify({ t: 'create' }));
    else if (m.t === 'error') end(new Error(m.msg));
    else if (m.t === 'room' && m.room) end();
  };
  s.onerror = () => end(new Error('không nối được'));
});

async function check(name, run) {
  for (let i = 1; ; i++) {
    try { await run(); console.log('✓', name); return; } catch (e) {
      if (i === TRIES) { console.log('✗', name, '-', e.message); process.exitCode = 1; return; }
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

await Promise.all([
  ...['/', '/fishing/', '/prop-hunt/', '/dungeon/', '/homebound/', '/pad/', '/api/rooms', '/api/me'].map((p) => check(p, () => page(p))),
  ...['fishing', 'prop-hunt', 'dungeon', 'homebound', 'pad'].map((g) => check(`phòng ${g}`, () => room(g))),
]);
