import { writeFileSync } from 'node:fs';
const P = {
 ryan_es:'https://emshort.blog/2019/05/21/curating-simulated-storyworlds-james-ryan/',
 ryan_es6:'https://emshort.blog/2019/05/28/curating-simulated-storyworlds-james-ryan-ch-6f/',
 sims_ea1:'https://forums.ea.com/discussions/the-sims-3-en/a-question-about-story-progression/1140533',
 sims_ea2:'https://forums.ea.com/discussions/the-sims-franchise-discussion-en/my-grievances-with-each-game-in-the-franchise/1133429',
 sims_ea3:'https://forums.ea.com/discussions/the-sims-4-general-discussion-en/turning-story-progression-off/192407',
 mm_gi:'https://gameinformer.com/review/mini-motorways/contemplative-commute',
 mm_pg:'https://www.pocketgamer.com/mini-motorways/review-less-chill-than-it-seems/',
 wdl_gd:'https://www.gamedeveloper.com/marketing/how-i-watch-dogs-legion-i-made-ubisoft-rethink-its-storytelling',
 worldbox_pcg:'https://www.pcgamer.com/super-worldbox-impressions',
 rusty_sil:'https://www.siliconera.com/review-rustys-retirement-offers-a-calming-and-simplistic-respite/',
 rusty_pcg:'https://www.pcgamer.com/games/sim/idle-farming-sim-rustys-retirement-allows-you-to-pour-hours-into-farmwork-whilst-still-doing-other-things/',
 townscaper_wiki:'https://en.wikipedia.org/wiki/Townscaper',
 ck3_y:'https://tech.yahoo.com/gaming/articles/crusader-kings-3-dev-responds-090200931.html',
 ga_paper:'https://arxiv.org/abs/2304.03442',
 watch:'https://en.wikipedia.org/wiki/Watchman_(law_enforcement)',
 bucket:'https://en.wikipedia.org/wiki/Bucket_brigade',
 quarantine:'https://en.wikipedia.org/wiki/Quarantine',
 crier:'https://en.wikipedia.org/wiki/Town_crier',
 ambulance:'https://en.wikipedia.org/wiki/History_of_the_ambulance',
 wcag:'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html',
};
const strip = s => s.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/g,' ').replace(/<\/(p|li|h\d|div|tr)>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&#8217;|&rsquo;|&#x27;|&#39;/g,"'").replace(/&quot;|&#822[01];|&ldquo;|&rdquo;/g,'"').replace(/&amp;/g,'&').replace(/&nbsp;|&#160;/g,' ').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n');
await Promise.all(Object.entries(P).map(async ([k,u]) => { try {
  const r = await fetch(u,{headers:{'user-agent':'Mozilla/5.0 (research; text only)','accept-language':'en'},signal:AbortSignal.timeout(25000)});
  const t=strip(await r.text()); writeFileSync(k+'.txt',u+'\n'+t); console.log(k,r.status,t.length);
} catch(e){ console.log(k,'LỖI',e.cause?.code||e.name); } }));
