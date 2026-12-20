import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Loader2,
  ShieldCheck,
  Smartphone,
  Ticket,
  Wallet,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type { BookingRecord, PendingOrderState } from '../types';
import { formatCurrency, formatShowDate, formatShowTime } from '../types';

interface PaymentPageProps {
  order: PendingOrderState;
  onCancel: () => void;
  onBookingSaved: (booking: BookingRecord, qrDataUrl: string) => void;
  onViewMyTickets: () => void;
  onBrowseMovies: () => void;
}

type DemoMethod = 'Demo Card' | 'Demo UPI' | 'Demo Wallet';

const DEMO_METHODS: Array<{ id: DemoMethod; title: string; detail: string; icon: typeof CreditCard }> = [
  { id: 'Demo Card', title: 'Demo Card', detail: 'Simulated credit / debit card', icon: CreditCard },
  { id: 'Demo UPI', title: 'Demo UPI', detail: 'Instant simulated UPI approval', icon: Smartphone },
  { id: 'Demo Wallet', title: 'Demo Wallet', detail: 'One-click wallet balance test', icon: Wallet },
];

export function PaymentPage({
  order,
  onCancel,
  onBookingSaved,
  onViewMyTickets,
  onBrowseMovies,
}: PaymentPageProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.floor((new Date(order.expiresAt).getTime() - Date.now()) / 1000)),
  );
  const [method, setMethod] = useState<DemoMethod>('Demo Card');
  const [phase, setPhase] = useState<'checkout' | 'processing' | 'success'>('checkout');
  const [progressStep, setProgressStep] = useState(0);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (phase === 'success') return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(order.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [order.expiresAt, phase]);

  const expired = secondsLeft <= 0 && phase === 'checkout';
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handlePayNow = async () => {
    if (expired) {
      setError('Your seat lock expired. Please return to the 3D auditorium and select seats again.');
      return;
    }

    setError('');
    setPhase('processing');
    setProgressStep(0);

    const stepTimer1 = window.setTimeout(() => setProgressStep(1), 650);
    const stepTimer2 = window.setTimeout(() => setProgressStep(2), 1350);

    try {
      // Run the 2-second simulated processing animation alongside the real PostgreSQL save
      const [res] = await Promise.all([
        authFetch('/api/payments/demo-complete', {
          method: 'POST',
          body: JSON.stringify({
            bookingId: order.bookingId,
            orderId: order.orderId,
            paymentMethod: method,
          }),
        }),
        new Promise((resolve) => window.setTimeout(resolve, 2000)),
      ]);

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.error || 'Could not complete demo booking.');
      }

      const savedBooking = body.booking as BookingRecord;
      const qr = body.qrDataUrl as string;
      setConfirmedBooking(savedBooking);
      setQrDataUrl(qr);
      setPhase('success');
      onBookingSaved(savedBooking, qr);
    } catch (err) {
      setPhase('checkout');
      setError(err instanceof Error ? err.message : 'Unable to process demo payment.');
    } finally {
      window.clearTimeout(stepTimer1);
      window.clearTimeout(stepTimer2);
    }
  };

  const handleDownloadTicket = async () => {
    if (!confirmedBooking || !qrDataUrl) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 760;
      canvas.height = 1040;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const fallbackLink = document.createElement('a');
        fallbackLink.href = qrDataUrl;
        fallbackLink.download = `CINEVERSE-${confirmedBooking.bookingCode}.png`;
        fallbackLink.click();
        return;
      }

      // Ticket background
      const grad = ctx.createLinearGradient(0, 0, 760, 1040);
      grad.addColorStop(0, '#090717');
      grad.addColorStop(1, '#060814');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 760, 1040);

      // Subtle border
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.35)';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, 712, 992);

      // Header
      ctx.fillStyle = '#60a5fa';
      ctx.font = '700 28px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CINEVERSE 3D', 380, 92);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('DEMO PAYMENT – NO REAL MONEY DEDUCTED', 380, 128);

      // Movie Title
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 40px "Outfit", sans-serif';
      ctx.fillText(order.showtime.movie.title, 380, 206);

      // Screening info
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${order.showtime.theatre.name} · ${order.showtime.theatre.city}`, 380, 248);
      ctx.fillText(
        `${formatShowDate(order.showtime.showDate)}  ·  ${formatShowTime(order.showtime.showTime)}  ·  ${order.showtime.format}`,
        380,
        286,
      );

      // QR card
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(210, 338, 340, 340);
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 226, 354, 308, 308);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = qrDataUrl;
      });

      // Booking Code
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 28px "IBM Plex Mono", monospace';
      ctx.fillText(confirmedBooking.bookingCode, 380, 740);

      // Details grid
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('SEATS', 200, 816);
      ctx.fillText('TICKETS', 380, 816);
      ctx.fillText('AMOUNT', 560, 816);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillText(order.seats.join(', '), 200, 856);
      ctx.fillText(String(order.seats.length), 380, 856);
      ctx.fillText(formatCurrency(order.amount), 560, 856);

      ctx.fillStyle = '#64748b';
      ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Demo Reference: ${confirmedBooking.paymentRef || 'DEMO'}`, 380, 946);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `CINEVERSE-Ticket-${confirmedBooking.bookingCode}.png`;
      link.click();
    } catch {
      const link = document.createElement('a');
      link.href = qrDataUrl;
      link.download = `CINEVERSE-${confirmedBooking.bookingCode}.png`;
      link.click();
    }
  };

  // Processing screen (2-second simulated payment animation)
  if (phase === 'processing') {
    const messages = [
      'Confirming your reserved 3D seats...',
      `Processing ${method} (demo simulation)...`,
      'Generating your digital QR ticket pass...',
    ];

    return (
      <div className="cine-bg-radial flex min-h-[calc(100vh-4rem)] items-center justify-center px-5 py-16">
        <div className="w-full max-w-md rounded-2xl border border-blue-500/30 bg-[#0b0917] p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-blue-500/40 bg-blue-500/15">
            <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
          </div>
          <h1 className="mt-6 font-display text-2xl font-bold text-white">
            Processing Demo Payment
          </h1>
          <p className="mt-2 text-sm text-blue-300">{messages[progressStep] ?? messages[0]}</p>
          <p className="mt-5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
            DEMO PAYMENT – NO REAL MONEY DEDUCTED
          </p>
          <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-400 transition-all duration-500"
              style={{ width: `${progressStep === 0 ? 32 : progressStep === 1 ? 68 : 96}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Successful demo payment screen with QR ticket & download button
  if (phase === 'success' && confirmedBooking) {
    return (
      <div className="cine-bg-radial mx-auto max-w-3xl px-5 py-12 md:px-8">
        <div className="rounded-2xl border border-emerald-500/35 bg-[#0b0917] p-6 md:p-10 shadow-2xl">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold text-white">
              Booking Confirmed
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Your seats are now locked in permanently and your QR pass is ready.
            </p>
            <p className="mt-4 inline-block rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-amber-200">
              DEMO PAYMENT – NO REAL MONEY DEDUCTED
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 border-t border-white/10 pt-8 md:grid-cols-[240px_1fr] md:items-center">
            <div className="mx-auto flex flex-col items-center rounded-xl bg-slate-50 p-4 text-slate-900">
              <img
                src={qrDataUrl}
                alt={`QR code ticket for ${confirmedBooking.bookingCode}`}
                className="h-48 w-48 object-contain"
              />
              <p className="mt-2 font-mono text-xs font-semibold tracking-widest text-slate-700 tabular-nums">
                {confirmedBooking.bookingCode}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs text-slate-400">Booking ID</p>
                <p className="mt-0.5 font-mono text-xl font-bold text-blue-300 tabular-nums">
                  {confirmedBooking.bookingCode}
                </p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-white">
                  {order.showtime.movie.title}
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  {order.showtime.theatre.name} · {order.showtime.theatre.city}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {formatShowDate(order.showtime.showDate)} · {formatShowTime(order.showtime.showTime)} ·{' '}
                  {order.showtime.format}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-4 text-sm">
                <div>
                  <p className="text-xs text-slate-400">Seats</p>
                  <p className="mt-0.5 font-mono font-semibold text-white">
                    {order.seats.join(', ')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Tickets</p>
                  <p className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                    {order.seats.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Total (Demo)</p>
                  <p className="mt-0.5 font-mono font-semibold text-emerald-400 tabular-nums">
                    {formatCurrency(order.amount)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 border-t border-white/10 pt-6">
            <button
              type="button"
              onClick={handleDownloadTicket}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download Ticket
            </button>
            <button
              type="button"
              onClick={onViewMyTickets}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Ticket className="h-4 w-4" />
              View My Tickets
            </button>
            <button
              type="button"
              onClick={onBrowseMovies}
              className="rounded-lg border border-white/10 px-5 py-3 text-sm font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              Back to Movies
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Checkout screen
  return (
    <div className="cine-bg-radial mx-auto max-w-5xl px-5 py-10 md:px-8">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        Release seats & return to 3D hall
      </button>

      {/* Prominent Demo Payment Notice Banner */}
      <div className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-5 py-3 text-center">
        <p className="text-sm font-semibold tracking-wide text-amber-200">
          DEMO PAYMENT – NO REAL MONEY DEDUCTED
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-[1.1fr_0.9fr]">
        {/* Order Summary */}
        <section className="rounded-2xl border border-white/10 bg-[#0b0917] p-6 md:p-8">
          <div className="flex items-center justify-between border-b border-white/10 pb-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Checkout Summary</h1>
              <p className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
                Booking Reference: {order.bookingCode}
              </p>
            </div>
            <div
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums ${
                expired
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                  : 'border-blue-500/40 bg-blue-500/15 text-blue-200'
              }`}
            >
              <Clock className="h-4 w-4" />
              {expired ? 'Expired' : `${mins}:${secs}`}
            </div>
          </div>

          <div className="mt-6 flex gap-4">
            <img
              src={order.showtime.movie.posterUrl}
              alt={order.showtime.movie.title}
              className="h-32 w-24 rounded-xl object-cover border border-white/10 shrink-0"
              referrerPolicy="no-referrer"
            />
            <div className="space-y-1">
              <h2 className="font-display text-xl font-semibold text-white">
                {order.showtime.movie.title}
              </h2>
              <p className="text-sm text-slate-300">
                {order.showtime.theatre.name} · {order.showtime.theatre.city}
              </p>
              <p className="text-xs text-slate-400">
                {formatShowDate(order.showtime.showDate)} · {formatShowTime(order.showtime.showTime)} ·{' '}
                {order.showtime.format}
              </p>
              <p className="pt-2 font-mono text-sm font-semibold text-blue-300">
                Seats: {order.seats.join(', ')} ({order.seats.length}{' '}
                {order.seats.length === 1 ? 'Ticket' : 'Tickets'})
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-sm">
            <div className="flex justify-between text-slate-300">
              <span>Tickets ({order.seats.length})</span>
              <span className="font-mono tabular-nums">{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Convenience fee</span>
              <span className="font-mono tabular-nums">{formatCurrency(order.convenienceFee)}</span>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-semibold text-white">
              <span>Total Amount</span>
              <span className="font-mono tabular-nums">{formatCurrency(order.amount)}</span>
            </div>
          </div>
        </section>

        {/* Simulated Payment Options & Pay Now */}
        <section className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0917] p-6 md:p-8">
          <div>
            <div className="flex items-center gap-2 text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-sm font-semibold">Simulated Demo Checkout</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Choose any simulated method below to test the full booking flow. No real card details
              are collected and zero money will be charged.
            </p>

            <div className="mt-5 space-y-2.5">
              {DEMO_METHODS.map((item) => {
                const Icon = item.icon;
                const active = method === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMethod(item.id)}
                    className={`flex w-full items-center gap-3.5 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-600/15 text-white'
                        : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                    <div>
                      <p className="text-sm font-medium">{item.title}</p>
                      <p className="text-xs text-slate-400">{item.detail}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}
          </div>

          <div className="mt-8 space-y-3">
            <button
              type="button"
              disabled={expired}
              onClick={handlePayNow}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer shadow-[0_0_24px_rgba(37,99,235,0.38)]"
            >
              Pay Now · {formatCurrency(order.amount)}
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="w-full rounded-lg border border-white/15 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5 cursor-pointer"
            >
              Cancel & Release Seats
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
