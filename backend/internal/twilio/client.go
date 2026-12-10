package twilio

import (
	"bytes"
	"context"
	"encoding/xml"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Sender abstracts outbound WhatsApp message delivery (real Twilio REST API or test double).
type Sender interface {
	SendWhatsApp(ctx context.Context, to, body string) error
}

// Client sends WhatsApp messages via the Twilio Messages REST API,
// falling back to safe mock/log mode when credentials are absent.
type Client struct {
	accountSID string
	authToken  string
	from       string
	httpClient *http.Client
	apiBaseURL string
}

// NewClient creates a Twilio WhatsApp REST client.
func NewClient(accountSID, authToken, from string) *Client {
	return &Client{
		accountSID: strings.TrimSpace(accountSID),
		authToken:  strings.TrimSpace(authToken),
		from:       strings.TrimSpace(from),
		httpClient: &http.Client{Timeout: 10 * time.Second},
		apiBaseURL: "https://api.twilio.com/2010-04-01",
	}
}

// IsConfigured reports whether Twilio credentials are present.
func (c *Client) IsConfigured() bool {
	return c.accountSID != "" && c.authToken != "" && c.from != ""
}

// SendWhatsApp dispatches an outbound WhatsApp message via Twilio REST API.
// When credentials are absent, it logs safely without leaking phone numbers.
func (c *Client) SendWhatsApp(ctx context.Context, to, body string) error {
	if !c.IsConfigured() {
		log.Printf("[twilio-mock] outbound WhatsApp message suppressed (creds unset): len=%d", len(body))
		return nil
	}

	endpoint := fmt.Sprintf("%s/Accounts/%s/Messages.json", c.apiBaseURL, url.PathEscape(c.accountSID))
	form := url.Values{}
	form.Set("From", c.from)
	form.Set("To", to)
	form.Set("Body", body)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return fmt.Errorf("build twilio request: %w", err)
	}
	req.SetBasicAuth(c.accountSID, c.authToken)
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return fmt.Errorf("twilio request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 300 {
		errBody, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return fmt.Errorf("twilio API status %d: %s", resp.StatusCode, strings.TrimSpace(string(errBody)))
	}
	return nil
}

type twimlResponse struct {
	XMLName xml.Name `xml:"Response"`
	Message string   `xml:"Message,omitempty"`
}

// BuildTwiML constructs a valid TwiML XML document.
// If message is empty, returns <Response></Response> so Twilio sends no reply to the sender.
func BuildTwiML(message string) string {
	resp := twimlResponse{Message: message}
	var buf bytes.Buffer
	buf.WriteString(xml.Header)
	enc := xml.NewEncoder(&buf)
	_ = enc.Encode(resp)
	return buf.String()
}
