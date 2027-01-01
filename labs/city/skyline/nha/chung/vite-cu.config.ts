// Trang ghép với trong nhà CŨ của render (không áp bản vá), cổng 5433, chỉ để đo so sánh
import base from './vite.config.ts';
export default { ...(base as any), cacheDir: '/private/tmp/city/skyline/nha/chung/.vite-cu', server: { ...(base as any).server, port: 5433 } };
