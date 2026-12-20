import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import type { Movie, Showtime, Theatre } from '../types';
import { formatCurrency, formatShowDate, formatShowTime } from '../types';

interface ShowtimesPageProps {
  movies: Movie[];
  theatres: Theatre[];
  showtimes: Showtime[];
  initialMovieId?: number | null;
  onBack?: () => void;
  onSelectShowtime: (showtimeId: number) => void;
}

function getDateParts(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) {
    return { weekday: '', day: dateStr, month: '' };
  }
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-US', { month: 'short' }),
  };
}

export function ShowtimesPage({
  movies,
  theatres,
  showtimes,
  initialMovieId,
  onBack,
  onSelectShowtime,
}: ShowtimesPageProps) {
  const [selectedMovieId, setSelectedMovieId] = useState<string>(
    initialMovieId ? String(initialMovieId) : movies.find((m) => m.status === 'now_showing')?.id ? String(movies.find((m) => m.status === 'now_showing')!.id) : 'all',
  );
  const [selectedCity, setSelectedCity] = useState<string>('All');
  const [selectedShowtimeId, setSelectedShowtimeId] = useState<number | null>(null);

  const selectedMovie =
    selectedMovieId !== 'all'
      ? movies.find((m) => String(m.id) === selectedMovieId) ?? null
      : null;

  const movieScopedShowtimes = useMemo(() => {
    if (selectedMovieId === 'all') return showtimes;
    return showtimes.filter((s) => String(s.movieId) === selectedMovieId);
  }, [showtimes, selectedMovieId]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const s of movieScopedShowtimes) {
      if (s.theatre?.city) set.add(s.theatre.city);
    }
    if (set.size === 0) {
      for (const t of theatres) set.add(t.city);
    }
    return ['All', ...Array.from(set).sort()];
  }, [movieScopedShowtimes, theatres]);

  const uniqueDates = useMemo(
    () => Array.from(new Set(movieScopedShowtimes.map((s) => s.showDate))).sort(),
    [movieScopedShowtimes],
  );

  const [selectedDate, setSelectedDate] = useState<string>(uniqueDates[0] ?? '');
  const activeDate = uniqueDates.includes(selectedDate) ? selectedDate : uniqueDates[0] ?? '';

  const groupedByTheatre = useMemo(() => {
    const map = new Map<
      number,
      { theatre: Theatre; items: Showtime[] }
    >();
    for (const st of movieScopedShowtimes) {
      if (activeDate && st.showDate !== activeDate) continue;
      if (selectedCity !== 'All' && st.theatre?.city !== selectedCity) continue;
      const t = st.theatre;
      if (!t) continue;
      if (!map.has(t.id)) {
        map.set(t.id, { theatre: t, items: [] });
      }
      map.get(t.id)!.items.push(st);
    }
    return Array.from(map.values());
  }, [movieScopedShowtimes, activeDate, selectedCity]);

  const selectedShowtimeObj = useMemo(
    () => showtimes.find((s) => s.id === selectedShowtimeId) ?? null,
    [showtimes, selectedShowtimeId],
  );

  return (
    <div className="cine-bg-radial min-h-[calc(100vh-4rem)] pb-32">
      {/* BookMyShow-style movie & cinema header */}
      <div className="border-b border-white/10 bg-[#080612]">
        <div className="mx-auto max-w-7xl px-5 py-7 md:px-8">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="mb-4 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to movie details
            </button>
          )}

          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold text-white md:text-4xl">
                {selectedMovie ? selectedMovie.title : 'Select Showtime'}
              </h1>
              {selectedMovie && (
                <p className="mt-1.5 text-sm text-slate-400">
                  {selectedMovie.genre} · {selectedMovie.language} · {selectedMovie.format} ·{' '}
                  {selectedMovie.durationMins} mins · {selectedMovie.rating}
                </p>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="showtime-movie-select" className="text-xs text-slate-400 whitespace-nowrap">
                Movie
              </label>
              <select
                id="showtime-movie-select"
                value={selectedMovieId}
                onChange={(e) => {
                  setSelectedMovieId(e.target.value);
                  setSelectedShowtimeId(null);
                }}
                className="rounded-lg border border-white/15 bg-[#0e0b1f] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {movies
                  .filter((m) => m.status === 'now_showing')
                  .map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Date Strip + City / Location Selector */}
      <div className="border-b border-white/10 bg-[#070610]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-8">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            {uniqueDates.map((d) => {
              const parts = getDateParts(d);
              const active = activeDate === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d);
                    setSelectedShowtimeId(null);
                  }}
                  className={`flex min-w-[68px] flex-col items-center rounded-xl border px-3.5 py-2 transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="text-[11px] opacity-80">{parts.weekday}</span>
                  <span className="font-mono text-base font-bold leading-tight tabular-nums">
                    {parts.day}
                  </span>
                  <span className="text-[11px] opacity-80">{parts.month}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-slate-400 mr-1">
              <MapPin className="h-3.5 w-3.5 text-blue-400" />
              Location
            </span>
            {cities.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => {
                  setSelectedCity(city);
                  setSelectedShowtimeId(null);
                }}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  selectedCity === city
                    ? 'border-blue-500 bg-blue-500/20 text-blue-100'
                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Availability Legend */}
      <div className="mx-auto max-w-7xl px-5 pt-6 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            Select a cinema and showtime slot below, then click <strong className="text-slate-200">Select Seats</strong> to enter the 3D hall.
          </p>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              Filling fast
            </span>
          </div>
        </div>
      </div>

      {/* Theatres & Showtime Slots List */}
      <div className="mx-auto mt-5 max-w-7xl space-y-4 px-5 md:px-8">
        {groupedByTheatre.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b0917] p-12 text-center">
            <p className="text-base font-medium text-white">No screenings available for this selection</p>
            <p className="mt-1 text-sm text-slate-400">Try choosing another city or date above.</p>
          </div>
        ) : (
          groupedByTheatre.map(({ theatre, items }) => {
            const capacity = theatre.rowsCount * theatre.seatsPerRow;
            return (
              <section
                key={theatre.id}
                className="rounded-2xl border border-white/10 bg-[#0b0917] p-5 md:p-6"
              >
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[300px_1fr] lg:items-center">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">
                      {theatre.name}
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      {theatre.location}, {theatre.city}
                    </p>
                    <p className="mt-2 text-xs text-blue-300">
                      {theatre.screenType} · {theatre.soundSystem}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {items.map((st) => {
                      const available = Math.max(0, capacity - (st.bookedCount ?? 0));
                      const fillingFast = available <= Math.max(12, Math.floor(capacity * 0.25));
                      const isPicked = selectedShowtimeId === st.id;

                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setSelectedShowtimeId(st.id)}
                          className={`min-w-[132px] rounded-xl border px-4 py-2.5 text-center transition-all cursor-pointer ${
                            isPicked
                              ? 'border-blue-400 bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.45)]'
                              : fillingFast
                                ? 'border-amber-500/45 bg-amber-500/5 text-amber-200 hover:bg-amber-500/15'
                                : 'border-emerald-500/40 bg-emerald-500/5 text-emerald-200 hover:bg-emerald-500/15'
                          }`}
                        >
                          <p className="font-mono text-sm font-semibold tabular-nums">
                            {formatShowTime(st.showTime)}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] tabular-nums ${
                              isPicked ? 'text-blue-100' : 'text-slate-400'
                            }`}
                          >
                            {st.format} · {formatCurrency(st.standardPrice)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })
        )}
      </div>

      {/* Bottom Sticky "Select Seats" Action Bar */}
      {selectedShowtimeObj && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-[#090814]/98">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-8">
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-white truncate md:text-base">
                {selectedShowtimeObj.movie?.title ?? selectedMovie?.title} ·{' '}
                {selectedShowtimeObj.theatre?.name}
              </p>
              <p className="font-mono text-xs text-slate-300 tabular-nums">
                {selectedShowtimeObj.theatre?.city} · {formatShowDate(selectedShowtimeObj.showDate)} ·{' '}
                {formatShowTime(selectedShowtimeObj.showTime)} · {selectedShowtimeObj.format}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onSelectShowtime(selectedShowtimeObj.id)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_0_24px_rgba(37,99,235,0.45)]"
            >
              Select Seats
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
