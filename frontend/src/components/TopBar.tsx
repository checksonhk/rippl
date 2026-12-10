"use client";

import { QrCode } from "lucide-react";

interface TopBarProps {
  liveCount: number;
  isDevLocation: boolean;
  isMock: boolean;
  onOpenLobbyQr: () => void;
}

export function TopBar({
  liveCount,
  isDevLocation,
  isMock,
  onOpenLobbyQr,
}: TopBarProps) {
  const circleLabel = liveCount === 1 ? "1 live circle" : `${liveCount} live circles`;

  return (
    <header className="sticky top-0 z-30 w-full px-4 pb-2 pt-3.5 sm:px-6">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-full border border-white/80 bg-white/75 px-4 py-2.5 shadow-[0_8px_30px_rgb(28,25,23,0.06)] backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Rippl bubble dot mark */}
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>

          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="truncate text-sm font-semibold tracking-tight text-stone-900">
              Within 200m · {circleLabel}
            </span>
            {(isDevLocation || isMock) && (
              <span className="hidden rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500 sm:inline-block">
                {isMock ? "King West Demo" : "King West Dev GPS"}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenLobbyQr}
          aria-label="Open Lobby QR Poster"
          title="Lobby QR Poster"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-stone-200/80 bg-white/90 text-stone-700 shadow-sm transition hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 active:scale-95"
        >
          <QrCode className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
