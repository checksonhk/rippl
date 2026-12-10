import type { CreatePostRequest, Post, PostsResponse } from "./types";

const HOUR_MS = 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

function buildInitialMockPosts(): PostsResponse {
  const now = Date.now();
  return {
    live: [
      {
        id: "mock-live-1",
        short_code: "C4K9",
        body: "Coffee run to Stackt in 10m — anyone want a flat white?",
        vibe: "coffee",
        member_count: 3,
        expires_at: new Date(now + 102 * MIN_MS).toISOString(),
        created_at: new Date(now - 18 * MIN_MS).toISOString(),
      },
      {
        id: "mock-live-2",
        short_code: "D7W2",
        body: "Taking my golden to Victoria Memorial Sq for 20 mins",
        vibe: "dogs",
        member_count: 4,
        expires_at: new Date(now + 84 * MIN_MS).toISOString(),
        created_at: new Date(now - 36 * MIN_MS).toISOString(),
      },
      {
        id: "mock-live-3",
        short_code: "F9M4",
        body: "Extra sourdough loaf + 2 avocados by the P1 elevator",
        vibe: "freebies",
        member_count: 2,
        expires_at: new Date(now + 58 * MIN_MS).toISOString(),
        created_at: new Date(now - 62 * MIN_MS).toISOString(),
      },
      {
        id: "mock-live-4",
        short_code: "H3P8",
        body: "Shooting around at the courtyard hoop after 6:30",
        vibe: "hangout",
        member_count: 5,
        expires_at: new Date(now + 114 * MIN_MS).toISOString(),
        created_at: new Date(now - 6 * MIN_MS).toISOString(),
      },
    ],
    past: [
      {
        id: "mock-past-1",
        short_code: "A1B2",
        body: "Borrow a Phillips screwdriver for 5 mins?",
        vibe: "errands",
        member_count: 2,
        expires_at: new Date(now - 2 * HOUR_MS).toISOString(),
        created_at: new Date(now - 4 * HOUR_MS).toISOString(),
      },
      {
        id: "mock-past-2",
        short_code: "K8T3",
        body: "Quick latte walk to Pilot on Spadina",
        vibe: "coffee",
        member_count: 3,
        expires_at: new Date(now - 5 * HOUR_MS).toISOString(),
        created_at: new Date(now - 7 * HOUR_MS).toISOString(),
      },
      {
        id: "mock-past-3",
        short_code: "P5N6",
        body: "Free moving boxes (medium) on 14th floor",
        vibe: "freebies",
        member_count: 2,
        expires_at: new Date(now - 8 * HOUR_MS).toISOString(),
        created_at: new Date(now - 10 * HOUR_MS).toISOString(),
      },
      {
        id: "mock-past-4",
        short_code: "R2V9",
        body: "Morning puppy playdate in the dog run",
        vibe: "dogs",
        member_count: 4,
        expires_at: new Date(now - 11 * HOUR_MS).toISOString(),
        created_at: new Date(now - 13 * HOUR_MS).toISOString(),
      },
    ],
  };
}

let mockStore: PostsResponse | null = null;

function ensureStore(): PostsResponse {
  if (!mockStore) {
    mockStore = buildInitialMockPosts();
  }
  return mockStore;
}

export function getMockPosts(): PostsResponse {
  const store = ensureStore();
  const now = Date.now();
  const stillLive: Post[] = [];
  const expired: Post[] = [...store.past];

  for (const post of store.live) {
    if (new Date(post.expires_at).getTime() > now) {
      stillLive.push(post);
    } else {
      expired.unshift(post);
    }
  }

  mockStore = { live: stillLive, past: expired };
  return {
    live: [...stillLive],
    past: [...expired],
  };
}

function generateShortCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function addMockPost(req: CreatePostRequest): Post {
  const store = ensureStore();
  const now = Date.now();
  const post: Post = {
    id: `mock-${now}-${Math.random().toString(36).slice(2, 7)}`,
    short_code: generateShortCode(),
    body: req.body.trim(),
    vibe: req.vibe,
    member_count: 1,
    expires_at: new Date(now + 2 * HOUR_MS).toISOString(),
    created_at: new Date(now).toISOString(),
  };
  store.live = [post, ...store.live];
  return post;
}
