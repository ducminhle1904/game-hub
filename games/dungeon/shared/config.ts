// Mọi con số cân bằng. Số ban đầu là điểm xuất phát, đo lại bằng tools/balance.ts rồi mới chỉnh.
import type { ChapterId } from './chapters.ts';
import type { ClassId, Elem, EnemyKind, ReactKind, RoomSettings, Shape, Slot, ZoneKind } from './types.ts';

export const TICK = 60, DT = 1 / TICK;
/** snapshot mỗi 3 tick = 20 Hz */ export const SNAP_EVERY = 3;
/** gộp 4 tick một tin input = 15 tin mỗi giây, giữ hạn mức Cloudflare */ export const INPUT_BATCH = 4;
/** giây vẽ lùi người khác và quái */ export const INTERP = 0.12;
/** cú nhảy của xương đồ tể: giây báo trước, trong đó khuỵu `crouch` giây rồi bay; cao `up` cộng `perM` mỗi mét, tối đa `maxUp` */
export const LEAP = { delay: 1.1, crouch: 0.5, up: 1.6, perM: 0.1, maxUp: 2.8 } as const;
export const MAX_PLAYERS = 4, AWAY_GRACE = 90, AWAY_GRACE_LOBBY = 30;
export const CELL = 4;
export const DEFAULTS: RoomSettings = { level: 1, chapter: 1 };

export const MOVE = {
  speed: 5.6, accel: 70, friction: 60, radius: 0.45,
  dashSpeed: 15, dashTime: 0.22, dashCd: 1.1, /** giây miễn thương từ lúc lướt */ iframe: 0.26,
  slow: 0.55, /** lực hất tắt dần mỗi giây */ knockDamp: 7,
};
/** hệ số tốc độ khi giơ khiên, khiêng đồ, giữ dây sáng, thành hồn ma, đang gục */
export const PACE = { block: 0.5, carry: 0.72, tether: 0.8, ghost: 1.1, down: 0.12 };

