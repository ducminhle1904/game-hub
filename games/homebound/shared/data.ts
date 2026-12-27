// Bảng món đồ, công trình, nâng cấp, cây trồng, đồ nặng. Thứ tự trong mảng là chỉ số gửi qua mạng: chỉ thêm vào cuối.

/** res: nguyên liệu; tool: trồng được, dùng được bằng phím 1..4 */
export const ITEMS = [
  { id: 'scrap', name: 'Mảnh tàu', kind: 'res', color: '#C9CCD8' },
  { id: 'ore', name: 'Quặng', kind: 'res', color: '#E08A4A' },
  { id: 'fiber', name: 'Sợi rêu', kind: 'res', color: '#7CC46A' },
  { id: 'crystal', name: 'Tinh thể', kind: 'res', color: '#7FE3FF' },
  { id: 'gel', name: 'Nhựa gai', kind: 'res', color: '#C58BFF' },
  /** đặt xuống đất: giẫm lên thì bật cao */ { id: 'hop', name: 'Nấm nhún', kind: 'tool', color: '#FF7FA8' },
  /** đặt xuống đất: sáng, quái thường tránh xa */ { id: 'lamp', name: 'Củ đèn', kind: 'tool', color: '#FFD257' },
  /** ném: phá đá chắn, đẩy lùi quái */ { id: 'boom', name: 'Hạt nổ', kind: 'tool', color: '#FF6A3D' },
  /** ăn: hồi máu và oxy */ { id: 'berry', name: 'Quả mọng', kind: 'tool', color: '#FF4F6D' },
] as const;
export type ItemId = (typeof ITEMS)[number]['id'];
export const N_ITEMS = ITEMS.length;
export const itemIndex = (id: ItemId): number => ITEMS.findIndex((i) => i.id === id);
/** thứ tự phím 1..4 */ export const TOOLS: readonly ItemId[] = ['hop', 'lamp', 'boom', 'berry'];
export type Cost = Partial<Record<ItemId, number>>;

/** Công trình ở chỗ định sẵn. Đứng cạnh giữ E: từng món bay từ ba lô (thiếu thì từ kho, nếu đang trong trại) vào khung mờ, đủ là xong.
 *  after: phải xong các thứ này trước thì khung mờ mới hiện. power: chỉ chạy khi lõi lò đã cắm. */
export const SITES = [
  { id: 'bench', name: 'Bàn chế tạo', cost: { scrap: 8 }, after: [], power: false },
  { id: 'dome', name: 'Nhà vòm', cost: { scrap: 6, fiber: 8 }, after: ['bench'], power: false },
  { id: 'garden', name: 'Nhà vườn', cost: { scrap: 4, fiber: 20 }, after: ['bench'], power: false },
  { id: 'shield', name: 'Máy khiên', cost: { ore: 8, gel: 4 }, after: ['bench'], power: true },
  { id: 'radar', name: 'Ra đa', cost: { ore: 6, scrap: 2 }, after: ['bench'], power: true },
  { id: 'pump1', name: 'Trạm oxy', cost: { ore: 3, fiber: 2 }, after: ['bench'], power: false },
  { id: 'pump2', name: 'Trạm oxy', cost: { ore: 3, fiber: 2 }, after: ['bench'], power: false },
  { id: 'pump3', name: 'Trạm oxy', cost: { ore: 3, fiber: 2 }, after: ['bench'], power: false },
  /** Tàu Nhảy: khung trước, rồi ba phần nặng cắm vào, cuối cùng là nhiên liệu */
  { id: 'frame', name: 'Khung Tàu Nhảy', cost: { scrap: 26, ore: 36 }, after: ['bench'], power: false },
  { id: 'fuel', name: 'Nhiên liệu Tàu Nhảy', cost: { crystal: 30, gel: 24 }, after: ['frame'], power: true },
] as const satisfies readonly { id: string; name: string; cost: Cost; after: readonly string[]; power: boolean }[];
export type SiteId = (typeof SITES)[number]['id'];
export const siteIndex = (id: SiteId): number => SITES.findIndex((s) => s.id === id);

