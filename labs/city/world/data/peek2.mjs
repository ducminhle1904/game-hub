import { createRequire } from 'node:module';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const b = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist'] });
const out='/private/tmp/city/world/data/shots/', p = await b.newPage({ viewport:{width:1280,height:720} });
try { await p.goto('https://eyadstein.github.io/polis-genesis/world.html',{timeout:15000}); await p.waitForTimeout(9000); await p.screenshot({path:out+'polis-3d.png'}); } catch(e){ console.log('polis',e.message.slice(0,200)); }
try { await p.goto('https://afkcity.com/',{timeout:15000}); await p.waitForTimeout(2000); await p.getByText('Auto',{exact:true}).first().click({timeout:3000}); await p.getByText('PLAY',{exact:false}).first().click({timeout:3000}); await p.waitForTimeout(5000);
 for (const t of ['START','Start','Got it','WATCH']) { const l=p.getByText(t,{exact:false}).first(); if(await l.isVisible().catch(()=>0)) { await l.click({timeout:1500}).catch(()=>{}); break; } }
 await p.waitForTimeout(16000); await p.screenshot({path:out+'afk-auto.png'}); } catch(e){ console.log('afk',e.message.slice(0,200)); }
await b.close();
