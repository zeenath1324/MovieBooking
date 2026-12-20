import { useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';

interface CinematicIntroProps {
  onFinish: () => void;
}

const INTRO_DURATION_MS = 3600;

export function CinematicIntro({ onFinish }: CinematicIntroProps) {
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(onFinish, prefersReduced ? 450 : INTRO_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  const particles = useMemo(
    () =>
      Array.from({ length: 24 }).map((_, i) => ({
        id: i,
        left: `${(i * 37 + 11) % 94}%`,
        top: `${(i * 53 + 7) % 92}%`,
        size: 2 + (i % 3),
        dur: `${5 + (i % 5)}s`,
        delay: `${(i % 6) * 0.35}s`,
        color: i % 2 === 0 ? 'rgba(96, 165, 250, 0.78)' : 'rgba(167, 139, 250, 0.72)',
      })),
    [],
  );

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.75, ease: [0.16, 1, 0.3, 1] } }}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#030308]"
      aria-label="CINEVERSE 3D opening sequence"
    >
      {/* Slowly drifting glowing cinema dust particles */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {particles.map((p) => (
          <span
            key={p.id}
            className="cine-particle absolute rounded-full"
            style={
              {
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
                boxShadow: `0 0 ${p.size * 4}px ${p.color}`,
                '--dur': p.dur,
                '--delay': p.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Realistic dual sweeping cinema spotlight beams */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="cine-beam-left absolute -top-20 left-[18%] h-[135vh] w-[36vw] max-w-[460px]"
          style={{
            background:
              'linear-gradient(180deg, rgba(124, 58, 237, 0.45) 0%, rgba(96, 165, 250, 0.16) 45%, transparent 82%)',
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="cine-beam-right absolute -top-20 right-[18%] h-[135vh] w-[36vw] max-w-[460px]"
          style={{
            background:
              'linear-gradient(180deg, rgba(59, 130, 246, 0.48) 0%, rgba(139, 92, 246, 0.16) 45%, transparent 82%)',
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
          }}
        />
      </div>

      {/* Ambient radial vignette behind logo */}
      <motion.div
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: 1, scale: 1.05 }}
        transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute h-[420px] w-[640px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.22) 0%, rgba(109,40,217,0.14) 40%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* 3D-style logo reveal with diagonal light sweep */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center" style={{ perspective: '1000px' }}>
        <motion.div
          initial={{ opacity: 0, rotateX: 38, scale: 0.82, y: 26 }}
          animate={{ opacity: 1, rotateX: 0, scale: 1, y: 0 }}
          transition={{ duration: 1.15, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden py-2"
        >
          <h1 className="font-display text-4xl font-bold tracking-[0.18em] text-white sm:text-6xl md:text-7xl">
            CINEVERSE{' '}
            <span className="bg-gradient-to-r from-violet-400 via-blue-400 to-sky-300 bg-clip-text text-transparent">
              3D
            </span>
          </h1>
          {/* Cinematic diagonal light sweep */}
          <span
            className="cine-logo-sweep pointer-events-none absolute inset-y-0 left-0 w-28 opacity-0"
            style={{
              background:
                'linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent)',
            }}
            aria-hidden="true"
          />
        </motion.div>

        {/* Subtle glowing divider line */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.95, ease: [0.16, 1, 0.3, 1] }}
          className="mt-4 h-[1px] w-48 origin-center bg-gradient-to-r from-transparent via-blue-400 to-transparent sm:w-64"
        />

        {/* Tagline reveal */}
        <motion.p
          initial={{ opacity: 0, y: 14, letterSpacing: '0.26em' }}
          animate={{ opacity: 1, y: 0, letterSpacing: '0.14em' }}
          transition={{ duration: 0.95, delay: 1.25, ease: [0.16, 1, 0.3, 1] }}
          className="mt-5 text-xs font-medium text-slate-300 sm:text-sm"
        >
          Experience Movies. Book Your Seat.
        </motion.p>
      </div>

      {/* Skip Intro Button */}
      <motion.button
        type="button"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.4 }}
        onClick={onFinish}
        className="absolute bottom-7 right-7 z-20 rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-medium tracking-wide text-slate-200 hover:border-blue-400/60 hover:bg-white/10 transition-colors cursor-pointer"
      >
        Skip Intro
      </motion.button>
    </motion.div>
  );
}
