import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { BookingRecord, Movie, Showtime, Theatre, UserProfile } from '../types';
import { formatCurrency, formatShowDate, formatShowTime } from '../types';

interface AdminDashboardPageProps {
  user: UserProfile | null;
  movies: Movie[];
  theatres: Theatre[];
  showtimes: Showtime[];
  onRefreshCatalog: () => Promise<void>;
}

type AdminTab = 'movies' | 'theatres' | 'showtimes' | 'bookings';

export function AdminDashboardPage({
  user,
  movies,
  theatres,
  showtimes,
  onRefreshCatalog,
}: AdminDashboardPageProps) {
  const [tab, setTab] = useState<AdminTab>('movies');
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Movie form
  const [movieForm, setMovieForm] = useState({
    title: '',
    synopsis: '',
    genre: 'Sci-Fi',
    language: 'English',
    durationMins: 135,
    rating: 'PG-13',
    score: 8.6,
    director: '',
    castList: '',
    releaseDate: new Date().toISOString().slice(0, 10),
    posterUrl: '/src/assets/images/movie_stellar_odyssey_1797694640349.jpg',
    format: '3D IMAX',
    status: 'now_showing' as 'now_showing' | 'coming_soon',
  });

  // Theatre form
  const [theatreForm, setTheatreForm] = useState({
    name: '',
    location: '',
    city: '',
    soundSystem: 'Dolby Atmos',
    screenType: 'Laser 3D IMAX',
    rowsCount: 7,
    seatsPerRow: 10,
    aisleAfterSeat: 5,
    amenities: 'Leather Recliners,Dolby Atmos,Valet Parking',
  });

  // Showtime form
  const [showtimeForm, setShowtimeForm] = useState({
    movieId: movies[0]?.id ? String(movies[0].id) : '',
    theatreId: theatres[0]?.id ? String(theatres[0].id) : '',
    showDate: new Date().toISOString().slice(0, 10),
    showTime: '19:30',
    format: '3D IMAX',
    standardPrice: 340,
    premiumPrice: 520,
    vipPrice: 740,
  });

  useEffect(() => {
    if (!showtimeForm.movieId && movies[0]) {
      setShowtimeForm((prev) => ({ ...prev, movieId: String(movies[0].id) }));
    }
    if (!showtimeForm.theatreId && theatres[0]) {
      setShowtimeForm((prev) => ({ ...prev, theatreId: String(theatres[0].id) }));
    }
  }, [movies, theatres, showtimeForm.movieId, showtimeForm.theatreId]);

  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const res = await authFetch('/api/admin/bookings');
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not load bookings.');
      setBookings(body.bookings ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load bookings.');
    } finally {
      setLoadingBookings(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'admin' && tab === 'bookings') {
      loadBookings();
    }
  }, [user, tab, loadBookings]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-5 py-24 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">Administrator Access</h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in with an administrator account to manage movies, theatres, showtimes, pricing, and bookings.
        </p>
      </div>
    );
  }

  const handleAddMovie = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await authFetch('/api/admin/movies', {
        method: 'POST',
        body: JSON.stringify(movieForm),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to add movie.');
      await onRefreshCatalog();
      setMovieForm((prev) => ({ ...prev, title: '', synopsis: '', director: '', castList: '' }));
      setStatusMsg('Movie added to catalog.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add movie.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteMovie = async (id: number) => {
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/admin/movies/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete movie.');
      await onRefreshCatalog();
      setStatusMsg('Movie removed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleAddTheatre = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await authFetch('/api/admin/theatres', {
        method: 'POST',
        body: JSON.stringify(theatreForm),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to add theatre.');
      await onRefreshCatalog();
      setTheatreForm((prev) => ({ ...prev, name: '', location: '', city: '' }));
      setStatusMsg('Theatre created.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add theatre.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTheatre = async (id: number) => {
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/admin/theatres/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete theatre.');
      await onRefreshCatalog();
      setStatusMsg('Theatre deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleAddShowtime = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await authFetch('/api/admin/showtimes', {
        method: 'POST',
        body: JSON.stringify({
          ...showtimeForm,
          movieId: Number(showtimeForm.movieId),
          theatreId: Number(showtimeForm.theatreId),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Failed to add showtime.');
      await onRefreshCatalog();
      setStatusMsg('Showtime and ticket pricing published.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add showtime.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteShowtime = async (id: number) => {
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/admin/showtimes/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete showtime.');
      await onRefreshCatalog();
      setStatusMsg('Showtime deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCancelBooking = async (id: number) => {
    setErrorMsg('');
    try {
      const res = await authFetch(`/api/admin/bookings/${id}/cancel`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Failed to cancel booking.');
      await loadBookings();
      await onRefreshCatalog();
      setStatusMsg('Booking cancelled and seats released.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cancel failed.');
    }
  };

  return (
    <div className="cine-bg-radial mx-auto max-w-7xl px-5 py-12 md:px-8">
      <div className="flex flex-col gap-5 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white md:text-4xl">
            Admin Dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage films, 3D auditoriums, showtime pricing, and active bookings.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1 overflow-x-auto">
          {(['movies', 'theatres', 'showtimes', 'bookings'] as AdminTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setErrorMsg('');
                setStatusMsg('');
              }}
              className={`rounded-md px-4 py-1.5 text-xs font-medium capitalize whitespace-nowrap cursor-pointer transition-colors ${
                tab === t ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="mt-6 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="mt-6 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
          {errorMsg}
        </div>
      )}

      {tab === 'movies' && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[380px_1fr]">
          <form onSubmit={handleAddMovie} className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0917] p-6 h-fit">
            <h2 className="font-display text-lg font-semibold text-white">Add Movie</h2>
            <input required placeholder="Title" value={movieForm.title} onChange={(e) => setMovieForm({ ...movieForm, title: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Genre" value={movieForm.genre} onChange={(e) => setMovieForm({ ...movieForm, genre: e.target.value })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
              <input required placeholder="Format" value={movieForm.format} onChange={(e) => setMovieForm({ ...movieForm, format: e.target.value })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input type="number" required min={30} placeholder="Mins" value={movieForm.durationMins} onChange={(e) => setMovieForm({ ...movieForm, durationMins: Number(e.target.value) })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
              <input placeholder="Rating" value={movieForm.rating} onChange={(e) => setMovieForm({ ...movieForm, rating: e.target.value })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
              <input type="number" step="0.1" min={0} max={10} value={movieForm.score} onChange={(e) => setMovieForm({ ...movieForm, score: Number(e.target.value) })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            </div>
            <input required placeholder="Director" value={movieForm.director} onChange={(e) => setMovieForm({ ...movieForm, director: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <input required placeholder="Cast (comma-separated)" value={movieForm.castList} onChange={(e) => setMovieForm({ ...movieForm, castList: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <textarea required rows={3} placeholder="Synopsis" value={movieForm.synopsis} onChange={(e) => setMovieForm({ ...movieForm, synopsis: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <input required placeholder="Poster URL" value={movieForm.posterUrl} onChange={(e) => setMovieForm({ ...movieForm, posterUrl: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <select value={movieForm.status} onChange={(e) => setMovieForm({ ...movieForm, status: e.target.value as 'now_showing' | 'coming_soon' })} className="w-full rounded-lg border border-white/15 bg-[#0c0a1a] px-3 py-2 text-sm text-white">
              <option value="now_showing">Now Showing</option>
              <option value="coming_soon">Coming Soon</option>
            </select>
            <button type="submit" disabled={submitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer">
              <Plus className="h-4 w-4" />
              Add Movie
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0917]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="px-5 py-3.5 font-medium">Title</th>
                    <th className="px-5 py-3.5 font-medium">Genre</th>
                    <th className="px-5 py-3.5 font-medium">Format</th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                    <th className="px-5 py-3.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {movies.map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3.5 font-medium text-white">{m.title}</td>
                      <td className="px-5 py-3.5 text-slate-300">{m.genre}</td>
                      <td className="px-5 py-3.5 text-slate-300">{m.format}</td>
                      <td className="px-5 py-3.5 text-slate-300">
                        {m.status === 'now_showing' ? 'Now Showing' : 'Coming Soon'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteMovie(m.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          aria-label={`Delete ${m.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'theatres' && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[380px_1fr]">
          <form onSubmit={handleAddTheatre} className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0917] p-6 h-fit">
            <h2 className="font-display text-lg font-semibold text-white">Add Theatre</h2>
            <input required placeholder="Theatre Name" value={theatreForm.name} onChange={(e) => setTheatreForm({ ...theatreForm, name: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <input required placeholder="Location / Mall" value={theatreForm.location} onChange={(e) => setTheatreForm({ ...theatreForm, location: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <input required placeholder="City" value={theatreForm.city} onChange={(e) => setTheatreForm({ ...theatreForm, city: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <div className="grid grid-cols-2 gap-3">
              <input required type="number" min={3} max={12} placeholder="Rows" value={theatreForm.rowsCount} onChange={(e) => setTheatreForm({ ...theatreForm, rowsCount: Number(e.target.value) })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
              <input required type="number" min={6} max={16} placeholder="Seats / Row" value={theatreForm.seatsPerRow} onChange={(e) => setTheatreForm({ ...theatreForm, seatsPerRow: Number(e.target.value) })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            </div>
            <input placeholder="Sound System" value={theatreForm.soundSystem} onChange={(e) => setTheatreForm({ ...theatreForm, soundSystem: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <input placeholder="Screen Type" value={theatreForm.screenType} onChange={(e) => setTheatreForm({ ...theatreForm, screenType: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <button type="submit" disabled={submitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer">
              <Plus className="h-4 w-4" />
              Add Theatre
            </button>
          </form>

          <div className="space-y-4">
            {theatres.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0b0917] p-5">
                <div>
                  <p className="font-display text-lg font-semibold text-white">{t.name}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {t.location}, {t.city} · {t.rowsCount}×{t.seatsPerRow} seats · {t.soundSystem}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteTheatre(t.id)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  aria-label={`Delete ${t.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'showtimes' && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[380px_1fr]">
          <form onSubmit={handleAddShowtime} className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0917] p-6 h-fit">
            <h2 className="font-display text-lg font-semibold text-white">Add Showtime & Pricing</h2>
            <select required value={showtimeForm.movieId} onChange={(e) => setShowtimeForm({ ...showtimeForm, movieId: e.target.value })} className="w-full rounded-lg border border-white/15 bg-[#0c0a1a] px-3 py-2 text-sm text-white">
              {movies.map((m) => (
                <option key={m.id} value={String(m.id)}>{m.title}</option>
              ))}
            </select>
            <select required value={showtimeForm.theatreId} onChange={(e) => setShowtimeForm({ ...showtimeForm, theatreId: e.target.value })} className="w-full rounded-lg border border-white/15 bg-[#0c0a1a] px-3 py-2 text-sm text-white">
              {theatres.map((t) => (
                <option key={t.id} value={String(t.id)}>{t.name} ({t.city})</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input required type="date" value={showtimeForm.showDate} onChange={(e) => setShowtimeForm({ ...showtimeForm, showDate: e.target.value })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
              <input required type="time" value={showtimeForm.showTime} onChange={(e) => setShowtimeForm({ ...showtimeForm, showTime: e.target.value })} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            </div>
            <input required placeholder="Format" value={showtimeForm.format} onChange={(e) => setShowtimeForm({ ...showtimeForm, format: e.target.value })} className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white" />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] text-slate-400">Standard ₹</label>
                <input required type="number" min={50} value={showtimeForm.standardPrice} onChange={(e) => setShowtimeForm({ ...showtimeForm, standardPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-2 py-2 text-sm text-white" />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Premium ₹</label>
                <input required type="number" min={50} value={showtimeForm.premiumPrice} onChange={(e) => setShowtimeForm({ ...showtimeForm, premiumPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-2 py-2 text-sm text-white" />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">VIP ₹</label>
                <input required type="number" min={50} value={showtimeForm.vipPrice} onChange={(e) => setShowtimeForm({ ...showtimeForm, vipPrice: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-2 py-2 text-sm text-white" />
              </div>
            </div>
            <button type="submit" disabled={submitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 cursor-pointer">
              <Plus className="h-4 w-4" />
              Publish Showtime
            </button>
          </form>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0917]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="px-5 py-3.5 font-medium">Movie</th>
                    <th className="px-5 py-3.5 font-medium">Theatre</th>
                    <th className="px-5 py-3.5 font-medium">Date & Time</th>
                    <th className="px-5 py-3.5 font-medium">Tiers</th>
                    <th className="px-5 py-3.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {showtimes.slice(0, 30).map((st) => (
                    <tr key={st.id}>
                      <td className="px-5 py-3 font-medium text-white">{st.movie?.title}</td>
                      <td className="px-5 py-3 text-slate-300">{st.theatre?.name}</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-300 tabular-nums">
                        {formatShowDate(st.showDate)} · {formatShowTime(st.showTime)}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-300 tabular-nums">
                        {formatCurrency(st.standardPrice)} / {formatCurrency(st.premiumPrice)} /{' '}
                        {formatCurrency(st.vipPrice)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteShowtime(st.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                          aria-label="Delete showtime"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#0b0917]">
          {loadingBookings ? (
            <div className="flex items-center justify-center p-12 text-slate-400">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-400" />
              Loading bookings...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="px-5 py-3.5 font-medium">Code</th>
                    <th className="px-5 py-3.5 font-medium">Guest</th>
                    <th className="px-5 py-3.5 font-medium">Screening</th>
                    <th className="px-5 py-3.5 font-medium">Seats</th>
                    <th className="px-5 py-3.5 font-medium">Amount</th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                    <th className="px-5 py-3.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="px-5 py-3.5 font-mono text-xs text-blue-300">{b.bookingCode}</td>
                      <td className="px-5 py-3.5 text-slate-300">{b.userEmail}</td>
                      <td className="px-5 py-3.5 text-slate-300">{b.movie?.title ?? '—'}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-white">{b.seats}</td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-200 tabular-nums">
                        {formatCurrency(b.totalAmount, b.currency)}
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <span
                          className={
                            b.status === 'confirmed'
                              ? 'text-emerald-400'
                              : b.status === 'cancelled'
                                ? 'text-rose-400'
                                : 'text-amber-300'
                          }
                        >
                          {b.status === 'confirmed'
                            ? 'Confirmed'
                            : b.status === 'cancelled'
                              ? 'Cancelled'
                              : 'Pending'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {b.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(b.id)}
                            className="rounded-md border border-rose-500/40 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                          >
                            Cancel & Release
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
