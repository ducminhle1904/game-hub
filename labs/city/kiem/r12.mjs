import { createRequire } from 'node:module'
const { chromium } = createRequire('__REPO__/package.json')('playwright-core')
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const txt = async p => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ')
// mỗi thời một trang mới: mở màn chọn, bấm đúng nhà, đợi vào thành phố, chụp ba lần
const go = async (i, key) => {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), e = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  await p.goto('http://127.0.0.1:5421/games/city/dev-live.html'); await p.waitForTimeout(2500)
  const first = (await txt(p)).slice(0, 260)
  for (let k = 0; k < i; k++) await p.keyboard.press('ArrowRight')
  if (key) await p.keyboard.press('Enter'); else { const B = p.locator('button:visible'); const n = await B.count(); const L = []; for (let j = 0; j < n; j++) L.push((await B.nth(j).innerText()).replace(/\s+/g, ' ')); const at = L.findIndex(x => [/1700|thuộc địa/i, /hiện đại/i, /tương lai/i][i].test(x)); await B.nth(at).click() }
  const out = []; for (let s = 0; s < 4; s++) { await p.waitForTimeout(s ? 8000 : 9000); await p.screenshot({ path: `r12-${i}-${s}.jpg`, type: 'jpeg', quality: 80 }); out.push((await txt(p)).slice(-200)) }
  console.log(`== nhà ${i} ${key ? 'phím' : 'chuột'}: lỗi ${e.length}`, e.slice(0, 2), '\n màn chọn:', first); out.forEach(x => console.log('  ', x)); await p.close()
}

await Promise.all([go(0, false), go(1, false), go(2, false)])
// điện thoại, buổi tối, thuộc địa và tương lai
const dt = async t => { const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(), e = []
  p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()))
  await p.goto(`http://127.0.0.1:5421/games/city/dev-live.html?thoi=${t}&t=2224800`); const out = []
  for (let s = 0; s < 4; s++) { await p.waitForTimeout(s ? 8000 : 10000); await p.screenshot({ path: `r12-dt-${t}-${s}.jpg`, type: 'jpeg', quality: 75 }); out.push((await txt(p)).slice(-230)) }
  console.log(`== điện thoại ${t}: lỗi ${e.length}`, e.slice(0, 2)); out.forEach(x => console.log('  ', x)); await p.close() }
await Promise.all([dt('thuoc-dia'), dt('tuong-lai')]); await b.close()