export interface SkillDef {
  name: string; desc: string; cd: number; dmg: number;
  /** đánh nặng: vỡ băng, nổ dấu, tăng thanh choáng */ heavy?: boolean;
  /** chiêu lao người theo hướng mặt tới hết `range`: client phải đoán trước */ lunge?: boolean; /** bay lên rồi cắm xuống chỗ ngắm */ soar?: boolean;
  /** tầm đặt chiêu tối đa */ range?: number; /** vùng đánh */ shape?: Shape; /** tốc độ đạn */ speed?: number;
  /** giây từ lúc bấm tới lúc trúng */ delay?: number; stun?: number; dur?: number; heal?: number; elem?: Elem;
}
export interface ClassDef {
  name: string; role: string; /** việc riêng khi giải đố */ verb: string; hp: number; color: number; skills: Record<Slot, SkillDef>;
  /** đánh gần */ melee?: boolean; /** chuột phải giơ khiên */ guard?: boolean; /** chuột phải nối dây với đồng đội */ tie?: boolean;
  /** cầm nguyên tố, đổi bằng chuột phải */ elem?: boolean; /** gót chân: đòn từ sau lưng đau gấp ngần này */ heel?: number; /** số nhịp đánh thường, thiếu = một */ combo?: number; /** nhịp cuối là đòn nặng, sát thương nhân `finish`; `sweep` = vùng riêng của nhịp đó */ finish?: number; sweep?: Shape;
  /** giữ chuột phải: đàn giữ nhịp, hay nhìn hoá đá */ beat?: boolean; gaze?: boolean;
  /** hình viên đạn đánh thường */ shot?: 'arrow' | 'light' | 'elem' | 'note' | 'charm'; /** bắn cần gạt từ xa */ pull?: boolean; /** soi ô an toàn quanh mình */ glimpse?: boolean;
  /** khiêng không chậm, ném đồ xa gấp ngần này */ porter?: number; /** phiến đá vừa rời vẫn lún thêm ngần này giây */ linger?: number; /** thấy mờ cầu ô tàng hình */ seePath?: boolean;
  /** đánh thường từ sau lưng quái đau gấp ngần này */ backstab?: number; /** đang lướt thì ô chông không đâm */ slip?: boolean;
  /** đạn đánh thường xuyên thêm tới tổng ngần này con */ through?: number; /** tên trúng gương thì gương xoay một nấc */ turnMirror?: boolean;
}
export const CLASS_IDS = ['warrior', 'mage', 'healer', 'archer', 'heracles', 'orpheus', 'medusa', 'perseus', 'odysseus', 'circe'] as const satisfies readonly ClassId[];
export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    name: 'Achilles', role: 'Đỡ đòn', verb: 'Giơ khiên chắn chông và tên cho người đi sau', hp: 140, color: 0x4f8fe0,
    melee: true, guard: true, combo: 3, finish: 1.7, sweep: { k: 'cone', r: 3.1, a: 2.6 }, heel: 1.25,
    skills: {
      a: { name: 'Giáo Ba Nhịp', desc: 'Đâm thẳng hai nhịp, nhịp ba quét rộng thành đòn nặng, đập vỡ quái đang đóng băng.', cd: 0.42, dmg: 17, shape: { k: 'line', l: 3.4, w: 1.2 } },
      b: { name: 'Khiên Hephaestus', desc: 'Giữ để chặn đòn phía trước, che cả người đứng sau. Chặn đủ nhiều thì cú Húc Khiên kế tiếp làm choáng lâu hơn.', cd: 0, dmg: 0 },
      q: { name: 'Húc Khiên', desc: 'Lao thẳng tới, giáng đòn nặng làm choáng mọi quái trên đường.', cd: 7, dmg: 26, heavy: true, stun: 1.2, lunge: true, range: 5, shape: { k: 'line', l: 5, w: 2 } },
      r: { name: 'Tiếng Thét Bên Hào', desc: 'Thét gọi quái xung quanh dồn về phía mình, đồng thời phủ giáp cho cả nhóm.', cd: 24, dmg: 0, dur: 4, shape: { k: 'circle', r: 9 } },
    },
  },
  mage: {
    name: 'Medea', role: 'Pháp sư', verb: 'Châm lửa vào chậu than từ xa', hp: 95, color: 0x9a6cf0,
    elem: true, shot: 'elem',
    skills: {
      a: { name: 'Tia Đuốc Phép', desc: 'Phóng tia phép từ ngọn đuốc, mang nguyên tố đang chọn.', cd: 0.5, dmg: 18, speed: 19, range: 16 },
      b: { name: 'Ba Mặt Hecate', desc: 'Đổi giữa lửa, băng và sét. Quái ướt gặp băng thì đóng băng, gặp sét thì sét lan cả đám.', cd: 0.3, dmg: 0 },
      q: { name: 'Vòng Bùa', desc: 'Vẽ vòng bùa phát nổ, mang nguyên tố đang chọn.', cd: 7, dmg: 22, range: 13, delay: 0.55, shape: { k: 'circle', r: 3 } },
      r: { name: 'Xe Rồng Helios', desc: 'Gọi xe rồng lao thẳng về phía ngắm, húc mỗi quái một đòn lửa nặng và để lại vệt cháy.', cd: 26, dmg: 65, heavy: true, elem: 'fire', range: 14, delay: 0.6, shape: { k: 'line', l: 14, w: 3.5 } },
    },
  },
  healer: {
    name: 'Asclepius', role: 'Trị thương', verb: 'Soi sáng ô an toàn quanh mình cho cả nhóm cùng thấy', hp: 95, color: 0x55c98a,
    tie: true, glimpse: true, shot: 'light',
    skills: {
      a: { name: 'Tia Sáng', desc: 'Bắn trúng quái thì hồi máu cho đồng đội yếu nhất gần đó.', cd: 0.48, dmg: 24, speed: 20, range: 15, heal: 0.6 },
      b: { name: 'Dây Rắn', desc: 'Giữ để nối dây với đồng đội và hồi máu liên tục. Quái chạm vào dây sẽ bị bỏng.', cd: 0, dmg: 14, range: 11, heal: 10 },
      q: { name: 'Suối Epidaurus', desc: 'Gọi dòng suối hồi máu cho đồng đội và làm ướt quái đứng trong đó.', cd: 9, dmg: 0, range: 11, dur: 6, heal: 9, shape: { k: 'circle', r: 3.2 } },
      r: { name: 'Chọc Giận Zeus', desc: 'Hồi nhiều máu, dựng đồng đội gục dậy, ngắt đòn quái quanh mình. Một giây sau, sét giáng xuống chỗ vừa đứng.', cd: 38, dmg: 30, heavy: true, elem: 'shock', heal: 50, delay: 1, shape: { k: 'circle', r: 9 } },
    },
  },
  archer: {
    name: 'Atalanta', role: 'Xạ thủ', verb: 'Bắn trúng cần gạt từ xa', hp: 90, color: 0xe8a13c,
    shot: 'arrow', pull: true,
    skills: {
      a: { name: 'Tên Săn', desc: 'Mũi tên bay nhanh, vươn tới tận đằng xa.', cd: 0.4, dmg: 20, speed: 27, range: 20 },
      b: { name: 'Táo Vàng', desc: 'Ném táo vàng dụ quái nhỏ gần đó bỏ mục tiêu mà chạy tới nhặt.', cd: 8, dmg: 0, range: 12, dur: 2, shape: { k: 'circle', r: 5 } },
      q: { name: 'Máu Đầu', desc: 'Đánh dấu quái quanh điểm ngắm. Đòn nặng kế tiếp vào chúng sẽ chí mạng và hồi máu.', cd: 8, dmg: 8, range: 18, dur: 6, shape: { k: 'circle', r: 3 } },
      r: { name: 'Mưa Tên Artemis', desc: 'Trút mưa tên xuống một vùng suốt ba giây.', cd: 24, dmg: 14, range: 16, dur: 3, shape: { k: 'circle', r: 4.2 } },
    },
  },
  heracles: {
    name: 'Heracles', role: 'Đấu sĩ', verb: 'Khiêng đồ vẫn chạy nhanh, ném cũng xa hơn', hp: 160, color: 0xc9512f,
    melee: true, combo: 2, finish: 33 / 22, sweep: { k: 'cone', r: 3, a: 1.5 }, porter: 1.5,
    skills: {
      a: { name: 'Chùy Gỗ Ô Liu', desc: 'Vung chùy quét rộng rồi bổ tiếp một nhịp nặng hất tung quái.', cd: 0.7, dmg: 22, shape: { k: 'cone', r: 2.8, a: 2.2 } },
      b: { name: 'Quật Ngã', desc: 'Nhấc bổng quái nhỏ, quái đang đóng băng hay tượng đá rồi ném tới chỗ ngắm. Gặp quái lớn thì đấm một cú thật nặng.', cd: 5, dmg: 34, range: 9, dur: 3, heavy: true, shape: { k: 'circle', r: 1.6 } },
      q: { name: 'Chẻ Núi', desc: 'Nện chùy cho đất nứt thẳng về phía ngắm, hất tung mọi quái trên đường. Quái lớn nhanh choáng.', cd: 8, dmg: 26, heavy: true, range: 9, shape: { k: 'line', l: 9, w: 2.4 } },
      r: { name: 'Gánh Trời', desc: 'Đỡ lấy bầu trời: ai đứng dưới vòm không mất máu. Hết giờ trời sập xuống, quái trong vòm ăn đòn rất nặng.', cd: 36, dmg: 72, heavy: true, dur: 1.8, shape: { k: 'circle', r: 6.5 } },
    },
  },
  orpheus: {
    name: 'Orpheus', role: 'Hỗ trợ', verb: 'Bước khỏi phiến đá rồi, phiến vẫn lún thêm một lúc', hp: 105, color: 0xf08bb4,
    shot: 'note', beat: true, linger: 5,
    skills: {
      a: { name: 'Nốt Nhạc', desc: 'Gảy nốt nhạc trúng quái rồi nảy sang con khác.', cd: 0.45, dmg: 17, speed: 20, range: 15 },
      b: { name: 'Giữ Nhịp', desc: 'Giữ để gảy đàn, giúp đồng đội đứng gần hồi chiêu nhanh hơn. Nhịp thứ tư toả sóng đánh quái quanh mình.', cd: 0, dmg: 0, range: 7 },
      q: { name: 'Sông Lethe', desc: 'Dẫn sông quên chảy về phía ngắm. Quái chạm nước thì ngủ và bị trói chung một dây. Đòn nặng đánh thức chúng sẽ chí mạng.', cd: 9, dmg: 0, dur: 4, range: 9, shape: { k: 'line', l: 9, w: 2.4 } },
      r: { name: 'Đừng Ngoảnh Lại', desc: 'Hồi máu cả nhóm, gọi người gục đứng dậy theo sau như chiếc bóng, kéo theo đoàn hồn đánh quái trên đường mình vừa đi. Nhớ đừng ngoảnh lại nhìn bạn.', cd: 30, dmg: 0, heal: 45, dur: 4, shape: { k: 'circle', r: 12 } },
    },
  },
  medusa: {
    name: 'Medusa', role: 'Khống chế', verb: 'Không cần khăn vẫn thấy mờ lối đi trong phòng Khăn Bịt Mắt', hp: 125, color: 0xa4c639,
    melee: true, gaze: true, seePath: true, combo: 3, sweep: { k: 'line', l: 5.5, w: 1 },
    skills: {
      a: { name: 'Rắn Cắn', desc: 'Bầy rắn mổ hai nhịp để lại nọc độc, nhịp ba phóng thẳng xuyên qua cả hàng và làm nọc nổ tung.', cd: 0.4, dmg: 19, shape: { k: 'cone', r: 3.4, a: 1.2 } },
      b: { name: 'Hé Mắt', desc: 'Giữ để nhìn chằm chằm. Quái bị nhìn đủ lâu sẽ hoá đá.', cd: 0, dmg: 0, dur: 3, shape: { k: 'cone', r: 7, a: 0.6 } },
      q: { name: 'Ổ Rắn', desc: 'Thả rắn luồn dưới đất tới cắn bốn quái gần nhất: trúng độc và bị quấn chân.', cd: 8, dmg: 24, delay: 0.8, dur: 1.2, shape: { k: 'circle', r: 7.5 } },
      r: { name: 'Tháo Khăn', desc: 'Tháo khăn che mắt: mọi quái trong tầm nhìn quanh mình trúng đòn và hoá đá. Quái nhỏ chết lúc hoá đá để lại tượng ném được.', cd: 18, dmg: 29, dur: 2.5, shape: { k: 'circle', r: 7.5 } },
    },
  },
  perseus: {
    name: 'Perseus', role: 'Sát thủ', verb: 'Lướt qua ô chông mà không bị đâm', hp: 125, color: 0x6cc9e6,
    melee: true, backstab: 1.5, slip: true,
    skills: {
      a: { name: 'Lưỡi Liềm Harpe', desc: 'Chém thoăn thoắt, đánh từ sau lưng quái càng đau.', cd: 0.3, dmg: 17, shape: { k: 'cone', r: 2.3, a: 1.4 } },
      b: { name: 'Mũ Hades', desc: 'Tàng hình một lúc. Đòn đầu tiên khi hiện ra là đòn nặng, gây gấp đôi sát thương.', cd: 5, dmg: 0, dur: 3 },
      q: { name: 'Khiên Gương', desc: 'Giơ gương hất đạn về phía kẻ bắn, đỡ đòn cận chiến và làm choáng kẻ ra đòn.', cd: 4, dmg: 0, dur: 1.5 },
      r: { name: 'Giáng Đòn Từ Trời', desc: 'Bay vút lên rồi bổ xuống chỗ ngắm bằng một đòn nặng.', cd: 14, dmg: 110, range: 11, dur: 0.9, soar: true, heavy: true, shape: { k: 'circle', r: 3 } },
    },
  },
  odysseus: {
    name: 'Odysseus', role: 'Gài bẫy', verb: 'Bắn trúng gương để xoay gương một nấc', hp: 110, color: 0x2fa3a3,
    shot: 'arrow', through: 3, turnMirror: true,
    skills: {
      a: { name: 'Cung Ithaca', desc: 'Mũi tên nặng, xuyên qua tối đa ba quái.', cd: 0.74, dmg: 37, speed: 24, range: 20 },
      b: { name: 'Vò Dầu', desc: 'Ném vò dầu làm quái chậm lại. Dầu gặp lửa thì bùng cháy lan rộng.', cd: 6, dmg: 0, range: 12, dur: 9, shape: { k: 'circle', r: 2.8 } },
      q: { name: 'Bẫy Dây', desc: 'Gài bẫy dưới sàn, một con giẫm phải là cả đám quanh đó bị trói.', cd: 6, dmg: 13, range: 8, dur: 30, shape: { k: 'circle', r: 1.6 } },
      r: { name: 'Ngựa Gỗ', desc: 'Dựng ngựa gỗ dụ quái xúm lại rồi nổ tung về phía trước.', cd: 20, dmg: 110, range: 8, dur: 4, heavy: true, shape: { k: 'circle', r: 4 } },
    },
  },
  circe: {
    name: 'Circe', role: 'Biến hình · Gọi thú', verb: 'Biến thùng gỗ thành lợn, tự chạy tới phiến đá', hp: 115, color: 0xd0405f,
    shot: 'charm',
    skills: {
      a: { name: 'Tia Phép', desc: 'Vung đũa bắn một tia phép vào quái.', cd: 0.45, dmg: 16, speed: 19, range: 15 },
      b: { name: 'Rượu Thuốc', desc: 'Đổ vũng rượu làm quái ướt sũng và chậm lại.', cd: 7, dmg: 0, range: 11, dur: 5, shape: { k: 'circle', r: 2.8 } },
      q: { name: 'Hoá Lợn', desc: 'Biến quái thành lợn chạy tán loạn. Đòn nặng trúng lợn sẽ chí mạng.', cd: 7, dmg: 0, range: 12, dur: 4, shape: { k: 'circle', r: 2.2 } },
      r: { name: 'Bầy Thú Aeaea', desc: 'Gọi hai con sói và một con sư tử lao vào cắn xé quái.', cd: 24, dmg: 0, dur: 15 },
    },
  },
};
/** nghỉ lâu hơn chừng này giữa hai nhát thì combo giáo về nhịp đầu */
export const COMBO_GAP = 1.2;
/** Khiên: chặn trong góc `arc` phía trước, giảm `cut` sát thương, mỗi điểm chặn tốn `cost` sức khiên, hết thì vỡ `broken` giây. `cover`: đồng đội đứng sau trong tầm này cũng được che đạn. */
export const GUARD = { arc: 2.4, cut: 0.85, cost: 0.9, regen: 14, broken: 3, cover: 2.4, /** chặn được ngần này sát thương (trước khi giảm) thì khiên nạp đầy: cú Húc kế tiếp choáng lâu gấp `stunMul` */ charge: 60, stunMul: 1.5 };
/** đòn lệch hướng mặt quá ngần này (rad) là đánh vào gót */ export const HEEL_ARC = (Math.PI * 2) / 3;
/** nhịp ba của giáo: quét nón, đòn nặng, sát thương nhân `mul` */ export const SWEEP = { shape: CLASSES.warrior.sweep!, mul: CLASSES.warrior.finish! };
/** Asclepius ở mức Khó khi đi nhóm: phần máu còn hồi được của Tia sáng (`a`) và của ba chiêu kia. Cả nhóm chỉ mất 5 đến 10 máu mỗi giây, để nguyên thì nhóm có Asclepius gần như không thể thua, nhóm thiếu gần như không thể thắng */ export const MEND_HARD = { a: 0.15, rest: 0.5 };
/** Heracles: `grab` tầm nhấc phía trước (nửa góc `arc`), không trúng gì thì hồi `miss`, `punch` đấm quái lớn; `lion` phần sát thương còn nhận khi khoác da sư tử; `stagger` thanh choáng của Bổ chùy; phép Búa núi: vòng rộng `maulR`, làm chậm `maulSlow` giây */
export const HERCULES = { grab: 2.2, arc: 1.2, miss: 0.5, punch: 17, up: 2.4, lion: 0.4, stagger: 13, maulR: 1.3, maulSlow: 3, /** giữ quái tinh nhuệ đóng băng, hoá đá tối đa từng này giây */ bigHold: 1.2, /** nhịp chùy thứ hai và Chẻ Núi hất tung từng này giây */ toss: 0.8, /** mũi khe nứt chạy từng này m/giây */ quake: 15 };
/** Gánh Trời: đi còn `pace` tốc độ; trời sập hất tung `toss` giây, tinh nhuệ và trùm cộng `stagger` choáng */
export const SKY = { pace: 0.35, toss: 1, stagger: 20};
/** phép Da Sư Tử Nemea: máu dưới `under` thì tự khoác da `dur` giây, `cd` giây mới lại được */
export const LION = { under: 0.35, dur: 5, cd: 40 };
/** hất tung: bay cao `up` m, quái từ `heavy` trở lên không bay mà cộng `stagger` choáng */
export const TOSS = { up: 1.7, heavy: 30, stagger: 15 };
/** Achilles: hào trước mặt `l` × `w` m, `dur` giây; quái đứng trong chạy chậm theo `STATUS.chillSlow` */ export const ACHILLES = { l: 6, w: 1.2, dur: 4 };
/** Atalanta: trong lúc mưa tên, tối đa `max` quái mang dấu đứng ngoài vòng chịu `dmg` mỗi nhịp mưa */ export const ATALANTA = { dmg: 7, max: 4 };
/** Orpheus: nốt nhạc nảy trong `bounce` m; giữ nhịp cho hồi chiêu nhanh thêm `haste`; ru: tinh nhuệ ngủ `elite` giây, trùm cộng `boss` choáng; bóng theo sau: `grace` giây đầu chưa tính, nhìn quá `look` giây trong nửa góc `half` thì bóng trở về */
export const ORPHEUS = { bounce: 5, haste: 0.2, elite: 1.5, boss: 15, grace: 0.6, look: 0.35, half: (35 * Math.PI) / 180,
  /** giữ đàn: mỗi `beat` giây một nhịp, nhịp thứ tư toả sóng `swell` */ beat: 0.6, swell: { r: 7, dmg: 14 },
  /** Sông Lethe: chảy hết chiều dài trong `flow` giây */ flow: 0.4,
  /** đoàn hồn: chờ `delay` giây, đi `dur` giây, mỗi `tick` giây đánh `dmg`, dải rộng `w` dài `len` m */ train: { delay: 0.8, dur: 5, tick: 0.5, dmg: 9, w: 2.6, len: 6 } };
