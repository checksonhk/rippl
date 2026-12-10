package store

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/rippl/backend/internal/model"
)

// PostgresStore implements Store using Supabase Postgres + PostGIS via pgxpool.
type PostgresStore struct {
	pool *pgxpool.Pool
}

// NewPostgresStore connects to DATABASE_URL via pgxpool.
func NewPostgresStore(ctx context.Context, databaseURL string) (*PostgresStore, error) {
	cfg, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("parse DATABASE_URL: %w", err)
	}
	cfg.MaxConns = 10
	cfg.MinConns = 1

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("create pgxpool: %w", err)
	}
	return &PostgresStore{pool: pool}, nil
}

func (s *PostgresStore) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}

func (s *PostgresStore) IsDBBacked() bool { return true }

func (s *PostgresStore) Close() {
	if s.pool != nil {
		s.pool.Close()
	}
}

func (s *PostgresStore) GetNearbyPosts(ctx context.Context, lat, lng float64, radiusMeters int) ([]model.PublicPost, []model.PublicPost, error) {
	rows, err := s.pool.Query(ctx,
		`SELECT id::text, short_code, body, vibe, member_count, expires_at, created_at
		 FROM get_nearby_posts($1, $2, $3)`,
		lat, lng, radiusMeters,
	)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()

	now := time.Now().UTC()
	live := make([]model.PublicPost, 0)
	past := make([]model.PublicPost, 0)

	for rows.Next() {
		var p model.PublicPost
		if err := rows.Scan(&p.ID, &p.ShortCode, &p.Body, &p.Vibe, &p.MemberCount, &p.ExpiresAt, &p.CreatedAt); err != nil {
			return nil, nil, err
		}
		p.ExpiresAt = p.ExpiresAt.UTC()
		p.CreatedAt = p.CreatedAt.UTC()
		if p.ExpiresAt.After(now) {
			live = append(live, p)
		} else {
			past = append(past, p)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, nil, err
	}
	return live, past, nil
}

func (s *PostgresStore) CreatePost(ctx context.Context, hostMemberID, body, vibe string, lat, lng float64, ttl time.Duration) (model.Post, error) {
	expiresAt := time.Now().UTC().Add(ttl)

	var hostArg any
	if hostMemberID != "" {
		hostArg = hostMemberID
	}

	var lastErr error
	for attempt := 0; attempt < 5; attempt++ {
		code := GenerateShortCode()
		var p model.Post
		var hostOut *string
		err := s.pool.QueryRow(ctx,
			`INSERT INTO posts (short_code, host_member_id, body, vibe, location, expires_at)
			 VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography, $7)
			 RETURNING id::text, short_code, host_member_id::text, body, vibe,
			           ST_Y(location::geometry), ST_X(location::geometry),
			           expires_at, report_count, is_hidden, created_at`,
			code, hostArg, body, vibe, lng, lat, expiresAt,
		).Scan(
			&p.ID, &p.ShortCode, &hostOut, &p.Body, &p.Vibe,
			&p.Lat, &p.Lng,
			&p.ExpiresAt, &p.ReportCount, &p.IsHidden, &p.CreatedAt,
		)
		if err == nil {
			if hostOut != nil {
				p.HostMemberID = *hostOut
			}
			p.MemberCount = 1
			return p, nil
		}
		lastErr = err
		if !strings.Contains(err.Error(), "duplicate key") {
			return model.Post{}, err
		}
	}
	return model.Post{}, lastErr
}

func (s *PostgresStore) GetPostByCode(ctx context.Context, shortCode string) (model.Post, error) {
	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(shortCode), "#"))
	var p model.Post
	var hostOut *string
	err := s.pool.QueryRow(ctx,
		`SELECT p.id::text, p.short_code, p.host_member_id::text, p.body, p.vibe,
		        ST_Y(p.location::geometry), ST_X(p.location::geometry),
		        p.expires_at, p.report_count, p.is_hidden, p.created_at,
		        GREATEST(1, COUNT(cm.id) FILTER (WHERE cm.left_at IS NULL))::int
		 FROM posts p
		 LEFT JOIN circle_members cm ON cm.post_id = p.id
		 WHERE UPPER(p.short_code) = $1
		 GROUP BY p.id`,
		code,
	).Scan(
		&p.ID, &p.ShortCode, &hostOut, &p.Body, &p.Vibe,
		&p.Lat, &p.Lng,
		&p.ExpiresAt, &p.ReportCount, &p.IsHidden, &p.CreatedAt,
		&p.MemberCount,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Post{}, ErrNotFound
	}
	if err != nil {
		return model.Post{}, err
	}
	if hostOut != nil {
		p.HostMemberID = *hostOut
	}
	return p, nil
}

