import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { bookedSeats, bookings, movies, showtimes, theatres, users } from './schema.ts';

function formatIsoDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function ensureSeedData(): Promise<void> {
  const existingMovies = await db.select({ total: count() }).from(movies);
  if ((existingMovies[0]?.total ?? 0) > 0) {
    return;
  }

  console.log('Seeding initial CINEVERSE 3D catalog...');

  const insertedMovies = await db
    .insert(movies)
    .values([
      {
        title: 'Stellar Odyssey',
        slug: 'stellar-odyssey',
        synopsis:
          'When a deep-space beacon erupts from an ancient orbital ring beyond Neptune, Commander Elena Vance leads a four-person crew across a folding violet nebula to decode the last transmission from humanity’s first colony.',
        genre: 'Sci-Fi',
        language: 'English',
        durationMins: 158,
        rating: 'PG-13',
        score: 9.1,
        director: 'Arjun Menon',
        castList: 'Maya Lin, David Oyelowo, Hannah Lindqvist, Dev Patel',
        releaseDate: formatIsoDate(-12),
        posterUrl: '/src/assets/images/movie_stellar_odyssey_1797694640349.jpg',
        backdropUrl: '/src/assets/images/hero_cinema_auditorium_1797694639220.jpg',
        trailerUrl: 'https://www.youtube.com/watch?v=zSWdZVtXT7E',
        format: '3D IMAX',
        status: 'now_showing',
        featured: true,
      },
      {
        title: 'Neon Requiem',
        slug: 'neon-requiem',
        synopsis:
          'In a rain-drenched vertical metropolis where memories can be erased on demand, an insomniac forensic archivist discovers a missing night in his own timeline that links him to the city’s vanished architect.',
        genre: 'Thriller',
        language: 'English',
        durationMins: 134,
        rating: 'R',
        score: 8.7,
        director: 'Sora Takahashi',
        castList: 'Kenji Sato, Claire Moreau, Vikram Rao, Naomi Brooks',
        releaseDate: formatIsoDate(-8),
        posterUrl: '/src/assets/images/movie_neon_requiem_1797694641335.jpg',
        backdropUrl: '/src/assets/images/movie_neon_requiem_1797694641335.jpg',
        trailerUrl: 'https://www.youtube.com/watch?v=gCcx85zbxz4',
        format: 'Dolby 3D',
        status: 'now_showing',
        featured: true,
      },
      {
        title: 'Quantum Echo',
        slug: 'quantum-echo',
        synopsis:
          'Beneath an abandoned basalt cathedral, physicists uncover an obsidian monolith that reflects rooms twelve seconds before anyone enters them. Every experiment bends the boundary between observation and choice.',
        genre: 'Mystery',
        language: 'English',
        durationMins: 142,
        rating: 'PG-13',
        score: 8.9,
        director: 'Elena Rostova',
        castList: 'Tomas Novak, Ananya Iyer, Lucas Sterling, Nadia Mansour',
        releaseDate: formatIsoDate(-5),
        posterUrl: '/src/assets/images/movie_quantum_echo_1797694640827.jpg',
        backdropUrl: '/src/assets/images/movie_quantum_echo_1797694640827.jpg',
        trailerUrl: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
        format: 'Laser 3D IMAX',
        status: 'now_showing',
        featured: true,
      },
      {
        title: 'Velvet Horizon',
        slug: 'velvet-horizon',
        synopsis:
          'Stranded on a twilight moon illuminated by a colossal ringed exoplanet, a lone cartographer must cross the crystalline ridge before the forty-hour eclipse freezes her life-support reserve.',
        genre: 'Adventure',
        language: 'English',
        durationMins: 129,
        rating: 'PG',
        score: 8.4,
        director: 'Marcus Vance',
        castList: 'Amara Okafor, Liam Callahan, Mei Zhou, Kabir Sen',
        releaseDate: formatIsoDate(-2),
        posterUrl: '/src/assets/images/movie_velvet_horizon_1797694641680.jpg',
        backdropUrl: '/src/assets/images/movie_velvet_horizon_1797694641680.jpg',
        trailerUrl: 'https://www.youtube.com/watch?v=ej3ioOneTy8',
        format: '3D IMAX',
        status: 'now_showing',
        featured: false,
      },
      {
        title: 'Chronos Rift',
        slug: 'chronos-rift',
        synopsis:
          'An elite interceptor pilot flies through a fractured temporal vortex over the Pacific to stop a rogue syndicate from overwriting three decisive hours of global history.',
        genre: 'Action',
        language: 'English',
        durationMins: 124,
        rating: 'PG-13',
        score: 8.6,
        director: 'Rohan Kulkarni',
        castList: 'Rhea Kapoor, Daniel Cruz, Freya Lind, Omar Hassan',
        releaseDate: formatIsoDate(4),
        posterUrl: '/src/assets/images/movie_chronos_rift_1797694641866.jpg',
        backdropUrl: '/src/assets/images/movie_chronos_rift_1797694641866.jpg',
        trailerUrl: 'https://www.youtube.com/watch?v=LdOM0x0XDMo',
        format: '4DX 3D',
        status: 'now_showing',
        featured: false,
      },
      {
        title: 'Eclipse Protocol',
        slug: 'eclipse-protocol',
        synopsis:
          'During the first synchronized solar eclipse across three lunar habitats, an orbital traffic controller uncovers a silent takeover unfolding in the dark zone between relays.',
        genre: 'Sci-Fi',
        language: 'English',
        durationMins: 138,
        rating: 'PG-13',
        score: 8.8,
        director: 'Nadia Benali',
        castList: 'Priya Nair, Jonah Reed, Sofia Alvarez, Ethan Park',
        releaseDate: formatIsoDate(21),
        posterUrl: '/src/assets/images/movie_stellar_odyssey_1797694640349.jpg',
        backdropUrl: '/src/assets/images/hero_cinema_auditorium_1797694639220.jpg',
        trailerUrl: 'https://www.youtube.com/watch?v=tFMo3UJ4B4g',
        format: 'Laser 3D IMAX',
        status: 'coming_soon',
        featured: false,
      },
    ])
    .returning();

  const insertedTheatres = await db
    .insert(theatres)
    .values([
      {
        name: 'CINEVERSE Grand IMAX',
        location: 'UB City Mall, Vittal Mallya Rd',
        city: 'Bengaluru',
        soundSystem: 'Dolby Atmos 64-Channel',
        screenType: 'Dual-Laser 3D IMAX',
        rowsCount: 7,
        seatsPerRow: 10,
        aisleAfterSeat: 5,
        amenities: 'Leather Recliners,Dolby Atmos,Valet Parking,Private Lounge',
      },
      {
        name: 'CINEVERSE Nova Dome',
        location: 'Jio World Drive, BKC',
        city: 'Mumbai',
        soundSystem: 'DTS:X Spatial Array',
        screenType: 'Curved HDR 3D',
        rowsCount: 6,
        seatsPerRow: 10,
        aisleAfterSeat: 5,
        amenities: 'Zero-Gravity Beds,Artisan Concession,EV Charging,VIP Check-in',
      },
      {
        name: 'CINEVERSE Horizon Luxe',
        location: 'Express Avenue, Royapettah',
        city: 'Chennai',
        soundSystem: 'Dolby Atmos Object Audio',
        screenType: 'Laser 3D Premium',
        rowsCount: 7,
        seatsPerRow: 10,
        aisleAfterSeat: 5,
        amenities: 'Heated Seats,Dolby Atmos,Express Entry,Cafe Bar',
      },
    ])
    .returning();

  const dates = [formatIsoDate(0), formatIsoDate(1), formatIsoDate(2)];
  const showtimeValues: Array<typeof showtimes.$inferInsert> = [];

  const timeSlots = ['11:15', '15:00', '18:30', '21:45'];
  for (const movie of insertedMovies.filter((m) => m.status === 'now_showing')) {
    for (let tIdx = 0; tIdx < insertedTheatres.length; tIdx++) {
      const theatre = insertedTheatres[tIdx];
      for (let dIdx = 0; dIdx < dates.length; dIdx++) {
        const pickedSlots = dIdx === 0 ? timeSlots.slice(tIdx % 2, (tIdx % 2) + 3) : timeSlots.slice(1, 3);
        for (const slot of pickedSlots) {
          showtimeValues.push({
            movieId: movie.id,
            theatreId: theatre.id,
            showDate: dates[dIdx],
            showTime: slot,
            format: movie.format,
            standardPrice: 320 + tIdx * 40,
            premiumPrice: 480 + tIdx * 60,
            vipPrice: 680 + tIdx * 80,
          });
        }
      }
    }
  }

  const insertedShowtimes = await db.insert(showtimes).values(showtimeValues).returning();

  // Seed realistic pre-booked seats across the first few showtimes so the 3D auditorium shows green & red seats immediately
  const systemUsers = await db
    .select()
    .from(users)
    .where(eq(users.uid, 'seed-patron-system'))
    .limit(1);

  const seedUser =
    systemUsers[0] ??
    (
      await db
        .insert(users)
        .values({
          uid: 'seed-patron-system',
          email: 'boxoffice@cineverse3d.local',
          fullName: 'Box Office Allocations',
          role: 'user',
        })
        .onConflictDoNothing()
        .returning()
    )[0];

  if (seedUser && insertedShowtimes.length > 0) {
    const sampleSeatSets = [
      ['C4', 'C5', 'D4', 'D5', 'D6', 'F7', 'F8'],
      ['B2', 'B3', 'D3', 'D4', 'E5', 'E6'],
      ['A4', 'A5', 'C6', 'C7', 'F4', 'F5', 'G5', 'G6'],
      ['C2', 'C3', 'D6', 'D7', 'E4', 'E5'],
    ];

    for (let i = 0; i < Math.min(insertedShowtimes.length, 16); i++) {
      const show = insertedShowtimes[i];
      const seats = sampleSeatSets[i % sampleSeatSets.length];
      const subtotal = seats.reduce((sum, code) => {
        const r = code.charCodeAt(0) - 65;
        if (r >= 5) return sum + show.vipPrice;
        if (r >= 2) return sum + show.premiumPrice;
        return sum + show.standardPrice;
      }, 0);
      const convenienceFee = seats.length * 35;

      const createdBooking = (
        await db
          .insert(bookings)
          .values({
            bookingCode: `CV3D-SEED${String(i + 1).padStart(2, '0')}`,
            userId: seedUser.id,
            showtimeId: show.id,
            seats: seats.join(','),
            subtotal,
            convenienceFee,
            totalAmount: subtotal + convenienceFee,
            currency: 'INR',
            status: 'confirmed',
            paymentOrderId: `demo_order_seed_${show.id}`,
            paymentRef: `DEMO-SEED-${show.id}`,
            paymentMethod: 'DEMO',
            qrPayload: JSON.stringify({ code: `CV3D-SEED${String(i + 1).padStart(2, '0')}`, showtimeId: show.id, seats }),
          })
          .onConflictDoNothing()
          .returning()
      )[0];

      if (createdBooking) {
        await db
          .insert(bookedSeats)
          .values(
            seats.map((code) => {
              const r = code.charCodeAt(0) - 65;
              const tier = r >= 5 ? 'vip' : r >= 2 ? 'premium' : 'standard';
              const price =
                tier === 'vip' ? show.vipPrice : tier === 'premium' ? show.premiumPrice : show.standardPrice;
              return {
                showtimeId: show.id,
                bookingId: createdBooking.id,
                seatCode: code,
                tier,
                price,
              };
            }),
          )
          .onConflictDoNothing();
      }
    }
  }

  console.log(`Seeded ${insertedMovies.length} movies, ${insertedTheatres.length} theatres, and ${insertedShowtimes.length} showtimes.`);
}