/** Medusa: nọc `venom` mỗi giây trong `venomDur` giây (phép Nọc đặc nhân `venomMul`); nhìn đủ `need` giây thì hoá đá (tinh nhuệ `elite` giây), trùm cộng `bossGaze` choáng mỗi giây, Tháo khăn cộng `bossR` */
export const MEDUSA = { venom: 7, venomDur: 3, venomMul: 1.5, need: 0.8, elite: 2.5, bossGaze: 20, bossR: 30, /** Tháo khăn: quay mặt xong mới đá */ turn: 1, /** sát thương nhịp ba (xuyên) */ pierce: 22, /** Ổ Rắn cắn tối đa từng này con; không có con nào thì hồi lại `miss` giây */ asps: 4, miss: 1 };
/** tượng đá ném được: trúng `dmg` trong vòng `r` m, tồn tại `ttl` giây, tối đa `max` món mỗi phòng */
export const IDOL = { dmg: 40, r: 2, ttl: 10, max: 3 };
/** Perseus: `front` nửa góc mặt trước của quái (ngoài đó là đánh lưng); `ambush` nhân sát thương đòn ra khỏi Mũ Hades; gương bật đạn nhân `reflect` (phép Khiên Athena: `aegis`, giơ thêm `aegisDur` giây), đỡ đòn gần trong `reach` m còn `cut` sát thương, choáng kẻ đánh `stun` giây, trùm cộng `boss` choáng */
export const PERSEUS = { front: Math.PI / 3, ambush: 2, reflect: 2, aegis: 3, aegisDur: 0.6, reach: 3.5, cut: 0.5, stun: 0.8, boss: 15, /** hố đáp: quái trong vòng chạy chậm từng này giây */ slow: 2 };
/** Odysseus: bẫy sập được sau `arm` giây, quái vào `trip` m thì trói `hold` giây (tinh nhuệ `elite`), trùm cộng `boss` choáng, tối đa `max` cái; ngựa gỗ dụ trong `pull` m; phép Mười hai rìu cộng `axe` mỗi con đã xuyên */
export const ODYSSEUS = { arm: 0.4, trip: 1.1, hold: 2, elite: 1, boss: 20, max: 2, pull: 9, axe: 0.25, /** ngựa nổ thành nón phía trước: tầm, góc cả nón (rad) */ cone: { k: 'cone', r: 6, a: 1.8 } as const };
/** Circe: lợn tinh nhuệ `elite` giây, trùm cộng `boss` choáng, mất `heal` phần máu tối đa thì trở lại; thú chạy `speed` m/giây; phép Bầy đông ở lâu thêm `herd` giây; `crate` tốc độ thùng lợn */
export const CIRCE = { elite: 1.5, boss: 15, heal: 0.3, speed: 6, herd: 3, crate: 2.5, wolf: { dmg: 13, cd: 0.8 }, lion: { dmg: 26, cd: 1.2 }, /** sư tử vồ cú đầu: báo từng này giây rồi mới trúng */ pounce: 0.5, /** lợn trong vũng rượu của chính mình lâu thêm */ wine: 1.5 };
/** Xe rồng Helios: mũi xe chạy `speed` m/giây, cứ `gap` mét để lại một vùng lửa */ export const HELIOS = { speed: 28, gap: 3.6, fireR: 1.75, fireDur: 2.5 };
/** sét của Chọc giận Zeus */ export const ZEUS = { r: 4 };

// ── Trạng thái và phản ứng ──
/** giây mỗi trạng thái bám trên quái */ export const STATUS = { wet: 5, oiled: 6, burn: 4, frozen: 2.4, chill: 3, mark: 6, burnDps: 9, chillSlow: 0.6, oilSlow: 0.6 };
export interface ReactDef { name: string; dmg: number; r: number; stun?: number; stagger: number }
export const REACTS: Record<ReactKind, ReactDef> = {
  conduct: { name: 'Lan Sét', dmg: 20, r: 5, stun: 1.5, stagger: 22 },
  freeze: { name: 'Đóng Băng', dmg: 0, r: 0, stagger: 15 },
  shatter: { name: 'Vỡ Tan', dmg: 48, r: 2.6, stagger: 30 },
  blaze: { name: 'Bùng Cháy', dmg: 24, r: 3, stagger: 18 },
  crit: { name: 'Chí Mạng', dmg: 0, r: 0, stagger: 25 },
  rupture: { name: 'Nổ Nọc', dmg: 18, r: 3, stagger: 18 },
  resonate: { name: 'Ngân Vỡ', dmg: 26, r: 4, stagger: 20 },
  wire: { name: 'Dẫn Dây', dmg: 16, r: 0, stagger: 15 },
  slam: { name: 'Đập Rơi', dmg: 30, r: 2.6, stun: 0.6, stagger: 25 },
};
/** một con chỉ nổ nọc tối đa một lần mỗi `RUPTURE.gap` giây; con bị lan dính nọc `venom` giây */
export const RUPTURE = { gap: 1, venom: 3 };
/** Hai người khác nhau tạo và kích nổ thì nhân thêm. crit: nhân sát thương đòn nặng, hồi máu người đánh. */
export const DUO = 1.5, CRIT = { mul: 2, heal: 15 };
/** đòn nặng thường cộng thanh choáng */ export const HEAVY_STAGGER = 12;
export const ZONES: Record<ZoneKind, { tick: number; dmg: number }> = {
  oil: { tick: 0.4, dmg: 0 }, fire: { tick: 0.4, dmg: 5 }, spring: { tick: 0.5, dmg: 0 }, rain: { tick: 0.5, dmg: 14 }, frost: { tick: 0.5, dmg: 2 }, snare: { tick: 0.1, dmg: 0 }, horse: { tick: 0.5, dmg: 0 }, wine: { tick: 0.5, dmg: 0 }, apple: { tick: 0.5, dmg: 0 },
};

