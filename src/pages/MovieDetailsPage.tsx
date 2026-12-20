import { ArrowLeft, Calendar, Clock, ExternalLink, Star, Ticket } from 'lucide-react';
import type { Movie, Showtime } from '../types';
import { formatCurrency } from '../types';

interface MovieDetailsPageProps {
  movie: Movie;
  showtimes: Showtime[];
  onBack: () => void;
  onBookTickets: (movie: Movie) => void;
}

export function MovieDetailsPage({
  movie,
  showtimes,
  onBack,
  onBookTickets,
}: MovieDetailsPageProps) {
  const movieShowtimes = showtimes.filter((s) => s.movieId === movie.id);
  const startingPrice = movieShowtimes.length
    ? Math.min(...movieShowtimes.map((s) => s.standardPrice))
    : null;
  const theatreCount = new Set(movieShowtimes.map((s) => s.theatreId)).size;
  const castMembers = movie.castList
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean);

  return (
    <div className="cine-bg-radial pb-20">
      {/* Full-bleed BookMyShow-style backdrop banner */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0">
          <img
            src={movie.backdropUrl || movie.posterUrl}
            alt={movie.title}
            className="h-full w-full object-cover opacity-35"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#05050a] via-[#05050a]/85 to-[#05050a]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05050a] via-transparent to-[#05050a]/30" />
        </div>

        <div className="relative mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to movies
          </button>

          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-[260px_1fr] items-center">
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#120e26] shadow-2xl">
              <img
                src={movie.posterUrl}
                alt={movie.title}
                className="aspect-[3/4] w-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="space-y-5">
              <div>
                <p className="text-sm font-medium text-blue-400">
                  {movie.format} · {movie.language} · {movie.rating}
                </p>
                <h1 className="mt-2 font-display text-3xl font-bold text-white md:text-5xl">
                  {movie.title}
                </h1>

                <div className="mt-4 flex flex-wrap items-center gap-5 text-sm text-slate-200">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-amber-300 tabular-nums">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {movie.score.toFixed(1)} / 10
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-slate-400" />
                    {movie.durationMins} mins
                  </span>
                  <span>{movie.genre}</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-slate-400" />
                    {movie.releaseDate}
                  </span>
                </div>
              </div>

              <p className="max-w-2xl text-sm leading-relaxed text-slate-300 md:text-base">
                {movie.synopsis}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                {movie.status === 'now_showing' ? (
                  <button
                    type="button"
                    onClick={() => onBookTickets(movie)}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-7 py-3.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap shadow-[0_0_24px_rgba(37,99,235,0.4)]"
                  >
                    <Ticket className="h-4 w-4" />
                    Book Tickets
                  </button>
                ) : (
                  <span className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-5 py-3 text-sm font-medium text-violet-200">
                    Coming Soon · Releases {movie.releaseDate}
                  </span>
                )}

                {movie.trailerUrl && (
                  <a
                    href={movie.trailerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-3.5 text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    Watch Trailer
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
              </div>

              {movie.status === 'now_showing' && (
                <p className="text-xs text-slate-400 tabular-nums">
                  Playing at {theatreCount} CINEVERSE {theatreCount === 1 ? 'auditorium' : 'auditoriums'}
                  {startingPrice !== null ? ` · Tickets from ${formatCurrency(startingPrice)}` : ''}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* About & Cast Section */}
      <section className="mx-auto max-w-7xl px-5 py-12 md:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">About the Movie</h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
              {movie.synopsis}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0b0917] p-6">
            <h2 className="font-display text-lg font-semibold text-white">Director & Cast</h2>
            <div className="mt-4 border-b border-white/10 pb-4">
              <p className="text-xs text-slate-400">Director</p>
              <p className="mt-1 text-sm font-medium text-white">{movie.director}</p>
            </div>
            <div className="mt-4">
              <p className="text-xs text-slate-400">Cast</p>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                {castMembers.map((member) => (
                  <div
                    key={member}
                    className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-slate-200"
                  >
                    {member}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
