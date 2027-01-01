// Lấy bài chê được bình chọn cao nhất từ trang đánh giá công khai của Steam Community.
// Chạy: node steam.mjs   (chỉ GET, không đăng nhập). Không lưu tên hay mã người viết.
import { writeFileSync, mkdirSync } from 'node:fs';
mkdirSync('steam', { recursive: true });
const ids = { WorldBox:1206560, Sims4:1222670, RimWorld:294100, DwarfFortress:975370, CitiesSkylines:255710, CitiesSkylines2:949230, ProjectHighrise:423580, Townscaper:1291340, Universim:352720, MiniMotorways:1127500, WatchDogsLegion:2239550, ShadowsOfDoubt:986130, GameDevStory:1847240, TinyGlade:2198150, SongsOfSyx:1162750, CK3:1158310, inZOI:2456740, Galimulator:808100 };
const strip = s => s.replace(/<br\s*\/?>/g,'\n').replace(/<[^>]+>/g,' ').replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&#0?39;/g,"'").replace(/[ \t]+/g,' ').trim();
for (const [n,id] of Object.entries(ids)) {
  const url = `https://steamcommunity.com/app/${id}/negativereviews/?browsefilter=toprated&filterLanguage=english`;
  const r = await fetch(url, { headers:{ 'accept-language':'en' } }); const h = await r.text();
  const cards = h.split('apphub_Card modalContentLink').slice(1);
  const out = cards.map(c => ({
    helpful: (strip((c.match(/found_helpful">([\s\S]*?)<\/div>/)||[])[1]||'').match(/([\d,]+) people/)||[])[1],
    verdict: strip((c.match(/class="title">([\s\S]*?)<\/div>/)||[])[1]||''),
    hours: strip((c.match(/class="hours">([\s\S]*?)<\/div>/)||[])[1]||''),
    text: strip((c.match(/apphub_CardTextContent">([\s\S]*?)<\/div>\s*<\/div>/)||[])[1]||'').slice(0,1500) }));
  const title = (h.match(/<title>([\s\S]*?)<\/title>/)||[])[1];
  writeFileSync(`steam/${n}.json`, JSON.stringify({ url, title, at:new Date().toISOString().slice(0,10), reviews:out }, null, 1));
  console.log(n, r.status, title, out.length, out.map(o=>o.helpful).join(' '));
  await new Promise(r => setTimeout(r, 900));
}
