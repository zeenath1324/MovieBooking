import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import { and, asc, desc, eq, inArray, lt, ne } from 'drizzle-orm';
import QRCode from 'qrcode';
import { db } from './src/db/index.ts';
import {
  bookedSeats,
  bookings,
  movies,
  seatLocks,
  showtimes,
  theatres,
  users,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  optionalAuth,
  requireAdmin,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  CONVENIENCE_FEE_PER_SEAT,
  getSeatPrice,
  getSeatTier,
  parseSeatCode,
} from './src/types/index.ts';

dotenv.config();

const PORT = Number.parseInt(process.env['PORT'] ?? '3000', 10);
const LOCK_HOLD_MINUTES = 5;
const SIGNING_SECRET =
  process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// HTTP + WebSocket Server (same port 3000)
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

type WsClient = WebSocket & { showtimeId?: number };
const rooms = new Map<number, Set<WsClient>>();

function broadcastShowtimeUpdate(showtimeId: number, reason: string) {
  const clients = rooms.get(showtimeId);
  if (!clients || clients.size === 0) return;
  const payload = JSON.stringify({
    type: 'seats:updated',
    showtimeId,
    reason,
    timestamp: new Date().toISOString(),
  });
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

wss.on('connection', (socket: WsClient) => {
  socket.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'join' && Number.isInteger(Number(msg.showtimeId))) {
        const nextId = Number(msg.showtimeId);
        if (socket.showtimeId && rooms.has(socket.showtimeId)) {
          rooms.get(socket.showtimeId)?.delete(socket);
        }
        socket.showtimeId = nextId;
        if (!rooms.has(nextId)) {
          rooms.set(nextId, new Set());
        }
        rooms.get(nextId)?.add(socket);
        socket.send(JSON.stringify({ type: 'joined', showtimeId: nextId }));
      }
    } catch {
      // Ignore malformed messages
    }
  });

  socket.on('close', () => {
    if (socket.showtimeId && rooms.has(socket.showtimeId)) {
      const room = rooms.get(socket.showtimeId);
      room?.delete(socket);
      if (room && room.size === 0) {
        rooms.delete(socket.showtimeId);
      }
    }
  });
});

