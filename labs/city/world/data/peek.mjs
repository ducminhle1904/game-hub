// Chụp hai bản web gần mình nhất để xem tận mắt. Chỉ mở trang, không đăng nhập.
import { createRequire } from 'node:module';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const b = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'] });
const out='/private/tmp/city/world/data/shots/';
const p = await b.newPage({ viewport:{width:1280,height:720} });
try { await p.goto('https://afkcity.com/',{timeout:25000}); await p.waitForTimeout(3000); await p.screenshot({path:out+'afk-menu.png'});
  await p.getByText('PLAY',{exact:false}).first().click({timeout:4000}); await p.waitForTimeout(20000); await p.screenshot({path:out+'afk-20s.png'}); } catch(e){ console.log('afk',e.message.slice(0,200)); }
try { await p.goto('https://eyadstein.github.io/polis-genesis/',{timeout:25000}); await p.waitForTimeout(12000); await p.screenshot({path:out+'polis-1.png'}); } catch(e){ console.log('polis',e.message.slice(0,200)); }
await b.close();