func (s *PostgresStore) GetPostByID(ctx context.Context, id string) (model.Post, error) {
	var p model.Post
	var hostOut *string
	err := s.pool.QueryRow(ctx,
		`SELECT p.id::text, p.short_code, p.host_member_id::text, p.body, p.vibe,
		        ST_Y(p.location::geometry), ST_X(p.location::geometry),
		        p.expires_at, p.report_count, p.is_hidden, p.created_at,
		        GREATEST(1, COUNT(cm.id) FILTER (WHERE cm.left_at IS NULL))::int
		 FROM posts p
		 LEFT JOIN circle_members cm ON cm.post_id = p.id
		 WHERE p.id = $1::uuid
		 GROUP BY p.id`,
		id,
	).Scan(
		&p.ID, &p.ShortCode, &hostOut, &p.Body, &p.Vibe,
		&p.Lat, &p.Lng,
		&p.ExpiresAt, &p.ReportCount, &p.IsHidden, &p.CreatedAt,
		&p.MemberCount,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.Post{}, ErrNotFound
	}
	if err != nil {
		return model.Post{}, err
	}
	if hostOut != nil {
		p.HostMemberID = *hostOut
	}
	return p, nil
}

func (s *PostgresStore) SeedKingWest(ctx context.Context) (int, int, error) {
	bubbles := KingWestSeedBubbles()
	codes := make([]string, 0, len(bubbles))
	for _, b := range bubbles {
		codes = append(codes, b.ShortCode)
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return 0, 0, err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `DELETE FROM posts WHERE short_code = ANY($1)`, codes); err != nil {
		return 0, 0, err
	}

	now := time.Now().UTC()
	liveCount := 0
	pastCount := 0
	for _, sb := range bubbles {
		_, err := tx.Exec(ctx,
			`INSERT INTO posts (short_code, body, vibe, location, expires_at, created_at)
			 VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6, $7)`,
			sb.ShortCode, sb.Body, sb.Vibe, sb.Lng, sb.Lat,
			now.Add(sb.ExpiresIn), now.Add(-sb.CreatedAgo),
		)
		if err != nil {
			return 0, 0, err
		}
		if sb.ExpiresIn > 0 {
			liveCount++
		} else {
			pastCount++
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, 0, err
	}
	return liveCount, pastCount, nil
}

func (s *PostgresStore) UpsertMember(ctx context.Context, whatsappNumber string) (model.Member, error) {
	hash := model.HashPhone(whatsappNumber)
	var m model.Member
	var lat, lng *float64
	var activePostID *string

	err := s.pool.QueryRow(ctx,
		`INSERT INTO members (phone_hash, whatsapp_number)
		 VALUES ($1, $2)
		 ON CONFLICT (phone_hash) DO UPDATE SET whatsapp_number = EXCLUDED.whatsapp_number
		 RETURNING id::text, phone_hash, whatsapp_number,
		           ST_Y(location::geometry), ST_X(location::geometry),
		           vibes, active_post_id::text, created_at`,
		hash, whatsappNumber,
	).Scan(
		&m.ID, &m.PhoneHash, &m.WhatsAppNumber,
		&lat, &lng,
		&m.Vibes, &activePostID, &m.CreatedAt,
	)
	if err != nil {
		return model.Member{}, err
	}
	if lat != nil && lng != nil {
		m.HasLocation = true
		m.Lat = *lat
		m.Lng = *lng
	}
	if activePostID != nil {
		m.ActivePostID = *activePostID
	}
	return m, nil
}

func (s *PostgresStore) UpdateMemberLocation(ctx context.Context, memberID string, lat, lng float64) error {
	_, err := s.pool.Exec(ctx,
		`UPDATE members
		 SET location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
		 WHERE id = $3::uuid`,
		lng, lat, memberID,
	)
	return err
}

func (s *PostgresStore) UpdateMemberVibes(ctx context.Context, memberID string, vibes []string) error {
	if vibes == nil {
		vibes = []string{}
	}
	_, err := s.pool.Exec(ctx,
		`UPDATE members SET vibes = $1 WHERE id = $2::uuid`,
		vibes, memberID,
	)
	return err
}

func (s *PostgresStore) JoinCircle(ctx context.Context, postID, memberID, preferredAlias string) (string, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return "", err
	}
	defer tx.Rollback(ctx)

	// Mark any previous active circle for this member as left.
	if _, err := tx.Exec(ctx,
		`UPDATE circle_members
		 SET left_at = now()
		 WHERE member_id = $1::uuid AND post_id <> $2::uuid AND left_at IS NULL`,
		memberID, postID,
	); err != nil {
		return "", err
	}

	// Check if member already has an entry in this circle.
	var existingAlias string
	err = tx.QueryRow(ctx,
		`SELECT alias FROM circle_members WHERE post_id = $1::uuid AND member_id = $2::uuid`,
		postID, memberID,
	).Scan(&existingAlias)

	alias := existingAlias
	if errors.Is(err, pgx.ErrNoRows) {
		alias = preferredAlias
		if alias == "" {
			var hostID *string
			if err := tx.QueryRow(ctx, `SELECT host_member_id::text FROM posts WHERE id = $1::uuid`, postID).Scan(&hostID); err != nil {
				return "", err
			}
			if hostID != nil && *hostID == memberID {
				alias = "Host"
			} else {
				var nonHostCount int
				if err := tx.QueryRow(ctx,
					`SELECT COUNT(*) FROM circle_members WHERE post_id = $1::uuid AND alias <> 'Host'`,
					postID,
				).Scan(&nonHostCount); err != nil {
					return "", err
				}
				alias = fmt.Sprintf("Neighbour %d", nonHostCount+1)
			}
		}

		if _, err := tx.Exec(ctx,
			`INSERT INTO circle_members (post_id, member_id, alias)
			 VALUES ($1::uuid, $2::uuid, $3)`,
			postID, memberID, alias,
		); err != nil {
			return "", err
		}
	} else if err != nil {
		return "", err
	} else {
		if _, err := tx.Exec(ctx,
			`UPDATE circle_members SET left_at = NULL WHERE post_id = $1::uuid AND member_id = $2::uuid`,
			postID, memberID,
		); err != nil {
			return "", err
		}
	}

	if _, err := tx.Exec(ctx,
		`UPDATE members SET active_post_id = $1::uuid WHERE id = $2::uuid`,
		postID, memberID,
	); err != nil {
		return "", err
	}

	if err := tx.Commit(ctx); err != nil {
		return "", err
	}
	return alias, nil
}

