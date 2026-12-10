package store

import (
	"context"
	"crypto/rand"
	"errors"
	"math"
	"math/big"
	"time"

	"github.com/rippl/backend/internal/model"
)

var (
	ErrNotFound = errors.New("not found")
)

const (
	DefaultRadiusMeters = 200
	DefaultBubbleTTL    = 2 * time.Hour
	PastWindow          = 24 * time.Hour
	ReportHideThreshold = 2
)

// Store abstracts persistence across Supabase/PostGIS and in-memory fallback/test stores.
type Store interface {
	Ping(ctx context.Context) error
	IsDBBacked() bool
	Close()

	GetNearbyPosts(ctx context.Context, lat, lng float64, radiusMeters int) (live []model.PublicPost, past []model.PublicPost, err error)
	CreatePost(ctx context.Context, hostMemberID, body, vibe string, lat, lng float64, ttl time.Duration) (model.Post, error)
	GetPostByCode(ctx context.Context, shortCode string) (model.Post, error)
	GetPostByID(ctx context.Context, id string) (model.Post, error)
	SeedKingWest(ctx context.Context) (liveCount int, pastCount int, err error)

	UpsertMember(ctx context.Context, whatsappNumber string) (model.Member, error)
	UpdateMemberLocation(ctx context.Context, memberID string, lat, lng float64) error
	UpdateMemberVibes(ctx context.Context, memberID string, vibes []string) error

	JoinCircle(ctx context.Context, postID, memberID, preferredAlias string) (alias string, err error)
	LeaveCircle(ctx context.Context, memberID string) (postID string, alias string, left bool, err error)
	GetMemberAlias(ctx context.Context, postID, memberID string) (string, error)
	GetOtherActiveCircleMembers(ctx context.Context, postID, excludeMemberID string) ([]model.CircleRecipient, error)
	FindNearbyVibeMembers(ctx context.Context, lat, lng float64, radiusMeters int, vibe string, excludeMemberID string) ([]model.Member, error)

	DeletePostByHost(ctx context.Context, shortCode, hostMemberID string) (deleted bool, err error)
	ReportPost(ctx context.Context, shortCode, reporterID string) (found bool, newlyReported bool, autoHidden bool, err error)
}

const codeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

// GenerateShortCode produces a 4-character unambiguous uppercase code (e.g. C4K9).
func GenerateShortCode() string {
	out := make([]byte, 4)
	max := big.NewInt(int64(len(codeAlphabet)))
	for i := range out {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			out[i] = codeAlphabet[i%len(codeAlphabet)]
			continue
		}
		out[i] = codeAlphabet[n.Int64()]
	}
	return string(out)
}

// HaversineMeters returns the great-circle distance in meters between two WGS84 points.
func HaversineMeters(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusMeters = 6371000.0
	dLat := (lat2 - lat1) * math.Pi / 180.0
	dLng := (lng2 - lng1) * math.Pi / 180.0
	lat1Rad := lat1 * math.Pi / 180.0
	lat2Rad := lat2 * math.Pi / 180.0

	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1Rad)*math.Cos(lat2Rad)*math.Sin(dLng/2)*math.Sin(dLng/2)
	c := 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
	return earthRadiusMeters * c
}

// SeedBubble defines a realistic King West Toronto demo bubble.
type SeedBubble struct {
	ShortCode   string
	Body        string
	Vibe        string
	Lat         float64
	Lng         float64
	ExpiresIn   time.Duration
	CreatedAgo  time.Duration
	MemberCount int
}

// KingWestSeedBubbles returns 4 live + 4 expired bubbles around 43.6440, -79.4020.
func KingWestSeedBubbles() []SeedBubble {
	return []SeedBubble{
		{
			ShortCode:   "C4K9",
			Body:        "Coffee run to Stackt Market in 10m — anyone want an oat flat white?",
			Vibe:        "coffee",
			Lat:         43.6440,
			Lng:         -79.4020,
			ExpiresIn:   102 * time.Minute,
			CreatedAgo:  18 * time.Minute,
			MemberCount: 3,
		},
		{
			ShortCode:   "D7W2",
			Body:        "Taking my golden to Victoria Memorial dog park now, happy to walk together!",
			Vibe:        "dogs",
			Lat:         43.6442,
			Lng:         -79.4017,
			ExpiresIn:   75 * time.Minute,
			CreatedAgo:  45 * time.Minute,
			MemberCount: 2,
		},
		{
			ShortCode:   "F3L8",
			Body:        "Left 2 extra sourdough loaves & a ceramic planter on the P1 lobby bench",
			Vibe:        "freebies",
			Lat:         43.6438,
			Lng:         -79.4023,
			ExpiresIn:   115 * time.Minute,
			CreatedAgo:  5 * time.Minute,
			MemberCount: 1,
		},
		{
			ShortCode:   "H9P4",
			Body:        "Rooftop terrace sunset hangout — bringing sparkling water & cards",
			Vibe:        "hangout",
			Lat:         43.6441,
			Lng:         -79.4019,
			ExpiresIn:   90 * time.Minute,
			CreatedAgo:  30 * time.Minute,
			MemberCount: 4,
		},
		{
			ShortCode:   "A1B2",
			Body:        "Anyone have a Phillips screwdriver I can borrow for 10 mins?",
			Vibe:        "errands",
			Lat:         43.6440,
			Lng:         -79.4021,
			ExpiresIn:   -2 * time.Hour,
			CreatedAgo:  4 * time.Hour,
			MemberCount: 2,
		},
		{
			ShortCode:   "E5M6",
			Body:        "Heading to Farm Boy on Front St — can grab milk or eggs for a neighbour",
			Vibe:        "errands",
			Lat:         43.6439,
			Lng:         -79.4018,
			ExpiresIn:   -5 * time.Hour,
			CreatedAgo:  7 * time.Hour,
			MemberCount: 3,
		},
		{
			ShortCode:   "G2N7",
			Body:        "Morning espresso walk down King West before work",
			Vibe:        "coffee",
			Lat:         43.6442,
			Lng:         -79.4022,
			ExpiresIn:   -9 * time.Hour,
			CreatedAgo:  11 * time.Hour,
			MemberCount: 2,
		},
		{
			ShortCode:   "K8R3",
			Body:        "Free moving boxes (12 medium) flattened by the service elevator",
			Vibe:        "freebies",
			Lat:         43.6439,
			Lng:         -79.4020,
			ExpiresIn:   -14 * time.Hour,
			CreatedAgo:  16 * time.Hour,
			MemberCount: 1,
		},
	}
}
