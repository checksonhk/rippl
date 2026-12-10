"use client";

import type { Vibe } from "@/lib/types";
import { VIBE_FILTER_ORDER, VIBE_THEMES } from "@/lib/vibes";

export type VibeFilter = "all" | Vibe;

interface VibeFilterBarProps {
  selected: VibeFilter;
  onSelect: (vibe: VibeFilter) => void;
  variant: "desktop" | "mobile";
}

export function VibeFilterBar({
  selected,
  onSelect,
  variant,
}: VibeFilterBarProps) {
  const isDesktop = variant === "desktop";

  const renderButton = (vibeKey: VibeFilter) => {
    const active = selected === vibeKey;
    const baseCls = isDesktop
      ? active
        ? "lg-dark font-semibold text-white"
        : "font-medium text-stone-700 hover:bg-white/45"
      : active
      ? "lg-dark font-semibold text-white"
      : "lg-surface lg-sheen font-medium text-stone-700";

    if (vibeKey === "all") {
      return (
        <button
          key="all"
          type="button"
          onClick={() => onSelect("all")}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs transition active:scale-95 ${baseCls}`}
        >
          <span className="relative z-10">All</span>
        </button>
      );
    }

    const theme = VIBE_THEMES[vibeKey];
    return (
      <button
        key={vibeKey}
        type="button"
        onClick={() => onSelect(vibeKey)}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition active:scale-95 ${baseCls}`}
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
  };

  if (isDesktop) {
    return (
      <nav
        aria-label="Filter circles by vibe"
        className="pointer-events-auto hidden lg:block"
      >
        <div className="lg-surface lg-sheen flex items-center gap-1 rounded-full p-1">
          {renderButton("all")}
          {VIBE_FILTER_ORDER.map((vibeId) => renderButton(vibeId))}
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Filter circles by vibe"
      className="pointer-events-auto mt-2.5 lg:hidden"
    >
      <div className="no-scrollbar filter-fade-mask flex items-center gap-1.5 overflow-x-auto pr-8">
        {renderButton("all")}
        {VIBE_FILTER_ORDER.map((vibeId) => renderButton(vibeId))}
      </div>
    </nav>
  );
}
