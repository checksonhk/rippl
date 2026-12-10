-- Rippl: Toronto Hyper-Local Condo Bulletin
-- Migration 001: PostGIS schema, tables, spatial indexes, and zero-PII nearby posts RPC

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Members (WhatsApp users, never exposed via public API)
CREATE TABLE IF NOT EXISTS members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    phone_hash text UNIQUE NOT NULL,
    whatsapp_number text NOT NULL,
    location geography(Point, 4326),
    vibes text[] NOT NULL DEFAULT '{}',
    active_post_id uuid,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Posts (Ephemeral 2h social circle bubbles)
CREATE TABLE IF NOT EXISTS posts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    short_code text UNIQUE NOT NULL,
    host_member_id uuid REFERENCES members(id) ON DELETE SET NULL,
    body text NOT NULL,
    vibe text NOT NULL CHECK (vibe IN ('dogs', 'coffee', 'freebies', 'errands', 'hangout')),
    location geography(Point, 4326) NOT NULL,
    expires_at timestamptz NOT NULL,
    report_count int NOT NULL DEFAULT 0,
    is_hidden boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Link members.active_post_id -> posts.id after posts exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_members_active_post'
    ) THEN
        ALTER TABLE members
            ADD CONSTRAINT fk_members_active_post
            FOREIGN KEY (active_post_id) REFERENCES posts(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 3. Circle Members (Anonymous aliases per circle)
CREATE TABLE IF NOT EXISTS circle_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    member_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    alias text NOT NULL,
    left_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (post_id, member_id)
);

-- 4. Reports (Unique per post + reporter; auto-hides post at 2 unique reports)
CREATE TABLE IF NOT EXISTS reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    reporter_id uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (post_id, reporter_id)
);

-- Spatial GIST indexes for 200m ST_DWithin queries
CREATE INDEX IF NOT EXISTS idx_posts_location ON posts USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_members_location ON members USING GIST (location);

-- Supporting indexes for active queries
CREATE INDEX IF NOT EXISTS idx_posts_expires_at ON posts (expires_at) WHERE is_hidden = false;
CREATE INDEX IF NOT EXISTS idx_circle_members_post_active ON circle_members (post_id) WHERE left_at IS NULL;

-- RPC: get_nearby_posts
-- Returns live (expires_at > now()) and recent past (within 24h) non-hidden posts within radius.
-- STRICT PRIVACY: Never returns whatsapp_number, phone_hash, or host_member_id.
CREATE OR REPLACE FUNCTION get_nearby_posts(
    p_lat double precision,
    p_lng double precision,
    p_radius_meters int DEFAULT 200
)
RETURNS TABLE (
    id uuid,
    short_code text,
    body text,
    vibe text,
    member_count int,
    expires_at timestamptz,
    created_at timestamptz
)
LANGUAGE sql
STABLE
AS $$
    SELECT
        p.id,
        p.short_code,
        p.body,
        p.vibe,
        GREATEST(1, COUNT(cm.id) FILTER (WHERE cm.left_at IS NULL))::int AS member_count,
        p.expires_at,
        p.created_at
    FROM posts p
    LEFT JOIN circle_members cm ON cm.post_id = p.id
    WHERE p.is_hidden = false
      AND p.expires_at > now() - interval '24 hours'
      AND ST_DWithin(
          p.location,
          ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
          p_radius_meters
      )
    GROUP BY p.id
    ORDER BY p.expires_at DESC, p.created_at DESC;
$$;
