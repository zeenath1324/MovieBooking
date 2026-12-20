export type PageRoute =
  | 'home'
  | 'movies'
  | 'movie-details'
  | 'theatres'
  | 'showtimes'
  | 'seat-booking'
  | 'payment'
  | 'my-tickets'
  | 'profile'
  | 'admin';

export type SeatTier = 'standard' | 'premium' | 'vip';

export type SeatStatus = 'available' | 'selected' | 'locked' | 'booked';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  avatarUrl: string;
  role: 'user' | 'admin';
  createdAt: string;
}

export interface Movie {
  id: number;
  title: string;
  slug: string;
  synopsis: string;
  genre: string;
  language: string;
  durationMins: number;
  rating: string;
  score: number;
  director: string;
  castList: string;
  releaseDate: string;
  posterUrl: string;
  backdropUrl: string;
  trailerUrl: string;
  format: string;
  status: 'now_showing' | 'coming_soon';
  featured: boolean;
  createdAt: string;
}

export interface Theatre {
  id: number;
  name: string;
  location: string;
  city: string;
  soundSystem: string;
  screenType: string;
  rowsCount: number;
  seatsPerRow: number;
  aisleAfterSeat: number;
  amenities: string;
  createdAt: string;
}

export interface Showtime {
  id: number;
  movieId: number;
  theatreId: number;
  showDate: string;
  showTime: string;
  format: string;
  standardPrice: number;
  premiumPrice: number;
  vipPrice: number;
  movie?: Movie;
  theatre?: Theatre;
  bookedCount?: number;
}

export interface SeatLockInfo {
  seatCode: string;
  userUid: string;
  expiresAt: string;
  isMine: boolean;
}

export interface ShowtimeSeatsResponse {
  showtime: Showtime & { movie: Movie; theatre: Theatre };
  bookedSeats: string[];
  lockedSeats: SeatLockInfo[];
  serverTime: string;
}

export interface BookingRecord {
  id: number;
  bookingCode: string;
  userId: number;
  showtimeId: number;
  seats: string;
  subtotal: number;
  convenienceFee: number;
  totalAmount: number;
  currency: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  paymentOrderId: string;
  paymentRef: string;
  paymentMethod: string;
  qrPayload: string;
  expiresAt: string | null;
  createdAt: string;
  movie?: Movie;
  theatre?: Theatre;
  showtime?: Showtime;
  userEmail?: string;
  userName?: string;
}

export interface PendingOrderState {
  bookingId: number;
  bookingCode: string;
  orderId: string;
  amount: number;
  currency: string;
  subtotal: number;
  convenienceFee: number;
  seats: string[];
  showtime: Showtime & { movie: Movie; theatre: Theatre };
  expiresAt: string;
}

export const ROW_LABELS = 'ABCDEFGHIJKLMN'.split('');

export function getRowLabel(rowIndex: number): string {
  return ROW_LABELS[rowIndex] ?? `R${rowIndex + 1}`;
}

export function getSeatTier(rowIndex: number, totalRows: number): SeatTier {
  if (rowIndex >= totalRows - 2) return 'vip';
  if (rowIndex >= Math.floor(totalRows * 0.35)) return 'premium';
  return 'standard';
}

export function getSeatTierLabel(tier: SeatTier): string {
  if (tier === 'vip') return 'VIP Recliner';
  if (tier === 'premium') return 'Premium';
  return 'Standard';
}

export function getSeatPrice(
  rowIndex: number,
  totalRows: number,
  showtime: Pick<Showtime, 'standardPrice' | 'premiumPrice' | 'vipPrice'>,
): number {
  const tier = getSeatTier(rowIndex, totalRows);
  if (tier === 'vip') return showtime.vipPrice;
  if (tier === 'premium') return showtime.premiumPrice;
  return showtime.standardPrice;
}

export function parseSeatCode(seatCode: string): { rowIndex: number; seatNumber: number } | null {
  const match = /^([A-N])(\d{1,2})$/.exec(seatCode.trim().toUpperCase());
  if (!match) return null;
  const rowIndex = ROW_LABELS.indexOf(match[1]);
  const seatNumber = Number.parseInt(match[2], 10);
  if (rowIndex < 0 || !Number.isFinite(seatNumber) || seatNumber < 1) return null;
  return { rowIndex, seatNumber };
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShowDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShowTime(timeStr: string): string {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number.parseInt(hStr ?? '0', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return timeStr;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export const CONVENIENCE_FEE_PER_SEAT = 35;

export const HERO_BANNER_URL = '/src/assets/images/hero_cinema_auditorium_1797694639220.jpg';
