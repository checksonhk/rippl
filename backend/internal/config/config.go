package config

import (
	"bufio"
	"os"
	"strings"
)

// Config holds runtime configuration for the Rippl backend server.
type Config struct {
	Port               string
	DatabaseURL        string
	TwilioAccountSID   string
	TwilioAuthToken    string
	TwilioWhatsAppFrom string
	WebBaseURL         string
}

// Load reads optional .env file (without overriding existing env vars) and populates Config.
func Load() Config {
	loadDotEnv(".env")

	port := strings.TrimSpace(os.Getenv("PORT"))
	if port == "" {
		port = "8080"
	}

	waFrom := strings.TrimSpace(os.Getenv("TWILIO_WHATSAPP_FROM"))
	if waFrom == "" {
		waFrom = "whatsapp:+14155238886"
	}

	webBaseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("WEB_BASE_URL")), "/")
	if webBaseURL == "" {
		webBaseURL = "http://localhost:3000"
	}

	return Config{
		Port:               port,
		DatabaseURL:        strings.TrimSpace(os.Getenv("DATABASE_URL")),
		TwilioAccountSID:   strings.TrimSpace(os.Getenv("TWILIO_ACCOUNT_SID")),
		TwilioAuthToken:    strings.TrimSpace(os.Getenv("TWILIO_AUTH_TOKEN")),
		TwilioWhatsAppFrom: waFrom,
		WebBaseURL:         webBaseURL,
	}
}

// WhatsAppDigits returns the digits-only phone number for wa.me links (e.g. "14155238886").
func (c Config) WhatsAppDigits() string {
	var b strings.Builder
	for _, r := range c.TwilioWhatsAppFrom {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	if b.Len() == 0 {
		return "14155238886"
	}
	return b.String()
}

func loadDotEnv(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		k = strings.TrimSpace(k)
		v = strings.Trim(strings.TrimSpace(v), `"'`)
		if k != "" && os.Getenv(k) == "" {
			_ = os.Setenv(k, v)
		}
	}
}
