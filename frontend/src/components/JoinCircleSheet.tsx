"use client";

import { Clock, MessageCircle, ShieldCheck, User, X } from "lucide-react";
import { useEffect } from "react";
import { buildWhatsAppJoinUrl } from "@/lib/api";
import type { Post } from "@/lib/types";
import { formatTimeRemaining, getVibeTheme } from "@/lib/vibes";

interface JoinCircleSheetProps {
  post: Post | null;
  nowMs: number;
  onClose: () => void;
}

export function JoinCircleSheet({
  post,
  nowMs,
  onClose,
}: JoinCircleSheetProps) {
  useEffect(() => {
    if (!post) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [post, onClose]);

  if (!post) return null;

  const theme = getVibeTheme(post.vibe);
  const joinUrl = buildWhatsAppJoinUrl(post.short_code);
  const visibleSilhouettes = Math.min(Math.max(post.member_count, 1), 6);
  const overflowCount = Math.max(0, post.member_count - visibleSilhouettes);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-circle-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/20 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up relative w-full max-w-md rounded-[32px] border border-white/85 bg-white/85 p-6 shadow-[0_24px_70px_-20px_rgba(28,25,23,0.28)] backdrop-blur-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle (mobile visual cue) */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-stone-300/80 sm:hidden" />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close circle details"
          className="absolute right-5 top-5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-stone-100/90 text-stone-500 transition hover:bg-stone-200/80 hover:text-stone-800"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Top pills: Vibe + #CODE */}
        <div className="flex flex-wrap items-center gap-2 pr-8">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${theme.pillBg} ${theme.pillText} ${theme.pillBorder}`}
          >
            <span aria-hidden="true">{theme.emoji}</span>
            {theme.label}
          </span>
          <span className="inline-flex items-center rounded-full border border-stone-200/90 bg-stone-100/80 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-stone-700">
            #{post.short_code}
          </span>
        </div>

        {/* Full Message */}
        <h2
          id="join-circle-title"
          className="mt-4 text-xl font-semibold leading-snug tracking-tight text-stone-900"
        >
          {post.body}
        </h2>

        {/* Live expiry + Anonymous neighbour silhouettes */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/70 bg-cream/85 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex -space-x-2" aria-hidden="true">
              {Array.from({ length: visibleSilhouettes }).map((_, index) => (
                <span
                  key={index}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-sm ${
                    index === 0
                      ? "bg-stone-800 text-white"
                      : "bg-stone-200 text-stone-600"
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                </span>
              ))}
              {overflowCount > 0 && (
                <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-stone-100 text-[10px] font-semibold text-stone-600">
                  +{overflowCount}
                </span>
              )}
            </div>
            <div className="text-xs">
              <p className="font-semibold text-stone-800">
                {post.member_count}{" "}
                {post.member_count === 1 ? "neighbour" : "neighbours"} in circle
              </p>
              <p className="text-[11px] text-stone-500">
                Anonymous aliases only
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 shadow-sm">
            <Clock className="h-3.5 w-3.5 text-amber-600" />
            <span>{formatTimeRemaining(post.expires_at, nowMs)} left</span>
          </div>
        </div>

        {/* WhatsApp CTA */}
        <a
          href={joinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-whatsapp px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_25px_-8px_rgba(37,211,102,0.55)] transition hover:bg-whatsapp-dark active:scale-[0.99]"
        >
          <MessageCircle className="h-[18px] w-[18px] fill-current" />
          Join Circle on WhatsApp
        </a>

        {/* Privacy shield note */}
        <div className="mt-3.5 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-stone-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>100% anonymous bot relay · Your number is never shared</span>
        </div>
      </div>
    </div>
  );
}