// ── Quái ──
export interface EnemyDef { name: string; hp: number; speed: number; r: number; dmg: number; /** giây gồng, ít nhất 0,5 để còn né */ windup: number; reach: number; cd: number; /** hất và choáng yếu đi theo hệ số này */ mass: number; elite?: boolean; /** quái đặc biệt: số con theo SCALE.few, không theo hệ số đông của mức khó */ few?: true; /** trùm: máu theo SCALE.boss, có thanh máu riêng, do bộ phận trùm điều khiển */ boss?: true }
export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  minion: { name: 'Lính Xương', hp: 54, speed: 3.3, r: 0.5, dmg: 17, windup: 0.55, reach: 1.9, cd: 1, mass: 1 },
  shooter: { name: 'Lính Nỏ Xương', hp: 45, speed: 2.9, r: 0.5, dmg: 22, windup: 0.75, reach: 13, cd: 1.6, mass: 1 },
  guard: { name: 'Vệ Binh Xương', hp: 101, speed: 2.5, r: 0.6, dmg: 36, windup: 0.85, reach: 2.6, cd: 1.4, mass: 2 },
  caster: { name: 'Pháp Sư Xương', hp: 70, speed: 2.4, r: 0.5, dmg: 32, windup: 1, reach: 12, cd: 2, mass: 1 },
  skull: { name: 'Đầu Lâu Nổ', hp: 22, speed: 5, r: 0.45, dmg: 40, windup: 0.6, reach: 1.4, cd: 9, mass: 0.6 },
  brute: { name: 'Đồ Tể Xương', hp: 505, speed: 2.7, r: 0.9, dmg: 36, windup: 0.95, reach: 3.4, cd: 1.6, mass: 5, elite: true },
  king: { name: 'Vua Xương', hp: 4500, speed: 2.6, r: 1.5, dmg: 38, windup: 1, reach: 4.6, cd: 1.4, mass: 30, elite: true, boss: true },
  pile: { name: 'Đống Xương', hp: 180, speed: 0, r: 1, dmg: 0, windup: 1, reach: 0, cd: 9, mass: 99 },
  mimic: { name: 'Xương Đội Lốt', hp: 190, speed: 3.6, r: 0.55, dmg: 24, windup: 0.6, reach: 2.1, cd: 1.1, mass: 2 },
  lurker: { name: 'Bóng Ẩn', hp: 40, speed: 2.6, r: 0.5, dmg: 16, windup: 0.8, reach: 1.9, cd: 1.8, mass: 1 },
  eel: { name: 'Cá Xương', hp: 190, speed: 5, r: 0.55, dmg: 21, windup: 0.7, reach: 5, cd: 2, mass: 1.4, few: true },
  hooker: { name: 'Thợ Kéo Chài', hp: 280, speed: 2.6, r: 0.55, dmg: 14, windup: 0.9, reach: 9, cd: 3.4, mass: 1.5, few: true },
  turtle: { name: 'Cụ Rùa Đội Bia', hp: 2300, speed: 3.6, r: 1.6, dmg: 30, windup: 1.1, reach: 4, cd: 1.6, mass: 30, elite: true, boss: true },
  watch: { name: 'Mõ Canh', hp: 70, speed: 1.6, r: 0.5, dmg: 9, windup: 0.7, reach: 1.9, cd: 1.6, mass: 1, few: true },
  lull: { name: 'Bà Ru', hp: 80, speed: 0, r: 0.6, dmg: 10, windup: 1, reach: 3.5, cd: 3.5, mass: 30, few: true },
  general: { name: 'Tướng Ngủ', hp: 420, speed: 2.5, r: 0.8, dmg: 28, windup: 0.9, reach: 3.6, cd: 1.6, mass: 5, elite: true },
  shade: { name: 'Bóng Đứng Gác', hp: 40, speed: 0, r: 0.5, dmg: 0, windup: 1, reach: 0, cd: 9, mass: 99 },
  moth: { name: 'Thiêu Thân Xương', hp: 24, speed: 4, r: 0.4, dmg: 0, windup: 1.2, reach: 1, cd: 1, mass: 0.6, few: true },
  blower: { name: 'Ma Thổi Đèn', hp: 60, speed: 3, r: 0.45, dmg: 16, windup: 1, reach: 9, cd: 7, mass: 1, few: true },
  keeper: { name: 'Kẻ Dắt Hồn', hp: 3200, speed: 3.4, r: 1.1, dmg: 38, windup: 1.3, reach: 4, cd: 1.5, mass: 30, elite: true, boss: true },
  longarm: { name: 'Bóng Dài', hp: 380, speed: 2.3, r: 0.7, dmg: 40, windup: 0.65, reach: 9, cd: 1, mass: 4, elite: true, few: true },
  // Chương 3
  boar: { name: 'Lợn Lòi', hp: 160, speed: 3.4, r: 0.7, dmg: 30, windup: 0.9, reach: 9, cd: 3, mass: 3, few: true },
  tranh: { name: 'Ma Trành', hp: 70, speed: 2.4, r: 0.5, dmg: 0, windup: 3, reach: 14, cd: 6, mass: 1, few: true },
  tiger: { name: 'Ông Ba Mươi', hp: 2500, speed: 4.2, r: 1.3, dmg: 30, windup: 1, reach: 4, cd: 1.5, mass: 30, elite: true, boss: true },
  frog: { name: 'Ếch Ương', hp: 120, speed: 2.6, r: 0.6, dmg: 24, windup: 1.1, reach: 8, cd: 2.5, mass: 1.5, few: true },
  poler: { name: 'Ma Chống Sào', hp: 200, speed: 2.6, r: 0.55, dmg: 22, windup: 1, reach: 4, cd: 2, mass: 1.5, few: true },
  drummer: { name: 'Phường Gõ Tre', hp: 90, speed: 3, r: 0.5, dmg: 12, windup: 1.2, reach: 1.9, cd: 4, mass: 1, few: true },
  root: { name: 'Rễ Cái', hp: 180, speed: 0, r: 0.8, dmg: 28, windup: 1, reach: 1.8, cd: 3, mass: 99 },
  treant: { name: 'Mộc Tinh', hp: 5000, speed: 0, r: 2, dmg: 33, windup: 1.1, reach: 24, cd: 2.8, mass: 99, elite: true, boss: true },
  // Chương 4: số gốc lấy theo loài cùng vai ở chương 3
  wrestler: { name: 'Đô Vật', hp: 220, speed: 3, r: 0.75, dmg: 30, windup: 0.9, reach: 2.6, cd: 2.5, mass: 3, few: true },
  masker: { name: 'Ma Mặt Nạ', hp: 90, speed: 3.2, r: 0.5, dmg: 20, windup: 0.8, reach: 2.2, cd: 2, mass: 1, few: true },
  snatcher: { name: 'Quỷ Cướp Dâu', hp: 190, speed: 3.6, r: 0.5, dmg: 18, windup: 0.7, reach: 1.9, cd: 1.6, mass: 1, few: true },
  roller: { name: 'Quỷ Lăn Đá', hp: 160, speed: 2.4, r: 0.65, dmg: 30, windup: 1.1, reach: 12, cd: 4, mass: 2, few: true },
  vixen: { name: 'Cáo Con', hp: 100, speed: 4.2, r: 0.55, dmg: 20, windup: 0.7, reach: 5, cd: 2.2, mass: 1, few: true },
  singer: { name: 'Bóng Áo Trắng', hp: 80, speed: 2.4, r: 0.5, dmg: 0, windup: 2.5, reach: 11, cd: 6, mass: 1, few: true },
  fox: { name: 'Hồ Tinh', hp: 4500, speed: 4.4, r: 1.3, dmg: 32, windup: 1, reach: 4, cd: 1.6, mass: 30, elite: true, boss: true },
};
/** Thanh choáng đầy 100 thì gục `groggy` giây và ăn thêm `more` sát thương. Chỉ quái elite. */
export const STAGGER = { groggy: 5, more: 1.4, decay: 3 };
/** theo số người 1..4 */
export const SCALE = { count: [1, 1.55, 2.55, 3.6], hp: [1, 1.25, 1.7, 2.2], boss: [0.9, 1.9, 3.4, 4.9], dmg: [1, 1.15, 1.3, 1.45], /** số đồ tể tối đa mỗi đợt */ brutes: [1, 2, 2, 3], /** số quái `few` theo số người; mức Dễ nhân thêm `easyFew` */ few: [1, 1.3, 1.7, 2.2], easyFew: 0.7, /** hồi chiêu của quái và vua: đông người thì ra đòn dày hơn */ haste: [1, 0.85, 0.62, 0.34] };
/** theo mức khó 0..2 */ export const LEVEL = {
  hp: [0.8, 1, 1.25], dmg: [0.65, 1, 1.22],
  /** nhân số quái mỗi đợt, theo số người 1..4 */ count: [[0.7, 1, 1.5, 2], SCALE.count, SCALE.count],
  /** trần quái còn sống để đợt thả thêm, theo số người */ alive: [[5, 7, 9, 12], [24, 24, 24, 24], [24, 24, 24, 24]],
  /** giây nghỉ trước đợt sau */ rest: [1, 0, 0],
  /** nhân thời gian gồng */ windup: [1.2, 1, 1],
  /** nhân hồi chiêu của quái, `bossCd` của trùm */ cd: [1.3, 1, 1], bossCd: [1.6, 1, 1],
};
/** lửa hồn: cả nhóm gục hết thì mất một, chơi lại từ cửa phòng đang đánh với `hp` máu. start = số lúc đầu lượt, chương và mức nào khác thì ghi ở `CHAPTER_HARD` */
export const SOULS = { start: 3, hp: 0.6 };
const FULL = [SOULS.start, SOULS.start, SOULS.start];
/** Độ khó riêng của từng chương. hp, cd: máu quái và hồi chiêu nhân thêm vào `LEVEL` ở mức Khó, theo số người 1..4; mid: như vậy ở mức Vừa, thiếu = 1. floor: máu quái ở Khó nhân thêm theo tầng, thiếu = 1. souls: lửa hồn đầu lượt theo mức 0..2. Không tăng sát thương, không thêm quái. */
export const CHAPTER_HARD: Record<ChapterId, { hp: number[]; cd: number[]; souls: number[]; floor?: number[]; mid?: { hp: number[]; cd: number[] } }> = {
  1: { hp: [1, 0.93, 0.7, 0.75], cd: [1, 1.15, 0.9, 1.6], souls: FULL },
  2: { hp: [1.08, 1.18, 0.85, 0.83], cd: [1, 0.75, 0.6, 1.55], souls: FULL },
  3: { hp: [1, 1.1, 1.3, 1.4], cd: [1, 0.46, 0.28, 0.28], souls: FULL, mid: { hp: [1.05, 1.1, 1.2, 1.25], cd: [1.4, 0.7, 0.58, 0.42] } },
  4: { hp: [1.45, 1.95, 1.8, 1.75], cd: [0.4, 0.2, 0.15, 0.2], floor: [1, 1.25, 1], souls: FULL, mid: { hp: [1.35, 1.7, 1.55, 1.5], cd: [0.4, 0.2, 0.15, 0.2] } },
};
/** Sát thương của một loài nhân riêng theo chương: đồ tể đánh 73,7% máu class yếu nhất, quá trần 70%; chương 1 và 2 giữ số cũ. */
export const CHAPTER_DMG: Partial<Record<ChapterId, Partial<Record<EnemyKind, number>>>> = { 3: { brute: 0.94 }, 4: { brute: 0.94 } };
/** hệ số riêng của chương cho lượt này, 1 ở mức Dễ */
export const hardOf = (k: 'hp' | 'cd', chapter: ChapterId, level: number, size: number): number => ((level === 2 ? CHAPTER_HARD[chapter] : level === 1 ? CHAPTER_HARD[chapter].mid : undefined)?.[k][size - 1] ?? 1);
/** lửa hồn đầu lượt */
export const soulsOf = (chapter: ChapterId, level: 0 | 1 | 2): number => CHAPTER_HARD[chapter].souls[level];
/** Đường Rước Đèn: cả tầng chung một cây đèn, quái chỉ mất máu trong ánh đèn (server/lantern.ts). */
export const LANTERN = {
  /** bán kính sáng (m) khi khiêng, nằm đất, treo cột; mỗi thiêu thân bám lấy đi `moth` mét, không dưới `min` */
  radius: { carry: 6, ground: 7, hung: 9 }, moth: 1, min: 3.5,
  /** hệ số tốc độ của quái ngoài ánh đèn */ darkPace: 0.6,
  /** giây đèn tắt rồi tự cháy lại; đang khiêng thì nhanh hơn */ out: 4, outCarried: 2,
  /** đèn ném rơi cách cột chừng này thì tự treo */ snap: 1.2,
  /** không ai trong `near` mét suốt `lost` giây thì đèn tự về cột */ near: 14, lost: 10,
  /** thiêu thân: giây lượn quanh đèn trước khi bám */ orbit: 1.2,
  /** kẻ thổi đèn: hình quạt dài `range`, góc `arc` (rad), đứng cách đèn trong khoảng `keep` mét */ blow: { range: 9, arc: 0.7, keep: [6, 9] },
  /** bóng dài: tay `min` m khi sát đèn tới `max` m khi cách đèn `at` m, bề ngang cú chém; người gần hơn `sweep` thì quét vòng */
  reach: { min: 3, max: 9, at: 12, w: 1.6, sweep: 3, sweepR: 3.4, sweepWindup: 0.6 },
  /** Kẻ Dắt Hồn (server/keeper.ts): `phases` = mốc máu sang đoạn 2, 3; `margin` = tâm hắn cách tường ít nhất chừng này */
  keeper: {
    phases: [0.65, 0.3], margin: 1.6, /** số lính mỗi lần gọi (đoạn 1 và đầu đoạn 3), giây đầu trận trước lần gọi đầu */ call: 2, callAt: 7,
    /** chuông: sóng vành khăn, sát hắn hơn `r0` là an toàn */ ring: { r0: 3.5, r1: 11, windup: 1.3, dmg: 34 },
    /** tay xương dưới chân một người, rồi dưới chân người khác (xem `group`) */ hand: { r: 1.7, windup: 1, dmg: 28 },
    /** theo số người 1..4: số bàn tay thêm dưới chân người khác, giây giữa hai bàn, hệ số quãng nghỉ sau đòn */ group: { hands: [0, 1, 2, 3], gap: [1, 1, 0.6, 0.45], rest: [1, 1, 0.3, 0.15] },
    /** chia bóng: dồn vào giữa `gather` m/giây, lướt ra cột `glide` giây, đứng cách cột `post` m; quá `limit` giây không ai tìm ra thì rung chuông rồi đổi chỗ; đánh trúng thật thì choáng `stun` giây; `rest` giây đánh thường giữa hai lần chia */
    split: { gather: 18, glide: 0.8, post: 1.8, limit: 14, stun: 5, rest: 8 }, burst: { r: 3, windup: 0.8, dmg: 28 },
    /** chộp người khiêng đèn: lao theo đường thẳng, không quá `len` m, `fly` giây cuối của lúc báo là cú lao */ grab: { len: 10, w: 2.2, windup: 0.9, fly: 0.35, dmg: 38 },
    /** đèn đổi tay: `sec` giây quay sang người mới, đánh từ sau lưng đau gấp `mul` */ turn: { sec: 1.5, mul: 1.3 },
    /** đèn nằm hay treo quá `idle` giây thì hắn tới cúi nhặt `sec` giây, ăn đòn gấp `mul`; nhặt được thì đèn tắt `out` giây */ bend: { idle: 4, sec: 1.5, mul: 1.5, reach: 2, out: 4 },
  },
  /** bóng in cửa: chiều dài và sai số che ổ khoá của vệt bóng, giây phải che đủ cả ba */ shadow: { len: 7, tol: 0.8, hold: 1 },
} as const;

