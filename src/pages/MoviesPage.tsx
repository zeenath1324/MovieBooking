import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search } from 'lucide-react';
import { AnimatedMovieCard } from '../components/AnimatedMovieCard';
import { CinemaLoader } from '../components/CinemaLoader';
import type { Movie } from '../types';

interface MoviesPageProps {
  movies: Movie[];
  loading: boolean;
  initialSearch?: string;
  onSelectMovie: (movie: Movie) => void;
}

export function MoviesPage({
  movies,
  loading,
  initialSearch = '',
  onSelectMovie,
}: MoviesPageProps) {
  const [search, setSearch] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<'all' | 'now_showing' | 'coming_soon'>('all');
  const [genreFilter, setGenreFilter] = useState<string>('All');

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const genres = useMemo(() => {
    const unique = Array.from(new Set(movies.map((m) => m.genre)));
    return ['All', ...unique];
  }, [movies]);

  const filtered = useMemo(() => {
    return movies.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (genreFilter !== 'All' && m.genre !== genreFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          m.genre.toLowerCase().includes(q) ||
          m.director.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [movies, search, statusFilter, genreFilter]);

  return (
    <div className="cine-bg-radial mx-auto max-w-7xl px-5 py-12 md:px-8">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between"
      >
        <div>
          <h1 className="font-display text-3xl font-bold text-white md:text-4xl">Movies</h1>
          <p className="mt-2 text-sm text-slate-400">
            Browse every screening format across CINEVERSE 3D auditoriums.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search movies or directors"
            className="w-full rounded-lg border border-white/15 bg-white/5 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
          />
        </div>
      </motion.div>

      {/* Interactive Filter Bars with Framer Motion layoutId transitions */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'now_showing', label: 'Now Showing' },
            { id: 'coming_soon', label: 'Coming Soon' },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
                className={`relative rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="movies-status-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-md bg-gradient-to-r from-violet-600 to-blue-600"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {genres.map((genre) => {
            const active = genreFilter === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setGenreFilter(genre)}
                className={`relative rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-blue-400/70 text-blue-100'
                    : 'border-white/10 bg-transparent text-slate-400 hover:border-white/25 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="movies-genre-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-blue-500/20"
                  />
                )}
                <span className="relative z-10">{genre}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="mt-10 rounded-2xl border border-white/8 bg-[#0b0917]/60">
          <CinemaLoader label="Loading films..." />
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {filtered.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="mt-12 rounded-xl border border-white/10 bg-[#0b0917] p-12 text-center"
            >
              <p className="text-base font-medium text-white">No matching films found</p>
              <p className="mt-1 text-sm text-slate-400">
                Try clearing your genre or search filter.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key={`${statusFilter}-${genreFilter}-${search.trim()}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {filtered.map((movie, index) => (
                <AnimatedMovieCard
                  key={movie.id}
                  movie={movie}
                  index={index}
                  showSynopsis
                  ctaLabel={
                    movie.status === 'now_showing' ? 'Select Showtime →' : 'View Details →'
                  }
                  onClick={() => onSelectMovie(movie)}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
