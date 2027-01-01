// Tải các trang nguồn, bỏ thẻ HTML, để đối chiếu câu trích. Chạy: node pages.mjs
import { writeFileSync } from 'node:fs';
const P = {
 tomodachi_gi:'https://gameinformer.com/review/tomodachi-life-living-the-dream/you-get-what-you-give',
 tomodachi_shack:'https://www.shacknews.com/article/148710/tomodachi-life-living-the-dream-review-score',
 tomodachi_trend:'https://gamingtrend.com/reviews/life-something-like-tomodachi-life-review/',
 tomodachi_csm:'https://www.commonsensemedia.org/game-reviews/tomodachi-life',
 sims_sp:'https://www.thesimswiki.com/wiki/Story_progression',
 worldbox_log:'https://superworldbox.com/changelog',
 worldbox_wiki:'https://en.wikipedia.org/wiki/WorldBox',
 simtower:'https://en.wikipedia.org/wiki/SimTower',
 simtower_obs:'https://obscuritory.com/?p=964',
 cs2_pcg:'https://www.pcgamer.com/cities-skylines-2-has-no-cap-on-the-number-of-people-it-can-track-and-its-basically-the-matrix/',
 cs1_av:'https://www.avclub.com/cities-skylines-is-a-gentrifiers-dream',
 wdl_esc:'https://www.escapistmagazine.com/watch-dogs-legion-doesnt-challenge-oppression-but-enforces-it/',
 wdl_twin:'https://twinfinite.net/reviews/watch-dogs-legion-review-undercooked-ambition/',
 wdl_ubi:'https://news.ubisoft.com/en-us/article/4po3S9Pwp1YcgBmGPmQxAh/watch-dogs-legion-the-tools-that-built-london',
 sod_pcg:'https://www.pcgamer.com/games/sim/shadows-of-doubt-review/',
 simdream:'https://tynansylvester.com/2013/06/the-simulation-dream/',
 rim_rps:'https://www.rockpapershotgun.com/how-rimworld-generates-great-stories',
 df_pcg:'https://www.pcgamer.com/games/sim/dwarf-fortress-dwarves-are-more-human-than-human-creator-says-theyre-allowed-to-embody-bigger-emotions-theyre-allowed-to-make-bigger-mistakes-theyre-allowed-to-do-anything/',
 df_pcg2:'https://www.pcgamer.com/gaming-industry/game-development/dwarf-fortress-creator-says-we-have-a-natural-lean-towards-human-made-stories-but-but-were-all-going-to-be-very-sorely-tested-in-the-coming-years-by-ai/',
 df_lv:'https://dwarffortresswiki.org/index.php/Utility:Legends_viewer',
 ck3_forum:'https://forum.paradoxplaza.com/forum/threads/random-events-feels-like-im-missing-something.1848968/',
 ck3_steam:'https://steamcommunity.com/app/1158310/discussions/0/3808407060884649786',
 bitlife_ag:'https://forum.audiogames.net/post/443251/',
 bitlife_csm:'https://www.commonsensemedia.org/app-reviews/bitlife-life-simulator',
 everlife:'https://apps.apple.com/us/app/everlife/id1603664467',
 kairo_pcg:'https://www.pcgamer.com/game-dev-story-leads-kairosofts-irresistible-sim-lite-games-onto-steam/',
 kairo_dream:'https://toucharcade.com/2023/06/27/dream-town-island-mobile-kairosoft-game-review-iphone-ipad-android/',
 kairo_zoo:'https://toucharcade.com/2023/05/12/zoo-park-story-mobile-review-kairosoft-simulation-game/',
 rusty_aipt:'https://aiptcomics.com/2024/05/13/rustys-retirement-idle-game-review',
 rusty_wiki:'https://en.wikipedia.org/wiki/Rusty%27s_Retirement',
 aitown:'https://raw.githubusercontent.com/a16z-infra/ai-town/main/README.md',
 badnews:'https://badnews.squarespace.com/',
 ryan_chi:'https://eis.ucsc.edu/papers/ryanEtAl_BadNewsCHI2016.pdf',
 afk_thread:'https://discourse.threejs.org/t/afk-city-a-city-that-builds-itself-while-you-watch-three-js-r186-runs-on-phones/96910.md',
 afk_home:'https://afkcity.com/',
 universim:'https://en.wikipedia.org/wiki/The_Universim',
 speakeasy:'https://raw.githubusercontent.com/ShiJbey/speakeasy/main/README.md',
 neighborly:'https://raw.githubusercontent.com/ShiJbey/neighborly/main/README.md',
 polis:'https://raw.githubusercontent.com/eyadstein/polis-genesis/main/README.md',
};
const strip = s => s.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/g,' ').replace(/<\/(p|li|h\d|div|tr)>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&#8217;|&rsquo;|&#x27;|&#39;/g,"'").replace(/&quot;|&#822[01];|&ldquo;|&rdquo;/g,'"').replace(/&amp;/g,'&').replace(/&nbsp;|&#160;/g,' ').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n');
await Promise.all(Object.entries(P).map(async ([k,u]) => { try {
  const r = await fetch(u,{headers:{'user-agent':'Mozilla/5.0 (research; text only)','accept-language':'en'},signal:AbortSignal.timeout(25000)});
  const ct=r.headers.get('content-type')||''; if(ct.includes('pdf')){writeFileSync(k+'.pdf',Buffer.from(await r.arrayBuffer()));console.log(k,r.status,'pdf');return;}
  const t=strip(await r.text()); writeFileSync(k+'.txt',u+'\n'+t); console.log(k,r.status,t.length);
} catch(e){ console.log(k,'LỖI',e.cause?.code||e.name); } }));
