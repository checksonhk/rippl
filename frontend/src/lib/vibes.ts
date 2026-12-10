import type { Vibe } from "./types";

export interface VibeTheme {
  id: Vibe;
  label: string;
  emoji: string;
  /** Frosted-glass live bubble background gradient */
  bubbleBg: string;
  /** Subtle border around live bubble */
  bubbleBorder: string;
  /** Ambient pulse ring color */
  pulseRing: string;
  /** Accent text color for countdown / metadata */
  accentText: string;
  /** Pill background & text when active or in modal */
  pillBg: string;
  pillText: string;
  pillBorder: string;
  /** Ghost (past 24h) bubble background */
  ghostBg: string;
}

export const VIBE_THEMES: Record<Vibe, VibeTheme> = {
  coffee: {
    id: "coffee",
    label: "Coffee",
    emoji: "☕",
    bubbleBg:
      "bg-gradient-to-br from-amber-100/85 via-amber-50/75 to-orange-100/70",
    bubbleBorder: "border-amber-200/90",
    pulseRing: "ring-amber-300/60",
    accentText: "text-amber-900",
    pillBg: "bg-amber-100/85",
    pillText: "text-amber-900",
    pillBorder: "border-amber-200",
    ghostBg: "bg-amber-50/60",
  },
  dogs: {
    id: "dogs",
    label: "Dogs",
    emoji: "🐶",
    bubbleBg:
      "bg-gradient-to-br from-emerald-100/80 via-green-50/75 to-teal-100/65",
    bubbleBorder: "border-emerald-200/90",
    pulseRing: "ring-emerald-300/60",
    accentText: "text-emerald-900",
    pillBg: "bg-emerald-100/85",
    pillText: "text-emerald-900",
    pillBorder: "border-emerald-200",
    ghostBg: "bg-emerald-50/60",
  },
  freebies: {
    id: "freebies",
    label: "Freebies",
    emoji: "📦",
    bubbleBg:
      "bg-gradient-to-br from-purple-100/80 via-violet-50/75 to-fuchsia-100/65",
    bubbleBorder: "border-purple-200/90",
    pulseRing: "ring-purple-300/60",
    accentText: "text-purple-900",
    pillBg: "bg-purple-100/85",
    pillText: "text-purple-900",
    pillBorder: "border-purple-200",
    ghostBg: "bg-purple-50/60",
  },
  errands: {
    id: "errands",
    label: "Errands",
    emoji: "🏃",
    bubbleBg:
      "bg-gradient-to-br from-rose-100/80 via-orange-50/75 to-red-100/65",
    bubbleBorder: "border-rose-200/90",
    pulseRing: "ring-rose-300/60",
    accentText: "text-rose-900",
    pillBg: "bg-rose-100/85",
    pillText: "text-rose-900",
    pillBorder: "border-rose-200",
    ghostBg: "bg-rose-50/60",
  },
  hangout: {
    id: "hangout",
    label: "Hangout",
    emoji: "🏀",
    bubbleBg:
      "bg-gradient-to-br from-sky-100/85 via-blue-50/75 to-cyan-100/70",
    bubbleBorder: "border-sky-200/90",
    pulseRing: "ring-sky-300/60",
    accentText: "text-sky-900",
    pillBg: "bg-sky-100/85",
    pillText: "text-sky-900",
    pillBorder: "border-sky-200",
    ghostBg: "bg-sky-50/60",
  },
};

export const VIBE_FILTER_ORDER: readonly Vibe[] = [
  "dogs",
  "coffee",
  "freebies",
  "errands",
  "hangout",
] as const;

export function getVibeTheme(vibe: Vibe): VibeTheme {
  return VIBE_THEMES[vibe] ?? VIBE_THEMES.hangout;
}

/**
 * Formats remaining time for a live bubble (e.g. "1h 42m", "24m", "<1m").
 */
export function formatTimeRemaining(expiresAt: string, nowMs: number): string {
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  if (diffMs <= 0) return "Ending now";
  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return `${minutes}m`;
}

/**
 * Formats elapsed time since a past bubble expired (e.g. "Ended 2h ago", "Ended 45m ago").
 */
export function formatEndedAgo(expiresAt: string, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - new Date(expiresAt).getTime());
  const totalMinutes = Math.max(1, Math.floor(diffMs / 60000));
  if (totalMinutes < 60) {
    return `Ended ${totalMinutes}m ago`;
  }
  const hours = Math.floor(totalMinutes / 60);
  return `Ended ${hours}h ago`;
}
