"use client";

import { Clock, Plus, Users } from "lucide-react";
import type { Post } from "@/lib/types";
import {
  formatEndedAgo,
  formatTimeRemaining,
  getVibeTheme,
} from "@/lib/vibes";
import type { VibeFilter } from "./VibeFilterBar";

interface BubbleCanvasProps {
  livePosts: Post[];
  pastPosts: Post[];
  selectedFilter: VibeFilter;
  nowMs: number;
  isLoadingPosts: boolean;
  isBlurred: boolean;
  onSelectLivePost: (post: Post) => void;
  onSparkClick: () => void;
}

const DRIFT_CLASSES = [
  "animate-drift-a",
  "animate-drift-b",
  "animate-drift-c",
] as const;

/**
 * Deterministic visual offset so bubbles look organically scattered on the canvas
 * without ever overlapping uncontrollably or clipping on 390x844 mobile screens.
 */
const LIVE_STAGGER_CLASSES = [
  "mt-0 sm:mt-2",
  "mt-5 sm:mt-10",
  "mt-1 sm:mt-4",
  "mt-4 sm:mt-8",
  "mt-2 sm:mt-0",
  "mt-6 sm:mt-6",
] as const;

const GHOST_POSITIONS = [
  "left-[4%] top-[6%]",
  "right-[4%] top-[14%]",
  "left-[8%] bottom-[22%]",
  "right-[6%] bottom-[16%]",
  "left-[36%] top-[44%]",
  "right-[28%] top-[58%]",
] as const;

export function BubbleCanvas({
  livePosts,
  pastPosts,
  selectedFilter,
  nowMs,
  isLoadingPosts,
  isBlurred,
  onSelectLivePost,
  onSparkClick,
}: BubbleCanvasProps) {
  return (
    <section
      aria-label="Nearby social circles"
      className={`relative mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 pb-28 pt-3 transition duration-300 sm:px-6 ${
        isBlurred ? "scale-[0.985] blur-[3px]" : ""
      }`}
    >
      {/* Ambient Past 24h Ghost Bubbles Layer (30-40% opacity, non-joinable) */}
      {pastPosts.length > 0 && (
        <div
          aria-label="Recent circles from the past 24 hours"
          className="pointer-events-none absolute inset-x-2 inset-y-4 overflow-hidden"
        >
          {pastPosts.slice(0, 6).map((post, idx) => {
            const theme = getVibeTheme(post.vibe);
            const driftClass = DRIFT_CLASSES[(idx + 1) % DRIFT_CLASSES.length];
            const posClass = GHOST_POSITIONS[idx % GHOST_POSITIONS.length];

            return (
              <div
                key={post.id}
                style={{ animationDelay: `${idx * -2.1}s` }}
                className={`absolute ${posClass} ${driftClass} flex h-32 w-32 flex-col items-center justify-center rounded-full border border-stone-300/60 ${theme.ghostBg} p-3.5 text-center opacity-35 shadow-sm backdrop-blur-sm sm:h-36 sm:w-36`}
              >
                <span className="text-base leading-none" aria-hidden="true">
                  {theme.emoji}
                </span>
                <p className="mt-1 line-clamp-2 text-[11px] font-medium leading-snug text-stone-700">
                  {post.body}
                </p>
                <span className="mt-1 text-[10px] font-medium text-stone-500">
                  {formatEndedAgo(post.expires_at, nowMs)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Foreground Live Bubbles Layer */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center">
        {isLoadingPosts && livePosts.length === 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-5 py-10">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="h-40 w-40 animate-pulse rounded-full border border-white/80 bg-white/60 backdrop-blur-md sm:h-44 sm:w-44"
              />
            ))}
          </div>
        ) : livePosts.length === 0 ? (
          /* Compact Quiet-State CTA */
          <div className="my-auto max-w-xs rounded-[28px] border border-white/85 bg-white/75 px-6 py-7 text-center shadow-[0_14px_40px_-16px_rgba(28,25,23,0.12)] backdrop-blur-xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-xl">
              ✨
            </div>
            <h2 className="text-base font-semibold text-stone-900">
              {selectedFilter === "all"
                ? "Quiet on your block right now"
                : `No live ${selectedFilter} circles nearby`}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              {pastPosts.length > 0
                ? "A few circles popped earlier today. Be the first to spark the next one within 200m."
                : "Start a 2-hour anonymous circle for coffee, a dog walk, or lending a hand."}
            </p>
            <button
              type="button"
              onClick={onSparkClick}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-stone-800 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              Spark the first circle
            </button>
          </div>
        ) : (
          <div className="flex w-full flex-wrap items-start justify-center gap-x-4 gap-y-5 py-4 sm:gap-x-7 sm:gap-y-7">
            {livePosts.map((post, idx) => {
              const theme = getVibeTheme(post.vibe);
              const driftClass = DRIFT_CLASSES[idx % DRIFT_CLASSES.length];
              const staggerClass =
                LIVE_STAGGER_CLASSES[idx % LIVE_STAGGER_CLASSES.length];
              const sizeClass =
                post.member_count >= 4
                  ? "h-[180px] w-[180px] sm:h-[208px] sm:w-[208px]"
                  : "h-[164px] w-[164px] sm:h-[190px] sm:w-[190px]";

              return (
                <div
                  key={post.id}
                  style={{ animationDelay: `${idx * -1.7}s` }}
                  className={`${driftClass} ${staggerClass}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectLivePost(post)}
                    aria-label={`Join ${theme.label} circle: ${post.body}. ${post.member_count} in circle.`}
                    className={`group relative flex ${sizeClass} flex-col items-center justify-between rounded-full border ${theme.bubbleBorder} ${theme.bubbleBg} p-4 text-center shadow-[0_14px_38px_-14px_rgba(28,25,23,0.16),inset_0_2px_10px_rgba(255,255,255,0.85)] backdrop-blur-md transition duration-200 hover:-translate-y-1 hover:shadow-[0_20px_44px_-14px_rgba(28,25,23,0.22)] focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 active:scale-[0.97] sm:p-5`}
                  >
                    {/* Subtle ambient pulse halo */}
                    <span
                      aria-hidden="true"
                      className={`animate-soft-pulse pointer-events-none absolute -inset-1 rounded-full ring-2 ${theme.pulseRing}`}
                    />

                    {/* Top: Vibe Emoji + Countdown */}
                    <div className="relative z-10 flex items-center gap-1.5">
                      <span className="text-lg leading-none sm:text-xl" aria-hidden="true">
                        {theme.emoji}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold ${theme.accentText} backdrop-blur-sm`}
                      >
                        <Clock className="h-2.5 w-2.5" />
                        {formatTimeRemaining(post.expires_at, nowMs)}
                      </span>
                    </div>

                    {/* Center: Message */}
                    <p className="relative z-10 my-1 line-clamp-3 px-1 text-[13px] font-semibold leading-snug text-stone-900 sm:text-sm">
                      {post.body}
                    </p>

                    {/* Bottom: Headcount */}
                    <div className="relative z-10 inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-stone-700 shadow-sm">
                      <Users className="h-3 w-3 text-stone-500" />
                      <span>{post.member_count} in circle</span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle past activity footnote when there are past bubbles */}
      {pastPosts.length > 0 && livePosts.length > 0 && (
        <div className="relative z-10 mt-auto pt-4 text-center">
          <p className="text-[11px] font-medium text-stone-400">
            {pastPosts.length} recent{" "}
            {pastPosts.length === 1 ? "circle" : "circles"} popped in the past
            24h
          </p>
        </div>
      )}
    </section>
  );
}