/** quái sống cùng lúc tối đa: giữ 60 FPS và mạng nhẹ */ export const MAX_FOES = 24;

export const BOSS = {
  /** mốc máu chuyển đoạn */ phases: [0.65, 0.3],
  /** rã xương: phải phá mọi đống trong `window` giây kể từ đống đầu, không thì chúng liền lại; quá `limit` giây thì vua hồi `heal` máu */
  split: { window: 8, windowSolo: 12, limit: 28, heal: 0.08 },
  /** khiên bóng tối ở đoạn 2: thắp đủ chậu than thì mất khiên `open` giây */
  dark: { open: 18, need: [2, 2, 3, 4] },
  stackDmg: 56, spreadDmg: 42,
};

// ── Điện Ngủ ──
export const SLEEP = {
  /** nhân số quái thường của mỗi cụm theo số người, `easy` nhân thêm ở mức Dễ; `max` = quái sống tối đa mỗi phòng */
  count: [1, 1.3, 1.6, 1.9], easy: 0.7, max: 20,
  /** bán kính tiếng ồn, m: đánh thường, chiêu Q, tuyệt chiêu, bình dầu, thùng nổ */
  noise: { a: 4, q: 7, r: 14, oil: 4, barrel: 12 },
  /** nghe một tiếng thì cựa mình ngần này giây; nghe tiếng nữa trong lúc đó là dậy. `rise` giây đứng dậy, đòn lên kẻ đang ngủ nhân `mul` */
  stir: 4, rise: 0.6, mul: 2,
  /** Mõ Canh: vùng nhìn, giây thấy người thì gõ mõ, giây gõ, tầm đánh thức, giây ngó nghiêng, giây đầu vào phòng chưa nhìn */
  view: { r: 7, a: Math.PI / 3, see: 0.35 }, alarm: { wind: 1.5, r: 12 }, look: 3, grace: 1.5,
  /** Bà Ru: tầm ru ngủ say, người lại gần ngần này thì đánh, vòng ru, giây bị chậm */
  lull: { deep: 5, near: 4, ring: 3.5, slow: 2 },
  /** Tướng Ngủ: giữ E `time` giây trong tầm `range` để trộm chìa, chạm trong tầm `touch` để nhặt; tiếng gầm và đòn nện đường thẳng */
  steal: { time: [1.5, 2, 2.5], range: 1.7, touch: 1.2 }, roar: { r: 4, push: 10, dmg: 10, wind: 1 }, slam: { l: 5.5, w: 2, wind: 1, mul: 1.2 },
  /** Tướng Ngủ gọi lính: lần đầu khi gầm, lần hai khi còn dưới `half` máu (đợt viết cho 1 người mức Vừa), hiện cách người chơi ít nhất `far` m, chỉ ra thêm khi số con đang đánh còn dưới `alive` (theo số người) */
  rage: { half: 0.5, far: 5, alive: [5, 7, 10, 12], /** mỗi lượt ra nhiều nhất chừng này con, theo số người; giây tới lượt sau */ batch: [2, 3, 4, 5], gap: 1.2, waves: [{ minion: 4, shooter: 2 }, { minion: 3, shooter: 2, guard: 1 }] as Partial<Record<EnemyKind, number>>[] },
  /** câu đố: giây lính canh phải đứng trên phiến sáng, tầm tính là đang đứng trên */
  lure: { press: 1.5, on: 0.8 },
};

// ── Gục, cứu ──
export const DOWN = { bleed: 15, revive: 2.4, range: 2.2, reviveHp: 0.45, clearHp: 0.4, ghostCd: 7, ghostR: 3.2, ghostSlow: 2, afterRevive: 1.5 };
export const HEART = { chance: 0.16, heal: 18 };
export const CAMP_HEAL = 1, USE_RANGE = 2.2, /** dur: giây từ lúc bấm tới lúc chạm đất ở tầm xa nhất, windup: phần nhún lấy đà trong đó, rest: chưa đánh được sau khi ném */ THROW = { range: 9, windup: 0.2, dur: 0.8, rest: 0.6 };
/** thùng nổ, bình dầu ném, thùng gỗ ném trúng quái */
export const PROPS = { barrelDmg: 55, barrelR: 3.6, oilR: 2.8, oilDur: 9, crateDmg: 18 };
export const DRAFT_TIME = 30;

// ── Câu đố ──
export const PUZZLE = {
  /** giây kẹt thì hiện gợi ý; lần hai thì làm dễ hẳn (hiện đường, bớt một phiến) */ hint: [75, 160],
  seer: { dmg: 14, /** một mình: đường hiện `flash` giây mỗi `every` giây */ flash: 2.2, every: 7, healerR: 3.5 },
};

// ── Phép giữa tầng ──
export interface BoonDef { name: string; desc: string; /** chỉ hiện khi mình là class này */ cls?: ClassId; /** phép đôi: chỉ hiện khi đồng đội có class này */ duo?: ClassId }
export const BOONS: Record<string, BoonDef> = {
  might: { name: 'Nặng Tay', desc: 'Tăng 15% sát thương.' },
  vigor: { name: 'Thân Đồng', desc: 'Tăng 30 máu tối đa và hồi đầy máu.' },
  swift: { name: 'Bước Gió', desc: 'Lướt hồi nhanh hơn 35%, chạy nhanh hơn 6%.' },
  haste: { name: 'Nhanh Tay', desc: 'Hai chiêu Q và R hồi nhanh hơn 20%.' },
  leech: { name: 'Hút Hồn', desc: 'Mỗi lần hạ một quái, hồi 4 máu.' },
  breaker: { name: 'Phá Giáp', desc: 'Đòn nặng tăng 35% sát thương và dễ làm choáng hơn.' },
  ember: { name: 'Than Hồng', desc: 'Lửa thiêu đau gấp rưỡi.' },
  deepfreeze: { name: 'Hàn Băng', desc: 'Quái bị đóng băng lâu thêm 1 giây.' },
  wall: { name: 'Khiên Thành', desc: 'Khiên hao sức ít hơn 40%. Chặn được đòn thì dội sóng xung kích đánh trả.', cls: 'warrior' },
  twin: { name: 'Song Tinh', desc: 'Tia Đuốc Phép bắn kèm một tia nhỏ.', cls: 'mage' },
  bloom: { name: 'Hoa Nước', desc: 'Suối Epidaurus rộng hơn 25% và hồi máu mạnh hơn 30%.', cls: 'healer' },
  pierce: { name: 'Tên Xuyên', desc: 'Tên Săn xuyên qua một quái, bay tiếp tới con sau.', cls: 'archer' },
  maul: { name: 'Búa Núi', desc: 'Khe nứt của Chẻ Núi rộng hơn 30% và làm chậm quái trong 3 giây.', cls: 'heracles' },
  lion: { name: 'Da Sư Tử Nemea', desc: 'Máu tụt dưới 35% thì tự khoác da 5 giây: giảm 60% sát thương nhận vào, không bị choáng hay đẩy lùi, đòn nào cũng nặng. 40 giây mới lại được.', cls: 'heracles' },
  encore: { name: 'Khúc Ngân', desc: 'Nốt Nhạc nảy thêm một lần.', cls: 'orpheus' },
  venom: { name: 'Nọc Đặc', desc: 'Nọc rắn độc gấp rưỡi.', cls: 'medusa' },
  aegis: { name: 'Khiên Athena', desc: 'Khiên Gương giơ lâu thêm 0,6 giây, đạn hất ngược đau gấp ba.', cls: 'perseus' },
  axes: { name: 'Mười Hai Rìu', desc: 'Mỗi lần xuyên qua một quái, tên tăng thêm 25% sát thương.', cls: 'odysseus' },
  herd: { name: 'Bầy Đàn', desc: 'Gọi thêm một con sói, bầy thú ở lại lâu thêm 3 giây.', cls: 'circe' },
  duoStorm: { name: 'Mưa Giông', desc: 'Cứ 2 giây, Suối Epidaurus lại phóng sét giật quái.', cls: 'healer', duo: 'mage' },
  duoHammer: { name: 'Búa Băng', desc: 'Vỡ Tan lan rộng gấp đôi.', cls: 'warrior', duo: 'mage' },
  duoOil: { name: 'Lửa Hoang', desc: 'Vũng dầu cháy lâu gấp đôi.', cls: 'mage', duo: 'odysseus' },
  pact: { name: 'Khế Ước Máu', desc: 'Tăng 35% sát thương, đổi bằng một lửa hồn của cả nhóm.' },
  duoHunt: { name: 'Săn Đôi', desc: 'Dấu Máu Đầu của bạn kích nổ thì cả nhóm hồi 8 máu.', cls: 'archer', duo: 'warrior' },
};
export const EMOTES = ['Chào', 'Cảm ơn', 'Lại đây', 'Cứu tôi', 'Hay quá', 'Đợi chút'] as const;

/** Vùng trúng của nhịp đánh gần thứ n trong chuỗi của tướng `cls`: server tính trúng, client vẽ vệt theo đúng hình này. */
export function cleave(n: number, cls: ClassId = 'warrior'): Shape {
  const c = CLASSES[cls];
  return c.sweep && n === c.combo! - 1 ? c.sweep : c.skills.a.shape!;
}

