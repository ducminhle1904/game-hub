import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const go = async (name, vp, extra) => {
  const c = await b.newContext({ viewport: vp, hasTouch: !!extra, isMobile: !!extra, deviceScaleFactor: extra ? 2 : 1 }), p = await c.newPage(), e = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  const t = Date.now(); await p.goto('http://127.0.0.1:5421/games/city/dev-live.html'); await p.waitForTimeout(14000)
  await p.screenshot({ path: `live-${name}-1.png` })
  const txt = await p.evaluate(() => document.body.innerText.slice(0, 900)); console.log(name, 'loi', e.length, e.slice(0, 3), '\n' + txt)
  const why = p.getByText('Vì sao', { exact: false }).first()
  if (await why.count()) { await why.click({ timeout: 4000 }).catch(x => console.log('khong bam duoc Vi sao', x.message.slice(0, 120))); await p.waitForTimeout(3500); await p.screenshot({ path: `live-${name}-2.png` }) }
  else console.log(name, 'khong thay nut Vi sao')
  console.log(name, 'loi sau khi bam', e.length); await c.close()
}
await Promise.all([go('may', { width: 1440, height: 810 }), go('dt', { width: 390, height: 844 }, true)])
await b.close()
