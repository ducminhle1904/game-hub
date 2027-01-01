import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const go = async (name, q, o) => {
  const p = await (await b.newContext(o)).newPage(), e = [], L = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  await p.goto('http://127.0.0.1:5421/games/city/dev-live.html' + q)
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(i ? 7000 : 8000); await p.screenshot({ path: `c14-${name}-${i}.jpg`, type: 'jpeg', quality: 80 }); L.push((await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(-190)) }
  console.log(name, 'lỗi', e.length, e.slice(0, 2)); L.forEach((x, i) => console.log(' ', i, x))
}
await Promise.all([go('may', '?t=2232600', { viewport: { width: 1280, height: 720 } }), go('dt', '?t=2203200', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })])
await b.close()
