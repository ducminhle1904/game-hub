import type { SaveData, Tutor, TutorSignal, TutorStep } from '../contracts.ts';

const STEPS: Pick<TutorStep, 'id' | 'title' | 'text' | 'touch' | 'target'>[] = [
  { id: 'look', title: 'Chào bạn mới', text: 'Rê chuột để nhìn quanh, W A S D để đi ra cầu.', touch: 'Kéo bên phải để nhìn quanh, cần bên trái để đi ra cầu.', target: null },
  { id: 'cast', title: 'Quăng câu', text: 'Tìm bóng cá dưới nước. Giữ chuột trái lấy lực, thả ra để quăng gần nó.', touch: 'Tìm bóng cá dưới nước. Giữ nút Quăng lấy lực, kéo ngón để ngắm, thả ra để quăng gần nó.', target: 'fish' },
  { id: 'wait', title: 'Chờ đã', text: 'Cá sẽ tới rỉa mồi. Ngồi yên, đừng vội giật.', target: 'lure' },
  { id: 'strike', title: 'Giật cần', text: 'Phao nhấp nhẹ là nó đang nếm. Phao chìm hẳn thì bấm chuột trái, đừng rê chuột!', touch: 'Phao nhấp nhẹ là nó đang nếm. Phao chìm hẳn thì chạm nút Giật!', target: 'lure' },
  { id: 'fight', title: 'Kéo cá', text: 'Giữ chuột TRÁI để cuốn, ô nhắc báo THẢ CHUỘT thì thả ra. Rê chuột không có tác dụng.', touch: 'Giữ nút Cuốn, ô nhắc báo THẢ NÚT CUỐN thì thả ra.', target: null },
  { id: 'steer', title: 'Ghìm cá', text: 'Ô A hoặc D sáng lên thì giữ phím đó, tay kia vẫn giữ chuột trái.', touch: 'Ô cần ảo sáng thì đẩy cần theo đó, vẫn giữ nút Cuốn.', target: null },
  { id: 'keep', title: 'Cất cá', text: 'Đẹp đấy! Bấm E để cất vào xô.', touch: 'Đẹp đấy! Chạm Bỏ vào xô để cất.', target: null },
  { id: 'shop', title: 'Ghé sạp', text: 'Đem cá tới sạp trên đảo, lại gần rồi bấm E.', touch: 'Đem cá tới sạp trên đảo, lại gần rồi chạm Mở sạp.', target: 'shop' },
  { id: 'sell', title: 'Bán cá', text: 'Bấm bán để đổi cá lấy xu.', target: 'shop' },
];
const AT = (id: string) => STEPS.findIndex((s) => s.id === id);
/** Tín hiệu nào đưa thẳng tới bước nào (bỏ qua các bước đã thừa). */
const GOTO: Partial<Record<TutorSignal, number>> = {
  cast: AT('wait'), nibble: AT('strike'), hook: AT('fight'), land: AT('keep'), keep: AT('shop'), shop: AT('sell'), sell: STEPS.length,
};

export function createTutor(save: SaveData): Tutor {
  let i = save.tutored ? STEPS.length : 0, step: TutorStep | null = null, looked = false, moved = false;
  function set(to: number, text?: string, touch?: string) {
    i = to;
    step = i < STEPS.length ? { ...STEPS[i], ...(text ? { text, touch } : null), n: i + 1, of: STEPS.length } : null;
  }
  set(i);
  return {
    get step() { return step; },
    signal(s) {
      if (!step) return false;
      const was = i;
      if (i === 0 && (s === 'look' || s === 'move')) {
        if (s === 'look') looked = true; else moved = true;
        if (looked && moved) set(1);
      } else if (s === 'early') {
        if (i === AT('wait') || i === AT('strike')) set(i, 'Sớm quá, cá chạy mất! Lần này đợi phao chìm hẳn, hiện BẤM CHUỘT TRÁI! rồi hẵng bấm.', 'Sớm quá, cá chạy mất! Lần này đợi phao chìm hẳn, hiện CHẠM NÚT GIẬT! rồi hẵng chạm.');
      } else if (s === 'reeled') {
        if (i === AT('fight')) set(AT('steer'));
      } else if (s === 'reel') {
        if (i === AT('wait') || i === AT('strike')) set(AT('cast'), 'Đã thu dây. Tìm bóng cá rồi quăng lại nhé.');
      } else if (s === 'lose') {
        if (i > AT('cast') && i <= AT('keep')) set(AT('cast'), 'Sổng rồi, chuyện thường. Quăng lại gần bóng cá nhé.');
      } else if ((s === 'keep' || s === 'shop') && i >= AT('keep') && !save.bucket.length) {
        // Thả cá hay cho mèo ăn hết thì không có gì để bán
        set(AT('cast'), 'Xô còn trống. Câu thêm một con để đem bán nhé.');
      } else {
        const to = GOTO[s];
        if (to !== undefined && to > i) set(to);
      }
      return i !== was;
    },
    skip() { set(STEPS.length); },
  };
}
