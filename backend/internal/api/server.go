package api

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"

	"github.com/rippl/backend/internal/config"
	"github.com/rippl/backend/internal/model"
	"github.com/rippl/backend/internal/relay"
	"github.com/rippl/backend/internal/store"
	"github.com/rippl/backend/internal/twilio"
)

// Server wires HTTP routes, CORS middleware, REST endpoints, and Twilio webhook handling.
type Server struct {
	cfg    config.Config
	store  store.Store
	router *relay.Router
	mux    *http.ServeMux
}

// NewServer creates a configured HTTP handler for Rippl.
func NewServer(cfg config.Config, s store.Store, sender twilio.Sender) *Server {
	srv := &Server{
		cfg:    cfg,
		store:  s,
		router: relay.NewRouter(s, sender, cfg.WebBaseURL),
		mux:    http.NewServeMux(),
	}

	srv.mux.HandleFunc("GET /health", srv.handleHealth)
	srv.mux.HandleFunc("GET /api/posts", srv.handleGetPosts)
	srv.mux.HandleFunc("POST /api/posts", srv.handleCreatePost)
	srv.mux.HandleFunc("POST /api/seed", srv.handleSeed)
	srv.mux.HandleFunc("POST /webhooks/twilio", srv.handleTwilioWebhook)

	staticDir := strings.TrimSpace(os.Getenv("STATIC_DIR"))
	if staticDir != "" {
		if info, err := os.Stat(staticDir); err == nil && info.IsDir() {
			log.Printf("serving static frontend from %s", staticDir)
			srv.mux.Handle("/", http.FileServer(http.Dir(staticDir)))
		}
	}

	return srv
}

// Handler returns the root http.Handler wrapped with CORS middleware.
func (s *Server) Handler() http.Handler {
	return s.corsMiddleware(s.mux)
}

func (s *Server) corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		allowOrigin := "*"
		if s.cfg.WebBaseURL != "" && s.cfg.WebBaseURL != "*" {
			if origin == "" || origin == s.cfg.WebBaseURL {
				allowOrigin = s.cfg.WebBaseURL
			} else {
				// Allow localhost during local POC dev even when WEB_BASE_URL is set.
				if strings.HasPrefix(origin, "http://localhost:") || strings.HasPrefix(origin, "http://127.0.0.1:") {
					allowOrigin = origin
				} else {
					allowOrigin = s.cfg.WebBaseURL
				}
			}
		}

		w.Header().Set("Access-Control-Allow-Origin", allowOrigin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		w.Header().Set("Vary", "Origin")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	if !s.store.IsDBBacked() {
		writeJSON(w, http.StatusOK, model.HealthResponse{
			Status: "ok",
			DB:     "unconfigured",
		})
		return
	}

	if err := s.store.Ping(r.Context()); err != nil {
		log.Printf("health db ping failed: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, model.HealthResponse{
			Status: "degraded",
			DB:     "disconnected",
		})
		return
	}

	writeJSON(w, http.StatusOK, model.HealthResponse{
		Status: "ok",
		DB:     "connected",
	})
}

func (s *Server) handleGetPosts(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	latStr := strings.TrimSpace(q.Get("lat"))
	lngStr := strings.TrimSpace(q.Get("lng"))
	if latStr == "" || lngStr == "" {
		writeError(w, http.StatusBadRequest, "lat and lng query parameters are required")
		return
	}

	lat, err := strconv.ParseFloat(latStr, 64)
	if err != nil || lat < -90 || lat > 90 {
		writeError(w, http.StatusBadRequest, "invalid lat coordinate")
		return
	}
	lng, err := strconv.ParseFloat(lngStr, 64)
	if err != nil || lng < -180 || lng > 180 {
		writeError(w, http.StatusBadRequest, "invalid lng coordinate")
		return
	}

	live, past, err := s.store.GetNearbyPosts(r.Context(), lat, lng, store.DefaultRadiusMeters)
	if err != nil {
		log.Printf("get nearby posts failed: %v", err)
		writeError(w, http.StatusInternalServerError, "failed to load nearby posts")
		return
	}
	if live == nil {
		live = []model.PublicPost{}
	}
	if past == nil {
		past = []model.PublicPost{}
	}

	writeJSON(w, http.StatusOK, model.PostsResponse{
		Live: live,
		Past: past,
	})
}

