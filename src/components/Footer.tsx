import type { PageRoute } from '../types';

interface FooterProps {
  onNavigate: (page: PageRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-white/10 bg-[#040408]">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-8">
        <div>
          <p className="font-display text-base font-bold tracking-wider text-white">
            CINEVERSE <span className="text-blue-400">3D</span>
          </p>
          <p className="mt-1.5 text-sm text-slate-400">
            Experience Movies. Book Your Seat.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-400" aria-label="Footer navigation">
          <button type="button" onClick={() => onNavigate('movies')} className="hover:text-white transition-colors cursor-pointer">
            Movies
          </button>
          <button type="button" onClick={() => onNavigate('theatres')} className="hover:text-white transition-colors cursor-pointer">
            Theatres
          </button>
          <button type="button" onClick={() => onNavigate('showtimes')} className="hover:text-white transition-colors cursor-pointer">
            Showtimes
          </button>
          <button type="button" onClick={() => onNavigate('my-tickets')} className="hover:text-white transition-colors cursor-pointer">
            My Tickets
          </button>
        </nav>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} CINEVERSE 3D. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
