-- Rippl: King West Toronto Demo Seed (43.6440, -79.4020)
-- Refreshes 4 live (2h) bubbles + 4 expired (24h ghost) bubbles within 200m.

DELETE FROM posts WHERE short_code IN (
    'C4K9', 'D7W2', 'F3L8', 'H9P4',
    'A1B2', 'E5M6', 'G2N7', 'K8R3'
);

-- 4 Live Bubbles (2-hour window)
INSERT INTO posts (short_code, body, vibe, location, expires_at, created_at)
VALUES
    (
        'C4K9',
        'Coffee run to Stackt Market in 10m — anyone want an oat flat white?',
        'coffee',
        ST_SetSRID(ST_MakePoint(-79.4020, 43.6440), 4326)::geography,
        now() + interval '1 hour 42 minutes',
        now() - interval '18 minutes'
    ),
    (
        'D7W2',
        'Taking my golden to Victoria Memorial dog park now, happy to walk together!',
        'dogs',
        ST_SetSRID(ST_MakePoint(-79.4017, 43.6442), 4326)::geography,
        now() + interval '1 hour 15 minutes',
        now() - interval '45 minutes'
    ),
    (
        'F3L8',
        'Left 2 extra sourdough loaves & a ceramic planter on the P1 lobby bench',
        'freebies',
        ST_SetSRID(ST_MakePoint(-79.4023, 43.6438), 4326)::geography,
        now() + interval '1 hour 55 minutes',
        now() - interval '5 minutes'
    ),
    (
        'H9P4',
        'Rooftop terrace sunset hangout — bringing sparkling water & cards',
        'hangout',
        ST_SetSRID(ST_MakePoint(-79.4019, 43.6441), 4326)::geography,
        now() + interval '1 hour 30 minutes',
        now() - interval '30 minutes'
    );

-- 4 Past / Ghost Bubbles (expired within last 24h)
INSERT INTO posts (short_code, body, vibe, location, expires_at, created_at)
VALUES
    (
        'A1B2',
        'Anyone have a Phillips screwdriver I can borrow for 10 mins?',
        'errands',
        ST_SetSRID(ST_MakePoint(-79.4021, 43.6440), 4326)::geography,
        now() - interval '2 hours',
        now() - interval '4 hours'
    ),
    (
        'E5M6',
        'Heading to Farm Boy on Front St — can grab milk or eggs for a neighbour',
        'errands',
        ST_SetSRID(ST_MakePoint(-79.4018, 43.6439), 4326)::geography,
        now() - interval '5 hours',
        now() - interval '7 hours'
    ),
    (
        'G2N7',
        'Morning espresso walk down King West before work',
        'coffee',
        ST_SetSRID(ST_MakePoint(-79.4022, 43.6442), 4326)::geography,
        now() - interval '9 hours',
        now() - interval '11 hours'
    ),
    (
        'K8R3',
        'Free moving boxes (12 medium) flattened by the service elevator',
        'freebies',
        ST_SetSRID(ST_MakePoint(-79.4020, 43.6439), 4326)::geography,
        now() - interval '14 hours',
        now() - interval '16 hours'
    );
