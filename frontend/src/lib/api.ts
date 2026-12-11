import { addMockPost, getMockPosts } from "./mockData";
import type {
  CreatePostRequest,
  CreatePostResponse,
  HealthResponse,
  PostsResponse,
} from "./types";

const DEFAULT_API_URL = "http://localhost:8080";
const DEFAULT_WA_NUMBER = "17372508034";

export function isMockMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCK === "true";
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) {
    if (
      typeof window !== "undefined" &&
      window.location.port !== "3000"
    ) {
      return "";
    }
    return DEFAULT_API_URL;
  }
  const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return normalized.replace(/\/+$/, "");
}

export function getTwilioWhatsAppNumber(): string {
  const raw = process.env.NEXT_PUBLIC_TWILIO_WA_NUMBER?.replace(/\D/g, "");
  return raw && raw.length >= 10 ? raw : DEFAULT_WA_NUMBER;
}

export function buildWhatsAppJoinUrl(shortCode: string): string {
  const number = getTwilioWhatsAppNumber();
  const text = encodeURIComponent(`JOIN ${shortCode.toUpperCase()}`);
  return `https://wa.me/${number}?text=${text}`;
}

export function buildWhatsAppReportUrl(shortCode: string): string {
  const number = getTwilioWhatsAppNumber();
  const text = encodeURIComponent(`REPORT ${shortCode.toUpperCase()}`);
  return `https://wa.me/${number}?text=${text}`;
}

export async function fetchHealth(): Promise<HealthResponse> {
  if (isMockMode()) {
    return { status: "ok", db: "mock" };
  }

  const res = await fetch(`${getApiBaseUrl()}/health`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }

  return (await res.json()) as HealthResponse;
}

export async function fetchNearbyPosts(
  lat: number,
  lng: number
): Promise<PostsResponse> {
  if (isMockMode()) {
    return getMockPosts();
  }

  const params = new URLSearchParams({
    lat: lat.toFixed(6),
    lng: lng.toFixed(6),
  });

  const res = await fetch(`${getApiBaseUrl()}/api/posts?${params.toString()}`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Failed to load nearby circles (${res.status})`);
  }

  const data = (await res.json()) as Partial<PostsResponse>;
  return {
    live: Array.isArray(data.live) ? data.live : [],
    past: Array.isArray(data.past) ? data.past : [],
  };
}

export async function createPost(
  payload: CreatePostRequest
): Promise<CreatePostResponse> {
  if (isMockMode()) {
    const post = addMockPost(payload);
    return {
      post,
      whatsapp_join_url: buildWhatsAppJoinUrl(post.short_code),
    };
  }

  const res = await fetch(`${getApiBaseUrl()}/api/posts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(errText || `Failed to spark circle (${res.status})`);
  }

  return (await res.json()) as CreatePostResponse;
}
