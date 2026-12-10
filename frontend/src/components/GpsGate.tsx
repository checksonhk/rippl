"use client";

import { Compass, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import type { GeolocationStatus } from "@/hooks/useGeolocation";

interface GpsGateProps {
  status: GeolocationStatus;
  errorMessage: string | null;
  canUseDevLocation: boolean;
  healthStatus: "checking" | "ok" | "mock" | "error";
  onRetry: () => void;
  onUseTorontoDev: () => void;
}

export function GpsGate({
  status,
  errorMessage,
  canUseDevLocation,
  healthStatus,
  onRetry,
  onUseTorontoDev,
}: GpsGateProps) {
  const isLoading = status === "loading";

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-cream px-5 py-10 text-stone-900">
      {/* Soft ambient background bubbles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="animate-drift-a absolute -left-16 top-16 h-56 w-56 rounded-full bg-amber-100/55 blur-2xl" />
        <div className="animate-drift-b absolute -right-12 top-1/3 h-64 w-64 rounded-full bg-emerald-100/50 blur-2xl" />
        <div className="animate-drift-c absolute bottom-12 left-1/4 h-52 w-52 rounded-full bg-sky-100/50 blur-2xl" />
      </div>

      <section className="relative z-10 w-full max-w-sm rounded-[32px] border border-white/80 bg-white/75 p-7 text-center shadow-[0_20px_60px_-20px_rgba(28,25,23,0.12)] backdrop-blur-xl">
        {/* Brand mark */}
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-amber-50 shadow-inner">
          <div className="relative flex items-center justify-center">
            {isLoading && (
              <span className="absolute h-10 w-10 animate-ping rounded-full bg-emerald-300/40" />
            )}
            <Compass
              className={`h-7 w-7 text-stone-800 ${
                isLoading ? "animate-spin" : ""
              }`}
              style={isLoading ? { animationDuration: "3.2s" } : undefined}
            />
          </div>
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-stone-400">
          Rippl · Hyper-Local
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-stone-900">
          {isLoading
            ? "Finding your building…"
            : "Anchor to your 200m circle"}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed text-stone-600">
          {isLoading
            ? "Checking your GPS to surface spontaneous circles within 1–2 blocks of you."
            : errorMessage ??
              "Rippl only shows live neighbour circles within 200m. Allow browser location to step onto your building's board."}
        </p>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {!isLoading && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800 active:scale-[0.99]"
            >
              <RefreshCw className="h-4 w-4" />
              Enable GPS &amp; Retry
            </button>
          )}

          {canUseDevLocation && (
            <button
              type="button"
              onClick={onUseTorontoDev}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-stone-200/90 bg-white/90 px-4 py-2.5 text-xs font-medium text-stone-700 shadow-sm transition hover:border-stone-300 hover:bg-stone-50 active:scale-[0.99]"
            >
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              Dev: Use King West, Toronto (43.6440, -79.4020)
            </button>
          )}
        </div>

        {/* Privacy & status footer */}
        <div className="mt-6 flex flex-col items-center gap-2 border-t border-stone-200/60 pt-4">
          <div className="inline-flex items-center gap-1.5 text-xs text-stone-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>No app · No sign-up · 100% anonymous</span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] text-stone-400">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                healthStatus === "ok"
                  ? "bg-emerald-500"
                  : healthStatus === "mock"
                  ? "bg-amber-400"
                  : healthStatus === "error"
                  ? "bg-rose-400"
                  : "bg-stone-300"
              }`}
            />
            <span>
              {healthStatus === "ok"
                ? "Connected to Rippl API"
                : healthStatus === "mock"
                ? "Standalone Toronto preview"
                : healthStatus === "error"
                ? "API unreachable"
                : "Checking Rippl API…"}
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
