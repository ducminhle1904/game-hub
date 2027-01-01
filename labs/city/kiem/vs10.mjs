import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const go = async (dt) => {
  const c = await b.newContext({ viewport: dt ? { width: 390, height: 844 } : { width: 1440, height: 810 }, hasTouch: dt, isMobile: dt }), p = await c.newPage(), e = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  await p.goto('http://127.0.0.1:5421/games/city/dev-live.html?auto=0'); await p.waitForTimeout(7000)
  const w = p.getByRole('button', { name: /Vì sao/ }), n = await w.count(), vis = []; for (let i = 0; i < n; i++) vis.push(await w.nth(i).isVisible())
  const i = vis.indexOf(true); let r = 'không có nút nào hiện'
  if (i >= 0) r = await w.nth(i).click({ timeout: 4000 }).then(() => 'bấm được', x => x.message.split('\n').slice(0, 6).join(' / ').slice(0, 400))
  await p.waitForTimeout(3500); await p.screenshot({ path: `c10-vs-${dt ? 'dt' : 'may'}.jpg`, type: 'jpeg', quality: 85 }); console.log(dt ? 'dt' : 'may', n, 'nút, hiện:', vis.join(), '|', r, '| lỗi', e.length, e.slice(0, 2)); await c.close()
}
await Promise.all([go(false), go(true)]); await b.close()
