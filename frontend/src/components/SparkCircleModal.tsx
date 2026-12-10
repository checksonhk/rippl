"use client";

import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPost } from "@/lib/api";
import type { Coordinates, CreatePostResponse, Post, Vibe } from "@/lib/types";
import { VIBE_FILTER_ORDER, VIBE_THEMES } from "@/lib/vibes";

interface SparkCircleModalProps {
  open: boolean;
  coords: Coordinates;
  onClose: () => void;
  onCreated: (post: Post) => void;
}

const MAX_BODY_LENGTH = 140;

export function SparkCircleModal({
  open,
  coords,
  onClose,
  onCreated,
}: SparkCircleModalProps) {
  const [body, setBody] = useState("");
  const [vibe, setVibe] = useState<Vibe>("coffee");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatePostResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const handleClose = () => {
    setBody("");
    setVibe("coffee");
    setError(null);
    setCreated(null);
    setSubmitting(false);
    onClose();
  };

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) {
      setError("Add a short note so neighbours know what you're up to.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await createPost({
        body: trimmed,
        vibe,
        lat: coords.lat,
        lng: coords.lng,
      });
      onCreated(response.post);
      setCreated(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Couldn't spark your circle right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="spark-circle-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/20 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={handleClose}
    >
      <div
        className="animate-sheet-up relative w-full max-w-md rounded-[32px] border border-white/85 bg-white/90 p-6 shadow-[0_24px_70px_-20px_rgba(28,25,23,0.28)] backdrop-blur-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close modal"
          className="absolute right-5 top-5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-stone-100/90 text-stone-500 transition hover:bg-stone-200/80 hover:text-stone-800"
        >
          <X className="h-4 w-4" />
        </button>

        {created ? (
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2
              id="spark-circle-title"
              className="text-xl font-semibold text-stone-900"
            >
              Your circle is live!
            </h2>
            <p className="mt-1.5 text-sm text-stone-600">
              Floating within 200m for the next 2 hours as{" "}
              <span className="font-mono font-semibold text-stone-900">
                #{created.post.short_code}
              </span>
              .
            </p>

            <div className="mt-4 rounded-2xl border border-stone-200/80 bg-cream px-4 py-3 text-left text-sm text-stone-800">
              <span className="mr-1.5" aria-hidden="true">
                {VIBE_THEMES[created.post.vibe].emoji}
              </span>
              {created.post.body}
            </div>

            <a
              href={created.whatsapp_join_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-whatsapp px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_25px_-8px_rgba(37,211,102,0.55)] transition hover:bg-whatsapp-dark active:scale-[0.99]"
            >
              <MessageCircle className="h-4 w-4 fill-current" />
              Open in WhatsApp as Host
            </a>

            <button
              type="button"
              onClick={handleClose}
              className="mt-2.5 w-full rounded-full py-2.5 text-xs font-semibold text-stone-500 transition hover:text-stone-800"
            >
              Back to bubbles
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="flex items-center gap-2 pr-8">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h2
                  id="spark-circle-title"
                  className="text-lg font-semibold text-stone-900"
                >
                  Spark a Circle
                </h2>
                <p className="text-xs text-stone-500">
                  Live for 2 hours · Visible within 200m
                </p>
              </div>
            </div>

            {/* Vibe picker */}
            <div className="mt-5">
              <label className="block text-xs font-semibold text-stone-700">
                Pick a vibe
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {VIBE_FILTER_ORDER.map((vibeId) => {
                  const theme = VIBE_THEMES[vibeId];
                  const selected = vibe === vibeId;
                  return (
                    <button
                      key={vibeId}
                      type="button"
                      onClick={() => setVibe(vibeId)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                        selected
                          ? `${theme.pillBg} ${theme.pillText} ${theme.pillBorder} ring-2 ring-stone-900/10`
                          : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                      }`}
                    >
                      <span aria-hidden="true">{theme.emoji}</span>
                      <span>{theme.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message input */}
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="spark-body"
                  className="block text-xs font-semibold text-stone-700"
                >
                  What&apos;s happening?
                </label>
                <span className="text-[11px] text-stone-400">
                  {body.length}/{MAX_BODY_LENGTH}
                </span>
              </div>
              <textarea
                id="spark-body"
                rows={3}
                maxLength={MAX_BODY_LENGTH}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="e.g. Coffee run to Stackt in 10m — anyone want a flat white?"
                className="mt-1.5 w-full resize-none rounded-2xl border border-stone-200/90 bg-cream/90 px-4 py-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:bg-white focus:outline-none"
                autoFocus
              />
            </div>

            {error && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !body.trim()}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-stone-900 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sparking circle…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Float this circle
                </>
              )}
            </button>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Posted anonymously · Auto-expires in 2 hours</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
