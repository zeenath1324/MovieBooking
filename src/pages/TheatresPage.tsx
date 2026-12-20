import { MapPin } from 'lucide-react';
import type { Showtime, Theatre } from '../types';
import { formatShowDate, formatShowTime } from '../types';

interface TheatresPageProps {
  theatres: Theatre[];
  showtimes: Showtime[];
  onSelectShowtime: (showtimeId: number) => void;
}

export function TheatresPage({ theatres, showtimes, onSelectShowtime }: TheatresPageProps) {
  return (
    <div className="cine-bg-radial mx-auto max-w-7xl px-5 py-12 md:px-8">
      <div className="border-b border-white/10 pb-8">
        <h1 className="font-display text-3xl font-bold text-white md:text-4xl">Theatres</h1>
        <p className="mt-2 text-sm text-slate-400">
          Pick an auditorium and jump straight into live 3D seat selection.
        </p>
      </div>

      <div className="mt-8 space-y-6">
        {theatres.map((theatre) => {
          const shows = showtimes.filter((s) => s.theatreId === theatre.id).slice(0, 6);
          const amenities = theatre.amenities
            .split(',')
            .map((a) => a.trim())
            .filter(Boolean);

          return (
            <section
              key={theatre.id}
              className="rounded-2xl border border-white/10 bg-[#0b0917] p-6 md:p-8"
            >
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-xs font-medium text-blue-400">{theatre.city}</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold text-white">
                    {theatre.name}
                  </h2>
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-slate-400">
                    <MapPin className="h-4 w-4 text-slate-500" />
                    {theatre.location}
                  </p>
                  <p className="mt-3 text-xs text-slate-300">
                    {theatre.screenType} · {theatre.soundSystem} ·{' '}
                    <span className="font-mono tabular-nums">
                      {theatre.rowsCount} rows × {theatre.seatsPerRow} seats
                    </span>
                  </p>
                </div>

                <p className="text-xs text-slate-400 md:max-w-xs md:text-right">
                  {amenities.join(' · ')}
                </p>
              </div>

              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-xs font-medium text-slate-400">Upcoming screenings</p>
                {shows.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-500">No upcoming screenings scheduled.</p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {shows.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSelectShowtime(st.id)}
                        className="rounded-lg border border-white/10 bg-white/[0.03] p-3.5 text-left hover:border-blue-500/60 hover:bg-blue-600/10 transition-colors cursor-pointer"
                      >
                        <p className="font-display text-sm font-semibold text-white truncate">
                          {st.movie?.title ?? 'Movie'}
                        </p>
                        <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                          {formatShowDate(st.showDate)} · {formatShowTime(st.showTime)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
