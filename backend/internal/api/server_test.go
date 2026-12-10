package api

import (
	"bytes"
	"encoding/json"
	"encoding/xml"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/rippl/backend/internal/config"
	"github.com/rippl/backend/internal/model"
	"github.com/rippl/backend/internal/store"
	"github.com/rippl/backend/internal/twilio"
)

func newTestServer() (*Server, *store.MemoryStore) {
	cfg := config.Config{
		Port:               "8080",
		TwilioWhatsAppFrom: "whatsapp:+14155238886",
		WebBaseURL:         "http://localhost:3000",
	}
	mem := store.NewMemoryStore()
	tw := twilio.NewClient("", "", cfg.TwilioWhatsAppFrom)
	return NewServer(cfg, mem, tw), mem
}

func TestHealthAndCORS(t *testing.T) {
	srv, _ := newTestServer()
	h := srv.Handler()

	// OPTIONS preflight
	req := httptest.NewRequest(http.MethodOptions, "/api/posts", nil)
	req.Header.Set("Origin", "http://localhost:3000")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusNoContent {
		t.Fatalf("expected 204 for OPTIONS, got %d", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:3000" {
		t.Fatalf("unexpected CORS origin: %q", got)
	}

	// GET /health
	req = httptest.NewRequest(http.MethodGet, "/health", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for /health, got %d", rec.Code)
	}
	var health model.HealthResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &health); err != nil {
		t.Fatalf("decode health: %v", err)
	}
	if health.Status != "ok" || health.DB != "unconfigured" {
		t.Fatalf("unexpected health payload: %+v", health)
	}
}

func TestSeedGetAndCreatePostsContract(t *testing.T) {
	srv, _ := newTestServer()
	h := srv.Handler()

	// POST /api/seed
	req := httptest.NewRequest(http.MethodPost, "/api/seed", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for /api/seed, got %d: %s", rec.Code, rec.Body.String())
	}
	var seedResp model.SeedResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &seedResp); err != nil {
		t.Fatalf("decode seed: %v", err)
	}
	if !seedResp.Seeded || seedResp.LiveCount != 4 || seedResp.PastCount != 4 {
		t.Fatalf("unexpected seed response: %+v", seedResp)
	}

	// GET /api/posts around King West Toronto
	req = httptest.NewRequest(http.MethodGet, "/api/posts?lat=43.6440&lng=-79.4020", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for /api/posts, got %d: %s", rec.Code, rec.Body.String())
	}

	rawJSON := rec.Body.String()
	for _, forbidden := range []string{"whatsapp_number", "phone_hash", "host_member_id"} {
		if strings.Contains(rawJSON, forbidden) {
			t.Fatalf("PRIVACY VIOLATION: %q found in GET /api/posts response: %s", forbidden, rawJSON)
		}
	}

	var postsResp model.PostsResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &postsResp); err != nil {
		t.Fatalf("decode posts: %v", err)
	}
	if len(postsResp.Live) != 4 || len(postsResp.Past) != 4 {
		t.Fatalf("expected 4 live and 4 past posts, got %d live and %d past", len(postsResp.Live), len(postsResp.Past))
	}

	// GET /api/posts far away should return empty JSON arrays (never null)
	req = httptest.NewRequest(http.MethodGet, "/api/posts?lat=43.7000&lng=-79.4020", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if strings.Contains(rec.Body.String(), "null") {
		t.Fatalf("expected empty arrays [], got null in: %s", rec.Body.String())
	}

	// POST /api/posts
	createBody := `{"body":"Grabbing matcha at Neo Coffee","vibe":"coffee","lat":43.644,"lng":-79.402}`
	req = httptest.NewRequest(http.MethodPost, "/api/posts", bytes.NewBufferString(createBody))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for POST /api/posts, got %d: %s", rec.Code, rec.Body.String())
	}

	var created model.CreatePostResponse
	if err := json.Unmarshal(rec.Body.Bytes(), &created); err != nil {
		t.Fatalf("decode create post: %v", err)
	}
	if created.Post.ShortCode == "" || created.Post.MemberCount != 1 || created.Post.Vibe != "coffee" {
		t.Fatalf("unexpected created post: %+v", created.Post)
	}
	expectedPrefix := "https://wa.me/14155238886?text=JOIN%20"
	if !strings.HasPrefix(created.WhatsAppJoinURL, expectedPrefix) {
		t.Fatalf("unexpected whatsapp_join_url: %q", created.WhatsAppJoinURL)
	}
}

func TestTwilioWebhookTwiMLAndPrivacy(t *testing.T) {
	srv, _ := newTestServer()
	h := srv.Handler()

	// Seed King West first so C4K9 exists
	req := httptest.NewRequest(http.MethodPost, "/api/seed", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	// Simulate WhatsApp JOIN C4K9
	phone := "whatsapp:+14165550999"
	form := url.Values{}
	form.Set("From", phone)
	form.Set("Body", "JOIN C4K9")

	req = httptest.NewRequest(http.MethodPost, "/webhooks/twilio", strings.NewReader(form.Encode()))
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200 for webhook, got %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); !strings.Contains(ct, "text/xml") {
		t.Fatalf("expected text/xml content type, got %q", ct)
	}

	bodyStr := rec.Body.String()
	var parsed struct {
		XMLName xml.Name `xml:"Response"`
		Message string   `xml:"Message"`
	}
	if err := xml.Unmarshal(rec.Body.Bytes(), &parsed); err != nil {
		t.Fatalf("invalid TwiML XML: %v (raw=%s)", err, bodyStr)
	}
	if !strings.Contains(parsed.Message, "Neighbour 1") || !strings.Contains(parsed.Message, "#C4K9") {
		t.Fatalf("unexpected TwiML message: %q", parsed.Message)
	}
	if strings.Contains(bodyStr, "4165550999") {
		t.Fatalf("PII LEAK in TwiML response: %s", bodyStr)
	}
}