let seedPromise: Promise<void> | null = null;
async function ensureSeededOnce() {
  if (!seedPromise) {
    seedPromise = ensureSeedData().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

function generateBookingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `CV3D-${code}`;
}

function generateDemoPaymentRef(): string {
  return `DEMO-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function getShowtimeSeatSnapshot(showtimeId: number, currentUserUid?: string) {
  await db
    .delete(seatLocks)
    .where(and(eq(seatLocks.showtimeId, showtimeId), lt(seatLocks.expiresAt, new Date())));

  const showRows = await db
    .select()
    .from(showtimes)
    .where(eq(showtimes.id, showtimeId))
    .limit(1);

  if (showRows.length === 0) {
    return null;
  }
  const show = showRows[0];

  const [movieRows, theatreRows, bookedRows, lockRows] = await Promise.all([
    db.select().from(movies).where(eq(movies.id, show.movieId)).limit(1),
    db.select().from(theatres).where(eq(theatres.id, show.theatreId)).limit(1),
    db.select({ seatCode: bookedSeats.seatCode }).from(bookedSeats).where(eq(bookedSeats.showtimeId, showtimeId)),
    db.select().from(seatLocks).where(eq(seatLocks.showtimeId, showtimeId)),
  ]);

  if (!movieRows[0] || !theatreRows[0]) {
    return null;
  }

  return {
    showtime: {
      ...show,
      movie: movieRows[0],
      theatre: theatreRows[0],
    },
    bookedSeats: bookedRows.map((r) => r.seatCode),
    lockedSeats: lockRows.map((l) => ({
      seatCode: l.seatCode,
      userUid: l.userUid === currentUserUid ? l.userUid : 'held',
      expiresAt: l.expiresAt.toISOString(),
      isMine: Boolean(currentUserUid && l.userUid === currentUserUid),
    })),
    serverTime: new Date().toISOString(),
  };
}

// ---------- Health & Bootstrap ----------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// ---------- Public Catalog ----------
app.get('/api/movies', async (_req: Request, res: Response) => {
  try {
    await ensureSeededOnce();
    const rows = await db.select().from(movies).orderBy(desc(movies.featured), desc(movies.score));
    res.json({ movies: rows });
  } catch (error) {
    console.error('Failed to fetch movies:', error);
    res.status(500).json({ error: 'Unable to load movies right now.' });
  }
});

app.get('/api/movies/:id', async (req: Request, res: Response) => {
  try {
    await ensureSeededOnce();
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid movie ID.' });
      return;
    }
    const rows = await db.select().from(movies).where(eq(movies.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Movie not found.' });
      return;
    }
    const movieShowtimes = await db
      .select()
      .from(showtimes)
      .where(eq(showtimes.movieId, id))
      .orderBy(asc(showtimes.showDate), asc(showtimes.showTime));
    const allTheatres = await db.select().from(theatres);
    const theatreMap = new Map(allTheatres.map((t) => [t.id, t]));
    const bookedRows = movieShowtimes.length
      ? await db
          .select({ showtimeId: bookedSeats.showtimeId })
          .from(bookedSeats)
          .where(inArray(bookedSeats.showtimeId, movieShowtimes.map((s) => s.id)))
      : [];
    const bookedCounts = new Map<number, number>();
    for (const row of bookedRows) {
      bookedCounts.set(row.showtimeId, (bookedCounts.get(row.showtimeId) ?? 0) + 1);
    }

    res.json({
      movie: rows[0],
      showtimes: movieShowtimes.map((s) => ({
        ...s,
        theatre: theatreMap.get(s.theatreId),
        bookedCount: bookedCounts.get(s.id) ?? 0,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch movie details:', error);
    res.status(500).json({ error: 'Unable to load movie details.' });
  }
});

app.get('/api/theatres', async (_req: Request, res: Response) => {
  try {
    await ensureSeededOnce();
    const rows = await db.select().from(theatres).orderBy(asc(theatres.city), asc(theatres.name));
    res.json({ theatres: rows });
  } catch (error) {
    console.error('Failed to fetch theatres:', error);
    res.status(500).json({ error: 'Unable to load theatres.' });
  }
});

app.get('/api/showtimes', async (req: Request, res: Response) => {
  try {
    await ensureSeededOnce();
    const movieId = req.query.movieId ? Number.parseInt(String(req.query.movieId), 10) : null;
    const theatreId = req.query.theatreId ? Number.parseInt(String(req.query.theatreId), 10) : null;
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';

    const conditions = [];
    if (movieId && Number.isInteger(movieId)) conditions.push(eq(showtimes.movieId, movieId));
    if (theatreId && Number.isInteger(theatreId)) conditions.push(eq(showtimes.theatreId, theatreId));
    if (date) conditions.push(eq(showtimes.showDate, date));

    const showRows =
      conditions.length > 0
        ? await db
            .select()
            .from(showtimes)
            .where(and(...conditions))
            .orderBy(asc(showtimes.showDate), asc(showtimes.showTime))
        : await db
            .select()
            .from(showtimes)
            .orderBy(asc(showtimes.showDate), asc(showtimes.showTime));

    const [movieRows, theatreRows, allBooked] = await Promise.all([
      db.select().from(movies),
      db.select().from(theatres),
      showRows.length
        ? db
            .select({ showtimeId: bookedSeats.showtimeId })
            .from(bookedSeats)
            .where(inArray(bookedSeats.showtimeId, showRows.map((s) => s.id)))
        : Promise.resolve([]),
    ]);

    const movieMap = new Map(movieRows.map((m) => [m.id, m]));
    const theatreMap = new Map(theatreRows.map((t) => [t.id, t]));
    const bookedCounts = new Map<number, number>();
    for (const row of allBooked) {
      bookedCounts.set(row.showtimeId, (bookedCounts.get(row.showtimeId) ?? 0) + 1);
    }

    res.json({
      showtimes: showRows.map((s) => ({
        ...s,
        movie: movieMap.get(s.movieId),
        theatre: theatreMap.get(s.theatreId),
        bookedCount: bookedCounts.get(s.id) ?? 0,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch showtimes:', error);
    res.status(500).json({ error: 'Unable to load showtimes.' });
  }
});

// ---------- Seat Availability & Real-Time Locking ----------
app.get('/api/showtimes/:id/seats', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    await ensureSeededOnce();
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid showtime ID.' });
      return;
    }
    const snapshot = await getShowtimeSeatSnapshot(id, req.dbUser?.uid);
    if (!snapshot) {
      res.status(404).json({ error: 'Showtime not found.' });
      return;
    }
    res.json(snapshot);
  } catch (error) {
    console.error('Failed to load seats:', error);
    res.status(500).json({ error: 'Unable to load seat availability.' });
  }
});

const lockSchema = z.object({
  seats: z.array(z.string().min(2).max(4)).min(1).max(10),
});

app.post('/api/showtimes/:id/lock', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const showtimeId = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(showtimeId)) {
      res.status(400).json({ error: 'Invalid showtime ID.' });
      return;
    }

    const parsed = lockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Select between 1 and 10 valid seats.' });
      return;
    }

    const seatCodes = Array.from(new Set(parsed.data.seats.map((s) => s.trim().toUpperCase())));
    const userUid = req.dbUser!.uid;

    const showRow = (
      await db.select().from(showtimes).where(eq(showtimes.id, showtimeId)).limit(1)
    )[0];
    if (!showRow) {
      res.status(404).json({ error: 'Showtime not found.' });
      return;
    }

    const theatreRow = (
      await db.select().from(theatres).where(eq(theatres.id, showRow.theatreId)).limit(1)
    )[0];
    if (!theatreRow) {
      res.status(404).json({ error: 'Theatre not found.' });
      return;
    }

    for (const code of seatCodes) {
      const coords = parseSeatCode(code);
      if (
        !coords ||
        coords.rowIndex >= theatreRow.rowsCount ||
        coords.seatNumber > theatreRow.seatsPerRow
      ) {
        res.status(400).json({ error: `Seat ${code} does not exist in this auditorium.` });
        return;
      }
    }

    const expiresAt = new Date(Date.now() + LOCK_HOLD_MINUTES * 60 * 1000);

    await db.transaction(async (tx) => {
      // Remove expired locks first
      await tx
        .delete(seatLocks)
        .where(and(eq(seatLocks.showtimeId, showtimeId), lt(seatLocks.expiresAt, new Date())));

      // Check permanently booked seats
      const alreadyBooked = await tx
        .select({ seatCode: bookedSeats.seatCode })
        .from(bookedSeats)
        .where(and(eq(bookedSeats.showtimeId, showtimeId), inArray(bookedSeats.seatCode, seatCodes)));

      if (alreadyBooked.length > 0) {
        const err = new Error(
          `Seat ${alreadyBooked.map((s) => s.seatCode).join(', ')} is already booked.`,
        );
        (err as { statusCode?: number }).statusCode = 409;
        throw err;
      }

      // Check active locks held by other users
      const heldByOthers = await tx
        .select({ seatCode: seatLocks.seatCode })
        .from(seatLocks)
        .where(
          and(
            eq(seatLocks.showtimeId, showtimeId),
            inArray(seatLocks.seatCode, seatCodes),
            ne(seatLocks.userUid, userUid),
          ),
        );

      if (heldByOthers.length > 0) {
        const err = new Error(
          `Seat ${heldByOthers.map((s) => s.seatCode).join(', ')} is temporarily held by another guest.`,
        );
        (err as { statusCode?: number }).statusCode = 409;
        throw err;
      }

      // Release this user's previous locks on this showtime so only the current selection stays locked
      await tx
        .delete(seatLocks)
        .where(and(eq(seatLocks.showtimeId, showtimeId), eq(seatLocks.userUid, userUid)));

      // Insert fresh atomic locks
      for (const seatCode of seatCodes) {
        await tx
          .insert(seatLocks)
          .values({
            showtimeId,
            seatCode,
            userUid,
            expiresAt,
          })
          .onConflictDoUpdate({
            target: [seatLocks.showtimeId, seatLocks.seatCode],
            set: { userUid, expiresAt },
          });
      }
    });

    broadcastShowtimeUpdate(showtimeId, 'lock');
    res.json({
      lockedSeats: seatCodes,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error: unknown) {
    const status = (error as { statusCode?: number })?.statusCode ?? 500;
    const message = error instanceof Error ? error.message : 'Unable to lock seats right now.';
    if (status === 409 || (error as { code?: string })?.code === '23505') {
      res.status(409).json({ error: message || 'One or more seats were just taken by another guest.' });
      return;
    }
    console.error('Seat lock failed:', error);
    res.status(500).json({ error: 'Unable to reserve seats. Please try again.' });
  }
});

app.post('/api/showtimes/:id/release', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const showtimeId = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(showtimeId)) {
      res.status(400).json({ error: 'Invalid showtime ID.' });
      return;
    }
    await db
      .delete(seatLocks)
      .where(and(eq(seatLocks.showtimeId, showtimeId), eq(seatLocks.userUid, req.dbUser!.uid)));
    broadcastShowtimeUpdate(showtimeId, 'release');
    res.json({ released: true });
  } catch (error) {
    console.error('Seat release failed:', error);
    res.status(500).json({ error: 'Unable to release held seats.' });
  }
});

// ---------- Simulated Demo Payment (No Real Money Deducted) ----------
const createOrderSchema = z.object({
  showtimeId: z.number().int().positive(),
  seats: z.array(z.string().min(2).max(4)).min(1).max(10),
});

app.post('/api/payments/create-order', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid booking request.' });
      return;
    }

    const { showtimeId } = parsed.data;
    const seatCodes = Array.from(new Set(parsed.data.seats.map((s) => s.trim().toUpperCase()))).sort();
    const user = req.dbUser!;

    // Clean expired locks
    await db
      .delete(seatLocks)
      .where(and(eq(seatLocks.showtimeId, showtimeId), lt(seatLocks.expiresAt, new Date())));

    const showRows = await db
      .select()
      .from(showtimes)
      .where(eq(showtimes.id, showtimeId))
      .limit(1);
    if (!showRows[0]) {
      res.status(404).json({ error: 'Showtime not found.' });
      return;
    }
    const show = showRows[0];

    const [movieRows, theatreRows, locks, booked] = await Promise.all([
      db.select().from(movies).where(eq(movies.id, show.movieId)).limit(1),
      db.select().from(theatres).where(eq(theatres.id, show.theatreId)).limit(1),
      db
        .select()
        .from(seatLocks)
        .where(
          and(
            eq(seatLocks.showtimeId, showtimeId),
            eq(seatLocks.userUid, user.uid),
            inArray(seatLocks.seatCode, seatCodes),
          ),
        ),
      db
        .select({ seatCode: bookedSeats.seatCode })
        .from(bookedSeats)
        .where(and(eq(bookedSeats.showtimeId, showtimeId), inArray(bookedSeats.seatCode, seatCodes))),
    ]);

    if (!movieRows[0] || !theatreRows[0]) {
      res.status(404).json({ error: 'Showtime details missing.' });
      return;
    }

    if (booked.length > 0) {
      res.status(409).json({ error: `Seat ${booked.map((b) => b.seatCode).join(', ')} is already booked.` });
      return;
    }

    if (locks.length !== seatCodes.length) {
      res.status(409).json({
        error: 'Your seat lock expired. Please reselect your seats in the 3D auditorium.',
      });
      return;
    }

    const totalRows = theatreRows[0].rowsCount;
    let subtotal = 0;
    for (const code of seatCodes) {
      const coords = parseSeatCode(code);
      if (!coords || coords.rowIndex >= totalRows || coords.seatNumber > theatreRows[0].seatsPerRow) {
        res.status(400).json({ error: `Invalid seat code: ${code}` });
        return;
      }
      subtotal += getSeatPrice(coords.rowIndex, totalRows, show);
    }
    const convenienceFee = seatCodes.length * CONVENIENCE_FEE_PER_SEAT;
    const totalAmount = subtotal + convenienceFee;

    const orderId = `demo_ord_${crypto.randomBytes(6).toString('hex')}`;
    const bookingCode = generateBookingCode();
    const expiresAt = new Date(Date.now() + LOCK_HOLD_MINUTES * 60 * 1000);

    // Extend seat locks while the user completes the demo checkout
    await db
      .update(seatLocks)
      .set({ expiresAt })
      .where(and(eq(seatLocks.showtimeId, showtimeId), eq(seatLocks.userUid, user.uid)));

    const created = (
      await db
        .insert(bookings)
        .values({
          bookingCode,
          userId: user.id,
          showtimeId,
          seats: seatCodes.join(','),
          subtotal,
          convenienceFee,
          totalAmount,
          currency: 'INR',
          status: 'pending',
          paymentOrderId: orderId,
          paymentMethod: 'DEMO',
          expiresAt,
        })
        .returning()
    )[0];

    res.json({
      bookingId: created.id,
      bookingCode: created.bookingCode,
      orderId,
      amount: totalAmount,
      currency: 'INR',
      subtotal,
      convenienceFee,
      seats: seatCodes,
      showtime: {
        ...show,
        movie: movieRows[0],
        theatre: theatreRows[0],
      },
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error('Create demo order failed:', error);
    res.status(500).json({ error: 'Unable to initialize demo checkout.' });
  }
});

const demoCompleteSchema = z.object({
  bookingId: z.number().int().positive(),
  orderId: z.string().min(4),
  paymentMethod: z.enum(['Demo Card', 'Demo UPI', 'Demo Wallet']).optional().default('Demo Card'),
});

app.post('/api/payments/demo-complete', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = demoCompleteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Incomplete demo checkout details.' });
      return;
    }

    const { bookingId, orderId, paymentMethod } = parsed.data;
    const user = req.dbUser!;

    const bookingRow = (
      await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1)
    )[0];

    if (!bookingRow || bookingRow.userId !== user.id) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (bookingRow.paymentOrderId !== orderId) {
      res.status(400).json({ error: 'Checkout reference mismatch.' });
      return;
    }

    const showRow = (
      await db.select().from(showtimes).where(eq(showtimes.id, bookingRow.showtimeId)).limit(1)
    )[0];
    const theatreRow = showRow
      ? (await db.select().from(theatres).where(eq(theatres.id, showRow.theatreId)).limit(1))[0]
      : undefined;
    const movieRow = showRow
      ? (await db.select().from(movies).where(eq(movies.id, showRow.movieId)).limit(1))[0]
      : undefined;

    if (!showRow || !theatreRow || !movieRow) {
      res.status(404).json({ error: 'Showtime details missing.' });
      return;
    }

    if (bookingRow.status === 'confirmed') {
      const qrDataUrl = await QRCode.toDataURL(bookingRow.qrPayload, {
        width: 320,
        margin: 2,
        color: { dark: '#0b0a18', light: '#f8fafc' },
      });
      res.json({
        booking: { ...bookingRow, movie: movieRow, theatre: theatreRow, showtime: showRow },
        qrDataUrl,
        alreadyConfirmed: true,
      });
      return;
    }

    const seatCodes = bookingRow.seats
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    const paymentRef = generateDemoPaymentRef();
    const qrDataObj = {
      platform: 'CINEVERSE 3D',
      mode: 'DEMO PAYMENT',
      bookingCode: bookingRow.bookingCode,
      movie: movieRow.title,
      theatre: theatreRow.name,
      city: theatreRow.city,
      date: showRow.showDate,
      time: showRow.showTime,
      seats: seatCodes,
      total: bookingRow.totalAmount,
      paymentRef,
      sig: crypto
        .createHmac('sha256', SIGNING_SECRET)
        .update(`${bookingRow.bookingCode}:${bookingRow.showtimeId}:${seatCodes.join(',')}`)
        .digest('hex')
        .slice(0, 16),
    };
    const qrPayload = JSON.stringify(qrDataObj);

    const confirmed = await db.transaction(async (tx) => {
      // Remove expired locks
      await tx
        .delete(seatLocks)
        .where(
          and(eq(seatLocks.showtimeId, bookingRow.showtimeId), lt(seatLocks.expiresAt, new Date())),
        );

      // Verify seats are not already permanently booked
      const existingBooked = await tx
        .select({ seatCode: bookedSeats.seatCode })
        .from(bookedSeats)
        .where(
          and(
            eq(bookedSeats.showtimeId, bookingRow.showtimeId),
            inArray(bookedSeats.seatCode, seatCodes),
          ),
        );
      if (existingBooked.length > 0) {
        const err = new Error(
          `Seat ${existingBooked.map((b) => b.seatCode).join(', ')} was just booked by another guest.`,
        );
        (err as { statusCode?: number }).statusCode = 409;
        throw err;
      }

      // Insert permanently booked seats (UNIQUE index enforces atomicity)
      await tx.insert(bookedSeats).values(
        seatCodes.map((code) => {
          const coords = parseSeatCode(code)!;
          const tier = getSeatTier(coords.rowIndex, theatreRow.rowsCount);
          const price = getSeatPrice(coords.rowIndex, theatreRow.rowsCount, showRow);
          return {
            showtimeId: bookingRow.showtimeId,
            bookingId: bookingRow.id,
            seatCode: code,
            tier,
            price,
          };
        }),
      );

      // Confirm booking in PostgreSQL
      const updated = (
        await tx
          .update(bookings)
          .set({
            status: 'confirmed',
            paymentRef,
            paymentMethod,
            qrPayload,
          })
          .where(eq(bookings.id, bookingRow.id))
          .returning()
      )[0];

      // Clear temporary locks for these seats
      await tx
        .delete(seatLocks)
        .where(
          and(
            eq(seatLocks.showtimeId, bookingRow.showtimeId),
            inArray(seatLocks.seatCode, seatCodes),
          ),
        );

      return updated;
    });

    broadcastShowtimeUpdate(bookingRow.showtimeId, 'booked');
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 2,
      color: { dark: '#0b0a18', light: '#f8fafc' },
    });

    res.json({
      booking: {
        ...confirmed,
        movie: movieRow,
        theatre: theatreRow,
        showtime: showRow,
      },
      qrDataUrl,
    });
  } catch (error: unknown) {
    const status = (error as { statusCode?: number })?.statusCode ?? 500;
    if (status === 409 || (error as { code?: string })?.code === '23505') {
      res.status(409).json({
        error: error instanceof Error ? error.message : 'One or more seats are no longer available.',
      });
      return;
    }
    console.error('Demo payment confirmation failed:', error);
    res.status(500).json({ error: 'Unable to confirm demo booking.' });
  }
});

// ---------- User Profile & My Tickets ----------
app.get('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.dbUser });
});

const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(120),
  phone: z.string().max(30).optional().default(''),
});

app.put('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid name and phone number.' });
      return;
    }
    const updated = (
      await db
        .update(users)
        .set({
          fullName: parsed.data.fullName.trim(),
          phone: parsed.data.phone.trim(),
        })
        .where(eq(users.id, req.dbUser!.id))
        .returning()
    )[0];
    res.json({ user: updated });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.get('/api/bookings/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(bookings)
      .where(and(eq(bookings.userId, req.dbUser!.id), eq(bookings.status, 'confirmed')))
      .orderBy(desc(bookings.createdAt));

    if (rows.length === 0) {
      res.json({ bookings: [] });
      return;
    }

    const showIds = Array.from(new Set(rows.map((r) => r.showtimeId)));
    const [showRows, movieRows, theatreRows] = await Promise.all([
      db.select().from(showtimes).where(inArray(showtimes.id, showIds)),
      db.select().from(movies),
      db.select().from(theatres),
    ]);
    const showMap = new Map(showRows.map((s) => [s.id, s]));
    const movieMap = new Map(movieRows.map((m) => [m.id, m]));
    const theatreMap = new Map(theatreRows.map((t) => [t.id, t]));

    res.json({
      bookings: rows.map((b) => {
        const show = showMap.get(b.showtimeId);
        return {
          ...b,
          showtime: show,
          movie: show ? movieMap.get(show.movieId) : undefined,
          theatre: show ? theatreMap.get(show.theatreId) : undefined,
        };
      }),
    });
  } catch (error) {
    console.error('Failed to fetch user bookings:', error);
    res.status(500).json({ error: 'Unable to load your tickets.' });
  }
});

// ---------- Admin CRUD Endpoints ----------
const movieBodySchema = z.object({
  title: z.string().min(1).max(160),
  synopsis: z.string().min(5).max(1500),
  genre: z.string().min(1).max(60),
  language: z.string().min(1).max(40).default('English'),
  durationMins: z.coerce.number().int().min(30).max(400),
  rating: z.string().min(1).max(20).default('PG-13'),
  score: z.coerce.number().min(0).max(10).default(8.5),
  director: z.string().min(1).max(120),
  castList: z.string().min(1).max(500),
  releaseDate: z.string().min(4).max(30),
  posterUrl: z.string().min(1).max(500),
  backdropUrl: z.string().max(500).optional().default(''),
  trailerUrl: z.string().max(500).optional().default(''),
  format: z.string().min(1).max(40).default('3D IMAX'),
  status: z.enum(['now_showing', 'coming_soon']).default('now_showing'),
  featured: z.boolean().optional().default(false),
});

function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

app.post('/api/admin/movies', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = movieBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required movie fields.' });
      return;
    }
    const slug = `${parsed.data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${crypto.randomBytes(2).toString('hex')}`;

    const created = (
      await db
        .insert(movies)
        .values({
          ...parsed.data,
          slug,
          posterUrl: sanitizeUrl(parsed.data.posterUrl) || '/src/assets/images/movie_stellar_odyssey_1797694640349.jpg',
          backdropUrl: sanitizeUrl(parsed.data.backdropUrl || ''),
          trailerUrl: sanitizeUrl(parsed.data.trailerUrl || ''),
        })
        .returning()
    )[0];
    res.status(201).json({ movie: created });
  } catch (error) {
    console.error('Admin create movie failed:', error);
    res.status(500).json({ error: 'Unable to add movie.' });
  }
});

app.put('/api/admin/movies/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    const parsed = movieBodySchema.safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid movie update payload.' });
      return;
    }
    const updated = (
      await db
        .update(movies)
        .set({
          ...parsed.data,
          posterUrl: sanitizeUrl(parsed.data.posterUrl),
          backdropUrl: sanitizeUrl(parsed.data.backdropUrl || ''),
          trailerUrl: sanitizeUrl(parsed.data.trailerUrl || ''),
        })
        .where(eq(movies.id, id))
        .returning()
    )[0];
    if (!updated) {
      res.status(404).json({ error: 'Movie not found.' });
      return;
    }
    res.json({ movie: updated });
  } catch (error) {
    console.error('Admin update movie failed:', error);
    res.status(500).json({ error: 'Unable to update movie.' });
  }
});

app.delete('/api/admin/movies/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid movie ID.' });
      return;
    }
    await db.delete(movies).where(eq(movies.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Admin delete movie failed:', error);
    res.status(500).json({ error: 'Unable to delete movie.' });
  }
});

const theatreBodySchema = z.object({
  name: z.string().min(1).max(160),
  location: z.string().min(1).max(200),
  city: z.string().min(1).max(80),
  soundSystem: z.string().min(1).max(100).default('Dolby Atmos'),
  screenType: z.string().min(1).max(100).default('Laser 3D IMAX'),
  rowsCount: z.coerce.number().int().min(3).max(12).default(7),
  seatsPerRow: z.coerce.number().int().min(6).max(16).default(10),
  aisleAfterSeat: z.coerce.number().int().min(2).max(12).default(5),
  amenities: z.string().max(400).default('Recliner Seating,Dolby Atmos,Valet Parking'),
});

app.post('/api/admin/theatres', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = theatreBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all theatre fields.' });
      return;
    }
    const created = (await db.insert(theatres).values(parsed.data).returning())[0];
    res.status(201).json({ theatre: created });
  } catch (error) {
    console.error('Admin create theatre failed:', error);
    res.status(500).json({ error: 'Unable to add theatre.' });
  }
});

app.put('/api/admin/theatres/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    const parsed = theatreBodySchema.safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid theatre payload.' });
      return;
    }
    const updated = (
      await db.update(theatres).set(parsed.data).where(eq(theatres.id, id)).returning()
    )[0];
    res.json({ theatre: updated });
  } catch (error) {
    console.error('Admin update theatre failed:', error);
    res.status(500).json({ error: 'Unable to update theatre.' });
  }
});

app.delete('/api/admin/theatres/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid theatre ID.' });
      return;
    }
    await db.delete(theatres).where(eq(theatres.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Admin delete theatre failed:', error);
    res.status(500).json({ error: 'Unable to delete theatre.' });
  }
});

const showtimeBodySchema = z.object({
  movieId: z.coerce.number().int().positive(),
  theatreId: z.coerce.number().int().positive(),
  showDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  showTime: z.string().regex(/^\d{2}:\d{2}$/),
  format: z.string().min(1).max(40).default('3D IMAX'),
  standardPrice: z.coerce.number().int().min(50).max(5000),
  premiumPrice: z.coerce.number().int().min(50).max(8000),
  vipPrice: z.coerce.number().int().min(50).max(12000),
});

app.post('/api/admin/showtimes', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = showtimeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all showtime and pricing fields.' });
      return;
    }
    const created = (await db.insert(showtimes).values(parsed.data).returning())[0];
    res.status(201).json({ showtime: created });
  } catch (error) {
    console.error('Admin create showtime failed:', error);
    res.status(500).json({ error: 'Unable to add showtime.' });
  }
});

app.put('/api/admin/showtimes/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    const parsed = showtimeBodySchema.safeParse(req.body);
    if (!Number.isInteger(id) || !parsed.success) {
      res.status(400).json({ error: 'Invalid showtime payload.' });
      return;
    }
    const updated = (
      await db.update(showtimes).set(parsed.data).where(eq(showtimes.id, id)).returning()
    )[0];
    res.json({ showtime: updated });
  } catch (error) {
    console.error('Admin update showtime failed:', error);
    res.status(500).json({ error: 'Unable to update showtime.' });
  }
});

app.delete('/api/admin/showtimes/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid showtime ID.' });
      return;
    }
    await db.delete(showtimes).where(eq(showtimes.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Admin delete showtime failed:', error);
    res.status(500).json({ error: 'Unable to delete showtime.' });
  }
});

app.get('/api/admin/bookings', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [allBookings, allUsers, allShows, allMovies, allTheatres] = await Promise.all([
      db.select().from(bookings).orderBy(desc(bookings.createdAt)).limit(150),
      db.select().from(users),
      db.select().from(showtimes),
      db.select().from(movies),
      db.select().from(theatres),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const showMap = new Map(allShows.map((s) => [s.id, s]));
    const movieMap = new Map(allMovies.map((m) => [m.id, m]));
    const theatreMap = new Map(allTheatres.map((t) => [t.id, t]));

    res.json({
      bookings: allBookings.map((b) => {
        const u = userMap.get(b.userId);
        const s = showMap.get(b.showtimeId);
        return {
          ...b,
          userEmail: u?.email ?? '',
          userName: u?.fullName ?? '',
          showtime: s,
          movie: s ? movieMap.get(s.movieId) : undefined,
          theatre: s ? theatreMap.get(s.theatreId) : undefined,
        };
      }),
    });
  } catch (error) {
    console.error('Admin fetch bookings failed:', error);
    res.status(500).json({ error: 'Unable to load bookings.' });
  }
});

app.patch('/api/admin/bookings/:id/cancel', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number.parseInt(String(req.params.id), 10);
    if (!Number.isInteger(id)) {
      res.status(400).json({ error: 'Invalid booking ID.' });
      return;
    }

    const bookingRow = (
      await db.select().from(bookings).where(eq(bookings.id, id)).limit(1)
    )[0];
    if (!bookingRow) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    await db.transaction(async (tx) => {
      await tx.update(bookings).set({ status: 'cancelled' }).where(eq(bookings.id, id));
      await tx.delete(bookedSeats).where(eq(bookedSeats.bookingId, id));
    });

    broadcastShowtimeUpdate(bookingRow.showtimeId, 'cancelled');
    res.json({ cancelled: true });
  } catch (error) {
    console.error('Admin cancel booking failed:', error);
    res.status(500).json({ error: 'Unable to cancel booking.' });
  }
});

// ---------- Vite Middleware (Dev) / Static Serving (Prod) ----------
async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`CINEVERSE 3D server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