func (s *PostgresStore) LeaveCircle(ctx context.Context, memberID string) (string, string, bool, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return "", "", false, err
	}
	defer tx.Rollback(ctx)

	var activePostID *string
	if err := tx.QueryRow(ctx,
		`SELECT active_post_id::text FROM members WHERE id = $1::uuid`,
		memberID,
	).Scan(&activePostID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", "", false, ErrNotFound
		}
		return "", "", false, err
	}
	if activePostID == nil || *activePostID == "" {
		return "", "", false, nil
	}

	var alias string
	_ = tx.QueryRow(ctx,
		`UPDATE circle_members
		 SET left_at = now()
		 WHERE post_id = $1::uuid AND member_id = $2::uuid AND left_at IS NULL
		 RETURNING alias`,
		*activePostID, memberID,
	).Scan(&alias)

	if _, err := tx.Exec(ctx,
		`UPDATE members SET active_post_id = NULL WHERE id = $1::uuid`,
		memberID,
	); err != nil {
		return "", "", false, err
	}

	if err := tx.Commit(ctx); err != nil {
		return "", "", false, err
	}
	return *activePostID, alias, true, nil
}

func (s *PostgresStore) GetMemberAlias(ctx context.Context, postID, memberID string) (string, error) {
	var alias string
	err := s.pool.QueryRow(ctx,
		`SELECT alias FROM circle_members
		 WHERE post_id = $1::uuid AND member_id = $2::uuid AND left_at IS NULL`,
		postID, memberID,
	).Scan(&alias)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", ErrNotFound
	}
	return alias, err
}