/** Giếng Ngập: nhịp nước, Trụ Sấm, cần cống, quái, câu đố thùng trôi và Cụ Rùa. */
export const TIDE = {
  /** giây cạn, giây báo trước (bọt trắng, tiếng ào), giây ngập */ dry: 5, warn: 1.5, flood: 6,
  /** giây cạn trước con nước đầu của phòng: ngập sau 4 giây */ first: 2.5,
  /** hệ số tốc độ người đứng trong rãnh ngập */ slow: 0.7,
  /** giây từ lúc kích Trụ Sấm tới lúc sét đánh */ zap: 0.8,
  /** sét của Trụ Sấm lên mỗi quái ướt: mạnh hơn phản ứng Dẫn điện, choáng ngắn */ pylon: { dmg: 140, stun: 1 },
  /** cần cống giữ nước thêm */ lever: 6,
  /** Cá Xương mắc cạn ăn thêm sát thương */ stranded: 1.5,
  /** bề rộng đường lao của Cá Xương, giây cuối của lúc báo dành cho cú lao */ eel: { w: 1.2, fly: 0.22 },
  /** móc: bề rộng, kéo tối đa (m), giây hồi thế */ hook: { w: 0.8, pull: 5, rec: 1.3 },
  /** Phòng Cống: nhịp nhanh hơn, thùng trôi (m/s) */ puzzle: { first: 5, dry: 5, warn: 1, flood: 5, drift: 7 },
  turtle: {
    /** nửa góc mai chắn phía trước (rad): 100 độ mỗi bên */ shell: 1.75,
    /** tâm cụ cách tường ít nhất chừng này (m), kẻo đầu khuất sau tường thấp */ margin: 2.6,
    charge: { len: 12, w: 3, dmg: 34, fly: 0.45 }, /** giây kẹt khi húc cột, cửa cống */ stun: 5,
    stomp: { r: 4, dmg: 28, windup: 0.9 }, wave: { dmg: 30, windup: 1.3 },
    /** dưới mức máu này: bệ giữa chìm, nước ngập lâu thêm, gọi Cá Xương một lần */ phase: 0.5, longer: 2, eels: 2,
    /** hệ số tốc độ lúc nước cạn, rad/giây quay lúc cạn */ dryPace: 0.45, dryTurn: 1.2,
  },
} as const;

// ── Chương 3: số đã chốt trong kế hoạch. PR của từng tầng nối thêm vào bảng của mình ──
/** Cây đổ: số cây mỗi phòng đánh, số nhát (đòn nặng tính 2), dài và bề rộng vùng đè (m), giây báo; dmg nhân `SCALE.hp` lên quái, choáng `stun` giây, hurt = máu người trúng mất.
 * half: nửa bề dày thân; min: thân nằm ngắn hơn chừng này thì không đổ hướng đó; hết cây giữa trận thì `regrow` giây sau cây con mọc lại; thân sai khấc của câu đố mục sau `rot` giây; thân mục trước khi cây con lớn `sprout` giây */
export const FELL = { trees: 9, hits: 3, len: 8, w: 3, warn: 1.2, dmg: 140, stun: 1, hurt: 30, half: 0.42, min: 3.5, regrow: 20, rot: 8, sprout: 1.5 } as const;
/** Lợn Lòi: cào đất `ENEMIES.boar.windup` giây rồi lao `fly` giây, dài `len` m, vùng húc rộng `w`; húc trúng cây thì choáng `stun` giây; gần hơn `near` m thì lùi lấy đà */
export const BOAR = { len: 9, w: 1.8, fly: 0.4, stun: 2.5, near: 2.5, push: 9 } as const;
/** Bè: cảnh trôi `speed` m/giây, lòng bè w x d (m), số chặng, giây tối đa mỗi chặng */
export const RAFT = {
  speed: 2, w: 19, d: 15, legs: 3, limit: 90,
  /** ván lái rộng `board` m ở hai mạn; lái hết cỡ `steer` m/giây, không ai lái thì về giữa dòng `back` m/giây; tâm bè lệch tối đa `half` m, cách bờ dưới `near` m là sát bờ */
  board: 3, steer: 3.5, back: 1.6, half: 6.5, near: 1,
  /** mét sông giữa hai đợt quái */ wave: 20,
  /** đá ngầm: giây giữa hai tảng theo số người, ở khúc lặng `calm`; tảng đầu ở mét `first`; cách giữa dòng trong khoảng `x`, lệch về hai mạn để muốn đá quét vào đám quái thì phải lái tới nó; vệt nước `wake` giây còn lái được, chốt rồi `warn` giây sau quét vùng rộng `w`; quái mất foe nhân `SCALE.hp`, con còn sống thì mất đòn đang gồng và choáng `stun` giây (con nặng thì ngắn hơn) */
  rock: { every: [7, 7, 6, 5], calm: 9, first: 14, x: [5, 14], wake: 2.5, warn: 1, w: 5, dmg: 24, foe: 220, stun: 1.5, push: 6 },
  /** hàng trôi: món đầu ở mét `first`, cách nhau `every` m, thấy trước `see` m; bè lệch về bên đó từ `reach` m thì vớt được. Giỏ thuốc: mấy trái tim, và cả nhóm có `armor` giáp (theo số người) trong `last` giây. Cứ bốn món thì hai là giỏ thuốc */
  goods: { first: 20, every: 18, see: 12, reach: 2.5, armor: [20, 24, 30, 34], last: 14 },
  /** quái từ bờ nhảy lên: khuỵu `crouch` giây rồi bay `fly` giây */ leap: { crouch: 0.5, fly: 0.9 },
  /** cập bến: còn `len` m, chạy tối đa `v` m/giây */ dock: { len: 20, v: 6, a: 2.5 },
  /** Ngã Ba Hạc: mỗi ngã dài `len` m, ba cửa cách nhau `gate` m (bè kể cả phao rộng 20,5 m phải lọt), lái tới `steer` m/giây vì không có địch; còn `pull` m thì nước hút vào cửa gần nhất, hết lái được.
   *  Ở đây không có địch nên sông chậm còn `slow` cho kịp nhìn; đã bị hút và thẳng cửa thì chảy gấp `rush` lần tốc độ thường, qua cửa rồi vẫn nhanh tới khi cửa kế còn `see` m (phải chừa đủ giờ băng sang cửa đối diện rồi còn nhìn); vào sai thì nước cuốn lùi về đầu ngã trong `whirl` giây */
  fork: { len: 24, gate: 26, steer: 5, pull: 4.5, slow: 0.6, rush: 2.5, see: 20.5, whirl: 3 },
  /** Ếch Ương: vòng đè, giây ngồi thở */ frog: { r: 2.2, pant: 1.5 }, /** sào quét của Kẻ Chống Sào */ pole: { l: 4, w: 1.2 },
} as const;
/** Tre: cao `h`, gõ hồi `cd` giây, báo `warn` giây, vùng khép dày `w`; kẹp mất dmg nhân `SCALE.hp`, dính `pin` giây (tinh nhuệ `pinElite`) và ăn đòn gấp `mul`, `rest` giây sau mới dính lại; thick = bề dày vách chắn chân (m); far = phần quái hiện ở phía xa nhóm */
export const BAMBOO = { h: 2, cd: 4, warn: 0.8, w: 3.5, dmg: 140, pin: 3, pinElite: 1.5, mul: 1.6, rest: 6, thick: 0.7, far: 0.65, /** gạt người khỏi chân vách từ bao nhiêu giây trước tới bao nhiêu giây sau lúc mọc */ ease: [0.35, 0.3],
  /** Kẻ Gõ Tre: có đồng bọn trên luống thì đợi tối đa `wait` giây; bị ngắt thì `dazed` giây sau mới gõ lại */ drummer: { wait: 3, dazed: 2 },
  /** Dắt Hồn Về: giây hồn bay một ô, giây hồi gõ, vùng khép (m), giây đứng yên lúc đầu, tầm người chắn (m), hệ số tốc độ sau gợi ý lần hai */
  guide: { cell: 1.6, cd: 3.2, w: 1.6, wait: 2, block: 1, slow: 0.5 } } as const;
/** Cọp (server/tiger.ts) và số phận của nó (server/fate.ts). Mảng bốn số là theo số người. Chỉnh độ khó bằng nhịp và hai vùng báo cùng lúc, không tăng sát thương. */
export const TIGER = {
  phases: [0.6, 0.25], /** nhân máu gốc, cho trận dài 60 đến 90 giây ở mọi cỡ */ hp: [1.3, 1.35, 1.2, 1.2], /** nhân giây nghỉ sau mỗi đòn: một mình thì luôn là người bị nhắm nên nghỉ lâu hơn */ rest: [2.1, 1.3, 1, 0.6], /** tâm cọp cách mép phòng ít nhất chừng này (m) */ margin: 2, /** bị cây hay người đẩy thì lách ra nhanh nhất chừng này (m/giây) */ slide: 8, /** trong hang cọp thì sương lùi ra xa thêm chừng này (m) */ airy: 11,
  /** chạy vòng rình: cách mép phòng `rim` m, hệ số tốc độ lúc rình và lúc chạy ra mép, giây rình mỗi vòng, đoạn cuối nhân `last`; `growl` giây gầm gừ trước khi vồ */
  stalk: { rim: 3.6, pace: 0.8, run: 1.5, sec: [3.6, 2.8, 1.6, 0.4], last: 0.4, growl: 0.5 },
  /** vồ: báo `windup` giây, bay `speed` m/giây trong khoảng `fly` giây; `marks` = số người bị nhắm cùng lúc, cú kế chạm đất sau cú trước `gap` giây */
  pounce: { r: 2.6, windup: 1, dmg: 30, push: 6, speed: 24, fly: [0.4, 0.7], up: 1.5, perM: 0.07, marks: [1, 1, 2, 2], gap: 0.9, rest: 0.45 },
  /** vuốt: đuổi tối đa `chase` giây cho vào tầm rồi quật; cú đầu kèm gầm */ claw: { r: 4, a: 2.3, windup: 0.9, dmg: 26, push: 5, chase: 1.2, rest: 0.7, n: [1, 1, 2, 2] },
  roar: { r0: 4.2, r1: 8.5, windup: 1.4, dmg: 22 },
  /** cùng đường: hai cú vồ liền, rồi thở dốc `pant` giây, lúc đó ăn đòn gấp `mul` */ last: { windup: 0.9, pant: 2, mul: 1.5 },
  /** vồ trúng cây: nửa bề ngang thân cọp `body` m, mõm tới trước tâm `nose` m, choáng `stun` giây, chạm cây sớm hơn lúc vòng báo nổ `early` giây */ wood: { body: 0.6, nose: 0.8, stun: 2.5, early: 0.05 },
  /** lính gọi lúc sang đoạn 2; Ma Trành chết thì `again` giây sau có con khác */ call: { minions: 2, again: [16, 13, 10, 8] },
  /** lựa chọn: giữ E `hold` giây trong tầm `reach`; chốt khi ai cũng chọn, hoặc `first` giây sau phiếu đầu, hoặc `idle` giây không ai chọn; người vừa rớt mạng được giữ chỗ `seat` giây; hai món đặt cách cọp `side` m */
  vote: { hold: 1, reach: 2.2, first: 20, idle: 60, seat: 10, side: 2.7 },
  /** phần thưởng tới hết lượt. Cứu: rương tim hồi đầy và thêm `heart` máu tối đa. Giết: Nanh Cọp nhân `fang` sát thương */ heart: 20, fang: 1.16,
} as const;
/** Ma Trành (server/tranh.ts): đứng cách người `keep` mét; chỉ tay `ENEMIES.tranh.windup` giây, trúng đòn là thôi. Không có cọp thì người bị chỉ chậm `slow` giây và cả phòng dồn vào họ `taunt` giây */
export const TRANH = { keep: [7, 11], slow: 2, taunt: 5 } as const;
/** `v` của rương tim trong hang cọp; st 2 = hang còn bịt */
export const HEART_CHEST = 1;
/** Mộc Tinh (server/treant.ts). Mảng bốn số là theo số người. Chỉnh độ khó bằng nhịp, không tăng sát thương.
 * phases = mốc máu; vỏ còn nguyên ăn `bark` sát thương; tim hở `open` giây ăn gấp `mul`, khép rồi `rest` giây mới hở lại; rest = giây nghỉ sau mỗi đòn; back = lùi sau tâm sân (m); calm = giây không có đòn nào lúc chuyển đoạn */
