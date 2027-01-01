// Một server cho mọi game: thêm game mới thì thêm định nghĩa của nó vào danh sách.
import { fileURLToPath } from 'node:url';
import { lanUrls, startHost } from '@hub/core/server/host.ts';
import { padDef } from '@hub/core/server/pads.ts';
import { dungeon, makeDungeon } from '@hub/dungeon/server/def.ts';
import { fishing } from '@hub/fishing/server/def.ts';
import { homebound } from '@hub/homebound/server/def.ts';
import { propHunt } from '@hub/prop-hunt/server/def.ts';

const port = Number(process.env.PORT) || 5181;
const root = fileURLToPath(new URL('../../dist', import.meta.url));
// nhóm thử mỗi người một máy: DUNGEON_THU=c3:1 thì mọi phòng Hầm Ngục của server này là phòng thử, như `?thu=` lúc chơi một mình. Bản Cloudflare không có đường này.
const thu = process.env.DUNGEON_THU;
startHost({ port, root, games: [propHunt, fishing, thu ? makeDungeon({ force: thu }) : dungeon, homebound, padDef] }).then(() => {
  console.log(`Game Hub:\n  http://localhost:${port}`);
  if (thu) console.log(`  Hầm Ngục đang chạy thử: ${thu}`);
  for (const u of lanUrls(port)) console.log(`  ${u}`);
}).catch((e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${port} đang được dùng. Đặt PORT=<cổng khác> rồi chạy lại.` : e);
  process.exit(1);
});
