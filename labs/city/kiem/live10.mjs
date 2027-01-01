import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const open = async (dt, q = '') => {
  const c = await b.newContext({ viewport: dt ? { width: 390, height: 844 } : { width: 1440, height: 810 }, hasTouch: !!dt, isMobile: !!dt, deviceScaleFactor: dt ? 2 : 1 }), p = await c.newPage(), e = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  const t = Date.now(); await p.goto('http://127.0.0.1:5421/games/city/dev-live.html' + q); await p.waitForFunction(() => document.querySelector('canvas')?.pipe?.pending === 0, null, { timeout: 40000 }).catch(() => e.push('chưa hết chờ shader')); return { p, e, c, s: Date.now() - t }
}
const auto = async () => { // để yên: máy quay tự đi
  const { p, e, c, s } = await open(0); const L = []
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(i ? 9000 : 5000); await p.screenshot({ path: `c10-auto-${i}.jpg`, type: 'jpeg', quality: 80 }); L.push((await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 420)) }
  console.log('AUTO mở', s, 'ms, lỗi', e.length, e.slice(0, 3)); L.forEach((x, i) => console.log(i, x)); await c.close()
}
const tay = async () => { // bấm Vì sao
  const { p, e, c, s } = await open(0, '?auto=0'); await p.waitForTimeout(4000); const w = p.getByText('Vì sao', { exact: false }).first()
  if (await w.count()) { await w.click({ timeout: 4000 }).catch(x => e.push('không bấm được Vì sao')); await p.waitForTimeout(4000) } else e.push('không thấy Vì sao')
  await p.screenshot({ path: 'c10-tay-1.jpg', type: 'jpeg', quality: 80 }); console.log('TAY mở', s, 'ms, lỗi', e.length, e.slice(0, 3)); await c.close()
}
const dt = async () => { const { p, e, c, s } = await open(1); await p.waitForTimeout(12000); await p.screenshot({ path: 'c10-dt-1.jpg', type: 'jpeg', quality: 80 }); await p.waitForTimeout(14000); await p.screenshot({ path: 'c10-dt-2.jpg', type: 'jpeg', quality: 80 }); console.log('ĐIỆN THOẠI mở', s, 'ms, lỗi', e.length, e.slice(0, 3)); await c.close() }
await Promise.all([auto(), tay().then(dt)]); await b.close()
