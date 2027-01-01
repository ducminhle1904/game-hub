// node shot.mjs <file.html> <out.png> <rộng> <cao> [dpr] [chọn full]
import { createRequire } from 'node:module';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const [f,o,w,h,d='1',full] = process.argv.slice(2); const b = await chromium.launch({channel:'chrome',headless:true}); const p = await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:+d});
p.on('console',m=>m.type()==='error'&&console.log(m.text())); await p.goto(f.startsWith('http')?f:'file://'+f); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({path:o,fullPage:!!full}); await b.close();
