import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const go = async (name, q) => {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), e = [], L = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  await p.goto('http://127.0.0.1:5421/games/city/dev-live.html' + q)
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(i ? 7500 : 6000); await p.screenshot({ path: `c11-${name}-${i}.jpg`, type: 'jpeg', quality: 80 }); L.push((await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 150)) }
  console.log(name, 'lỗi', e.length, e.slice(0, 2)); L.forEach((x, i) => console.log(' ', i, x))
}
await Promise.all([go('sang', '?t=2190600'), go('toi', '?t=2232000')])
const s = await b.newPage({ viewport: { width: 1932, height: 1456 } }); const H = '<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(3,640px);gap:6px">' + ['sang', 'toi'].flatMap(n => [0, 1, 2, 3, 4, 5].map(i => `<img src="file:///private/tmp/city/kiem/c11-${n}-${i}.jpg" width=640>`)).join('')
const { writeFileSync } = await import('node:fs'); writeFileSync('c11.html', H); await s.goto('file:///private/tmp/city/kiem/c11.html'); await s.waitForTimeout(500); await s.screenshot({ path: 'c11-ghep.jpg', type: 'jpeg', quality: 86 }); await b.close()
