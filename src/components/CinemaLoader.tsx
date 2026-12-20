interface CinemaLoaderProps {
  label?: string;
  fullScreen?: boolean;
}

export function CinemaLoader({
  label = 'Preparing auditorium...',
  fullScreen = false,
}: CinemaLoaderProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center bg-[#05050a] px-6 text-center ${
        fullScreen ? 'min-h-[calc(100vh-4rem)]' : 'py-20'
      }`}
      role="status"
      aria-live="polite"
    >
      {/* Rotating dual cinema film reels */}
      <div className="relative flex h-24 w-28 items-center justify-center">
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(59,130,246,0.22) 0%, rgba(124,58,237,0.12) 45%, transparent 72%)',
          }}
        />
        <svg
          className="cine-reel h-14 w-14 text-blue-400"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="32" cy="32" r="27" stroke="currentColor" strokeWidth="2.5" opacity="0.85" />
          <circle cx="32" cy="32" r="6" fill="currentColor" />
          <circle cx="32" cy="14" r="5" stroke="currentColor" strokeWidth="2" />
          <circle cx="32" cy="50" r="5" stroke="currentColor" strokeWidth="2" />
          <circle cx="14" cy="32" r="5" stroke="currentColor" strokeWidth="2" />
          <circle cx="50" cy="32" r="5" stroke="currentColor" strokeWidth="2" />
        </svg>
        <svg
          className="cine-reel-reverse -ml-2 -mt-6 h-9 w-9 text-violet-400"
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="32" cy="32" r="26" stroke="currentColor" strokeWidth="3" opacity="0.85" />
          <circle cx="32" cy="32" r="7" fill="currentColor" />
          <circle cx="32" cy="15" r="4.5" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="32" cy="49" r="4.5" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="15" cy="32" r="4.5" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="49" cy="32" r="4.5" stroke="currentColor" strokeWidth="2.5" />
        </svg>
      </div>

      <p className="mt-4 font-display text-lg font-bold tracking-[0.14em] text-white">
        CINEVERSE <span className="text-blue-400">3D</span>
      </p>
      <p className="mt-1.5 text-xs text-slate-400">{label}</p>

      <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-white/10">
        <div className="cine-loader-track h-full w-1/2 rounded-full bg-gradient-to-r from-violet-500 via-blue-400 to-sky-300" />
      </div>
    </div>
  );
}
