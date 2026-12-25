import { lanUrls, startServer } from './index.ts';

const port = Number(process.env.PORT) || 5181;
startServer({ port }).then(() => {
  console.log(`Game Hub:\n  http://localhost:${port}`);
  for (const u of lanUrls(port)) console.log(`  ${u}`);
}).catch((e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Cổng ${port} đang được dùng. Đặt PORT=<cổng khác> rồi chạy lại.` : e);
  process.exit(1);
});
