"use client";

import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPost } from "@/lib/api";
import { TORONTO_SPARK_PROMPTS } from "@/lib/toronto";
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-white/10 p-3.5 pb-6 sm:items-center sm:p-6"
      onClick={handleClose}
    >
      <div
        className="lg-sheet lg-sheen animate-modal-morph w-full max-w-[440px] p-6 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close modal"
          className="lg-surface lg-interactive absolute right-5 top-5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-600"
        >
          <X className="relative z-10 h-4 w-4" />
        </button>

        {created ? (
          <div className="relative z-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50/90 text-emerald-600 shadow-inner">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2
              id="spark-circle-title"
              className="text-xl font-bold tracking-tight text-stone-900"
            >
              Your circle is live
            </h2>
            <p className="mt-1.5 text-sm text-stone-600">
              Floating within 200m for the next 2 hours as{" "}
              <span className="font-mono font-semibold text-stone-900">
                #{created.post.short_code}
              </span>
              .
            </p>

            <div className="mt-4 rounded-2xl border border-white/85 bg-white/60 px-4 py-3 text-left text-sm text-stone-800 shadow-inner">
              <span
                aria-hidden="true"
                className="mr-2 inline-block h-2 w-2 rounded-full align-middle"
                style={{
                  backgroundColor: VIBE_THEMES[created.post.vibe].dotColor,
                }}
              />
              {created.post.body}
            </div>

            <a
              href={created.whatsapp_join_url}
              target="_blank"
              rel="noopener noreferrer"
              className="lg-interactive mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-whatsapp px-5 py-3.5 text-sm font-semibold text-white shadow-[0_12px_26px_-8px_rgba(37,211,102,0.55)] hover:bg-whatsapp-dark"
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
          <form onSubmit={handleSubmit} className="relative z-10">
            <div className="pr-10">
              <h2
                id="spark-circle-title"
                className="text-lg font-bold tracking-tight text-stone-900"
              >
                Spark a Circle
              </h2>
              <p className="text-xs text-stone-500">
                Live for 2 hours · Visible within 200m
              </p>
            </div>

            {/* Emoji-Free Vibe Picker */}
            <div className="mt-5">
              <label className="block text-xs font-semibold text-stone-600">
                Vibe
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {VIBE_FILTER_ORDER.map((vibeId) => {
                  const theme = VIBE_THEMES[vibeId];
                  const selected = vibe === vibeId;
                  return (
                    <button
                      key={vibeId}
                      type="button"
                      onClick={() => setVibe(vibeId)}
                      className={`lg-interactive inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium ${
                        selected
                          ? "lg-dark text-white"
                          : "lg-surface text-stone-700"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="relative z-10 h-2 w-2 rounded-full"
                        style={{
                          backgroundColor: theme.dotColor,
                          boxShadow: `0 0 6px ${theme.dotColor}`,
                        }}
                      />
                      <span className="relative z-10">{theme.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message Input */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="spark-body"
                  className="font-semibold text-stone-600"
                >
                  What&apos;s happening?
                </label>
                <span className="font-mono text-stone-400">
                  {body.length}/{MAX_BODY_LENGTH}
                </span>
              </div>
              <textarea
                id="spark-body"
                rows={3}
                maxLength={MAX_BODY_LENGTH}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={TORONTO_SPARK_PROMPTS[vibe]}
                className="mt-1.5 w-full resize-none rounded-2xl border border-white/85 bg-white/55 px-4 py-3 text-sm text-stone-900 placeholder:text-stone-400 shadow-inner backdrop-blur-md focus:border-stone-400/60 focus:bg-white/80 focus:outline-none"
                autoFocus
              />
            </div>

            {error && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl bg-rose-50/90 px-3 py-2 text-xs font-medium text-rose-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !body.trim()}
              className="lg-dark lg-interactive mt-5 flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="relative z-10 h-4 w-4 animate-spin" />
                  <span className="relative z-10">Sparking circle…</span>
                </>
              ) : (
                <span className="relative z-10">Float this circle</span>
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
