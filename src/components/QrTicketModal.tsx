import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Calendar, Clock, Download, MapPin, Printer, X } from 'lucide-react';
import type { BookingRecord } from '../types';
import { formatCurrency, formatShowDate, formatShowTime } from '../types';

interface QrTicketModalProps {
  booking: BookingRecord;
  initialQrDataUrl?: string;
  onClose: () => void;
}

export function QrTicketModal({ booking, initialQrDataUrl, onClose }: QrTicketModalProps) {
  const [qrUrl, setQrUrl] = useState(initialQrDataUrl ?? '');

  useEffect(() => {
    let active = true;
    if (initialQrDataUrl) {
      setQrUrl(initialQrDataUrl);
      return;
    }
    const payload =
      booking.qrPayload ||
      JSON.stringify({
        platform: 'CINEVERSE 3D',
        bookingCode: booking.bookingCode,
        seats: booking.seats.split(','),
        showtimeId: booking.showtimeId,
      });

    QRCode.toDataURL(payload, {
      width: 320,
      margin: 2,
      color: { dark: '#0b0a18', light: '#f8fafc' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });

    return () => {
      active = false;
    };
  }, [booking, initialQrDataUrl]);

  const handleDownload = () => {
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `CINEVERSE-${booking.bookingCode}.png`;
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Digital QR Ticket"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0c0a18] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <p className="font-display text-sm font-semibold tracking-wider text-blue-400">
              CINEVERSE 3D PASS
            </p>
            <p className="font-mono text-xs text-slate-400 tabular-nums">{booking.bookingCode}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/10 cursor-pointer"
            aria-label="Close ticket"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="flex flex-col items-center rounded-xl bg-slate-50 p-5 text-slate-900">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`QR code for booking ${booking.bookingCode}`}
                className="h-48 w-48 object-contain"
              />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center text-sm text-slate-500">
                Generating pass...
              </div>
            )}
            <p className="mt-2 font-mono text-xs font-medium tracking-widest text-slate-600 tabular-nums">
              {booking.bookingCode}
            </p>
          </div>

          <div className="mt-5 space-y-3 text-sm">
            <h3 className="font-display text-xl font-semibold text-white">
              {booking.movie?.title ?? 'Movie Screening'}
            </h3>
            {booking.theatre && (
              <div className="flex items-start gap-2 text-slate-300">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
                <span>
                  {booking.theatre.name} · {booking.theatre.city}
                </span>
              </div>
            )}
            {booking.showtime && (
              <div className="flex flex-wrap items-center gap-4 text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-blue-400" />
                  {formatShowDate(booking.showtime.showDate)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-blue-400" />
                  {formatShowTime(booking.showtime.showTime)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/10 pt-3">
              <div>
                <p className="text-xs text-slate-400">Seats</p>
                <p className="font-mono text-base font-semibold text-white">
                  {booking.seats.split(',').join(', ')}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Paid</p>
                <p className="font-mono text-base font-semibold text-emerald-400 tabular-nums">
                  {formatCurrency(booking.totalAmount, booking.currency)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Save QR
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition-colors cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print Pass
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
