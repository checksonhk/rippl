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
    <main
      className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-10 text-stone-900"
      style={{
        background:
          "radial-gradient(ellipse 70% 55% at 18% 18%, rgba(254,215,170,0.45), transparent 62%), radial-gradient(ellipse 65% 50% at 84% 26%, rgba(167,243,208,0.38), transparent 60%), radial-gradient(ellipse 65% 55% at 74% 76%, rgba(186,230,253,0.42), transparent 62%), radial-gradient(ellipse 55% 48% at 22% 80%, rgba(233,213,255,0.34), transparent 60%), #FAF9F6",
      }}
    >
      <section className="lg-sheet lg-sheen relative z-10 w-full max-w-sm p-7 text-center sm:p-8">
        {/* Liquid Glass Brand Mark */}
        <div className="relative z-10 mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-white/95 bg-white/70 shadow-[0_12px_28px_-8px_rgba(28,25,23,0.12),inset_1px_1.5px_2px_rgba(255,255,255,1)]">
          <div className="relative flex items-center justify-center">
            {isLoading && (
              <span className="absolute h-10 w-10 animate-ping rounded-full bg-emerald-300/45" />
            )}
            <Compass
              className={`h-7 w-7 text-stone-800 ${
                isLoading ? "animate-spin" : ""
              }`}
              style={isLoading ? { animationDuration: "3.2s" } : undefined}
            />
          </div>
        </div>

        <p className="relative z-10 text-[11px] font-bold uppercase tracking-[0.2em] text-stone-400">
          Rippl · Hyper-Local
        </p>
        <h1 className="relative z-10 mt-1.5 text-2xl font-bold tracking-tight text-stone-900">
          {isLoading
            ? "Finding your building…"
            : "Anchor to your 200m circle"}
        </h1>

        <p className="relative z-10 mt-2.5 text-sm leading-relaxed text-stone-600">
          {isLoading
            ? "Checking your GPS to surface spontaneous circles within 1–2 blocks of you."
            : errorMessage ??
              "Rippl only shows live neighbour circles within 200m. Allow browser location to step onto your building's board."}
        </p>

        {/* Actions */}
        <div className="relative z-10 mt-6 flex flex-col gap-2.5">
          {!isLoading && (
            <button
              type="button"
              onClick={onRetry}
              className="lg-dark lg-interactive inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white"
            >
              <RefreshCw className="relative z-10 h-4 w-4" />
              <span className="relative z-10">Enable GPS &amp; Retry</span>
            </button>
          )}

          {canUseDevLocation && (
            <button
              type="button"
              onClick={onUseTorontoDev}
              className="lg-surface lg-interactive inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium text-stone-700"
            >
              <MapPin className="relative z-10 h-3.5 w-3.5 text-amber-600" />
              <span className="relative z-10">
                Dev: Use King West, Toronto (43.6440, -79.4020)
              </span>
            </button>
          )}
        </div>

        {/* Privacy & status footer */}
        <div className="relative z-10 mt-6 flex flex-col items-center gap-2 border-t border-stone-200/50 pt-4">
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
