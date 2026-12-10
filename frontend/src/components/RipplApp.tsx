"use client";

import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useGeolocation } from "@/hooks/useGeolocation";
import { fetchHealth, fetchNearbyPosts, isMockMode } from "@/lib/api";
import type { Post } from "@/lib/types";
import { BubbleCanvas } from "./BubbleCanvas";
import { GpsGate } from "./GpsGate";
import { JoinCircleSheet } from "./JoinCircleSheet";
import { LobbyQrModal } from "./LobbyQrModal";
import { SparkCircleModal } from "./SparkCircleModal";
import { TopBar } from "./TopBar";
import { VibeFilterBar, type VibeFilter } from "./VibeFilterBar";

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

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-hidden bg-cream text-stone-900">
      {/* Subtle warm ambient glow behind the canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      >
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-amber-100/40 blur-3xl" />
        <div className="absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-emerald-100/35 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-sky-100/35 blur-3xl" />
      </div>

      {/* Top Bar */}
      <TopBar
        liveCount={livePosts.length}
        isDevLocation={isDevLocation}
        isMock={mockEnabled}
        onOpenLobbyQr={() => setQrOpen(true)}
      />

      {/* Horizontal Vibe Filter Pills */}
      <VibeFilterBar
        selected={selectedVibe}
        livePosts={livePosts}
        onSelect={setSelectedVibe}
      />

      {/* Non-blocking API error banner */}
      {fetchError && (
        <div className="relative z-20 mx-auto mt-1 w-full max-w-md px-4">
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/90 px-3.5 py-2 text-center text-xs font-medium text-rose-700 backdrop-blur-md">
            {fetchError}
          </div>
        </div>
      )}

      {/* Floating Social Circle Bubbles Canvas */}
      <BubbleCanvas
        livePosts={filteredLivePosts}
        pastPosts={filteredPastPosts}
        selectedFilter={selectedVibe}
        nowMs={nowMs}
        isLoadingPosts={isLoadingPosts}
        isBlurred={isOverlayOpen}
        onSelectLivePost={(post) => setActivePost(post)}
        onSparkClick={() => setSparkOpen(true)}
      />

      {/* Floating "+ Spark a Circle" Pill CTA */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 print:hidden">
        <button
          type="button"
          onClick={() => setSparkOpen(true)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_14px_34px_-10px_rgba(28,25,23,0.45)] transition hover:bg-stone-800 hover:shadow-[0_18px_38px_-10px_rgba(28,25,23,0.55)] active:scale-95"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Spark a Circle
        </button>
      </div>

      {/* Tap-to-Join Frosted-Glass Bottom Sheet */}
      <JoinCircleSheet
        post={activePost}
        nowMs={nowMs}
        onClose={() => setActivePost(null)}
      />

      {/* "+ Spark a Circle" Modal */}
      <SparkCircleModal
        open={sparkOpen}
        coords={coords}
        onClose={() => setSparkOpen(false)}
        onCreated={handlePostCreated}
      />

      {/* "Lobby QR" Printable Mini-Poster Modal */}
      <LobbyQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </main>
  );
}