func (s *Server) handleCreatePost(w http.ResponseWriter, r *http.Request) {
	var req model.CreatePostRequest
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
	if err := dec.Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid JSON body")
		return
	}

	body := strings.TrimSpace(req.Body)
	if body == "" {
		writeError(w, http.StatusBadRequest, "body is required")
		return
	}
	if len(body) > 280 {
		writeError(w, http.StatusBadRequest, "body must be 280 characters or fewer")
		return
	}

	if req.Lat == nil || req.Lng == nil {
		writeError(w, http.StatusBadRequest, "lat and lng are required")
		return
	}
	if *req.Lat < -90 || *req.Lat > 90 || *req.Lng < -180 || *req.Lng > 180 {
		writeError(w, http.StatusBadRequest, "lat/lng out of bounds")
		return
	}

	vibe := strings.ToLower(strings.TrimSpace(req.Vibe))
	if vibe == "" {
		vibe = model.AutoTagVibe(body)
	}
	if !model.AllowedVibes[vibe] {
		writeError(w, http.StatusBadRequest, fmt.Sprintf("vibe must be one of: %s", strings.Join(model.AllowedVibeList, ", ")))
		return
	}

	post, err := s.store.CreatePost(r.Context(), "", body, vibe, *req.Lat, *req.Lng, store.DefaultBubbleTTL)
	if err != nil {
		log.Printf("create post failed: %v", err)
		writeError(w, http.StatusInternalServerError, "failed to create post")
		return
	}

	joinText := url.PathEscape("JOIN " + post.ShortCode)
	joinURL := fmt.Sprintf("https://wa.me/%s?text=%s", s.cfg.WhatsAppDigits(), joinText)

	writeJSON(w, http.StatusCreated, model.CreatePostResponse{
		Post:            post.ToPublic(),
		WhatsAppJoinURL: joinURL,
	})
}

func (s *Server) handleSeed(w http.ResponseWriter, r *http.Request) {
	liveCount, pastCount, err := s.store.SeedKingWest(r.Context())
	if err != nil {
		log.Printf("seed failed: %v", err)
		writeError(w, http.StatusInternalServerError, "failed to seed demo bubbles")
		return
	}

	writeJSON(w, http.StatusOK, model.SeedResponse{
		Seeded:    true,
		LiveCount: liveCount,
		PastCount: pastCount,
	})
}

func (s *Server) handleTwilioWebhook(w http.ResponseWriter, r *http.Request) {
	if err := r.ParseForm(); err != nil {
		w.Header().Set("Content-Type", "text/xml; charset=utf-8")
		w.WriteHeader(http.StatusBadRequest)
		_, _ = w.Write([]byte(twilio.BuildTwiML("Could not parse webhook form.")))
		return
	}

	msg := relay.IncomingMessage{
		From: r.FormValue("From"),
		Body: r.FormValue("Body"),
	}

	latStr := strings.TrimSpace(r.FormValue("Latitude"))
	lngStr := strings.TrimSpace(r.FormValue("Longitude"))
	if latStr != "" && lngStr != "" {
		lat, err1 := strconv.ParseFloat(latStr, 64)
		lng, err2 := strconv.ParseFloat(lngStr, 64)
		if err1 == nil && err2 == nil && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 {
			msg.HasLocation = true
			msg.Lat = lat
			msg.Lng = lng
		}
	}

	reply, err := s.router.Handle(r.Context(), msg)
	if err != nil {
		log.Printf("twilio webhook error: %v", err)
		reply = "Something went wrong on our end. Please try again in a moment."
	}

	w.Header().Set("Content-Type", "text/xml; charset=utf-8")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write([]byte(twilio.BuildTwiML(reply)))
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		log.Printf("writeJSON encode error: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
