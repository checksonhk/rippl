package relay

import (
	"context"
	"strings"
	"sync"
	"testing"

	"github.com/rippl/backend/internal/model"
	"github.com/rippl/backend/internal/store"
)

type sentMessage struct {
	To   string
	Body string
}

type mockSender struct {
	mu       sync.Mutex
	messages []sentMessage
}

func (m *mockSender) SendWhatsApp(ctx context.Context, to, body string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.messages = append(m.messages, sentMessage{To: to, Body: body})
	return nil
}

func (m *mockSender) drain() []sentMessage {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]sentMessage, len(m.messages))
	copy(out, m.messages)
	m.messages = nil
	return out
}

func assertNoPII(t *testing.T, text string, phones ...string) {
	t.Helper()
	for _, p := range phones {
		digits := strings.TrimPrefix(p, "whatsapp:")
		rawDigits := strings.TrimPrefix(digits, "+")
		hash := model.HashPhone(p)
		for _, forbidden := range []string{p, digits, rawDigits, hash} {
			if forbidden != "" && strings.Contains(text, forbidden) {
				t.Fatalf("PII LEAK: found %q in output %q", forbidden, text)
			}
		}
	}
}

func TestRelayFullFlowAndAnonymity(t *testing.T) {
	ctx := context.Background()
	mem := store.NewMemoryStore()
	sender := &mockSender{}
	router := NewRouter(mem, sender, "https://rippl.example.com")

	hostPhone := "whatsapp:+14165550101"
	n1Phone := "whatsapp:+14165550102"
	n2Phone := "whatsapp:+14165550103"
	farPhone := "whatsapp:+14165550104"
	allPhones := []string{hostPhone, n1Phone, n2Phone, farPhone}

	// 1. Host anchors location at King West Toronto
	reply, err := router.Handle(ctx, IncomingMessage{
		From:        hostPhone,
		HasLocation: true,
		Lat:         43.6440,
		Lng:         -79.4020,
	})
	if err != nil {
		t.Fatalf("anchor host: %v", err)
	}
	if !strings.Contains(reply, "Location anchored") {
		t.Fatalf("unexpected anchor reply: %q", reply)
	}
	assertNoPII(t, reply, allPhones...)

	// 2. Neighbour 2 anchors nearby and subscribes to coffee vibes; Far user anchors >200m away with coffee vibes
	_, _ = router.Handle(ctx, IncomingMessage{From: n2Phone, HasLocation: true, Lat: 43.6441, Lng: -79.4019})
	vibeReply, err := router.Handle(ctx, IncomingMessage{From: n2Phone, Body: "VIBES coffee dogs"})
	if err != nil {
		t.Fatalf("vibes cmd: %v", err)
	}
	if !strings.Contains(vibeReply, "coffee, dogs") {
		t.Fatalf("unexpected vibes reply: %q", vibeReply)
	}

	_, _ = router.Handle(ctx, IncomingMessage{From: farPhone, HasLocation: true, Lat: 43.6500, Lng: -79.4020}) // ~667m away
	_, _ = router.Handle(ctx, IncomingMessage{From: farPhone, Body: "VIBES coffee"})

	// 3. Host sparks a coffee bubble via freeform text
	postReply, err := router.Handle(ctx, IncomingMessage{
		From: hostPhone,
		Body: "Coffee run to Stackt in 10m!",
	})
	if err != nil {
		t.Fatalf("create freeform post: %v", err)
	}
	if !strings.Contains(postReply, "coffee") || !strings.Contains(postReply, "Host") {
		t.Fatalf("expected coffee auto-tag and Host role, got: %q", postReply)
	}
	assertNoPII(t, postReply, allPhones...)

	// Verify 200m vibe nudge: n2Phone gets nudged, farPhone does NOT
	nudges := sender.drain()
	if len(nudges) != 1 {
		t.Fatalf("expected exactly 1 nearby nudge, got %d: %+v", len(nudges), nudges)
	}
	if nudges[0].To != n2Phone {
		t.Fatalf("expected nudge to %s, got %s", n2Phone, nudges[0].To)
	}
	assertNoPII(t, nudges[0].Body, allPhones...)

	// Extract short code from live posts
	live, _, err := mem.GetNearbyPosts(ctx, 43.6440, -79.4020, 200)
	if err != nil || len(live) != 1 {
		t.Fatalf("expected 1 live post, got %d (err=%v)", len(live), err)
	}
	code := live[0].ShortCode

	// 4. First-time joiner (n1Phone, no location yet) sends JOIN <code> -> auto-anchored + Neighbour 1
	joinReply1, err := router.Handle(ctx, IncomingMessage{
		From: n1Phone,
		Body: "JOIN " + code,
	})
	if err != nil {
		t.Fatalf("n1 join: %v", err)
	}
	if !strings.Contains(joinReply1, "Neighbour 1") {
		t.Fatalf("expected Neighbour 1 alias, got: %q", joinReply1)
	}
	assertNoPII(t, joinReply1, allPhones...)

	// Host should receive join notification without PII
	joinNotices := sender.drain()
	if len(joinNotices) != 1 || joinNotices[0].To != hostPhone {
		t.Fatalf("expected join notice to host, got: %+v", joinNotices)
	}
	assertNoPII(t, joinNotices[0].Body, allPhones...)

	// Verify n1Phone was auto-anchored and can run NOW
	nowReply, err := router.Handle(ctx, IncomingMessage{From: n1Phone, Body: "NOW"})
	if err != nil {
		t.Fatalf("n1 NOW: %v", err)
	}
	if !strings.Contains(nowReply, "#"+code) || !strings.Contains(nowReply, "https://rippl.example.com") {
		t.Fatalf("unexpected NOW reply: %q", nowReply)
	}
	assertNoPII(t, nowReply, allPhones...)

	// 5. n2Phone joins -> Neighbour 2
	joinReply2, err := router.Handle(ctx, IncomingMessage{
		From: n2Phone,
		Body: "join #" + strings.ToLower(code),
	})
	if err != nil {
		t.Fatalf("n2 join: %v", err)
	}
	if !strings.Contains(joinReply2, "Neighbour 2") {
		t.Fatalf("expected Neighbour 2 alias, got: %q", joinReply2)
	}
	_ = sender.drain()

	// 6. Active circle group relay: n1 sends message -> relayed to Host and Neighbour 2, NOT echoed to n1
	relayReply, err := router.Handle(ctx, IncomingMessage{
		From: n1Phone,
		Body: "Grab me an oat cortado please!",
	})
	if err != nil {
		t.Fatalf("relay msg: %v", err)
	}
	if relayReply != "" {
		t.Fatalf("expected empty direct TwiML reply on relay, got: %q", relayReply)
	}
	relayed := sender.drain()
	if len(relayed) != 2 {
		t.Fatalf("expected 2 relayed messages (Host + Neighbour 2), got %d: %+v", len(relayed), relayed)
	}
	for _, rm := range relayed {
		if rm.To == n1Phone {
			t.Fatalf("sender should never receive own relayed message")
		}
		if rm.Body != "[Neighbour 1]: Grab me an oat cortado please!" {
			t.Fatalf("unexpected relay body: %q", rm.Body)
		}
		assertNoPII(t, rm.Body, allPhones...)
	}

	// 7. Neighbour 2 leaves -> subsequent Host message only relays to Neighbour 1
	leaveReply, err := router.Handle(ctx, IncomingMessage{From: n2Phone, Body: "LEAVE"})
	if err != nil {
		t.Fatalf("n2 leave: %v", err)
	}
	if !strings.Contains(leaveReply, "left the circle") {
		t.Fatalf("unexpected leave reply: %q", leaveReply)
	}
	_ = sender.drain()

	_, err = router.Handle(ctx, IncomingMessage{From: hostPhone, Body: "Heading down to the lobby now!"})
	if err != nil {
		t.Fatalf("host relay: %v", err)
	}
	relayedAfterLeave := sender.drain()
	if len(relayedAfterLeave) != 1 || relayedAfterLeave[0].To != n1Phone {
		t.Fatalf("expected relay only to n1Phone after n2 left, got: %+v", relayedAfterLeave)
	}
	if relayedAfterLeave[0].Body != "[Host]: Heading down to the lobby now!" {
		t.Fatalf("unexpected host relay body: %q", relayedAfterLeave[0].Body)
	}
	assertNoPII(t, relayedAfterLeave[0].Body, allPhones...)
}

