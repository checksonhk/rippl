# Rippl — Toronto Hyper-Local Condo Bulletin (Swarm-Ready POC Spec)

> **Goal:** Recreate spontaneous, suburban-style neighbourhood interactions (front-porch hellos, quick coffee runs, dog walks, lending a hand) inside high-rise condo buildings — **100% anonymous, no-app, WhatsApp-first**.

**Rippl** is an open, no-app community bulletin anchored by **phone GPS (~200m / 1–2 block radius)** where neighbours discover live floating "social circle" bubbles on a web canvas and join ephemeral, **fully anonymous WhatsApp relay chats** via **Twilio Sandbox**.

---

## Swarm Roster & File Ownership (Zero Collisions)

Workers start fresh with no prior chat context. **Never edit files outside your owned paths.**

| Worker | Owns (Read/Write) | Must Not Touch | Primary Responsibility |
| :--- | :--- | :--- | :--- |
| `backend` | `backend/`, `supabase/` | `frontend/` | Supabase PostGIS schema + seed, Go REST API (`:8080`), Twilio WhatsApp anonymous group relay, backend deployment config |
| `frontend` | `frontend/` | `backend/`, `supabase/` | Next.js (`:3000`) GPS gate, floating "Social Circle" bubbles UI, Tap-to-Join overlay, Spark a Circle modal, Lobby QR modal |
| `verifier` | *(read-only / tests)* | `backend/` source, `frontend/` source | Contract verification, `go test`/`go build`, `npm run build`, `curl` smoke tests, CORS & privacy audit (zero phone numbers/PII leaked) |

---

## Architecture & Hosting

- **Database:** Supabase (Postgres + PostGIS `ST_DWithin` for 200m radius matching)
- **Backend:** Go (`net/http` Go 1.22+, `pgx/v5/pgxpool`) on **Railway / Render / Fly.io** (or `ngrok` HTTPS tunnel) — local port `:8080`
- **Frontend:** Next.js (`app/` router, Tailwind CSS) on **Vercel** (HTTPS required for mobile browser GPS) — local port `:3000`
- **WhatsApp Bridge:** Twilio WhatsApp Sandbox (`+1 415 523 8886`)

### Environment Variables

**`backend/.env` (commit `backend/.env.example`, gitignore `.env`):**
- `PORT=8080`
- `DATABASE_URL` — Supabase Postgres **Session Pooler** URI (port `5432`)
- `TWILIO_ACCOUNT_SID` — Twilio Console SID
- `TWILIO_AUTH_TOKEN` — Twilio Console Auth Token
- `TWILIO_WHATSAPP_FROM` — `whatsapp:+14155238886`
- `WEB_BASE_URL` — `https://<vercel-app>.vercel.app` (or `http://localhost:3000` locally; used for CORS + WhatsApp board links)

**`frontend/.env.local` (commit `frontend/.env.example`, gitignore `.env.local`):**
- `NEXT_PUBLIC_API_URL` — `https://<go-host>` (or `http://localhost:8080` locally)
- `NEXT_PUBLIC_TWILIO_WA_NUMBER` — `14155238886` (digits only, for `https://wa.me/<num>?text=...`)
- `NEXT_PUBLIC_USE_MOCK` — `true` during isolated frontend development, `false` for live integration

---

## Shared API Contract (Source of Truth)

Both `backend` and `frontend` must conform strictly to this contract.

### Allowed Vibes
`"dogs" | "coffee" | "freebies" | "errands" | "hangout"`

### `GET /health`
- **Response `200`:** `{ "status": "ok", "db": "connected" }`

### `GET /api/posts?lat=<float>&lng=<float>`
- Returns all non-hidden posts within **200m** (`ST_DWithin` geography):
  - `live`: `expires_at > now()` (2-hour lifespan)
  - `past`: `expires_at <= now()` AND `expires_at > now() - interval '24 hours'` (ambient ghost bubbles)
