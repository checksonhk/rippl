"use client";

import { MapPin, QrCode } from "lucide-react";
import { VibeFilterBar, type VibeFilter } from "./VibeFilterBar";

interface TopBarProps {
  liveCount: number;
  selectedVibe: VibeFilter;
  isDevLocation: boolean;
  isMock: boolean;
  onSelectVibe: (vibe: VibeFilter) => void;
  onOpenLobbyQr: () => void;
  onToggleKingWest: () => void;
}

export function TopBar({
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
        {/* Left Liquid Glass Capsule: Brand + Live 200m GPS Status */}
        <div className="lg-surface lg-sheen lg-interactive pointer-events-auto inline-flex min-w-0 items-center gap-2.5 rounded-full px-4 py-2 text-[13px] font-medium text-stone-900">
          <span className="relative z-10 hidden font-bold tracking-tight text-stone-900 sm:inline">
            Rippl
          </span>
          <span
            aria-hidden="true"
            className="relative z-10 hidden h-3.5 w-px bg-stone-400/35 sm:inline-block"
          />
          <span className="relative z-10 flex h-2 w-2 shrink-0">
            {liveCount > 0 && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            )}
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                liveCount > 0 ? "bg-emerald-500" : "bg-stone-400"
              }`}
            />
          </span>
          <span className="relative z-10 truncate whitespace-nowrap">
            {statusCopy}
          </span>
          {(isDevLocation || isMock) && (
            <span className="relative z-10 hidden rounded-full bg-white/55 px-2 py-0.5 text-[10px] font-medium text-stone-500 xl:inline-block">
              {isMock ? "Demo" : "Dev GPS"}
            </span>
          )}
        </div>

        {/* Center Liquid Glass Capsule (Desktop >= lg): Unified Filter Bar */}
        <VibeFilterBar
          selected={selectedVibe}
          onSelect={onSelectVibe}
          variant="desktop"
        />

        {/* Right Liquid Glass Capsules: King West Dev Pin + Lobby QR Button */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleKingWest}
            aria-pressed={isDevLocation}
            aria-label={
              isDevLocation
                ? "Pinned to King West Toronto — switch back to real GPS"
                : "Pin location to King West Toronto (Dev GPS)"
            }
            title={
              isDevLocation
                ? "Pinned to King West (click for real GPS)"
                : "Pin to King West Toronto"
            }
            className={`lg-interactive inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-medium sm:px-3.5 ${
              isDevLocation
                ? "lg-dark text-white"
                : "lg-surface lg-sheen text-stone-800"
            }`}
          >
            <MapPin className="relative z-10 h-4 w-4" />
            <span className="relative z-10 hidden sm:inline">King West</span>
          </button>

          <button
            type="button"
            onClick={onOpenLobbyQr}
            aria-label="Open Lobby QR Poster"
            title="Lobby QR Poster"
            className="lg-surface lg-sheen lg-interactive inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-[13px] font-medium text-stone-800 sm:px-4"
          >
            <QrCode className="relative z-10 h-4 w-4" />
            <span className="relative z-10 hidden sm:inline">Lobby QR</span>
          </button>
        </div>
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