func TestReportAutoHideAndDeleteAuth(t *testing.T) {
	ctx := context.Background()
	mem := store.NewMemoryStore()
	sender := &mockSender{}
	router := NewRouter(mem, sender, "https://rippl.example.com")

	host := "whatsapp:+14165550201"
	rep1 := "whatsapp:+14165550202"
	rep2 := "whatsapp:+14165550203"

	_, _ = router.Handle(ctx, IncomingMessage{From: host, HasLocation: true, Lat: 43.6440, Lng: -79.4020})
	_, _ = router.Handle(ctx, IncomingMessage{From: host, Body: "Borrow a screwdriver?"})

	live, _, _ := mem.GetNearbyPosts(ctx, 43.6440, -79.4020, 200)
	if len(live) != 1 {
		t.Fatalf("expected 1 post, got %d", len(live))
	}
	code := live[0].ShortCode
	if live[0].Vibe != "errands" {
		t.Fatalf("expected errands vibe, got %q", live[0].Vibe)
	}

	// Non-host cannot DELETE
	delDenied, err := router.Handle(ctx, IncomingMessage{From: rep1, Body: "DELETE " + code})
	if err != nil {
		t.Fatalf("delete denied: %v", err)
	}
	if !strings.Contains(delDenied, "only delete circles you started") {
		t.Fatalf("unexpected delete denied reply: %q", delDenied)
	}

	// First report: recorded, NOT hidden yet
	r1, err := router.Handle(ctx, IncomingMessage{From: rep1, Body: "REPORT " + code})
	if err != nil {
		t.Fatalf("report 1: %v", err)
	}
	if !strings.Contains(r1, "recorded") {
		t.Fatalf("unexpected report 1 reply: %q", r1)
	}
	live, _, _ = mem.GetNearbyPosts(ctx, 43.6440, -79.4020, 200)
	if len(live) != 1 {
		t.Fatalf("post should remain visible after 1 report")
	}

	// Duplicate report from same reporter: still NOT hidden
	_, err = router.Handle(ctx, IncomingMessage{From: rep1, Body: "REPORT " + code})
	if err != nil {
		t.Fatalf("duplicate report: %v", err)
	}
	live, _, _ = mem.GetNearbyPosts(ctx, 43.6440, -79.4020, 200)
	if len(live) != 1 {
		t.Fatalf("post should remain visible after duplicate report from same user")
	}

	// Second unique reporter: auto-hides!
	r2, err := router.Handle(ctx, IncomingMessage{From: rep2, Body: "REPORT " + code})
	if err != nil {
		t.Fatalf("report 2: %v", err)
	}
	if !strings.Contains(r2, "hidden") {
		t.Fatalf("expected auto-hidden confirmation, got: %q", r2)
	}
	live, _, _ = mem.GetNearbyPosts(ctx, 43.6440, -79.4020, 200)
	if len(live) != 0 {
		t.Fatalf("expected post to be auto-hidden after 2 unique reports, still have %d", len(live))
	}
}

