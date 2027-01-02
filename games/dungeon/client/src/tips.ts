// Mẹo ở màn tải: mẹo chung hiện ở mọi chương, mẹo riêng ghi theo tầng (khoá của `LOOKS`) nên không lạc sang chương khác.
import { CHAPTERS, type ChapterId, type LookId } from '../../shared/chapters.ts';

export const COMMON = [
  'Quái ướt gặp băng thì đóng băng, đòn nặng làm nó vỡ vụn.',
  'Achilles giơ khiên che được cả người đứng ngay phía sau, nhưng gót chân sau lưng thì hở.',
  'Vũng dầu gặp lửa thì bốc cháy lan.',
  'Gục thì đừng thoát: đồng đội giữ E để cứu, qua phòng là sống lại.',
  'Thanh vàng dưới máu boss đầy thì nó choáng, dồn đòn lúc đó.',
];
export const OF_FLOOR: Partial<Record<LookId, string[]>> = {
  crypt: ['Tường nứt gặp thùng nổ thì sao nhỉ?'],
  tide: ['Nước lên thì Trụ Sấm nạp điện: đánh vào là giật mọi quái đang ướt.', 'Cá Xương mắc cạn khi nước rút, đánh lúc đó đau gấp rưỡi.'],
  sleep: ['Quái đang ngủ: đi bộ thì êm, đánh và tung chiêu thì ồn.', 'Tránh vùng sáng trước mặt Mõ Canh, hoặc húc choáng nó trước khi mõ vang.'],
  lantern: ['Đường Rước Đèn: quái ngoài ánh đèn không mất máu, đặt đèn xuống rồi hãy đánh.', 'Đèn treo lên cột thì sáng rộng nhất, và cả nhóm đều rảnh tay.'],
  grove: [
    'Chém ba nhát là cây đổ ra phía trước mặt bạn: đứng sau gốc, cho thân đè lên đầu quái.',
    'Lợn Lòi lao không biết rẽ: đứng trước gốc cây rồi né, nó húc vào cây là choáng.',
    'Ông Ba Mươi vồ người đứng lẻ nhất. Nấp sau cây, nó vồ trúng thân là choáng.',
    'Cọp gầm thì chạy hẳn ra xa, hoặc áp sát vòng ra sau lưng nó.',
  ],
  river: ['Trên bè, nửa nhóm đứng cùng một mạn là bè sang hết cỡ. Lùa quái vào vệt đá ngầm rồi hãy né.', 'Hàng trôi sông chỉ vớt được khi bè đã lệch sang bên đó.'],
  village: [
    'Gõ ống tre thì một dãy mọc, một dãy rút. Chờ quái bước lên luống rồi hãy gõ.',
    'Quái bị tre kẹp đứng im mấy giây và ăn đòn đau hơn.',
    'Vỏ Mộc Tinh chỉ ăn nửa sát thương: làm tim nó hở ra rồi hãy dồn đòn.',
  ],
  fair: [
    'Đánh quả cầu gỗ lăn vào đám quái. Đòn càng nặng, cầu lăn càng mạnh.',
    'Cầu vào hố viền vàng thì mọi quái choáng. Đừng để quái đẩy nó vào hố tím, chúng sẽ hồi máu.',
    'Cầu đỏ rực là Đô Vật vừa đá: né khỏi vệt báo. Cầu thường thì không làm bạn đau.',
  ],
  pass: [
    'Đứng sát kiệu thì kiệu đi, càng đông càng nhanh, và bạn hồi máu dần.',
    'Quái bám vào là kiệu dừng. Gỡ chúng ra trước khi kiệu bị kéo lùi.',
    'Đường ngắn lắm phục kích, đường dài có rương: cả nhóm chọn ở ngã rẽ.',
  ],
  foxden: [
    'Đánh vào lư hương là khói phun: ai đứng trong khói cũng thành gà, cả quái lẫn người.',
    'Thành gà thì chạy nhanh, quái không nhắm tới, lại chui vừa lỗ nhỏ trên vách.',
    'Hồ Tinh tham kiệu hoa: đẩy kiệu tới bệ, nó nhảy xuống là lúc dồn đòn.',
  ],
};
/** phần lần hiện mẹo của chính tầng sắp vào */
const OWN = 0.75;

/** Mẹo cho tầng `n` của chương: phần lớn là mẹo của chính tầng, còn lại là mẹo chung và mẹo các tầng đã qua trong chương. */
export function tipFor(ch: ChapterId, n: number, rand: () => number = Math.random): string {
  const own = CHAPTERS[ch].floors.slice(0, n).map((f) => OF_FLOOR[f.look] ?? []), here = own[n - 1];
  // chỉ một mẹo thì để chung, kẻo lần nào cũng thấy đúng câu đó
  const list = here.length > 1 && rand() < OWN ? here : [...COMMON, ...own.flat()];
  return list[Math.floor(rand() * list.length)];
}
