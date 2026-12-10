"use client";

import type { Post, Vibe } from "@/lib/types";
import { VIBE_FILTER_ORDER, VIBE_THEMES } from "@/lib/vibes";

export type VibeFilter = "all" | Vibe;

interface VibeFilterBarProps {
  selected: VibeFilter;
  livePosts: Post[];
  onSelect: (vibe: VibeFilter) => void;
}

export function VibeFilterBar({
  selected,
  livePosts,
  onSelect,
}: VibeFilterBarProps) {
  const countFor = (vibe: VibeFilter) =>
    vibe === "all"
      ? livePosts.length
      : livePosts.filter((p) => p.vibe === vibe).length;

  return (
    <nav
      aria-label="Filter circles by vibe"
      className="relative z-20 mx-auto w-full max-w-3xl px-4 py-1.5 sm:px-6"
    >
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
        <button
          type="button"
          onClick={() => onSelect("all")}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
            selected === "all"
              ? "border-stone-900 bg-stone-900 text-white shadow-sm"
              : "border-white/80 bg-white/75 text-stone-700 shadow-sm backdrop-blur-md hover:bg-white"
          }`}
        >
          <span>All</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
              selected === "all"
                ? "bg-white/20 text-white"
                : "bg-stone-100 text-stone-500"
            }`}
          >
            {countFor("all")}
          </span>
        </button>

        {VIBE_FILTER_ORDER.map((vibeId) => {
          const theme = VIBE_THEMES[vibeId];
          const active = selected === vibeId;
          const count = countFor(vibeId);

          return (
            <button
              key={vibeId}
              type="button"
              onClick={() => onSelect(vibeId)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                active
                  ? `${theme.pillBg} ${theme.pillText} ${theme.pillBorder} shadow-sm`
                  : "border-white/80 bg-white/75 text-stone-700 shadow-sm backdrop-blur-md hover:bg-white"
              }`}
            >
              <span aria-hidden="true">{theme.emoji}</span>
              <span>{theme.label}</span>
              {count > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    active
                      ? "bg-white/60 text-stone-800"
                      : "bg-stone-100 text-stone-500"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