func TestMuteStopsVibeNudgesAndHostDeleteWorks(t *testing.T) {
	ctx := context.Background()
	mem := store.NewMemoryStore()
	sender := &mockSender{}
	router := NewRouter(mem, sender, "https://rippl.example.com")

	host := "whatsapp:+14165550301"
	listener := "whatsapp:+14165550302"

	_, _ = router.Handle(ctx, IncomingMessage{From: host, HasLocation: true, Lat: 43.6440, Lng: -79.4020})
	_, _ = router.Handle(ctx, IncomingMessage{From: listener, HasLocation: true, Lat: 43.6440, Lng: -79.4020})
	_, _ = router.Handle(ctx, IncomingMessage{From: listener, Body: "VIBES dogs"})
	muteReply, err := router.Handle(ctx, IncomingMessage{From: listener, Body: "MUTE"})
	if err != nil || !strings.Contains(muteReply, "muted") {
		t.Fatalf("unexpected mute reply: %q (err=%v)", muteReply, err)
	}

	_, _ = router.Handle(ctx, IncomingMessage{From: host, Body: "Taking my dog to the park!"})
	if nudges := sender.drain(); len(nudges) != 0 {
		t.Fatalf("expected 0 nudges after MUTE, got %d", len(nudges))
	}

	live, _, _ := mem.GetNearbyPosts(ctx, 43.6440, -79.4020, 200)
	if len(live) != 1 || live[0].Vibe != "dogs" {
		t.Fatalf("expected 1 dogs post, got %+v", live)
	}

	// Host deletes own post
	delReply, err := router.Handle(ctx, IncomingMessage{From: host, Body: "DELETE " + live[0].ShortCode})
	if err != nil || !strings.Contains(delReply, "removed") {
		t.Fatalf("unexpected host delete reply: %q (err=%v)", delReply, err)
	}

	liveAfter, _, _ := mem.GetNearbyPosts(ctx, 43.6440, -79.4020, 200)
	if len(liveAfter) != 0 {
		t.Fatalf("expected 0 live posts after host delete, got %d", len(liveAfter))
	}
}