func (s *PostgresStore) GetOtherActiveCircleMembers(ctx context.Context, postID, excludeMemberID string) ([]model.CircleRecipient, error) {
	rows, err := s.pool.Query(ctx,
		`SELECT cm.member_id::text, m.whatsapp_number, cm.alias
		 FROM circle_members cm
		 JOIN members m ON m.id = cm.member_id
		 WHERE cm.post_id = $1::uuid
		   AND cm.member_id <> $2::uuid
		   AND cm.left_at IS NULL
		 ORDER BY cm.created_at ASC`,
		postID, excludeMemberID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	recipients := make([]model.CircleRecipient, 0)
	for rows.Next() {
		var r model.CircleRecipient
		if err := rows.Scan(&r.MemberID, &r.WhatsAppNumber, &r.Alias); err != nil {
			return nil, err
		}
		recipients = append(recipients, r)
	}
	return recipients, rows.Err()
}

func (s *PostgresStore) FindNearbyVibeMembers(ctx context.Context, lat, lng float64, radiusMeters int, vibe string, excludeMemberID string) ([]model.Member, error) {
	rows, err := s.pool.Query(ctx,
		`SELECT id::text, phone_hash, whatsapp_number, vibes
		 FROM members
		 WHERE id <> $1::uuid
		   AND location IS NOT NULL
		   AND $2 = ANY(vibes)
		   AND ST_DWithin(
		       location,
		       ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography,
		       $5
		   )`,
		excludeMemberID, vibe, lng, lat, radiusMeters,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	members := make([]model.Member, 0)
	for rows.Next() {
		var m model.Member
		if err := rows.Scan(&m.ID, &m.PhoneHash, &m.WhatsAppNumber, &m.Vibes); err != nil {
			return nil, err
		}
		members = append(members, m)
	}
	return members, rows.Err()
}

func (s *PostgresStore) DeletePostByHost(ctx context.Context, shortCode, hostMemberID string) (bool, error) {
	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(shortCode), "#"))
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return false, err
	}
	defer tx.Rollback(ctx)

	var postID string
	err = tx.QueryRow(ctx,
		`UPDATE posts
		 SET is_hidden = true
		 WHERE UPPER(short_code) = $1 AND host_member_id = $2::uuid
		 RETURNING id::text`,
		code, hostMemberID,
	).Scan(&postID)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}

	if _, err := tx.Exec(ctx, `UPDATE members SET active_post_id = NULL WHERE active_post_id = $1::uuid`, postID); err != nil {
		return false, err
	}
	if _, err := tx.Exec(ctx, `UPDATE circle_members SET left_at = now() WHERE post_id = $1::uuid AND left_at IS NULL`, postID); err != nil {
		return false, err
	}

	if err := tx.Commit(ctx); err != nil {
		return false, err
	}
	return true, nil
}

func (s *PostgresStore) ReportPost(ctx context.Context, shortCode, reporterID string) (bool, bool, bool, error) {
	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(shortCode), "#"))
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return false, false, false, err
	}
	defer tx.Rollback(ctx)

	var postID string
	var isHidden bool
	err = tx.QueryRow(ctx,
		`SELECT id::text, is_hidden FROM posts WHERE UPPER(short_code) = $1`,
		code,
	).Scan(&postID, &isHidden)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, false, false, nil
	}
	if err != nil {
		return false, false, false, err
	}

	tag, err := tx.Exec(ctx,
		`INSERT INTO reports (post_id, reporter_id)
		 VALUES ($1::uuid, $2::uuid)
		 ON CONFLICT (post_id, reporter_id) DO NOTHING`,
		postID, reporterID,
	)
	if err != nil {
		return false, false, false, err
	}
	if tag.RowsAffected() == 0 {
		return true, false, isHidden, nil
	}

	var newCount int
	var nowHidden bool
	err = tx.QueryRow(ctx,
		`UPDATE posts
		 SET report_count = report_count + 1,
		     is_hidden = CASE WHEN report_count + 1 >= $2 THEN true ELSE is_hidden END
		 WHERE id = $1::uuid
		 RETURNING report_count, is_hidden`,
		postID, ReportHideThreshold,
	).Scan(&newCount, &nowHidden)
	if err != nil {
		return false, false, false, err
	}

	if nowHidden {
		_, _ = tx.Exec(ctx, `UPDATE members SET active_post_id = NULL WHERE active_post_id = $1::uuid`, postID)
		_, _ = tx.Exec(ctx, `UPDATE circle_members SET left_at = now() WHERE post_id = $1::uuid AND left_at IS NULL`, postID)
	}

	if err := tx.Commit(ctx); err != nil {
		return false, false, false, err
	}
	return true, true, nowHidden, nil
}
