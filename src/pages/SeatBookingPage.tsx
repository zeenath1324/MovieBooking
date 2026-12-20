import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  Grid,
  Loader2,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { CinemaTheatre3D, type CameraPreset } from '../components/CinemaTheatre3D';
import { CinemaLoader } from '../components/CinemaLoader';
import { SeatGrid2D } from '../components/SeatGrid2D';
import { authFetch, getAuthHeaders } from '../lib/firebase';
import type {
  PendingOrderState,
  ShowtimeSeatsResponse,
  UserProfile,
} from '../types';
import {
  CONVENIENCE_FEE_PER_SEAT,
  formatCurrency,
  formatShowDate,
  formatShowTime,
  getSeatPrice,
  getSeatTierLabel,
  parseSeatCode,
} from '../types';

interface SeatBookingPageProps {
  showtimeId: number;
  user: UserProfile | null;
  onRequireSignIn: () => Promise<UserProfile | null>;
  onBack: () => void;
  onProceedToPayment: (order: PendingOrderState) => void;
}

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'enter', label: 'Enter Theatre' },
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left Side' },
  { id: 'right', label: 'Right Side' },
  { id: 'pov', label: 'Seat View' },
];

export function SeatBookingPage({
  showtimeId,
  user,
  onRequireSignIn,
  onBack,
  onProceedToPayment,
}: SeatBookingPageProps) {
  const [data, setData] = useState<ShowtimeSeatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [hoveredSeat, setHoveredSeat] = useState<{
    code: string;
    tier: string;
    price: number;
    status: string;
  } | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [activePreset, setActivePreset] = useState<CameraPreset>('overview');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);
  const [confirming, setConfirming] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);

  const fetchSeats = useCallback(async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/showtimes/${showtimeId}/seats`, { headers });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Failed to load seat map.');
      }
      const snapshot: ShowtimeSeatsResponse = await res.json();
      setData(snapshot);
      setError('');

      // Drop any locally selected seats that became booked or locked by another guest
      const bookedSet = new Set(snapshot.bookedSeats);
      const othersLocked = new Set(
        snapshot.lockedSeats.filter((l) => !l.isMine).map((l) => l.seatCode),
      );
      setSelectedSeats((prev) =>
        prev.filter((code) => !bookedSet.has(code) && !othersLocked.has(code)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load auditorium.');
    } finally {
      setLoading(false);
    }
  }, [showtimeId]);

  useEffect(() => {
    setLoading(true);
    fetchSeats();
  }, [fetchSeats, user?.uid]);

  // Real-time WebSocket synchronization for this showtime room
  useEffect(() => {
    let closedByEffect = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'join', showtimeId }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'seats:updated' && msg.showtimeId === showtimeId) {
            fetchSeats();
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = () => {
        if (!closedByEffect) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();

    return () => {
      closedByEffect = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [showtimeId, fetchSeats]);

  const bookedSet = useMemo(() => new Set(data?.bookedSeats ?? []), [data]);
  const lockedByOthersSet = useMemo(
    () =>
      new Set(
        (data?.lockedSeats ?? []).filter((l) => !l.isMine).map((l) => l.seatCode),
      ),
    [data],
  );

  const handleToggleSeat = useCallback(
    (seatCode: string) => {
      if (bookedSet.has(seatCode) || lockedByOthersSet.has(seatCode)) return;
      setError('');
      setSelectedSeats((prev) => {
        if (prev.includes(seatCode)) {
          return prev.filter((c) => c !== seatCode);
        }
        if (prev.length >= 10) {
          setError('You can reserve up to 10 seats per booking.');
          return prev;
        }
        return [...prev, seatCode].sort();
      });
    },
    [bookedSet, lockedByOthersSet],
  );

  const pricing = useMemo(() => {
    if (!data) return { subtotal: 0, fee: 0, total: 0 };
    const totalRows = data.showtime.theatre.rowsCount;
    const subtotal = selectedSeats.reduce((sum, code) => {
      const coords = parseSeatCode(code);
      if (!coords) return sum;
      return sum + getSeatPrice(coords.rowIndex, totalRows, data.showtime);
    }, 0);
    const fee = selectedSeats.length * CONVENIENCE_FEE_PER_SEAT;
    return { subtotal, fee, total: subtotal + fee };
  }, [data, selectedSeats]);

  const handleConfirmBooking = async () => {
    if (selectedSeats.length === 0) return;
    setError('');
    setConfirming(true);
    try {
      let currentUser = user;
      if (!currentUser) {
        currentUser = await onRequireSignIn();
        if (!currentUser) {
          setConfirming(false);
          return;
        }
      }

      // Step 1: Atomic database seat lock
      const lockRes = await authFetch(`/api/showtimes/${showtimeId}/lock`, {
        method: 'POST',
        body: JSON.stringify({ seats: selectedSeats }),
      });
      const lockBody = await lockRes.json().catch(() => ({}));
      if (!lockRes.ok) {
        await fetchSeats();
        throw new Error(lockBody.error || 'One or more seats are no longer available.');
      }

      // Step 2: Create server-validated demo checkout order
      const orderRes = await authFetch('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({ showtimeId, seats: selectedSeats }),
      });
      const orderBody = await orderRes.json().catch(() => ({}));
      if (!orderRes.ok) {
        throw new Error(orderBody.error || 'Unable to start payment checkout.');
      }

      onProceedToPayment(orderBody as PendingOrderState);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to lock selected seats.');
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return <CinemaLoader fullScreen label="Entering 3D auditorium..." />;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-20 text-center">
        <p className="font-display text-2xl font-semibold text-white">Screening unavailable</p>
        <p className="mt-2 text-sm text-slate-400">{error || 'This showtime could not be found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 cursor-pointer"
        >
          Go Back
        </button>
      </div>
    );
  }

  const { showtime } = data;
  const { movie, theatre } = showtime;

  return (
    <div className="relative flex h-[calc(100vh-4rem)] min-h-[600px] w-full flex-col overflow-hidden bg-[#05050b]">
      {/* Subtle Top Show Bar (solid dark rgba, zero backdrop-blur over WebGL) */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#07060f]/95 px-4 py-2.5 md:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm font-semibold text-white truncate md:text-base">
              {movie.title}
            </h1>
            <p className="text-xs text-slate-400 truncate">
              {theatre.name} · {formatShowDate(showtime.showDate)} ·{' '}
              {formatShowTime(showtime.showTime)} · {showtime.format}
            </p>
          </div>
        </div>

        {/* Legend with explicit text labels (no hue-only signaling) & 3D/2D switch */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="hidden lg:flex items-center gap-4 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-emerald-500" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-blue-500" />
              Selected
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-amber-500" />
              Held
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-rose-600" />
              Booked
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                viewMode === '3d' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              3D Hall
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                viewMode === '2d' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              2D Map
            </button>
          </div>
        </div>
      </div>

      {/* Center Unobstructed 3D / 2D Auditorium Viewport */}
      <div className="relative flex-1 w-full">
        {viewMode === '3d' ? (
          <CinemaTheatre3D
            movie={movie}
            showtime={showtime}
            rowsCount={theatre.rowsCount}
            seatsPerRow={theatre.seatsPerRow}
            aisleAfterSeat={theatre.aisleAfterSeat}
            bookedSeats={bookedSet}
            lockedByOthers={lockedByOthersSet}
            selectedSeats={selectedSeats}
            activePreset={activePreset}
            presetTrigger={presetTrigger}
            onToggleSeat={handleToggleSeat}
            onHoverSeat={setHoveredSeat}
          />
        ) : (
          <SeatGrid2D
            rowsCount={theatre.rowsCount}
            seatsPerRow={theatre.seatsPerRow}
            aisleAfterSeat={theatre.aisleAfterSeat}
            bookedSeats={bookedSet}
            lockedByOthers={lockedByOthersSet}
            selectedSeats={selectedSeats}
            showtime={showtime}
            onToggleSeat={handleToggleSeat}
          />
        )}

        {/* Transient hover seat readout (top-left quiet pill) */}
        {hoveredSeat && viewMode === '3d' && (
          <div className="pointer-events-none absolute left-4 top-4 z-10 rounded-lg border border-white/15 bg-[#090814]/95 px-3 py-2 text-xs text-slate-200">
            <span className="font-mono font-semibold text-white">{hoveredSeat.code}</span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span>
              {getSeatTierLabel(hoveredSeat.tier as 'standard' | 'premium' | 'vip')}
            </span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span className="font-mono tabular-nums">{formatCurrency(hoveredSeat.price)}</span>
            <span className="mx-1.5 text-slate-500">·</span>
            <span
              className={
                hoveredSeat.status === 'booked'
                  ? 'text-rose-400'
                  : hoveredSeat.status === 'locked'
                    ? 'text-amber-300'
                    : hoveredSeat.status === 'selected'
                      ? 'text-blue-400'
                      : 'text-emerald-400'
              }
            >
              {hoveredSeat.status === 'booked'
                ? 'Booked'
                : hoveredSeat.status === 'locked'
                  ? 'Held'
                  : hoveredSeat.status === 'selected'
                    ? 'Selected'
                    : 'Available'}
            </span>
          </div>
        )}

        {error && (
          <div className="absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-lg border border-rose-500/40 bg-[#1a0b14]/95 px-4 py-2 text-xs font-medium text-rose-200 shadow-lg">
            {error}
          </div>
        )}

        {/* Unified Collapsible Bottom Control & Booking Dock */}
        <div className="absolute bottom-4 left-1/2 z-20 w-[min(980px,95vw)] -translate-x-1/2">
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 bg-[#090814]/95 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Hide Controls
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Show Controls
                </>
              )}
            </button>
          </div>

          {dockOpen && (
            <div className="rounded-2xl border border-white/15 bg-[#090814]/95 p-4 shadow-2xl">
              {/* Row 1: Camera Angles (3D mode) + Legend on mobile */}
              {viewMode === '3d' && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CAMERA_PRESETS.map((preset) => {
                      const disabled = preset.id === 'pov' && selectedSeats.length === 0;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setActivePreset(preset.id);
                            setPresetTrigger((n) => n + 1);
                          }}
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                            disabled
                              ? 'cursor-not-allowed text-slate-600'
                              : activePreset === preset.id
                                ? 'bg-blue-600 text-white cursor-pointer'
                                : 'bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => {
                        setActivePreset('overview');
                        setPresetTrigger((n) => n + 1);
                      }}
                      title="Reset view"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Drag to rotate · Scroll to zoom · Click green seats to select
                  </p>
                </div>
              )}

              {/* Row 2: Selected Seats + Auto Price Calculation + Confirm Booking */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs text-slate-400 tabular-nums">
                    {selectedSeats.length === 0
                      ? 'Click any green 3D seat to select'
                      : `${selectedSeats.length} Ticket${selectedSeats.length > 1 ? 's' : ''} Selected`}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-sm font-semibold text-white">
                    {selectedSeats.length > 0 ? selectedSeats.join(', ') : '—'}
                  </p>
                </div>

                <div className="flex items-center gap-5 shrink-0">
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {selectedSeats.length > 0
                        ? `Total (incl. ${formatCurrency(pricing.fee)} fee)`
                        : 'Total'}
                    </p>
                    <p className="font-mono text-lg font-bold text-white tabular-nums">
                      {formatCurrency(pricing.total)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={selectedSeats.length === 0 || confirming}
                    onClick={handleConfirmBooking}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {confirming ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Locking Seats...
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" />
                        Proceed to Payment
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
