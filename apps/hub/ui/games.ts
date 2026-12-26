// Mọi thứ hub biết về các game đều lấy từ thư mục games/: thêm game là tự hiện.
import type { CloudSave } from '@hub/core/cloud.ts';
import { isTouch } from '@hub/core/input/mode.ts';
import { el } from '@hub/core/ui/dom.ts';
import type { Progress } from '../contracts.ts';

export interface Shot { src: string; name: string }
export interface Game {
  id: string; title: string; tagline: string; players: string; cover: string;
  shots: Shot[]; how: string[]; keys: [string, string][]; /** thao tác chạm; null = game chưa chơi được bằng cảm ứng */ touch: [string, string][] | null;
  progress: () => Progress | null;
}

type Json = Pick<Game, 'title' | 'tagline' | 'players' | 'cover'> & Partial<Pick<Game, 'shots' | 'how' | 'keys' | 'touch'>>;
const jsons = import.meta.glob<Json>('../../../games/*/game.json', { eager: true, import: 'default' });
const images = import.meta.glob<string>('../../../games/*/docs/images/*', { eager: true, query: '?url', import: 'default' });
const progresses = import.meta.glob<() => Progress | null>('../../../games/*/hub/progress.ts', { eager: true, import: 'progress' });

/** bản lưu của những game có đồng bộ cloud */
export const cloudSaves = Object.values(import.meta.glob<CloudSave>('../../../games/*/hub/progress.ts', { eager: true, import: 'cloudSave' })).filter(Boolean);

export const games: Game[] = Object.entries(jsons).map(([path, g]) => {
  const dir = path.slice(0, path.lastIndexOf('/')), id = dir.slice(dir.lastIndexOf('/') + 1);
  const url = (src: string) => images[`${dir}/${src}`] ?? '';
  return {
    id, title: g.title, tagline: g.tagline, players: g.players, cover: url(g.cover),
    shots: (g.shots ?? [{ src: g.cover, name: g.title }]).map((s) => ({ src: url(s.src), name: s.name })),
    how: g.how ?? [], keys: g.keys ?? [], touch: g.touch ?? null,
    progress: () => {
      try {
        const p = progresses[`${dir}/hub/progress.ts`]?.() ?? null;
        return p && { ...p, badges: p.badges.map((b) => ({ ...b, image: b.image && url(b.image) })) };
      } catch (e) { console.error(id, e); return null; }
    },
  };
});

/** chơi được bằng thứ đang dùng: chạm, hay chuột và phím */
export const playable = (g: Game): boolean => !!g.touch || !isTouch();
/** ghi chú cho game chưa có điều khiển chạm; CSS chỉ hiện khi đang dùng cảm ứng */
export const needsMouse = (g: Game | undefined): HTMLElement | null => (!g || g.touch ? null : el('span', 'need', 'Cần chuột và bàn phím'));

/** tên đảo hay map trong phòng, tra theo tên file ảnh: `village` → "Làng cổ" */
const names = new Map(Object.entries(jsons).flatMap(([path, g]) => (g.shots ?? []).map((s) => [`${path.split('/').at(-2)}/${s.src.split('/').pop()!.split('.')[0]}`, s.name] as const)));
export const placeName = (game: string, place: unknown): string => names.get(`${game}/${String(place)}`) ?? '';
