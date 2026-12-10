package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/rippl/backend/internal/api"
	"github.com/rippl/backend/internal/config"
	"github.com/rippl/backend/internal/store"
	"github.com/rippl/backend/internal/twilio"
)

func main() {
	cfg := config.Load()

	var s store.Store
	if cfg.DatabaseURL != "" {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		pgStore, err := store.NewPostgresStore(ctx, cfg.DatabaseURL)
		cancel()
		if err != nil {
			log.Fatalf("failed to initialize postgres store: %v", err)
		}
		s = pgStore
		log.Printf("connected to Postgres/Supabase store")
	} else {
		memStore := store.NewMemoryStore()
		live, past, _ := memStore.SeedKingWest(context.Background())
		s = memStore
		log.Printf("DATABASE_URL not set; running with in-memory store seeded with %d live and %d past King West bubbles", live, past)
	}
	defer s.Close()

	twClient := twilio.NewClient(cfg.TwilioAccountSID, cfg.TwilioAuthToken, cfg.TwilioWhatsAppFrom)
	if twClient.IsConfigured() {
		log.Printf("Twilio WhatsApp client configured (from=%s)", cfg.TwilioWhatsAppFrom)
	} else {
		log.Printf("Twilio credentials unset; outbound relays will run in safe mock/log mode")
	}

	srv := api.NewServer(cfg, s, twClient)
	httpServer := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           srv.Handler(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("Rippl backend listening on :%s", cfg.Port)
		if err := httpServer.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server error: %v", err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := httpServer.Shutdown(shutdownCtx); err != nil {
		log.Printf("graceful shutdown error: %v", err)
	}
}