export const TREANT = {
  phases: [0.65, 0.3], /** nhân máu gốc, cho trận dài 90 đến 150 giây ở mọi cỡ */ hp: [1.25, 1.28, 1.2, 1.25], bark: 0.5, /** đoạn kéo dài quá `from` giây mà nhóm đã làm đúng việc ít nhất một lần thì vỏ nứt dần: cứ mỗi giây ăn thêm `rate` phần sát thương, nên đoạn nào cũng kết thúc được */ crack: { from: 20, rate: 0.15 }, /** more: trong cùng một đoạn, mỗi lần làm đúng việc sau lần đầu thì tim hở lâu thêm chừng này giây, để nhóm đánh yếu không bị kẹt lâu ở một đoạn */ heart: { open: 6, mul: 1.6, rest: 6, more: 1.5 }, rest: [0.8, 0.95, 0.4, 0.25], /** cả nhóm chỉ còn một người đứng thì nghỉ chừng này, để còn kịp cứu */ alone: 2.1, back: 7, calm: 2,
  /** quả chín rơi ra mỗi lần tim hở, theo số người */ ripe: [1, 1, 1, 1],
  /** rễ cái che tim ở đoạn 1: tâm cách thân `z` m về phía trước, bán kính `r`; trồi lên mất `rise` giây; cây đổ lệch hướng nó tối đa `snap` nấc 15 độ thì khớp hẳn vào */ root: { z: 1.6, r: 1.8, rise: 1.5, snap: 2 },
  /** rễ trồi: vòng, giây báo, rồi thêm `more` chỗ cách nhau `gap` giây */ rise: { r: 1.8, warn: 1, dmg: 28, more: [0, 1, 5, 7], gap: 0.4, small: 17 },
  /** rễ quất: dải dài `len`, rộng `w` từ gốc */ lash: { len: 24, w: 2.6, warn: 1.1, dmg: 33 },
  /** quét gốc khi có người cách thân dưới `near` m */ sweep: { r: 5, near: 4.6, warn: 1.1, dmg: 26, push: 9 },
  /** quả gỗ: rung `shake` giây, báo `warn` giây rồi lăn `speed` m/giây dọc lối cách tâm sân `x` m, từ sau tâm `from` m, dài `len`, rộng `w`; thân quả dày `thick` m. wait = giây tới quả sau khi quả này đi hụt, khi tim vừa khép; hụt `miss` quả liền thì quả sau rơi về bên tre đang mọc nên tự dội, Kẻ Gõ Tre không lật được */
  roll: { shake: 3, warn: 1.2, speed: 20, x: 7.5, from: 5.6, len: 18.6, w: 5, thick: 1.5, dmg: 34, wait: [3, 1], miss: 1 },
  /** lính gọi lúc sang đoạn 2, từ 3 người thì một con là Kẻ Gõ Tre */ call: 2,
  /** nước lên: cứ `every` giây một con nước xô bãi tới, thấy trước `surge` giây; gốc cây trôi lệch tối đa `off` m với vận tốc `drift`, cả nhóm lái được `steer` m/giây; lúc nước tới mà lệch không quá `tol` m thì mũi cọc đâm trúng tim, trượt thì rễ quét dải rộng `w` trước mũi. ease = mỗi con nước trượt liền nhau thì khoảng trúng rộng thêm chừng này m mỗi bên, trúng thì về như cũ. board = bề rộng hai bên sân tính là đứng lái */
  flood: { first: 9, /** dải đất sát gốc sụt trong chừng này giây */ sink: 1.2, every: 13, surge: 2, off: 3, drift: 0.45, steer: 1.7, tol: 0.9, ease: 1.6, board: 10, rake: { w: 5, warn: 1, dmg: 26, push: 6 } },
  /** con cọp ở đoạn cuối (server/treant-tiger.ts), chỗ tính từ tâm sân [x, z về phía trước mặt trùm]. wait = giây từ lúc sang đoạn, nước đã lên xong.
   * Cứu: chạy trên bờ từ `in` tới `bank`, nhảy qua nước tới `land`, chạy tới trước tim (`front`), mỗi chặng `legs` giây; vỏ rách lúc `tear`, đứng lại `stay` giây rồi về. Giết: hồn cọp hiện trong `rise` giây rồi vồ `pounces` lượt */
  debt: { wait: 2, /* phía x dương: camera để mặc định thì bờ bên đó nằm trong màn hình, ở mọi kiểu lật tầng */ in: [13.5, -12], bank: [9.5, -11.5], land: [9, -2.4], front: -3.7, legs: [0.5, 0.75, 0.7], tear: 2.45, stay: 0.7, rise: 0.8, pounces: 2 },
  /** trống hội: trùm nhìn trống `gaze` giây, `cd` giây dùng lại được */ drum: { gaze: 3, cd: 20 },
} as const;

// ── Chương 4 ── Luật của ba tầng và của Hồ Tinh.
/** Quả cầu gỗ lim (server/ball.ts). Bán kính `r` m; trần `max` m/giây; nhanh hơn `hit.from` mà trúng quái thì mất `hit.dmg` máu nhân `SCALE.hp`. */
export const BALL = {
  r: 0.8, max: 14, /** đòn thường đẩy m/giây, đòn nặng nhân `heavy`, đi chạm thì lăn `nudge`; đánh theo chiều đang lăn thì giữ thêm `keep` phần tốc độ cũ */ push: 9, heavy: 2, nudge: 2, keep: 0.5,
  /** mỗi giây chậm đi m/giây, phần tốc độ còn lại khi dội tường */ drag: 2.5, bounce: 0.8,
  hit: { from: 5, dmg: 60, /** lực văng; trúng quái to (nặng từ `mass`) thì còn `big` phần tốc độ; cùng một con `again` giây mới bị đè lại */ push: 8, mass: 2.5, big: 0.4, again: 0.7 },
  /** hố bán kính `r` m. Hố hội: quái choáng `stun` giây, ăn đòn gấp `mul`; hố cáo: quái hồi `heal` phần máu; sau `back` giây quả mới lăn ra từ giữa sân */ goal: { r: 1.15, stun: 4, mul: 1.6, heal: 0.25, back: 6 },
  /** Đô Vật đánh: gồng `windup` giây, quả cầu đỏ lăn `speed` m/giây tới vật đầu tiên nó chạm; hụt vì cầu bị cướp thì ngớ ra `dazed` giây; `cd` giây mới đánh tiếp, cả sân mỗi lúc tối đa `at` con gồng; `push` lực hất người */
  hot: { windup: 1.1, speed: 14, dazed: 1.6, cd: [5, 4.5, 4, 3.5], at: [1, 1, 1, 2], push: 8 },
  /** nằm yên trong góc hay sát vật quá `idle` giây thì tự lăn về giữa với `speed` m/giây */ home: { idle: 5, edge: 1.2, speed: 5 },
  /** Đưa Cầu: mọi cú đánh cùng tốc độ; lệch đường vào hố dưới `snap` rad thì tự khớp; lăn xong `rest` giây thì về chỗ cũ */ putt: { speed: 13, snap: 0.07, rest: 0.8 },
} as const;
/** Kẻ Đeo Mặt Nạ (server/masker.ts). Còn mặt nạ ăn `hard` sát thương, rơi rồi thì `weak`; rơi khi trúng đòn nặng, choáng, hay máu dưới `half`, rồi ngớ ra `dazed` giây. Múa cách người `ring` m, quay `turn` rad/giây; xoay quét vòng `spin`, hai con cách nhau ít nhất `gap` giây. */
export const MASKER = { hard: 0.7, weak: 1.3, half: 0.5, dazed: 0.8, ring: 3.8, turn: 0.7, spin: { r: 2.4, windup: 0.9 }, gap: 1.1 } as const;
/** Kiệu hoa (server/kieu.ts). Có người trong `near` m và không có quái trong `foe` m thì đi `speed` m/giây; thêm mỗi người trong ánh đèn (`ward.r`) thì nhanh hơn `more` phần; không ai giữ mà có từ `crowd` quái thì lùi `back` m/giây. */
export const KIEU = {
  near: 4, foe: 3.5, speed: 1.35, more: 0.15, crowd: 2, back: 0.6, /** nhóm không phải đứng không quá chừng này giây */ idle: 4, /** kiệu đang đi thì ai trong ánh đèn (`ward.r`) hồi chừng này phần máu tối đa mỗi giây, theo mức */ heal: [0.015, 0.015, 0.005], /** Đèn kiệu che chở: kiệu đang đi thì ai trong `r` m chỉ chịu `go` phần sát thương, kiệu đứng thì chỉ người trong quầng và chịu `stay` phần. Không có nó thì nhóm chia người giữ kiệu mất máu gấp 2 đến 3 lần nhóm bỏ mặc kiệu (tools/kieu.ts) */ ward: { r: 12, go: 0.3, stay: 0.5 },
  /** đổi tốc độ nhanh nhất chừng này m/giây mỗi giây; lối nối giữa hai phòng thì tự lướt `glide` m/giây */ accel: 4, glide: 5,
  /** dây của Kẻ Cướp Dâu: quăng từ `range` m, kéo lùi `pull` m/giây kể cả khi có người giữ; đứt khi trúng đòn nặng hay `hits` đòn thường, rồi ngớ ra `dazed` giây, `cd` giây sau mới quăng lại */
  rope: { range: 5, pull: 0.25, hits: 2, dazed: 0.8, cd: 4 },
  /** quái cận chiến không có ai trong `guard` m và không bị đánh trong `mad` giây vừa qua thì bỏ người, tới bám kiệu */ lust: { guard: 3, mad: 2.5 },
  /** quái hiện ra cách kiệu chừng này m, dọc theo tuyến hai phía */ spawn: [11, 15], /** ở đường tắt của ngã rẽ thì phục sẵn sát đường hơn */ ambush: [7, 10], /** đợt quái tới ở chừng này phần số mét đã hẹn, theo mức: ở Khó các đợt dồn lên nhau, vẫn từng ấy con */ rush: [1, 0.5, 0.25], /** quái bắn xa đứng gác ven đường phía trước, cách kiệu từ chừng này m */ post: 20,
  /** Kẻ Lăn Đá: đá bán kính `r` lăn `speed` m/giây, xa nhất `len` m, vùng báo rộng `w`; quái bị đè mất `foe` máu nhân `SCALE.hp`, văng `push`, người văng `shove` */
  boulder: { r: 1, speed: 10, len: 20, w: 2.4, foe: 70, push: 8, shove: 9 },
  /** Ngã Rẽ Đá: không có quái nên đi nhanh gấp `pace`; đứng chờ cách tâm mâm `wait` m; vào đường cụt thì tự lùi `back` m/giây; mâm xoay xong `cd` giây mới xoay tiếp */
  turn: { pace: 2, wait: 3.4, back: 3, cd: 0.35 },
  /** Cửa Hang: cửa đá mở hết sau `sec` giây có một người giữ kiệu mà không quái nào bám, thêm người thì nhanh hơn như lúc đi */ gate: { sec: 40 },
} as const;
/** Khói hoá gà (server/smoke.ts). Lư hương trúng đòn thì `delay` giây sau phun khói vòng `r` m, hồi `cd` giây. */
export const SMOKE = {
  /** bán kính thân lư, để xét trúng đòn */ body: 0.45, delay: 0.8, r: 3.5, cd: [12, 9, 7, 6], /** khói còn hoá gà được mấy giây sau lúc phun */ stay: 0.8, /** vừa bị hoá gà thì ngần này giây mới bị lại */ again: 6,
  /** quái làm gà mấy giây, tinh nhuệ, ăn đòn gấp `mul`; chạy loạn bằng `pace` tốc độ thường */ foe: { dur: 5, elite: 2.5, mul: 1.5, pace: 0.5 }, /** người làm gà mấy giây, hệ số tốc độ, giây để chạy nhanh dần lên */ hero: { dur: 4, pace: 1.25, ramp: 0.45, /** bán kính thân gà, nhỏ hơn người cho dễ chui lỗ */ r: 0.3 },
  /** lỗ chui: nửa bề ngang, nửa bề dày của gò đá; nửa bề rộng miệng lỗ */ hole: { hx: 2, hz: 1.3, mouth: 0.6 },
} as const;
/** Cáo Con (server/vixen.ts): giữ khoảng `keep` m; nhảy né ngang `hop.dur` giây nhanh gấp `hop.pace` rồi nhổ lửa hình quạt `spit`. Khói sắp phun hay đang phun cách nó dưới `fear.near` m thì sau `fear.react` giây nó bỏ chạy, hết khói còn run `fear.calm` giây, lúc đó không đánh. */
export const VIXEN = { keep: [3, 4.6], hop: { dur: 0.35, pace: 2.2 }, spit: { r: 5.4, a: 0.8 }, fear: { near: 5, react: 0.3, calm: 3, pace: 1.35 } } as const;
/** Bóng Áo Trắng (server/singer.ts): hát `ENEMIES.singer.windup` giây vào một người, hát trọn thì người đó thành gà `hen` giây. Trúng đòn hay mất dấu thì ngắt, ngớ ra `dazed` giây. */
export const SINGER = { keep: [6.5, 10], hen: 3, dazed: 1, /** cả phòng mỗi lúc chỉ chừng này con hát */ at: 1 } as const;
/** Hồ Tinh (server/fox.ts). Mảng bốn số là theo số người. Chỉnh độ khó bằng nhịp, không tăng sát thương. Chỗ tính từ tâm điện [x, z về phía cửa].
 * phases = mốc máu, mỗi đoạn mất ba đuôi; chưa hở thì ăn `fur` sát thương; làm đúng việc của đoạn thì hở `open` giây ăn gấp `mul`, khép rồi `rest` giây mới hở lại. crack, more, rest, alone, calm, ripe: như TREANT */
