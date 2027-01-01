import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const U = 'http://127.0.0.1:5421/games/city/'
const go = async (name, path, dt) => {
  const c = await b.newContext({ viewport: dt ? { width: 390, height: 844 } : { width: 1440, height: 810 }, hasTouch: !!dt, isMobile: !!dt, deviceScaleFactor: dt ? 2 : 1 }), p = await c.newPage(), e = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  const t = Date.now(); await p.goto(U + path); await p.waitForFunction(() => document.querySelector('canvas')?.pipe?.pending === 0, null, { timeout: 40000 }).catch(() => e.push('chưa hết chờ shader'))
  const s = Date.now() - t; await p.waitForTimeout(4000); await p.screenshot({ path: `c9-${name}-1.png` })
  if (!dt) { await p.mouse.move(720, 420); for (let i = 0; i < 16; i++) { await p.mouse.wheel(0, -240); await p.waitForTimeout(80) } await p.waitForTimeout(2500); await p.screenshot({ path: `c9-${name}-2.png` }) }
  console.log(name, 'sẵn sàng sau', s, 'ms, lỗi', e.length, e.slice(0, 3)); await c.close()
}
await Promise.all([go('thu', 'dev-city.html?map=cang&phase=3&mua=2'), go('dong', 'dev-city.html?map=cang&phase=3&mua=3')])
await Promise.all([go('xua-thu', 'dev-city.html?map=cang&phase=0&mua=2'), go('thu-dt', 'dev-city.html?map=cang&phase=3&mua=2&q=low', 1), go('mai', 'dev-city.html?map=cang&phase=4&h=21')])
await b.close()
