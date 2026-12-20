import { motion } from 'framer-motion';
import { ArrowRight, Film } from 'lucide-react';
import { AnimatedMovieCard } from '../components/AnimatedMovieCard';
import { CinemaLoader } from '../components/CinemaLoader';
import type { Movie, PageRoute, Showtime, Theatre } from '../types';
import { formatCurrency, HERO_BANNER_URL } from '../types';

interface HomePageProps {
  movies: Movie[];
  theatres: Theatre[];
  showtimes: Showtime[];
  loading: boolean;
  onNavigate: (page: PageRoute) => void;
  onSelectMovie: (movie: Movie) => void;
  onQuickBookFirstShow: () => void;
}

const HERO_PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: `${(i * 6.4 + 4) % 96}%`,
  top: `${(i * 19.3 + 12) % 82}%`,
  size: i % 3 === 0 ? 4 : i % 2 === 0 ? 3 : 2,
  dur: `${6 + (i % 5) * 1.4}s`,
  delay: `${(i * 0.45) % 4}s`,
  color: i % 2 === 0 ? 'bg-blue-400/70' : 'bg-violet-400/70',
}));

const sectionReveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.16 },
  transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const },
};

export function HomePage({
  movies,
  theatres,
  showtimes,
  loading,
  onNavigate,
  onSelectMovie,
  onQuickBookFirstShow,
}: HomePageProps) {
  const nowShowing = movies.filter((m) => m.status === 'now_showing');
  const comingSoon = movies.filter((m) => m.status === 'coming_soon');
  const minPrice = showtimes.length
    ? Math.min(...showtimes.map((s) => s.standardPrice))
    : 320;

  return (
    <div className="cine-bg-radial">
      {/* Cinematic Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10">
        {/* Animated backdrop with slow Ken Burns motion */}
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={HERO_BANNER_URL}
            alt="CINEVERSE 3D futuristic auditorium"
            className="cine-kenburns h-full w-full object-cover opacity-50"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#05050a] via-[#05050a]/78 to-[#05050a]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#05050a] via-transparent to-[#05050a]/40" />

          {/* Sweeping cinematic spotlight cones */}
          <div
            aria-hidden="true"
            className="cine-beam-left pointer-events-none absolute -top-24 left-[12%] h-[140%] w-[38%] bg-gradient-to-b from-violet-500/28 via-violet-500/8 to-transparent blur-2xl"
            style={{ clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)' }}
          />
          <div
            aria-hidden="true"
            className="cine-beam-right pointer-events-none absolute -top-24 right-[10%] h-[140%] w-[36%] bg-gradient-to-b from-blue-400/26 via-sky-500/8 to-transparent blur-2xl"
            style={{ clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)' }}
          />

          {/* Subtle floating glowing dust particles */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {HERO_PARTICLES.map((p) => (
              <span
                key={p.id}
                className={`cine-particle absolute rounded-full ${p.color}`}
                style={
                  {
                    left: p.left,
                    top: p.top,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    '--dur': p.dur,
                    '--delay': p.delay,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        </div>

        <div className="relative mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-28">
          <div className="max-w-2xl">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="text-sm font-medium tracking-wide text-blue-400"
            >
              Experience Movies. Book Your Seat.
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.72, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="mt-3 font-display text-4xl font-bold leading-tight tracking-tight text-white md:text-6xl"
            >
              Step Inside the Auditorium Before the Lights Dim
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 md:text-lg"
            >
              Inspect every row, camera angle, and sightline in a live interactive 3D cinema hall.
              Lock your exact seats in real time and check out with an instant QR digital pass.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 flex flex-wrap items-center gap-4"
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={onQuickBookFirstShow}
                className="cine-cta-btn inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_-6px_rgba(59,130,246,0.5)] hover:from-violet-500 hover:to-blue-500 transition-colors cursor-pointer whitespace-nowrap"
              >
                Open 3D Seat Booking
                <ArrowRight className="h-4 w-4" />
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate('movies')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-6 py-3 text-sm font-medium text-slate-100 backdrop-blur-sm hover:border-violet-400/50 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                Browse Movies
              </motion.button>
            </motion.div>
          </div>

          {/* Full-width quiet metrics strip below hero copy */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="mt-14 grid grid-cols-2 gap-6 border-t border-white/10 pt-8 md:grid-cols-4"
          >
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {nowShowing.length}
              </p>
              <p className="mt-1 text-xs text-slate-400">Films now showing</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {theatres.length}
              </p>
              <p className="mt-1 text-xs text-slate-400">3D laser auditoriums</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {showtimes.length}
              </p>
              <p className="mt-1 text-xs text-slate-400">Scheduled screenings</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                {formatCurrency(minPrice)}
              </p>
              <p className="mt-1 text-xs text-slate-400">Tickets starting from</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Now Showing Showcase */}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <motion.div
          {...sectionReveal}
          className="flex items-end justify-between gap-4 border-b border-white/10 pb-5"
        >
          <div>
            <h2 className="font-display text-2xl font-bold text-white md:text-3xl">
              Now Showing
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Select a film to inspect showtimes and enter its 3D hall.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('movies')}
            className="text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            View all films →
          </button>
        </motion.div>

        {loading ? (
          <div className="mt-8 rounded-2xl border border-white/8 bg-[#0b0917]/60">
            <CinemaLoader label="Loading now showing..." />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {nowShowing.slice(0, 4).map((movie, index) => (
              <AnimatedMovieCard
                key={movie.id}
                movie={movie}
                index={index}
                ctaLabel="Book tickets →"
                onClick={() => onSelectMovie(movie)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Auditoriums overview */}
      <section className="mx-auto max-w-7xl px-5 py-12 md:px-8">
        <div className="grid grid-cols-1 gap-8 border-t border-white/10 pt-14 lg:grid-cols-3">
          {theatres.map((theatre, idx) => (
            <motion.div
              key={theatre.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.55,
                delay: idx * 0.08,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="cine-card-glow rounded-xl border border-white/10 bg-[#0b0917] p-6 flex flex-col justify-between"
            >
              <div>
                <p className="text-xs text-blue-400">{theatre.city}</p>
                <h3 className="mt-1.5 font-display text-xl font-semibold text-white">
                  {theatre.name}
                </h3>
                <p className="mt-2 text-sm text-slate-400">{theatre.location}</p>
                <p className="mt-4 text-xs text-slate-300">
                  {theatre.screenType} · {theatre.soundSystem}
                </p>
                <p className="mt-1.5 font-mono text-xs text-slate-400 tabular-nums">
                  {theatre.rowsCount * theatre.seatsPerRow} individual 3D seats
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('theatres')}
                className="mt-6 w-fit text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors cursor-pointer"
              >
                Explore showtimes →
              </button>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Coming soon compact section */}
      {comingSoon.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pb-20 pt-6 md:px-8">
          <motion.div
            {...sectionReveal}
            className="cine-card-glow flex flex-col gap-6 rounded-2xl border border-white/10 bg-[#0a0815] p-6 md:flex-row md:items-center md:justify-between md:p-8"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <Film className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs text-violet-300">Coming Soon</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-white">
                  {comingSoon[0].title}
                </h3>
                <p className="mt-1 max-w-xl text-sm text-slate-400">
                  {comingSoon[0].genre} · {comingSoon[0].format} · Releases {comingSoon[0].releaseDate}
                </p>
              </div>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelectMovie(comingSoon[0])}
              className="rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-white hover:border-violet-400/50 hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              View Details
            </motion.button>
          </motion.div>
        </section>
      )}
    </div>
  );
}