- **Privacy rule:** NEVER return `whatsapp_number`, `phone_hash`, or `host_member_id`.
- **Response `200`:**
  ```json
  {
    "live": [
      {
        "id": "uuid",
        "short_code": "C4K9",
        "body": "Coffee run to Stackt in 10m",
        "vibe": "coffee",
        "member_count": 3,
        "expires_at": "2026-12-10T20:00:00Z",
        "created_at": "2026-12-10T18:00:00Z"
      }
    ],
    "past": [
      {
        "id": "uuid",
        "short_code": "A1B2",
        "body": "Borrow a screwdriver?",
        "vibe": "errands",
        "member_count": 2,
        "expires_at": "2026-12-10T16:00:00Z",
        "created_at": "2026-12-10T14:00:00Z"
      }
    ]
  }
  ```

### `POST /api/posts`
- **Request JSON:** `{ "body": "Coffee run to Stackt in 10m", "vibe": "coffee", "lat": 43.644, "lng": -79.402 }`
- **Response `201`:**
  ```json
  {
    "post": { "id": "uuid", "short_code": "C4K9", "body": "...", "vibe": "coffee", "member_count": 1, "expires_at": "...", "created_at": "..." },
    "whatsapp_join_url": "https://wa.me/14155238886?text=JOIN%20C4K9"
  }
  ```

### `POST /api/seed`
- Refreshes realistic Toronto demo bubbles (live 2h + recent expired ghost bubbles around King West `43.6440, -79.4020`).
- **Response `200`:** `{ "seeded": true, "live_count": 4, "past_count": 4 }`

### `POST /webhooks/twilio`
- Content-Type: `application/x-www-form-urlencoded` (Twilio standard: `From`, `Body`, optional `Latitude`, `Longitude`).
- Returns valid TwiML XML (`<Response><Message>...</Message></Response>`) for direct reply, and calls Twilio Messages REST API for fan-out relays & vibe nudges.

---

## User Experience & Visual Design Spec

### The 3-Action Core Loop
1. **Open / Scan Lobby QR (GPS-Required):** Browser GPS automatically anchors to 200m (no postal code input; include a dev-only Toronto location toggle when `localhost` / testing).
2. **See Floating "Social Circle" Bubbles:**
   - Warm, airy, minimalist palette: soft cream canvas (`#FAF9F6`), crisp sans-serif (`Inter` / `Plus Jakarta Sans`), frosted-glass translucent circular bubbles.
   - **Live bubbles (2h, full opacity):** Softly tinted by vibe (amber for coffee, sage for dogs, sky blue for hangout, lavender for freebies, warm coral for errands), gently drifting & pulsing, displaying vibe emoji, short message, `X in circle`, and live countdown (`1h 42m`).
   - **Past / popped bubbles (24h, low opacity):** Drift quietly behind live bubbles at `30–40%` opacity (`Ended 2h ago · Borrow a screwdriver?`, non-joinable) so the board always feels lived-in.
3. **Tap to Join (100% Anonymous WhatsApp Relay):**
   - Tapping a live bubble opens a frosted-glass bottom sheet over the blurred canvas with a WhatsApp-green (`#25D366`) **"Join Circle on WhatsApp"** CTA (`wa.me/<num>?text=JOIN%20<code>`) and a shield note: *"100% anonymous bot relay · Your number is never shared"*.
   - **Zero onboarding wall:** First-time joiners sending `JOIN <code>` are silently anchored to that bubble's location, assigned an anonymous alias (`Neighbour 1`, `Neighbour 2`, ...), and connected to the ephemeral circle relay (`[Host]: ...`, `[Neighbour 1]: ...`).
   - **Full anonymity:** At no point is any member's phone number, name, or personal info visible anywhere.
   - Circle dissolves automatically when the 2h bubble expires or when a user texts `LEAVE`.

