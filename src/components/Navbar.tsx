import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Menu, Search, User, X } from 'lucide-react';
import type { PageRoute, UserProfile } from '../types';

interface NavbarProps {
  currentPage: PageRoute;
  onNavigate: (page: PageRoute) => void;
  onSearch?: (query: string) => void;
  user: UserProfile | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ label: string; page: PageRoute }> = [
  { label: 'Home', page: 'home' },
  { label: 'Movies', page: 'movies' },
  { label: 'Theatres', page: 'theatres' },
  { label: 'My Tickets', page: 'my-tickets' },
];

export function Navbar({
  currentPage,
  onNavigate,
  onSearch,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isSeatBooking = currentPage === 'seat-booking';

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 18);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [searchOpen]);

  const items =
    user?.role === 'admin'
      ? [...NAV_ITEMS, { label: 'Admin', page: 'admin' as PageRoute }]
      : NAV_ITEMS;

  const isActive = (page: PageRoute) => {
    if (page === 'movies' && (currentPage === 'movie-details' || currentPage === 'showtimes')) {
      return true;
    }
    return currentPage === page;
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch?.(searchValue.trim());
    setMobileOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors duration-300 ${
        isSeatBooking
          ? 'border-white/10 bg-[#05050a]/98'
          : scrolled
            ? 'border-white/12 bg-[#05050a]/82 backdrop-blur-md shadow-[0_8px_30px_rgba(0,0,0,0.45)]'
            : 'border-white/8 bg-[#05050a]/65 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 md:gap-8 md:px-8">
        {/* Zone 1: Brand Wordmark */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            onNavigate('home');
            setMobileOpen(false);
          }}
          className="font-display text-lg font-bold tracking-wider text-white whitespace-nowrap shrink-0 hover:text-blue-200 transition-colors cursor-pointer"
        >
          CINEVERSE <span className="text-blue-400">3D</span>
        </motion.button>

        {/* Zone 2: Primary navigation with animated hover & active underline */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {items.map((item) => {
            const active = isActive(item.page);
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => onNavigate(item.page)}
                className={`group relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {item.label}
                {!active && (
                  <span className="pointer-events-none absolute inset-x-0 -bottom-[21px] h-[2px] origin-left scale-x-0 bg-gradient-to-r from-violet-400 to-blue-400 transition-transform duration-200 group-hover:scale-x-100" />
                )}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="pointer-events-none absolute inset-x-0 -bottom-[21px] h-[2px] bg-gradient-to-r from-violet-400 via-blue-400 to-sky-300"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Animated Search + Account Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center">
            <AnimatePresence initial={false} mode="wait">
              {searchOpen ? (
                <motion.form
                  key="search-input"
                  initial={{ width: 38, opacity: 0.6 }}
                  animate={{ width: 210, opacity: 1 }}
                  exit={{ width: 38, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  onSubmit={handleSubmitSearch}
                  className="relative flex items-center overflow-hidden rounded-lg border border-blue-500/45 bg-white/8"
                >
                  <Search className="pointer-events-none ml-2.5 h-3.5 w-3.5 shrink-0 text-blue-300" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setSearchOpen(false);
                      }
                    }}
                    placeholder="Search films..."
                    aria-label="Search movies"
                    className="w-full bg-transparent px-2 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (searchValue) {
                        setSearchValue('');
                        onSearch?.('');
                      }
                      setSearchOpen(false);
                    }}
                    aria-label="Close search"
                    className="mr-1.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.form>
              ) : (
                <motion.button
                  key="search-trigger"
                  type="button"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => setSearchOpen(true)}
                  aria-label="Open movie search"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:border-blue-400/40 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-medium text-slate-100 hover:border-blue-400/40 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="h-4 w-4 text-blue-400" />
                <span className="max-w-[120px] truncate">
                  {user.fullName || user.email.split('@')[0]}
                </span>
              </button>

              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 mt-2 w-52 rounded-xl border border-white/15 bg-[#0c0a1a] p-1.5 shadow-2xl"
                    onMouseLeave={() => setMenuOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('profile');
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <User className="h-4 w-4 text-slate-400" />
                      Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('my-tickets');
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      My Tickets
                    </button>
                    {user.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('admin');
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-blue-300 hover:bg-blue-500/10 transition-colors cursor-pointer"
                      >
                        Admin Dashboard
                      </button>
                    )}
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onSignIn}
              disabled={authLoading}
              className="cine-cta-btn rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-medium text-white hover:from-violet-500 hover:to-blue-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authLoading ? 'Signing In...' : 'Sign In'}
            </motion.button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 md:hidden cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-white/10 bg-[#07060f] md:hidden"
          >
            <div className="px-5 py-3">
              <form onSubmit={handleSubmitSearch} className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder="Search movies..."
                  className="w-full rounded-lg border border-white/12 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </form>
              <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
                {items.map((item) => (
                  <button
                    key={item.page}
                    type="button"
                    onClick={() => {
                      onNavigate(item.page);
                      setMobileOpen(false);
                    }}
                    className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                      isActive(item.page)
                        ? 'bg-blue-600/20 text-white'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('profile');
                      setMobileOpen(false);
                    }}
                    className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-300 hover:bg-white/5"
                  >
                    Profile
                  </button>
                )}
              </nav>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
