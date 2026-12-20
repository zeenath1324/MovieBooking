import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  avatarUrl: text('avatar_url').notNull().default(''),
  role: text('role').notNull().default('user'), // 'user' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const movies = pgTable('movies', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  synopsis: text('synopsis').notNull(),
  genre: text('genre').notNull(),
  language: text('language').notNull().default('English'),
  durationMins: integer('duration_mins').notNull(),
  rating: text('rating').notNull().default('PG-13'),
  score: real('score').notNull().default(8.5),
  director: text('director').notNull(),
  castList: text('cast_list').notNull(),
  releaseDate: text('release_date').notNull(),
  posterUrl: text('poster_url').notNull(),
  backdropUrl: text('backdrop_url').notNull().default(''),
  trailerUrl: text('trailer_url').notNull().default(''),
  format: text('format').notNull().default('3D IMAX'),
  status: text('status').notNull().default('now_showing'), // 'now_showing' | 'coming_soon'
  featured: boolean('featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const theatres = pgTable('theatres', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  location: text('location').notNull(),
  city: text('city').notNull(),
  soundSystem: text('sound_system').notNull().default('Dolby Atmos'),
  screenType: text('screen_type').notNull().default('Laser 3D IMAX'),
  rowsCount: integer('rows_count').notNull().default(7),
  seatsPerRow: integer('seats_per_row').notNull().default(10),
  aisleAfterSeat: integer('aisle_after_seat').notNull().default(5),
  amenities: text('amenities')
    .notNull()
    .default('Recliner Seating,Dolby Atmos,Valet Parking,Gourmet Lounge'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const showtimes = pgTable('showtimes', {
  id: serial('id').primaryKey(),
  movieId: integer('movie_id')
    .references(() => movies.id, { onDelete: 'cascade' })
    .notNull(),
  theatreId: integer('theatre_id')
    .references(() => theatres.id, { onDelete: 'cascade' })
    .notNull(),
  showDate: text('show_date').notNull(), // YYYY-MM-DD
  showTime: text('show_time').notNull(), // HH:mm
  format: text('format').notNull().default('3D IMAX'),
  standardPrice: integer('standard_price').notNull().default(320),
  premiumPrice: integer('premium_price').notNull().default(480),
  vipPrice: integer('vip_price').notNull().default(680),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const seatLocks = pgTable(
  'seat_locks',
  {
    id: serial('id').primaryKey(),
    showtimeId: integer('showtime_id')
      .references(() => showtimes.id, { onDelete: 'cascade' })
      .notNull(),
    seatCode: text('seat_code').notNull(),
    userUid: text('user_uid').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('seat_locks_showtime_seat_idx').on(table.showtimeId, table.seatCode)],
);

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  bookingCode: text('booking_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  showtimeId: integer('showtime_id')
    .references(() => showtimes.id, { onDelete: 'cascade' })
    .notNull(),
  seats: text('seats').notNull(),
  subtotal: integer('subtotal').notNull(),
  convenienceFee: integer('convenience_fee').notNull(),
  totalAmount: integer('total_amount').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('pending'), // 'pending' | 'confirmed' | 'cancelled'
  paymentOrderId: text('payment_order_id').notNull().default(''),
  paymentRef: text('payment_ref').notNull().default(''),
  paymentMethod: text('payment_method').notNull().default('DEMO'),
  qrPayload: text('qr_payload').notNull().default(''),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookedSeats = pgTable(
  'booked_seats',
  {
    id: serial('id').primaryKey(),
    showtimeId: integer('showtime_id')
      .references(() => showtimes.id, { onDelete: 'cascade' })
      .notNull(),
    bookingId: integer('booking_id')
      .references(() => bookings.id, { onDelete: 'cascade' })
      .notNull(),
    seatCode: text('seat_code').notNull(),
    tier: text('tier').notNull().default('standard'), // 'standard' | 'premium' | 'vip'
    price: integer('price').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('booked_seats_showtime_seat_idx').on(table.showtimeId, table.seatCode)],
);

export const moviesRelations = relations(movies, ({ many }) => ({
  showtimes: many(showtimes),
}));

export const theatresRelations = relations(theatres, ({ many }) => ({
  showtimes: many(showtimes),
}));

export const showtimesRelations = relations(showtimes, ({ one, many }) => ({
  movie: one(movies, { fields: [showtimes.movieId], references: [movies.id] }),
  theatre: one(theatres, { fields: [showtimes.theatreId], references: [theatres.id] }),
  seatLocks: many(seatLocks),
  bookings: many(bookings),
  bookedSeats: many(bookedSeats),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  user: one(users, { fields: [bookings.userId], references: [users.id] }),
  showtime: one(showtimes, { fields: [bookings.showtimeId], references: [showtimes.id] }),
  bookedSeats: many(bookedSeats),
}));
