import type { Vibe } from "./types";

export interface VibeTheme {
  id: Vibe;
  label: string;
  /** Luminous vibe indicator dot color (replaces cartoon emojis) */
  dotColor: string;
  /** Normalized RGB tuple [0..1] for WebGL Chromatic Liquid Glass shader */
  glColor: readonly [number, number, number];
  /** High-contrast ink color for Live Time-Anchor eyebrow */
  timeColor: string;
  /** Soft translucent pill tint for modals */
  pillBg: string;
  pillText: string;
  /** Kinetic Mood physics parameters */
  speedMult: number;
  restitution: number;
  /** Fallback CSS glass background when WebGL is unavailable */
  fallbackGlassBg: string;
}

export const VIBE_THEMES: Record<Vibe, VibeTheme> = {
  coffee: {
    id: "coffee",
    label: "Coffee",
    dotColor: "#FBBF24",
    glColor: [0.99, 0.62, 0.28],
    timeColor: "#9A3412",
    pillBg: "rgba(254, 215, 170, 0.55)",
    pillText: "#9A3412",
    speedMult: 0.56,
    restitution: 0.85,
    fallbackGlassBg:
      "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.85), rgba(254,215,170,0.42) 60%, rgba(251,146,60,0.22) 100%)",
  },
  dogs: {
    id: "dogs",
    label: "Dogs",
    dotColor: "#34D399",
    glColor: [0.22, 0.82, 0.58],
    timeColor: "#065F46",
    pillBg: "rgba(187, 247, 208, 0.55)",
    pillText: "#065F46",
    speedMult: 0.9,
    restitution: 0.92,
    fallbackGlassBg:
      "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.85), rgba(187,247,208,0.42) 60%, rgba(52,211,153,0.22) 100%)",
  },
  hangout: {
    id: "hangout",
    label: "Hangout",
    dotColor: "#38BDF8",
    glColor: [0.24, 0.72, 0.98],
    timeColor: "#075985",
    pillBg: "rgba(186, 230, 253, 0.58)",
    pillText: "#075985",
    speedMult: 1.08,
    restitution: 0.95,
    fallbackGlassBg:
      "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.85), rgba(186,230,253,0.44) 60%, rgba(56,189,248,0.22) 100%)",
  },
  freebies: {
    id: "freebies",
    label: "Freebies",
    dotColor: "#C084FC",
    glColor: [0.74, 0.5, 0.98],
    timeColor: "#6B21A8",
    pillBg: "rgba(233, 213, 255, 0.58)",
    pillText: "#6B21A8",
    speedMult: 0.48,
    restitution: 0.86,
    fallbackGlassBg:
      "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.85), rgba(233,213,255,0.42) 60%, rgba(192,132,252,0.22) 100%)",
  },
  errands: {
    id: "errands",
    label: "Errands",
    dotColor: "#FB7185",
    glColor: [0.98, 0.45, 0.52],
    timeColor: "#9F1239",
    pillBg: "rgba(254, 205, 211, 0.58)",
    pillText: "#9F1239",
    speedMult: 1.02,
    restitution: 0.9,
    fallbackGlassBg:
      "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.85), rgba(254,205,211,0.42) 60%, rgba(251,113,133,0.22) 100%)",
  },
};

export const VIBE_FILTER_ORDER: readonly Vibe[] = [
  "coffee",
  "dogs",
  "hangout",
  "freebies",
  "errands",
] as const;

/** Soft Organic Aura Dot gradients for anonymous neighbour presence */
export const AURA_DOT_PALETTE: readonly string[] = [
  "radial-gradient(circle at 30% 28%, #FFFFFF 0%, #FDBA74 52%, #FB923C 100%)",
  "radial-gradient(circle at 30% 28%, #FFFFFF 0%, #86EFAC 52%, #34D399 100%)",
  "radial-gradient(circle at 30% 28%, #FFFFFF 0%, #93C5FD 52%, #38BDF8 100%)",
  "radial-gradient(circle at 30% 28%, #FFFFFF 0%, #D8B4FE 52%, #A855F7 100%)",
  "radial-gradient(circle at 30% 28%, #FFFFFF 0%, #FDA4AF 52%, #FB7185 100%)",
] as const;

export function getVibeTheme(vibe: Vibe): VibeTheme {
  return VIBE_THEMES[vibe] ?? VIBE_THEMES.hangout;
}

/**
 * Formats remaining time for a live bubble (e.g. "1h 42m", "24m").
 */
export function formatTimeRemaining(expiresAt: string, nowMs: number): string {
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  if (diffMs <= 0) return "Ending";
  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return `${minutes}m`;
}

/**
 * Formats elapsed time since a past bubble expired (e.g. "2h ago", "45m ago").
 */
export function formatEndedAgo(expiresAt: string, nowMs: number): string {
  const diffMs = Math.max(0, nowMs - new Date(expiresAt).getTime());
  const totalMinutes = Math.max(1, Math.floor(diffMs / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes}m ago`;
  }
  const hours = Math.floor(totalMinutes / 60);
  return `${hours}h ago`;
}
