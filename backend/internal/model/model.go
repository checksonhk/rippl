package model

import (
	"crypto/sha256"
	"encoding/hex"
	"strings"
	"time"
)

// AllowedVibes defines the exact set of vibes in the Shared API Contract.
var AllowedVibes = map[string]bool{
	"dogs":     true,
	"coffee":   true,
	"freebies": true,
	"errands":  true,
	"hangout":  true,
}

// AllowedVibeList provides a deterministic ordering for display/validation messages.
var AllowedVibeList = []string{"dogs", "coffee", "freebies", "errands", "hangout"}

// VibeEmoji returns the emoji for a given vibe.
func VibeEmoji(vibe string) string {
	switch vibe {
	case "dogs":
		return "🐶"
	case "coffee":
		return "☕"
	case "freebies":
		return "📦"
	case "errands":
		return "🏃"
	case "hangout":
		return "🏀"
	default:
		return "✨"
	}
}

// PublicPost is the strict public API representation of a bubble.
// PRIVACY INVARIANT: Never add whatsapp_number, phone_hash, or host_member_id here.
type PublicPost struct {
	ID          string    `json:"id"`
	ShortCode   string    `json:"short_code"`
	Body        string    `json:"body"`
	Vibe        string    `json:"vibe"`
	MemberCount int       `json:"member_count"`
	ExpiresAt   time.Time `json:"expires_at"`
	CreatedAt   time.Time `json:"created_at"`
}

// PostsResponse matches GET /api/posts?lat=...&lng=...
type PostsResponse struct {
	Live []PublicPost `json:"live"`
	Past []PublicPost `json:"past"`
}

// CreatePostRequest matches POST /api/posts
type CreatePostRequest struct {
	Body string   `json:"body"`
	Vibe string   `json:"vibe"`
	Lat  *float64 `json:"lat"`
	Lng  *float64 `json:"lng"`
}

// CreatePostResponse matches POST /api/posts 201 response.
type CreatePostResponse struct {
	Post            PublicPost `json:"post"`
	WhatsAppJoinURL string     `json:"whatsapp_join_url"`
}

// SeedResponse matches POST /api/seed 200 response.
type SeedResponse struct {
	Seeded    bool `json:"seeded"`
	LiveCount int  `json:"live_count"`
	PastCount int  `json:"past_count"`
}

// HealthResponse matches GET /health response.
type HealthResponse struct {
	Status string `json:"status"`
	DB     string `json:"db"`
}

// Member is the internal database model for a WhatsApp user. Never serialized to HTTP responses.
type Member struct {
	ID             string
	PhoneHash      string
	WhatsAppNumber string
	HasLocation    bool
	Lat            float64
	Lng            float64
	Vibes          []string
	ActivePostID   string
	CreatedAt      time.Time
}

// Post is the internal database model for a bubble.
type Post struct {
	ID           string
	ShortCode    string
	HostMemberID string
	Body         string
	Vibe         string
	Lat          float64
	Lng          float64
	ExpiresAt    time.Time
	ReportCount  int
	IsHidden     bool
	CreatedAt    time.Time
	MemberCount  int
}

// ToPublic strips all internal/identifying fields and returns a PublicPost.
func (p Post) ToPublic() PublicPost {
	mc := p.MemberCount
	if mc < 1 {
		mc = 1
	}
	return PublicPost{
		ID:          p.ID,
		ShortCode:   p.ShortCode,
		Body:        p.Body,
		Vibe:        p.Vibe,
		MemberCount: mc,
		ExpiresAt:   p.ExpiresAt.UTC(),
		CreatedAt:   p.CreatedAt.UTC(),
	}
}

// CircleRecipient represents an active circle member who receives relayed messages.
type CircleRecipient struct {
	MemberID       string
	WhatsAppNumber string
	Alias          string
}

// HashPhone produces a deterministic SHA-256 hex digest of a normalized WhatsApp identifier.
func HashPhone(whatsappFrom string) string {
	normalized := strings.ToLower(strings.TrimSpace(whatsappFrom))
	sum := sha256.Sum256([]byte(normalized))
	return hex.EncodeToString(sum[:])
}

// AutoTagVibe infers a vibe from freeform message text.
func AutoTagVibe(text string) string {
	lower := strings.ToLower(text)

	coffeeKeywords := []string{"coffee", "latte", "espresso", "cafe", "café", "matcha", "tea", "cappuccino", "stackt", "cortado"}
	for _, kw := range coffeeKeywords {
		if strings.Contains(lower, kw) {
			return "coffee"
		}
	}

	dogKeywords := []string{"dog", "pup", "puppy", "doggo", "leash", "golden", "walk my", "dog park", "paws", "vet"}
	for _, kw := range dogKeywords {
		if strings.Contains(lower, kw) {
			return "dogs"
		}
	}

	freebieKeywords := []string{"free", "giveaway", "giving away", "curb", "lobby bench", "left on", "boxes", "spare", "extra"}
	for _, kw := range freebieKeywords {
		if strings.Contains(lower, kw) {
			return "freebies"
		}
	}

	errandKeywords := []string{"borrow", "screwdriver", "ladder", "tool", "errand", "grocery", "groceries", "farm boy", "milk", "eggs", "package", "charger", "wrench", "drill", "tape"}
	for _, kw := range errandKeywords {
		if strings.Contains(lower, kw) {
			return "errands"
		}
	}

	return "hangout"
}
