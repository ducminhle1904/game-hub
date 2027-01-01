import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome' })
await Promise.all([['ghep12.html', 900], ['ghep12b.html', 866]].map(async ([f, h], i) => { const p = await b.newPage({ viewport: { width: 2400, height: h } }); await p.goto('file:///private/tmp/city/kiem/' + f); await p.waitForTimeout(800); await p.screenshot({ path: ['r12-may.jpg', 'r12-dt.jpg'][i], type: 'jpeg', quality: 85 }) }))
await b.close()
