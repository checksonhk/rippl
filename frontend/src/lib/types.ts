export type Vibe = "dogs" | "coffee" | "freebies" | "errands" | "hangout";

export const ALLOWED_VIBES: readonly Vibe[] = [
  "dogs",
  "coffee",
  "freebies",
  "errands",
  "hangout",
] as const;

/**
 * Shared API Contract: Post
 * Privacy invariant: NEVER contains whatsapp_number, phone_hash, or host_member_id.
 */
export interface Post {
  id: string;
  short_code: string;
  body: string;
  vibe: Vibe;
  member_count: number;
  expires_at: string;
  created_at: string;
}

export interface PostsResponse {
  live: Post[];
  past: Post[];
}

export interface CreatePostRequest {
  body: string;
  vibe: Vibe;
  lat: number;
  lng: number;
}

export interface CreatePostResponse {
  post: Post;
  whatsapp_join_url: string;
}

export interface HealthResponse {
  status: string;
  db: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}
