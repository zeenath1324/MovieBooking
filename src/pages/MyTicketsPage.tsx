import { useEffect, useState } from 'react';
import { Calendar, Clock, Loader2, MapPin, QrCode, Ticket } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { BookingRecord, UserProfile } from '../types';
import { formatCurrency, formatShowDate, formatShowTime } from '../types';

interface MyTicketsPageProps {
  user: UserProfile | null;
  onSignIn: () => void;
  onOpenTicket: (booking: BookingRecord) => void;
}

export function MyTicketsPage({ user, onSignIn, onOpenTicket }: MyTicketsPageProps) {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setError('');
    authFetch('/api/bookings/me')
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || 'Could not load your tickets.');
        if (active) setBookings(body.bookings ?? []);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load tickets.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <Ticket className="mx-auto h-10 w-10 text-blue-400" />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">My Tickets</h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in to access your confirmed bookings and digital QR passes.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="cine-bg-radial mx-auto max-w-5xl px-5 py-12 md:px-8">
      <div className="border-b border-white/10 pb-8">
        <h1 className="font-display text-3xl font-bold text-white md:text-4xl">My Tickets</h1>
        <p className="mt-2 text-sm text-slate-400">
          Confirmed screenings and downloadable QR entry passes.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-400" />
          Loading bookings...
        </div>
      ) : error ? (
        <div className="mt-8 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-10 rounded-xl border border-white/10 bg-[#0b0917] p-12 text-center">
          <p className="text-base font-medium text-white">No confirmed tickets yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Book seats in the 3D cinema hall to generate your digital QR pass.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {bookings.map((b) => (
            <article
              key={b.id}
              className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#0b0917] p-5 sm:flex-row sm:items-center sm:justify-between md:p-6"
            >
              <div className="flex gap-4">
                {b.movie?.posterUrl && (
                  <img
                    src={b.movie.posterUrl}
                    alt={b.movie.title}
                    className="h-28 w-20 rounded-lg object-cover border border-white/10 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div>
                  <p className="font-mono text-xs text-blue-400 tabular-nums">{b.bookingCode}</p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-white">
                    {b.movie?.title ?? 'Screening'}
                  </h2>
                  {b.theatre && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <MapPin className="h-3.5 w-3.5 text-slate-500" />
                      {b.theatre.name}, {b.theatre.city}
                    </p>
                  )}
                  {b.showtime && (
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-blue-400" />
                        {formatShowDate(b.showtime.showDate)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-blue-400" />
                        {formatShowTime(b.showtime.showTime)}
                      </span>
                    </div>
                  )}
                  <p className="mt-2 font-mono text-xs text-emerald-400">
                    Seats: {b.seats.split(',').join(', ')} · {formatCurrency(b.totalAmount, b.currency)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenTicket(b)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-600/15 px-4 py-2.5 text-sm font-medium text-blue-200 hover:bg-blue-600/25 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <QrCode className="h-4 w-4" />
                View QR Pass
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