### WhatsApp Command Reference
- **Location Pin (`Latitude` + `Longitude`):** Anchors `members.location` to 200m zone.
- `JOIN <code>` → Joins circle relay (auto-anchors if new user).
- `LEAVE` → Exits active circle relay.
- **Freeform text (in active unexpired circle):** Relayed to all other active `circle_members` as `[Alias]: <text>`.
- **Freeform text (not in a circle):** Creates 2h bubble (`#CODE`), auto-tags vibe, joins sender as `Host`, nudges matching opted-in neighbours within 200m.
- `NOW` → Lists active live bubbles within 200m + `WEB_BASE_URL`.
- `VIBES dogs coffee freebies` → Updates `members.vibes` for proactive nudges (`MUTE` clears them).
- `DELETE <code>` → Host hides their own bubble early.
- `REPORT <code>` → Records unique report; auto-hides post at 2 unique reports.

---

## Task Checklist (Parallel Execution Phases)

### Phase 1: External Providers & Deployed Skeletons (Parallel)

#### Track A — `backend` (`backend/`)
- [ ] Create/verify Supabase project & obtain Session Pooler `DATABASE_URL` (port `5432`)
- [ ] Document Twilio WhatsApp Sandbox setup in `backend/.env.example` (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`)
- [ ] Initialize `backend/go.mod`, config loader, CORS middleware, and HTTP server on `:8080`
- [ ] Implement `GET /health` (pings Supabase when `DATABASE_URL` is set), `POST /webhooks/twilio` (TwiML echo), and stubbed `GET /api/posts` matching the Shared API Contract
- [ ] Add `backend/Dockerfile` (or Railway/Render/Fly config) for instant HTTPS deployment
- [ ] **Done when:** `go build ./...` passes, `GET /health` returns `200`, `POST /webhooks/twilio` returns valid TwiML XML, and `GET /api/posts` returns valid contract JSON.

#### Track B — `frontend` (`frontend/`)
- [ ] Scaffold `frontend/` with Next.js (`app/` router, TypeScript, Tailwind CSS) and `frontend/.env.example`
- [ ] Implement GPS geolocation hook (requests `navigator.geolocation`, handles denied state cleanly, includes a dev-only King West Toronto coordinate button)
- [ ] Wire `GET /health` connectivity check and `GET /api/posts` API client (with `NEXT_PUBLIC_USE_MOCK=true` mock fallback matching the Shared API Contract)
- [ ] **Done when:** `npm run build` succeeds with zero TypeScript/lint errors and `/` renders GPS gate + mock API status cleanly.

#### Phase 1 Gate — `verifier`
- [ ] Run `go build ./...` + `curl` checks against `backend/` (`GET /health`, `GET /api/posts`, `POST /webhooks/twilio`)
- [ ] Run `npm run build` on `frontend/` and verify JSON types match the Shared API Contract

---

### Phase 2: Core Feature Build (Parallel)

#### Track A — `backend` (`supabase/` + `backend/`)
- [ ] **Supabase Migration (`supabase/migrations/001_init.sql`):**
  - [ ] Enable `postgis` extension
  - [ ] Create `members` (`id uuid pk`, `phone_hash text unique`, `whatsapp_number text`, `location geography(Point, 4326)`, `vibes text[] default '{}'`, `active_post_id uuid`, `created_at timestamptz`)
  - [ ] Create `posts` (`id uuid pk`, `short_code text unique`, `host_member_id uuid`, `body text`, `vibe text`, `location geography(Point, 4326)`, `expires_at timestamptz`, `report_count int default 0`, `is_hidden boolean default false`, `created_at timestamptz`)
  - [ ] Create `circle_members` (`id uuid pk`, `post_id uuid`, `member_id uuid`, `alias text`, `left_at timestamptz`, `created_at timestamptz`)
  - [ ] Create `reports` (`id uuid pk`, `post_id uuid`, `reporter_id uuid`, `created_at timestamptz`, unique `(post_id, reporter_id)`)
  - [ ] Add GIST spatial indexes on `posts.location` and `members.location`
  - [ ] Add SQL function `get_nearby_posts(p_lat double precision, p_lng double precision, p_radius_meters int default 200)` returning live + 24h expired non-hidden posts with `member_count` (zero PII fields)
  - [ ] Apply migration to Supabase and seed King West Toronto demo bubbles (4 live + 4 expired)
- [ ] **Go REST API:** Wire `GET /api/posts`, `POST /api/posts`, and `POST /api/seed` to Supabase via `pgxpool`
- [ ] **Twilio Anonymous Relay (`POST /webhooks/twilio`):**
  - [ ] Implement Twilio REST client (`SendWhatsApp(to, body)`) with clean no-op/log mode when Twilio creds are absent in tests
  - [ ] Implement full command router: Location pin, `JOIN <code>` (auto-anchor + `Neighbour N` alias), active circle group relay (`[Alias]: ...`), `LEAVE`, freeform post + vibe auto-tagger + 200m vibe nudges, `NOW`, `VIBES`/`MUTE`, `DELETE <code>`, `REPORT <code>` (auto-hide at 2)
  - [ ] Add unit tests (`go test ./...`) covering command parsing, relay fan-out, anonymity (no phone numbers in outputs), and report auto-hide
- [ ] **Done when:** `go test ./...` passes, live Supabase queries work via `GET /api/posts` and `POST /api/posts`, and simulated webhook `POST /webhooks/twilio` passes full `JOIN` → relay → `LEAVE` → `REPORT` flow.

#### Track B — `frontend` (`frontend/`)
- [ ] Build **Floating "Social Circle" Bubbles Canvas** on `/` (matching the warm `#FAF9F6` frosted-glass aesthetic):
  - [ ] Gently drifting CSS/Framer-style animated circular bubbles (live bubbles full opacity + soft vibe tint + pulse + headcount + live countdown; past 24h bubbles floating behind at `30–40%` opacity + `Ended Xh ago`)
  - [ ] Top bar: green GPS pulse `"Within 200m · X live circles"` + Lobby QR icon button
  - [ ] Horizontal vibe filter pills (`All`, `🐶 Dogs`, `☕ Coffee`, `📦 Freebies`, `🏃 Errands`, `🏀 Hangout`) + compact quiet-state CTA
- [ ] Build **Tap-to-Join Overlay:** Frosted-glass bottom sheet showing vibe pill, `#CODE`, full message, live expiry, anonymous neighbour silhouettes, WhatsApp-green `"Join Circle on WhatsApp"` CTA (`wa.me/<num>?text=JOIN%20<code>`), and `"100% anonymous bot relay · Your number is never shared"` note
- [ ] Build **`"+ Spark a Circle"` Modal:** Short text input + vibe picker → calls `POST /api/posts` with browser GPS → immediately adds bubble to canvas + shows optional WhatsApp link to join as Host
- [ ] Build **`"Lobby QR"` Modal:** Printable mini-poster with QR code pointing to the current web URL
- [ ] Auto-poll `GET /api/posts` every 10–15s so new WhatsApp & web bubbles float in live
- [ ] **Done when:** `npm run build` passes cleanly, mobile viewport (`390x844`) looks polished with live + ghost bubbles, all modals/filters work, and zero personal info is rendered.

#### Phase 2 Gate — `verifier`
- [ ] Run `go test ./...` and `go build ./...` in `backend/`
- [ ] Run `npm run build` in `frontend/`
- [ ] Verify privacy invariant: grep/inspect API responses and webhook replies to confirm zero phone numbers, `phone_hash`, or `whatsapp_number` ever leak to web clients or WhatsApp recipients

---

### Phase 3: Integration & 2-Phone Live Validation (Sync Point)
- [ ] Set `NEXT_PUBLIC_USE_MOCK=false` and point `NEXT_PUBLIC_API_URL` to live `backend/` URL
- [ ] Point Twilio Sandbox webhook to `https://<go-host>/webhooks/twilio` and opt in 2 demo phones
- [ ] Run full 2-phone live validation: open Vercel URL via GPS → tap live bubble → `JOIN <code>` → chat anonymously (`[Host]` / `[Neighbour 1]`) → `LEAVE` → create new bubble from WhatsApp & web → confirm live canvas updates → verify `REPORT` hides bubble
