"use client";

import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useGeolocation } from "@/hooks/useGeolocation";
import { fetchHealth, fetchNearbyPosts, isMockMode } from "@/lib/api";
import { detectTorontoNeighbourhood } from "@/lib/toronto";
import type { Post } from "@/lib/types";
import { BubbleCanvas } from "./BubbleCanvas";
import { GpsGate } from "./GpsGate";
import { JoinCircleSheet } from "./JoinCircleSheet";
import { LobbyQrModal } from "./LobbyQrModal";
import { SparkCircleModal } from "./SparkCircleModal";
import { TopBar } from "./TopBar";
import type { VibeFilter } from "./VibeFilterBar";

const POLL_INTERVAL_MS = 12_000;
const CLOCK_TICK_MS = 30_000;

export function RipplApp() {
  const {
    coords,
    status: gpsStatus,
    errorMessage: gpsError,
    isDevLocation,
    canUseDevLocation,
    requestLocation,
    useTorontoDevLocation,
  } = useGeolocation();

  const [healthStatus, setHealthStatus] = useState<
    "checking" | "ok" | "mock" | "error"
  >("checking");
  const [livePosts, setLivePosts] = useState<Post[]>([]);
  const [pastPosts, setPastPosts] = useState<Post[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [selectedVibe, setSelectedVibe] = useState<VibeFilter>("all");
  const [activePost, setActivePost] = useState<Post | null>(null);
  const [sparkOpen, setSparkOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const mockEnabled = isMockMode();

  // Dynamic pointer-tracking specular sheen across all Liquid Glass surfaces
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const nodes = document.querySelectorAll<HTMLElement>(
        ".lg-sheen, .lg-dark"
      );
      nodes.forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        el.style.setProperty(
          "--mx",
          `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`
        );
        el.style.setProperty(
          "--my",
          `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`
        );
      });
    };
    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, []);

  // Check GET /health on mount
  useEffect(() => {
    let cancelled = false;
    fetchHealth()
      .then((res) => {
        if (cancelled) return;
        setHealthStatus(res.db === "mock" ? "mock" : "ok");
      })
      .catch(() => {
        if (!cancelled) setHealthStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep countdown timers fresh every 30s
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, CLOCK_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const loadPosts = useCallback(
    async (lat: number, lng: number, initial = false) => {
      if (initial) setIsLoadingPosts(true);
      try {
        const data = await fetchNearbyPosts(lat, lng);
        setLivePosts(data.live);
        setPastPosts(data.past);
        setFetchError(null);
        setNowMs(Date.now());
      } catch (err) {
        setFetchError(
          err instanceof Error
            ? err.message
            : "Could not refresh nearby circles."
        );
      } finally {
        if (initial) setIsLoadingPosts(false);
      }
    },
    []
  );

  // Initial fetch + 12-second auto-poll once GPS coordinates are ready
  useEffect(() => {
    if (!coords) return;
    void loadPosts(coords.lat, coords.lng, true);

    const pollId = window.setInterval(() => {
      void loadPosts(coords.lat, coords.lng, false);
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(pollId);
  }, [coords, loadPosts]);

  // Keep activePost synchronized with latest member_count on poll
  useEffect(() => {
    if (!activePost) return;
    const updated = livePosts.find((p) => p.id === activePost.id);
    if (updated) {
      setActivePost(updated);
    }
  }, [livePosts, activePost]);

  const filteredLivePosts = useMemo(() => {
    if (selectedVibe === "all") return livePosts;
    return livePosts.filter((post) => post.vibe === selectedVibe);
  }, [livePosts, selectedVibe]);

  const filteredPastPosts = useMemo(() => {
    if (selectedVibe === "all") return pastPosts;
    return pastPosts.filter((post) => post.vibe === selectedVibe);
  }, [pastPosts, selectedVibe]);

  const handlePostCreated = useCallback((post: Post) => {
    setLivePosts((prev) => {
      const exists = prev.some((item) => item.id === post.id);
      if (exists) return prev;
      return [post, ...prev];
    });
    setSelectedVibe("all");
    setNowMs(Date.now());
  }, []);

  // Step 1: GPS Gate
  if (gpsStatus !== "ready" || !coords) {
    return (
      <GpsGate
        status={gpsStatus}
        errorMessage={gpsError}
        canUseDevLocation={canUseDevLocation}
        healthStatus={healthStatus}
        onRetry={requestLocation}
        onUseTorontoDev={useTorontoDevLocation}
      />
    );
  }

  const isOverlayOpen = Boolean(activePost) || sparkOpen || qrOpen;
  const neighbourhood = detectTorontoNeighbourhood(coords.lat, coords.lng);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-cream text-stone-900">
      {/* Full-Bleed Canvas + Floating Chrome Layer (blurs smoothly into bokeh when a sheet opens) */}
      <div
        className={`relative h-full w-full transition duration-300 ease-out ${
          isOverlayOpen ? "scale-[1.015] blur-[14px]" : ""
        }`}
      >
        {/* Full-Bleed Responsive WebGL Chromatic Liquid Glass Canvas */}
        <BubbleCanvas
          livePosts={filteredLivePosts}
          pastPosts={filteredPastPosts}
          selectedFilter={selectedVibe}
          nowMs={nowMs}
          isLoadingPosts={isLoadingPosts}
          onSelectLivePost={(post) => setActivePost(post)}
          onSparkClick={() => setSparkOpen(true)}
        />

        {/* Responsive Floating Liquid Glass Header + Filter Bar */}
        <TopBar
          neighbourhood={neighbourhood}
          liveCount={filteredLivePosts.length}
          selectedVibe={selectedVibe}
          isDevLocation={isDevLocation}
          isMock={mockEnabled}
          onSelectVibe={setSelectedVibe}
          onOpenLobbyQr={() => setQrOpen(true)}
          onToggleKingWest={
            isDevLocation ? requestLocation : useTorontoDevLocation
          }
        />

        {/* Non-blocking API error pill */}
        {fetchError && (
          <div className="pointer-events-none fixed inset-x-0 top-24 z-30 flex justify-center px-4 lg:top-20">
            <div className="rounded-full border border-rose-200/80 bg-rose-50/85 px-4 py-1.5 text-center text-xs font-medium text-rose-700 shadow-sm backdrop-blur-xl">
              {fetchError}
            </div>
          </div>
        )}

        {/* Bottom Floating Dark Liquid Glass "+ Spark a Circle" Capsule */}
        {filteredLivePosts.length > 0 && (
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4 sm:bottom-8 print:hidden">
            <button
              type="button"
              onClick={() => setSparkOpen(true)}
              className="lg-dark lg-interactive pointer-events-auto inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium text-white"
            >
              <Plus className="relative z-10 h-4 w-4 stroke-[2.2]" />
              <span className="relative z-10">Spark a Circle</span>
            </button>
          </div>
        )}
      </div>

      {/* Tap-to-Join Liquid Glass Squircle Sheet */}
      <JoinCircleSheet
        post={activePost}
        nowMs={nowMs}
        onClose={() => setActivePost(null)}
      />

      {/* "+ Spark a Circle" Liquid Glass Squircle Sheet */}
      <SparkCircleModal
        open={sparkOpen}
        coords={coords}
        onClose={() => setSparkOpen(false)}
        onCreated={handlePostCreated}
      />

      {/* "Lobby QR" Liquid Glass Printable Mini-Poster Sheet */}
      <LobbyQrModal
        open={qrOpen}
        neighbourhood={neighbourhood}
        onClose={() => setQrOpen(false)}
      />
    </main>
  );
}
