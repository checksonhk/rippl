"use client";

import { MessageCircle, ShieldCheck, X } from "lucide-react";
import { useEffect } from "react";
import { buildWhatsAppJoinUrl, buildWhatsAppReportUrl } from "@/lib/api";
import type { Post } from "@/lib/types";
import {
  AURA_DOT_PALETTE,
  formatTimeRemaining,
  getVibeTheme,
} from "@/lib/vibes";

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
  const reportUrl = buildWhatsAppReportUrl(post.short_code);
  const visibleDots = Math.min(Math.max(post.member_count, 1), 5);
  const overflowCount = Math.max(0, post.member_count - visibleDots);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-circle-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-white/10 p-3.5 pb-6 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="lg-sheet lg-sheen animate-modal-morph w-full max-w-[430px] p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Row: Emoji-Free Vibe Pill + #CODE + Close */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
            style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: theme.timeColor }}
            />
            {theme.label}
          </span>

          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-medium tracking-wider text-stone-400">
              #{post.short_code}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close circle details"
              className="lg-surface lg-interactive inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-600"
            >
              <X className="relative z-10 h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Full Event Copy */}
        <h2
          id="join-circle-title"
          className="relative z-10 mt-4 text-xl font-bold leading-snug tracking-tight text-stone-900"
        >
          {post.body}
        </h2>

        {/* Live Status & Expiry */}
        <div className="relative z-10 mt-2.5 flex items-center gap-1.5 text-xs text-stone-500">
          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-400/20" />
          <span className="font-medium text-emerald-700">Live</span>
          <span>· Expires in {formatTimeRemaining(post.expires_at, nowMs)}</span>
        </div>

        {/* Soft Organic Aura Dots (Anonymous Neighbour Presence) */}
        <div className="relative z-10 mt-4 flex items-center gap-3">
          <div className="flex -space-x-2" aria-hidden="true">
            {Array.from({ length: visibleDots }).map((_, index) => (
              <span
                key={index}
                className="inline-block h-7 w-7 rounded-full border-[1.5px] border-white/95 shadow-sm"
                style={{
                  background:
                    AURA_DOT_PALETTE[index % AURA_DOT_PALETTE.length],
                }}
              />
            ))}
            {overflowCount > 0 && (
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-white/95 bg-white/80 text-[10px] font-semibold text-stone-600 shadow-sm">
                +{overflowCount}
              </span>
            )}
          </div>
          <span className="text-sm font-medium text-stone-700">
            {post.member_count}{" "}
            {post.member_count === 1 ? "neighbour" : "neighbours"} in circle
          </span>
        </div>

        {/* WhatsApp Join CTA */}
        <a
          href={joinUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="lg-interactive relative z-10 mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-whatsapp px-5 py-3.5 text-sm font-semibold text-white shadow-[0_12px_26px_-8px_rgba(37,211,102,0.55)] hover:bg-whatsapp-dark"
        >
          <MessageCircle className="h-4 w-4 fill-current" />
          Join Circle on WhatsApp
        </a>

        {/* Privacy Shield Note */}
        <div className="relative z-10 mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-stone-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>100% anonymous bot relay · Your number is never shared</span>
        </div>

        {/* Subtle Report Link */}
        <a
          href={reportUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 mt-3 block w-full text-center text-xs font-medium text-stone-400 transition hover:text-stone-700"
        >
          Report bubble
        </a>
      </div>
    </div>
  );
}