/** Nâng cấp làm ở bàn chế tạo, cả đội cùng hưởng. Bit i của CampState.ups. */
export const UPGRADES = [
  { id: 'drill', name: 'Mũi khoan', note: 'Đào được tinh thể, đào nhanh gấp rưỡi', cost: { ore: 14, scrap: 4 } },
  { id: 'tank', name: 'Bình oxy lớn', note: 'Ở ngoài lâu hơn 60%', cost: { fiber: 6, crystal: 3 } },
  { id: 'gun', name: 'Nòng tinh thể', note: 'Súng mạnh gấp rưỡi', cost: { crystal: 4, gel: 6 } },
] as const satisfies readonly { id: string; name: string; note: string; cost: Cost }[];
export type UpgradeId = (typeof UPGRADES)[number]['id'];
export const hasUp = (ups: number, id: UpgradeId): boolean => !!(ups & (1 << UPGRADES.findIndex((u) => u.id === id)));

/** Mạch tài nguyên. units: số lần đào được; daily: sáng hôm sau mọc lại. need: nâng cấp phải có. */
export const NODES = [
  { id: 'scrap', item: 'scrap', name: 'Xác tàu vụn', units: 3, sec: 2, daily: false, need: null },
  { id: 'ore', item: 'ore', name: 'Mạch quặng', units: 4, sec: 2, daily: true, need: null },
  { id: 'fiber', item: 'fiber', name: 'Bụi sợi rêu', units: 3, sec: 1.6, daily: true, need: null },
  { id: 'crystal', item: 'crystal', name: 'Cụm tinh thể', units: 3, sec: 2, daily: true, need: 'drill' },
  { id: 'hop', item: 'hop', name: 'Nấm nhún', units: 1, sec: 0.5, daily: true, need: null },
  { id: 'lamp', item: 'lamp', name: 'Củ đèn', units: 1, sec: 0.5, daily: true, need: null },
  { id: 'boom', item: 'boom', name: 'Hạt nổ', units: 1, sec: 0.5, daily: true, need: null },
  { id: 'berry', item: 'berry', name: 'Bụi quả mọng', units: 2, sec: 0.5, daily: true, need: null },
] as const satisfies readonly { id: string; item: ItemId; name: string; units: number; sec: number; daily: boolean; need: UpgradeId | null }[];
export type NodeId = (typeof NODES)[number]['id'];

/** Trồng một món TOOLS ra `yield` món. days: số ngày chín khi không mưa; mưa (bão) lớn nhanh gấp ba. */
export const CROP = { days: 0.45, yield: 3, rain: 3 } as const;

/** Đồ nặng, phải kéo hoặc khiêng đôi. Chỉ số là SnapLoad.k. to: nơi cắm. */
export const LOADS = [
  { id: 'core', name: 'lõi lò', to: 'dock' },
  { id: 'nose', name: 'buồng lái', to: 'pad' },
  { id: 'engine', name: 'động cơ', to: 'pad' },
  { id: 'cell', name: 'pin tinh thể', to: 'pad' },
] as const;
export type LoadId = (typeof LOADS)[number]['id'];
/** nơi khó của hành tinh Rêu giữ phần nào của tàu */
export const PLACES = [
  { id: 'old', name: 'Trại cũ', load: 'nose' }, { id: 'swamp', name: 'Đầm lầy', load: 'engine' }, { id: 'turtle', name: 'Rùa Núi', load: 'cell' },
] as const satisfies readonly { id: string; name: string; load: LoadId }[];
export type PlaceId = (typeof PLACES)[number]['id'];

/** Thùng đồ trên tàu Hải Âu: quăng kịp vào khoang thì có lúc bắt đầu. */
export const CRATES: readonly { name: string; items: Cost }[] = [
  { name: 'Thùng mảnh tàu', items: { scrap: 4 } }, { name: 'Thùng sợi', items: { fiber: 5 } }, { name: 'Thùng quặng', items: { ore: 5 } },
  { name: 'Hộp giống', items: { hop: 1, lamp: 1, boom: 1, berry: 1 } }, { name: 'Thùng đồ ăn', items: { berry: 4 } }, { name: 'Hộp hạt nổ', items: { boom: 2 } },
  { name: 'Hộp đèn', items: { lamp: 3 } }, { name: 'Bình nhựa', items: { gel: 4 } },
];

export const FOES = ['gai', 'bay', 'trom', 'me'] as const;
export type FoeId = (typeof FOES)[number];