export const FOX = {
  phases: [0.66, 0.33], tails: 9, hp: [1.21, 1.35, 1.26, 1.3], fur: 0.5, crack: { from: 20, rate: 0.22 }, heart: { open: 6, mul: 1.6, rest: 6, more: 1.5 },
  rest: [0.8, 0.95, 0.4, 0.25], alone: 2.1, calm: 2, /** quả hồi máu rơi ra mỗi lần hở, theo mức */ ripe: [1, 0, 0], /** nhân quãng thu đòn (`rest` của từng đòn), theo mức */ recover: [1, 0.45, 0.45],
  /** vồ: bay theo cung tới vòng đã báo; thân đáp hụt lại `short` m trước tâm vòng, không thì nó đè kín người đang đứng đó */ pounce: { r: 2.4, short: 1.3, warn: 1, dmg: 30, push: 5, rest: 0.45 },
  /** lửa ma trơi: quạt `a` rad */ fire: { r: 9, a: (50 * Math.PI) / 180, warn: 0.9, dmg: 24, rest: 0.45 },
  /** quét đuôi khi có người dưới `near` m */ sweep: { r: 4, near: 3.4, warn: 0.9, dmg: 24, push: 9, rest: 0.5 },
  /** chạy vòng giữa hai đòn: bán kính vòng [x, z], nhân tốc độ; cách quả cầu ít nhất `shy` m; thấy cầu lao tới thì `react` giây sau mới né, chạy nhanh gấp `dash` */
  roam: { x: 7.5, z: 7, pace: 1, shy: 4.5, react: 0.4, dash: 1.2 },
  /** tú cầu: quả đầu chạm đất `first` giây sau lúc trận bắt đầu, bay `lob` giây; đánh gần đúng hướng nó thì tự khớp, lệch tối đa `snap` rad, mỗi cú hụt liền nhau nới thêm `ease`, không quá `most`; hụt từ `rapt` cú thì nó mải nhìn quả cầu, không né và không vồ nữa. kick: cứ `every` giây nó chạy tới hất cầu đỏ về phía nhóm, chạy tối đa `chase` giây, lùi ra sau quả cầu `run` m để lấy đà */
  ball: { first: 1.2, lob: 1.1, snap: 0.16, ease: 0.1, most: 0.6, rapt: 6, kick: { every: [15, 13, 11, 10], chase: 3, run: 2, windup: 1.1 } },
  /** Rước dâu: kiệu đi nhanh gấp `pace` so với ở đèo, về cửa bằng `glide` m/giây. Bóng giả: lượt đầu sau `first` giây, rồi cứ `every` giây khi không còn con nào, yên ít nhất `calm` giây sau khi tan hết; mỗi lượt `ghosts` con, hiện ra cách kiệu `far` m, đứng `show` giây rồi chạy tới bằng `run` tốc độ, trúng `hits` đòn là tan. rim: bán kính vòng nó lượn [x, z]. leap: giây nhảy từ rìa xuống bệ */
  bride: { pace: 1.5, glide: 7, first: 1.5, every: [11, 10, 9, 9], calm: 5, ghosts: [2, 2, 3, 4], far: 7, show: 0.7, run: 1, hits: 2, hp: 100000, rim: [11, 11], leap: 0.9 },
  /** đoạn hiện nguyên hình: nhảy tới cạnh lư hương, cách nó `side` m, bay `fly` giây; ở mỗi chỗ ra `stay` đòn, khói hụt nó thì lần sau thêm một, không quá `more`; nghỉ nhân `quick`; đốm lửa thứ hai: vòng `r`, sau đòn chính `gap` giây; more: mỗi đòn ở đoạn nào cũng thêm mấy đốm, theo mức 0..2 rồi số người, mỗi đốm một người, cách nhau `gap` giây */
  hop: { side: 1.9, fly: 0.75, stay: 2, more: 2, quick: 0.8, wisp: { r: 1.9, gap: 0.25, dmg: 17, more: [[0, 0, 0, 0], [0, 0, 2, 3], [0, 0, 2, 3]] } },
  /** rad/giây: đứng tại chỗ thì xoay chậm vừa đủ cho chân bước kịp, trên không thì vặn mình nhanh; near: sắp ra đòn mà còn xa hơn ngần này (m) thì chạy vòng về phía người bị nhắm. Dùng cho cả con cọp */ turn: { stand: 1.7, air: 14, near: 4 },
  /** co nhỏ thì chạy lúp xúp bằng chừng này tốc độ */ small: 0.4,
  /** thua: co rúm `cower` giây rồi chạy ra cửa sau bằng `pace` tốc độ, cửa mở lúc `open` */ flee: { cower: 1, pace: 2, open: 1.6, most: 6 },
  /** Món nợ với con cọp ở cả chương (server/fate.ts, server/fox-tiger.ts). Đã giết: Nanh Cọp nhân `fang` sát thương tới hết lượt. Đã cứu: kiệu bị từ `roar.from` quái bám thì tiếng gầm làm chúng choáng `roar.stun` giây, `roar.cd` giây một lần; ở đoạn cuối mỗi lần cáo co nhỏ thì cọp ghì thêm `hold` giây */
  debt: {
    fang: 1.06, roar: { from: 3, stun: 2, cd: 45 }, hold: 2,
    /** cảnh mở đoạn cuối: nó hát ở `stage`, kiệu đỗ ở `dais`. wait = giây để nó nhảy tới đó; sing = giây hát tới lúc cả nhóm hoá gà; growl = giây gầm gừ; lunge = giây báo cú lao tới ăn, trong đó bay `soar` giây; up = phần máu người gục được đứng dậy; dash = giây cọp lao từ kiệu tới chỗ nó, húc lúc nó bay được `meet` đường, khi còn cách `bump` m; fall = nó bị quật văng chừng này m */
    stage: [7, 2.5], dais: [0, -7.6], wait: 1.1, sing: 1.5, growl: 0.8, lunge: 1.4, soar: 0.8, up: 0.3, dash: 0.34, meet: 0.6, bump: 1.5, fall: 4.5,
    /** khoác da cọp: giây khoác, gầm vành khăn, mấy lượt vồ, giây Nanh Cọp sáng lên phá phép; hở mấy giây sau đó (không = thôi) */ cloak: 0.9, ring: { r0: 4.2, r1: 8.5, warn: 1.4, dmg: 22 }, pounces: 2, flare: 0.9, daze: 3.6, /** chưa từng gặp cọp: khói tan sau cú vồ */ clear: 0.6, /** hạ xong: nó cúi đầu cách nhóm chừng này m */ bow: 5,
    /** cọp đồng minh: đi quanh sân cách tâm [x, z], cứ `every` giây vồ cáo một lần, mỗi lần mất `bite` phần máu gốc của nó; gầm gừ trước `warn` giây; bay `fly` giây; đáp xong đứng `land` giây */ ally: { x: 11, z: 11, pace: 0.7, every: 9, warn: 0.6, fly: 0.6, land: 0.7, bite: 0.008 },
  },
} as const;
