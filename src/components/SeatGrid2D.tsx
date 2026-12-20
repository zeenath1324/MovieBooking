import React from 'react';
import type { Showtime } from '../types';
import { formatCurrency, getRowLabel, getSeatPrice, getSeatTier, getSeatTierLabel } from '../types';

interface SeatGrid2DProps {
  rowsCount: number;
  seatsPerRow: number;
  aisleAfterSeat: number;
  bookedSeats: Set<string>;
  lockedByOthers: Set<string>;
  selectedSeats: string[];
  showtime: Showtime;
  onToggleSeat: (seatCode: string) => void;
}

export function SeatGrid2D({
  rowsCount,
  seatsPerRow,
  aisleAfterSeat,
  bookedSeats,
  lockedByOthers,
  selectedSeats,
  showtime,
  onToggleSeat,
}: SeatGrid2DProps) {
  const selectedSet = new Set(selectedSeats);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center overflow-auto bg-[#06060d] p-6">
      {/* Curved screen indicator */}
      <div className="mb-8 w-full max-w-2xl">
        <div className="h-2.5 w-full rounded-t-full bg-gradient-to-r from-violet-600/40 via-blue-400 to-violet-600/40 shadow-[0_6px_30px_rgba(59,130,246,0.45)]" />
        <p className="mt-2 text-center text-xs tracking-widest text-slate-400">
          Screen this way
        </p>
      </div>

      <div className="space-y-3">
        {Array.from({ length: rowsCount }).map((_, rowIndex) => {
          const rowLabel = getRowLabel(rowIndex);
          const tier = getSeatTier(rowIndex, rowsCount);
          const price = getSeatPrice(rowIndex, rowsCount, showtime);
          const prevTier = rowIndex > 0 ? getSeatTier(rowIndex - 1, rowsCount) : null;
          const showTierHeader = tier !== prevTier;

          return (
            <React.Fragment key={rowLabel}>
              {showTierHeader && (
                <div className="flex items-center justify-between pt-3 pb-1 text-xs text-slate-400">
                  <span>{getSeatTierLabel(tier)}</span>
                  <span className="font-mono tabular-nums">{formatCurrency(price)}</span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <span className="w-6 text-center font-mono text-xs font-semibold text-slate-400">
                  {rowLabel}
                </span>
                <div className="flex items-center gap-2">
                  {Array.from({ length: seatsPerRow }).map((__, seatIdx) => {
                    const seatNum = seatIdx + 1;
                    const seatCode = `${rowLabel}${seatNum}`;
                    const isBooked = bookedSeats.has(seatCode);
                    const isLocked = lockedByOthers.has(seatCode);
                    const isSelected = selectedSet.has(seatCode);

                    let classes =
                      'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 hover:bg-emerald-500/35';
                    if (isBooked) {
                      classes =
                        'bg-rose-600/35 border-rose-500/70 text-rose-200 cursor-not-allowed opacity-85';
                    } else if (isLocked) {
                      classes =
                        'bg-amber-500/25 border-amber-400/70 text-amber-200 cursor-not-allowed';
                    } else if (isSelected) {
                      classes =
                        'bg-blue-500 border-sky-300 text-white shadow-[0_0_16px_rgba(56,189,248,0.6)]';
                    }

                    return (
                      <React.Fragment key={seatCode}>
                        {seatIdx === aisleAfterSeat && <div className="w-7" aria-hidden="true" />}
                        <button
                          type="button"
                          disabled={isBooked || isLocked}
                          onClick={() => onToggleSeat(seatCode)}
                          title={`${seatCode} · ${getSeatTierLabel(tier)} · ${formatCurrency(price)}`}
                          className={`h-9 w-9 rounded-t-lg rounded-b-sm border text-xs font-mono font-medium transition-transform active:scale-95 tabular-nums ${classes} ${
                            !isBooked && !isLocked ? 'cursor-pointer' : ''
                          }`}
                        >
                          {seatNum}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
                <span className="w-6 text-center font-mono text-xs font-semibold text-slate-400">
                  {rowLabel}
                </span>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
