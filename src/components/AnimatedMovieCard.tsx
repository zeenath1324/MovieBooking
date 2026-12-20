import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import type { Movie } from '../types';

interface AnimatedMovieCardProps {
  movie: Movie;
  index: number;
  ctaLabel?: string;
  showSynopsis?: boolean;
  onClick: () => void;
}

export function AnimatedMovieCard({
  movie,
  index,
  ctaLabel = 'Book tickets →',
  showSynopsis = false,
  onClick,
}: AnimatedMovieCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 9,
      hovered: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, hovered: false });
  };

  const starFill = Math.round(movie.score / 2);

  return (
    <motion.article
      ref={cardRef}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.55,
        delay: Math.min(index * 0.07, 0.35),
        ease: [0.16, 1, 0.3, 1],
      }}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: tilt.hovered
          ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-4px)`
          : 'perspective(900px) rotateX(0deg) rotateY(0deg) translateY(0px)',
      }}
      className="cine-card-glow group cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-[#0b0917]"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#120e26]">
        <img
          src={movie.posterUrl}
          alt={movie.title}
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-108"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0b0917] via-[#0b0917]/55 to-transparent" />
        {/* Subtle violet/blue rim sheen on hover */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-violet-600/0 via-transparent to-blue-500/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>

      <div className="p-4 md:p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-white group-hover:text-blue-300 transition-colors truncate">
            {movie.title}
          </h3>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-amber-300 tabular-nums transition-transform duration-300 group-hover:scale-105">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            {movie.score.toFixed(1)}
          </span>
        </div>

        <p className="mt-1 text-xs text-slate-400 truncate">
          {movie.genre} · {movie.durationMins} min · {movie.format}
        </p>

        {showSynopsis && (
          <p className="mt-3 line-clamp-2 text-sm text-slate-300">{movie.synopsis}</p>
        )}

        <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-3">
          <div className="flex items-center gap-0.5" aria-label={`Rated ${movie.score} out of 10`}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={`h-3 w-3 transition-transform duration-300 ${
                  s <= starFill
                    ? 'fill-amber-400 text-amber-400 group-hover:scale-110'
                    : 'text-slate-700'
                }`}
                style={{ transitionDelay: `${s * 30}ms` }}
              />
            ))}
          </div>
          <span className="text-xs font-medium text-blue-400 transition-transform duration-200 group-hover:translate-x-1">
            {ctaLabel}
          </span>
        </div>
      </div>
    </motion.article>
  );
}
