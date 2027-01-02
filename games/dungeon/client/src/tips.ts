// Mẹo ở màn tải: mẹo chung hiện ở mọi chương, mẹo riêng ghi theo tầng (khoá của `LOOKS`) nên không lạc sang chương khác.
import { CHAPTERS, type ChapterId, type LookId } from '../../shared/chapters.ts';

export const COMMON = [
  'Quái đang ướt mà gặp băng thì đóng băng, bồi thêm đòn nặng là vỡ tan.',
  'Achilles giơ khiên che được cả người nấp ngay phía sau, nhưng gót chân sau lưng vẫn hở.',
  'Vũng dầu gặp lửa là bùng cháy lan rộng.',
  'Thanh vàng dưới máu trùm đầy là nó choáng, dồn đòn ngay lúc đó!',
];
/** lúc gục thì làm gì: đi một mình không có ai cứu */
export const FALLEN = { team: 'Có gục cũng đừng thoát: đồng đội giữ E để cứu, qua được phòng là bạn sống lại.', solo: 'Đi một mình mà gục thì tốn một lửa hồn để đứng dậy. Hết lửa hồn là hết lượt.' };
export const OF_FLOOR: Partial<Record<LookId, string[]>> = {
  crypt: ['Bức tường nứt kia mà gặp thùng nổ thì sao nhỉ?'],
  tide: ['Nước lên thì Trụ Sấm nạp điện: đánh vào trụ là giật mọi quái đang ướt.', 'Nước rút là Cá Xương mắc cạn, đánh lúc đó đau gấp rưỡi.'],
  sleep: ['Quái đang ngủ: bước đi thì êm, còn đánh hay tung chiêu là gây ồn.', 'Tránh vùng sáng trước mặt Mõ Canh, hoặc làm nó choáng trước khi tiếng mõ vang lên.'],
  lantern: ['Quái chỉ mất máu trong ánh đèn: đặt đèn xuống cạnh chúng rồi hãy đánh.', 'Treo đèn lên cột thì sáng rộng nhất, cả nhóm lại rảnh tay đánh.'],
  grove: [
    'Chém ba nhát là cây đổ về phía trước mặt bạn: đứng sau gốc cho thân cây đè lên quái.',
    'Lợn Lòi đã lao thì không biết rẽ: đứng trước gốc cây rồi né, nó húc vào cây là choáng.',
    'Ông Ba Mươi hay vồ người đứng lẻ nhất. Nấp sau cây, nó vồ trúng thân cây là choáng.',
    'Nghe cọp gầm thì chạy hẳn ra xa, hoặc áp sát rồi vòng ra sau lưng nó.',
  ],
  river: ['Nửa nhóm đứng cùng một mạn là bè dạt hết cỡ. Đợi quái vào vệt đá ngầm rồi hãy né.', 'Muốn vớt hàng trôi sông, phải lái bè lệch hẳn sang bên đó.'],
  village: [
    'Gõ ống tre thì dãy này mọc, dãy kia rút. Chờ quái bước lên luống rồi hãy gõ.',
    'Quái bị tre kẹp sẽ đứng chôn chân mấy giây và ăn đòn đau hơn.',
    'Vỏ Mộc Tinh cản nửa sát thương: làm tim nó hở ra rồi hãy dồn đòn.',
  ],
  fair: [
    'Đánh quả cầu gỗ cho lăn vào đám quái. Đòn càng nặng, cầu lăn càng mạnh.',
    'Cầu vào hố viền vàng là mọi quái choáng. Đừng để chúng đẩy cầu vào hố tím mà hồi máu.',
    'Cầu đỏ rực là do Đô Vật vừa đá: né khỏi vệt báo. Cầu thường thì không làm bạn đau.',
  ],
  pass: [
    'Đứng sát kiệu thì kiệu mới đi, càng đông càng nhanh, bạn cũng được hồi máu dần.',
    'Quái bám vào là kiệu đứng lại. Đuổi chúng ra trước khi kiệu bị kéo lùi.',
    'Đường tắt lắm phục kích, đường vòng có rương: tới ngã rẽ thì cả nhóm cùng chọn.',
  ],
  foxden: [
    'Đánh vào lư hương là khói phun ra: ai đứng trong khói cũng hoá gà, cả quái lẫn người.',
    'Hoá gà thì chạy nhanh, quái không thèm nhắm tới, lại chui vừa lỗ nhỏ trên vách.',
    'Hồ Tinh mê kiệu hoa: đưa kiệu tới bệ, nó nhảy xuống là lúc dồn đòn.',
  ],
};
/** phần lần hiện mẹo của chính tầng sắp vào */
const OWN = 0.75;

/** Mẹo cho tầng `n` của chương: phần lớn là mẹo của chính tầng, còn lại là mẹo chung và mẹo các tầng đã qua trong chương. */
export function tipFor(ch: ChapterId, n: number, solo: boolean, rand: () => number = Math.random): string {
  const own = CHAPTERS[ch].floors.slice(0, n).map((f) => OF_FLOOR[f.look] ?? []), here = own[n - 1];
  // chỉ một mẹo thì để chung, kẻo lần nào cũng thấy đúng câu đó
  const list = here.length > 1 && rand() < OWN ? here : [...COMMON, solo ? FALLEN.solo : FALLEN.team, ...own.flat()];
  return list[Math.floor(rand() * list.length)];
}
