// Tin nhắn chung cho mọi game: chào, phòng, sẵn sàng, chat, ping. Game ghép thêm tin riêng vào hai union này.

/** S = cài đặt phòng của game. */
export type CommonClientMsg<S = object> =
  | { t: 'hello'; name: string; skin: number; /** mã phiên của tab, để vào lại đúng chỗ sau khi rớt mạng hoặc tải lại trang */ token?: string }
  | { t: 'rooms' }
  | { t: 'create'; settings?: Partial<S> }
  | { t: 'join'; code: string }
  | { t: 'leave' }
  | { t: 'profile'; name: string; skin: number }
  | { t: 'settings'; settings: Partial<S> }
  | { t: 'ready'; on: boolean }
  | { t: 'start' } | { t: 'stop' }
  | { t: 'kick'; id: number }
  | { t: 'chat'; text: string }
  /** r = độ trễ (ms) client vừa đo; bg = tab đang ẩn, được im lâu hơn */
  | { t: 'ping'; c: number; r?: number; bg?: true };

export type CommonServerMsg<Room = BaseRoomInfo, Listing = BaseRoomListing> =
  | { t: 'welcome'; id: number; lan: string[]; /** đã nối lại vào người chơi cũ, server gửi tiếp phòng và trận đang chơi */ resumed: boolean }
  | { t: 'rooms'; list: Listing[] }
  | { t: 'room'; room: Room | null }
  | { t: 'chat'; id: number; name: string; text: string }
  | { t: 'pong'; c: number; now: number }
  | { t: 'error'; msg: string };

export interface BaseRoomPlayer { id: number; name: string; skin: number; ready: boolean; bot: boolean; ping: number; /** đang rớt mạng, còn giữ chỗ */ away: boolean }
export interface BaseRoomInfo { code: string; host: number; players: BaseRoomPlayer[] }
export interface BaseRoomListing { code: string; host: string; players: number }
