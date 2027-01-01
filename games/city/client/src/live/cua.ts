// Cửa vào trang sống: lần đầu thì hỏi thời điểm, lần sau vào thẳng thời đang xem dở. Có `thoi` hay `t` trên địa chỉ thì theo địa chỉ. Engine chỉ nạp sau khi đã biết vào thời nào.
import '@hub/core/ui/fonts.ts';
import '@hub/core/ui/base.css';
import './live.css';
import { AGE_KEY, choose, createScene, isAge, type Scene } from './chon.ts';

declare global { interface Window { /** cảnh nền đang che lúc tải, `dev-live.ts` gỡ khi thành phố sẵn sàng */ cityScene?: Scene } }
const q = new URLSearchParams(location.search), root = document.querySelector<HTMLElement>('#ui')!, saved = (() => { try { return localStorage.getItem(AGE_KEY); } catch { return null; } })();
if (q.get('nen') !== '0' && !q.has('t')) {
  const scene = (window.cityScene = createScene(document.body)); scene.plain = !location.search; let age = isAge(q.get('thoi')) ? q.get('thoi') : q.has('chon') ? null : saved;
  if (!isAge(age)) { age = (await choose(root, scene, null))!; try { localStorage.setItem(AGE_KEY, age); } catch { /* chế độ riêng tư: lần sau hỏi lại */ } } else scene.show(age as 'hien-dai');
  q.set('thoi', age!); q.delete('chon'); history.replaceState(null, '', `?${q.toString()}`);
}
await import('../dev-live.ts');
export {};
