import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { onAuthStateChanged } from 'firebase/auth';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { QrTicketModal } from './components/QrTicketModal';
import { CinematicIntro } from './components/CinematicIntro';
import { HomePage } from './pages/HomePage';
import { MoviesPage } from './pages/MoviesPage';
import { MovieDetailsPage } from './pages/MovieDetailsPage';
import { TheatresPage } from './pages/TheatresPage';
import { ShowtimesPage } from './pages/ShowtimesPage';
import { SeatBookingPage } from './pages/SeatBookingPage';
import { PaymentPage } from './pages/PaymentPage';
import { MyTicketsPage } from './pages/MyTicketsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import type {
  BookingRecord,
  Movie,
  PageRoute,
  PendingOrderState,
  Showtime,
  Theatre,
  UserProfile,
} from './types';

const INTRO_STORAGE_KEY = 'cineverse_intro_seen';

export default function App() {
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });

  const [currentPage, setCurrentPage] = useState<PageRoute>('home');
  const [movieSearch, setMovieSearch] = useState('');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  const [movies, setMovies] = useState<Movie[]>([]);
  const [theatres, setTheatres] = useState<Theatre[]>([]);
  const [showtimes, setShowtimes] = useState<Showtime[]>([]);

  const [selectedMovieId, setSelectedMovieId] = useState<number | null>(null);
  const [selectedShowtimeId, setSelectedShowtimeId] = useState<number | null>(null);
  const [pendingOrder, setPendingOrder] = useState<PendingOrderState | null>(null);
  const [activeTicket, setActiveTicket] = useState<{
    booking: BookingRecord;
    qrDataUrl?: string;
  } | null>(null);

  const handleIntroFinish = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Ignore storage quota / private mode failures
    }
    setShowIntro(false);
  }, []);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError('');
    try {
      const [mRes, tRes, sRes] = await Promise.all([
        fetch('/api/movies'),
        fetch('/api/theatres'),
        fetch('/api/showtimes'),
      ]);
      if (!mRes.ok || !tRes.ok || !sRes.ok) {
        throw new Error('Unable to reach the cinema catalog service.');
      }
      const [mBody, tBody, sBody] = await Promise.all([
        mRes.json(),
        tRes.json(),
        sRes.json(),
      ]);
      setMovies(mBody.movies ?? []);
      setTheatres(tBody.theatres ?? []);
      setShowtimes(sBody.showtimes ?? []);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const syncProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const res = await authFetch('/api/profile');
      if (!res.ok) return null;
      const body = await res.json();
      setUser(body.user as UserProfile);
      return body.user as UserProfile;
    } catch (err) {
      console.error('Failed to sync profile:', err);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        syncProfile();
      } else {
        setUser(null);
      }
    });
    return () => unsub();
  }, [syncProfile]);

  const handleSignIn = useCallback(async (): Promise<UserProfile | null> => {
    setAuthLoading(true);
    try {
      await signInWithGoogle();
      return await syncProfile();
    } catch (err) {
      console.error('Sign in cancelled or failed:', err);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, [syncProfile]);

  const handleSignOut = useCallback(async () => {
    await logOut();
    setUser(null);
    if (currentPage === 'admin' || currentPage === 'profile') {
      setCurrentPage('home');
    }
  }, [currentPage]);

  const navigate = useCallback((page: PageRoute) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavbarSearch = useCallback(
    (query: string) => {
      setMovieSearch(query);
      navigate('movies');
    },
    [navigate],
  );

  const handleSelectMovie = useCallback(
    (movie: Movie) => {
      setSelectedMovieId(movie.id);
      navigate('movie-details');
    },
    [navigate],
  );

  const handleSelectShowtime = useCallback(
    (showtimeId: number) => {
      setSelectedShowtimeId(showtimeId);
      navigate('seat-booking');
    },
    [navigate],
  );

  const handleQuickBookFirstShow = useCallback(() => {
    if (showtimes.length > 0) {
      handleSelectShowtime(showtimes[0].id);
    } else {
      navigate('movies');
    }
  }, [showtimes, handleSelectShowtime, navigate]);

  const handleCancelPayment = useCallback(async () => {
    if (pendingOrder) {
      try {
        await authFetch(`/api/showtimes/${pendingOrder.showtime.id}/release`, {
          method: 'POST',
        });
      } catch {
        // Non-fatal; lock also expires automatically on the server
      }
      setSelectedShowtimeId(pendingOrder.showtime.id);
      setPendingOrder(null);
      navigate('seat-booking');
    } else {
      navigate('showtimes');
    }
  }, [pendingOrder, navigate]);

  const selectedMovie =
    movies.find((m) => m.id === selectedMovieId) ?? movies[0] ?? null;

  const hideFooter = currentPage === 'seat-booking';
  const isSeatBooking = currentPage === 'seat-booking';

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-[#05050a] text-slate-100">
        <AnimatePresence>
          {showIntro && <CinematicIntro onFinish={handleIntroFinish} />}
        </AnimatePresence>

        <Navbar
          currentPage={currentPage}
          onNavigate={navigate}
          onSearch={handleNavbarSearch}
          user={user}
          authLoading={authLoading}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        {catalogError && (
          <div className="border-b border-rose-500/30 bg-rose-500/10 px-5 py-2.5 text-center text-xs text-rose-200">
            {catalogError}
          </div>
        )}

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentPage}
              initial={isSeatBooking ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={isSeatBooking ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1"
            >
              {currentPage === 'home' && (
                <HomePage
                  movies={movies}
                  theatres={theatres}
                  showtimes={showtimes}
                  loading={catalogLoading}
                  onNavigate={navigate}
                  onSelectMovie={handleSelectMovie}
                  onQuickBookFirstShow={handleQuickBookFirstShow}
                />
              )}

              {currentPage === 'movies' && (
                <MoviesPage
                  movies={movies}
                  loading={catalogLoading}
                  initialSearch={movieSearch}
                  onSelectMovie={handleSelectMovie}
                />
              )}

              {currentPage === 'movie-details' && selectedMovie && (
                <MovieDetailsPage
                  movie={selectedMovie}
                  showtimes={showtimes}
                  onBack={() => navigate('movies')}
                  onBookTickets={(movie) => {
                    setSelectedMovieId(movie.id);
                    navigate('showtimes');
                  }}
                />
              )}

              {currentPage === 'theatres' && (
                <TheatresPage
                  theatres={theatres}
                  showtimes={showtimes}
                  onSelectShowtime={handleSelectShowtime}
                />
              )}

              {currentPage === 'showtimes' && (
                <ShowtimesPage
                  movies={movies}
                  theatres={theatres}
                  showtimes={showtimes}
                  initialMovieId={selectedMovieId}
                  onBack={selectedMovie ? () => navigate('movie-details') : undefined}
                  onSelectShowtime={handleSelectShowtime}
                />
              )}

              {currentPage === 'seat-booking' && selectedShowtimeId !== null && (
                <SeatBookingPage
                  showtimeId={selectedShowtimeId}
                  user={user}
                  onRequireSignIn={handleSignIn}
                  onBack={() => navigate('showtimes')}
                  onProceedToPayment={(order) => {
                    setPendingOrder(order);
                    navigate('payment');
                  }}
                />
              )}

              {currentPage === 'payment' && pendingOrder && (
                <PaymentPage
                  order={pendingOrder}
                  onCancel={handleCancelPayment}
                  onBookingSaved={() => {
                    loadCatalog();
                  }}
                  onViewMyTickets={() => {
                    setPendingOrder(null);
                    navigate('my-tickets');
                  }}
                  onBrowseMovies={() => {
                    setPendingOrder(null);
                    navigate('movies');
                  }}
                />
              )}

              {currentPage === 'my-tickets' && (
                <MyTicketsPage
                  user={user}
                  onSignIn={handleSignIn}
                  onOpenTicket={(booking) => setActiveTicket({ booking })}
                />
              )}

              {currentPage === 'profile' && (
                <ProfilePage
                  user={user}
                  onSignIn={handleSignIn}
                  onProfileUpdated={setUser}
                />
              )}

              {currentPage === 'admin' && (
                <AdminDashboardPage
                  user={user}
                  movies={movies}
                  theatres={theatres}
                  showtimes={showtimes}
                  onRefreshCatalog={loadCatalog}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {!hideFooter && <Footer onNavigate={navigate} />}

        {activeTicket && (
          <QrTicketModal
            booking={activeTicket.booking}
            initialQrDataUrl={activeTicket.qrDataUrl}
            onClose={() => setActiveTicket(null)}
          />
        )}
      </div>
    </MotionConfig>
  );
}
