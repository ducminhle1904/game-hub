import { createRequire } from 'node:module'
const require = createRequire(process.argv[2] + '/package.json')
const { chromium } = require('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'] })
for (const u of process.argv.slice(3)) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const e = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  await p.goto(u); await p.waitForTimeout(25000)
  await p.screenshot({ path: `/private/tmp/city/kiem/mo-xe-${process.argv.indexOf(u)}.png` })
  console.log(u, 'loi:', e.length, e.slice(0, 3)); await p.close()
}
await b.close()
