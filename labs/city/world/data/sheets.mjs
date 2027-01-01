import { createRequire } from 'node:module'; import { readdirSync } from 'node:fs'; import { homedir } from 'node:os';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const S=homedir()+'/.claude/skills/product-design-rules/';
const ref=['figma-canvas-sidebar-ui','vercel','linear','cloudflare','cursor-components','compact-sidebar','clean-search-modal','bolter-light','bolter-dark','beautiful-minimal-crm','clean-agent-chat-desktop','chatgpt-home-image-cards','vertus','kobalt','sidebar-image-modal','bold-playful-illustration-direction','friendly-beautiful-illustration-onboarding','dia-under-composer'].map(n=>S+'reference-library/product/'+n+'.png');
const av=readdirSync(S+'avoid').sort((a,b)=>parseInt(a.slice(6))-parseInt(b.slice(6))).map(n=>S+'avoid/'+n);
const b=await chromium.launch({channel:'chrome',headless:true}); const p=await b.newPage({viewport:{width:2400,height:1200}});
const {writeFileSync}=await import('node:fs');
let i=0; for(const [name,list] of [['ref',ref],['avoid',av]]) for(let k=0;k<list.length;k+=6){
 const h=`<body style="margin:0;background:#888;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(2,600px);gap:6px">`+list.slice(k,k+6).map(f=>`<div style="background:#fff;position:relative"><img src="file://${f}" style="width:100%;height:100%;object-fit:contain"><b style="position:absolute;left:4px;bottom:4px;background:#ff0;font:16px sans-serif">${f.split('/').pop()}</b></div>`).join('');
 const t=`/private/tmp/city/world/data/shots/_s.html`; writeFileSync(t,h); await p.goto('file://'+t); await p.waitForTimeout(300); await p.screenshot({path:`/private/tmp/city/world/data/shots/${name}-${k/6+1}.png`}); }
await b.close();
