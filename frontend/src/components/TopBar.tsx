"use client";

import { QrCode } from "lucide-react";
import { VibeFilterBar, type VibeFilter } from "./VibeFilterBar";

interface TopBarProps {
  neighbourhood: string;
  liveCount: number;
  selectedVibe: VibeFilter;
  isDevLocation: boolean;
  isMock: boolean;
  onSelectVibe: (vibe: VibeFilter) => void;
  onOpenLobbyQr: () => void;
  onToggleKingWest?: () => void;
}

export function TopBar({
  neighbourhood,
  liveCount,
  selectedVibe,
  isDevLocation,
  isMock,
  onSelectVibe,
  onOpenLobbyQr,
  onToggleKingWest,
}: TopBarProps) {
  const statusCopy =
    liveCount === 0
      ? "Within 200m · Quiet"
      : `Within 200m · ${liveCount} live`;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-5 lg:px-8">
      <div className="flex items-center justify-between gap-3">
        {/* Left Liquid Glass Capsule: Brand · Neighbourhood + Live 200m GPS Status */}
        <div className="lg-surface lg-sheen lg-interactive pointer-events-auto inline-flex min-w-0 items-center gap-2.5 rounded-full px-4 py-2 text-stone-900 sm:py-2">
          <div className="relative z-10 flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2.5">
            <span className="truncate text-[13px] font-bold leading-tight tracking-tight text-stone-900">
              Rippl · {neighbourhood}
            </span>
            <span
              aria-hidden="true"
              className="hidden h-3.5 w-px bg-stone-400/35 sm:inline-block"
            />
            <span className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium leading-tight text-stone-600 sm:mt-0 sm:text-[13px] sm:text-stone-800">
              <span className="relative flex h-2 w-2 shrink-0">
                {liveCount > 0 && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    liveCount > 0 ? "bg-emerald-500" : "bg-stone-400"
                  }`}
                />
              </span>
              <span className="truncate whitespace-nowrap">{statusCopy}</span>
            </span>
          </div>

          {(isDevLocation || isMock) && onToggleKingWest ? (
            <button
              type="button"
              onClick={onToggleKingWest}
              title={
                isDevLocation
                  ? "Switch back to live browser GPS"
                  : "Jump to King West, Toronto"
              }
              className="relative z-10 hidden rounded-full bg-white/55 px-2 py-0.5 text-[10px] font-medium text-stone-600 transition hover:bg-white/80 xl:inline-block"
            >
              {isMock ? "Demo" : "Dev GPS"}
            </button>
          ) : (
            (isDevLocation || isMock) && (
              <span className="relative z-10 hidden rounded-full bg-white/55 px-2 py-0.5 text-[10px] font-medium text-stone-500 xl:inline-block">
                {isMock ? "Demo" : "Dev GPS"}
              </span>
            )
          )}
        </div>

        {/* Center Liquid Glass Capsule (Desktop >= lg): Unified Filter Bar */}
        <VibeFilterBar
          selected={selectedVibe}
          onSelect={onSelectVibe}
          variant="desktop"
        />

        {/* Right Liquid Glass Capsule: Lobby QR Button */}
        <button
          type="button"
          onClick={onOpenLobbyQr}
          aria-label="Open Lobby QR Poster"
          title="Lobby QR Poster"
          className="lg-surface lg-sheen lg-interactive pointer-events-auto inline-flex h-10 w-10 shrink-0 items-center justify-center gap-2 rounded-full text-[13px] font-medium text-stone-800 sm:h-auto sm:w-auto sm:px-4 sm:py-2"
        >
          <QrCode className="relative z-10 h-4 w-4" />
          <span className="relative z-10 hidden sm:inline">Lobby QR</span>
        </button>
      </div>

      {/* Mobile / Tablet Filter Row (< lg) */}
      <VibeFilterBar
        selected={selectedVibe}
        onSelect={onSelectVibe}
        variant="mobile"
      />
    </header>
  );
}
