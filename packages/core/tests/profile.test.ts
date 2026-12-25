import { afterEach, expect, it, vi } from 'vitest';
import { lastVisit, loadProfile, saveProfile, visit } from '../src/profile.ts';

const store = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init));
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
};
afterEach(() => vi.unstubAllGlobals());

it('lần đầu lấy tên cũ của từng game, lưu rồi thì dùng hồ sơ chung', () => {
  store({ 'ph.prefs': '{"name":"Lộc","skin":2}', 'fishing.name': 'Khác' });
  expect(loadProfile()).toEqual({ name: 'Lộc', skin: 2 });
  saveProfile({ name: '  Tên dài hơn mười sáu ký tự  ', skin: 9 });
  expect(loadProfile()).toEqual({ name: 'Tên dài hơn mười', skin: 0 });
});

it('chỉ chơi câu cá trước đó', () => {
  store({ 'ph.prefs': '{"name":""}', 'fishing.name': 'Mít', 'fishing.skin': '4' });
  expect(loadProfile()).toEqual({ name: 'Mít', skin: 4 });
});

it('dữ liệu hỏng hoặc bị chặn không ném lỗi', () => {
  store({ 'hub.profile': '{', 'hub.last': '5' });
  expect(loadProfile()).toEqual({ name: '', skin: 0 });
  expect(lastVisit()).toBeNull();
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('chặn'); }, setItem: () => { throw new Error('chặn'); } });
  expect(loadProfile()).toEqual({ name: '', skin: 0 });
  expect(() => { saveProfile({ name: 'a', skin: 1 }); visit('fishing'); }).not.toThrow();
});

it('nhớ game chơi gần nhất', () => {
  store();
  visit('prop-hunt');
  expect(lastVisit()?.id).toBe('prop-hunt');
});
