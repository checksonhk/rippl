import type { Vibe } from "./types";

interface NeighbourhoodAnchor {
  name: string;
  lat: number;
  lng: number;
}

const TORONTO_NEIGHBOURHOODS: readonly NeighbourhoodAnchor[] = [
  { name: "King West", lat: 43.644, lng: -79.402 },
  { name: "CityPlace", lat: 43.6406, lng: -79.3961 },
  { name: "Fort York", lat: 43.6389, lng: -79.4045 },
  { name: "Liberty Village", lat: 43.6383, lng: -79.4207 },
  { name: "Trinity Bellwoods", lat: 43.647, lng: -79.4139 },
  { name: "Queen West", lat: 43.6479, lng: -79.3999 },
  { name: "Entertainment District", lat: 43.6465, lng: -79.3894 },
  { name: "Harbourfront", lat: 43.639, lng: -79.382 },
  { name: "Financial District", lat: 43.6487, lng: -79.3817 },
  { name: "St. Lawrence", lat: 43.6497, lng: -79.3716 },
  { name: "Distillery", lat: 43.6503, lng: -79.3596 },
  { name: "Yorkville", lat: 43.6709, lng: -79.3933 },
  { name: "Yonge & Eglinton", lat: 43.7066, lng: -79.3983 },
  { name: "North York Centre", lat: 43.7679, lng: -79.4131 },
] as const;

const TORONTO_CENTER = { lat: 43.6532, lng: -79.3832 };

function approxDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = (lat2 - lat1) * 111.0;
  const dLng = (lng2 - lng1) * 111.0 * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return Math.hypot(dLat, dLng);
}

/**
 * Resolves GPS coordinates to a hyper-local Toronto condo neighbourhood.
 * Falls back cleanly to "Downtown Toronto" within the GTA core or "Your Block" outside Toronto.
 */
export function detectTorontoNeighbourhood(lat: number, lng: number): string {
  let closest: NeighbourhoodAnchor | null = null;
  let minKm = Infinity;

  for (const anchor of TORONTO_NEIGHBOURHOODS) {
    const km = approxDistanceKm(lat, lng, anchor.lat, anchor.lng);
    if (km < minKm) {
      minKm = km;
      closest = anchor;
    }
  }

  if (closest && minKm <= 2.4) {
    return closest.name;
  }

  if (approxDistanceKm(lat, lng, TORONTO_CENTER.lat, TORONTO_CENTER.lng) <= 22) {
    return "Toronto";
  }

  return "Your Block";
}

/**
 * Authentic Toronto condo micro-copy prompts per vibe for the Spark composer.
 */
export const TORONTO_SPARK_PROMPTS: Record<Vibe, string> = {
  coffee: "e.g. Stackt oat flat white run in 10m — anyone want one?",
  dogs: "e.g. Bellwoods or Victoria Memorial pup stroll for 20 mins",
  hangout: "e.g. Splitting a Maker Pizza or sunset terrace hangout?",
  freebies: "e.g. Free moving boxes & extra sourdough by the P1 elevator",
  errands: "e.g. Quick Farm Boy or Shoppers run — need milk or eggs?",
};
