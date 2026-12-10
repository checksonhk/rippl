package relay

import (
	"context"
	"errors"
	"fmt"
	"log"
	"math"
	"strings"
	"time"

	"github.com/rippl/backend/internal/model"
	"github.com/rippl/backend/internal/store"
	"github.com/rippl/backend/internal/twilio"
)

// IncomingMessage represents a parsed Twilio WhatsApp webhook payload.
type IncomingMessage struct {
	From        string
	Body        string
	HasLocation bool
	Lat         float64
	Lng         float64
}

// Router processes incoming WhatsApp commands and anonymous circle relays.
type Router struct {
	store      store.Store
	sender     twilio.Sender
	webBaseURL string
	nowFunc    func() time.Time
}

// NewRouter constructs a WhatsApp relay Router.
func NewRouter(s store.Store, sender twilio.Sender, webBaseURL string) *Router {
	return &Router{
		store:      s,
		sender:     sender,
		webBaseURL: strings.TrimRight(webBaseURL, "/"),
		nowFunc:    func() time.Time { return time.Now().UTC() },
	}
}

// Handle processes a single incoming WhatsApp webhook message and returns the direct TwiML reply text.
// An empty string indicates no direct reply should be sent back to the sender (e.g. group relay).
func (r *Router) Handle(ctx context.Context, msg IncomingMessage) (string, error) {
	if strings.TrimSpace(msg.From) == "" {
		return "Missing sender information.", nil
	}

	member, err := r.store.UpsertMember(ctx, msg.From)
	if err != nil {
		return "", fmt.Errorf("upsert member: %w", err)
	}

	// 1. Location pin anchoring
	if msg.HasLocation {
		if err := r.store.UpdateMemberLocation(ctx, member.ID, msg.Lat, msg.Lng); err != nil {
			return "", fmt.Errorf("update location: %w", err)
		}
		return "📍 Location anchored! You're connected to your 200m neighbourhood bubble. Text NOW to see live circles, or send any message to spark a new one.", nil
	}

	body := strings.TrimSpace(msg.Body)
	if body == "" {
		return "Send NOW to see live circles nearby, JOIN <code> to hop into a circle, or share a location pin to anchor your neighbourhood.", nil
	}

	fields := strings.Fields(body)
	cmd := strings.ToUpper(fields[0])

	switch cmd {
	case "JOIN":
		return r.handleJoin(ctx, member, fields[1:])
	case "LEAVE":
		return r.handleLeave(ctx, member)
	case "NOW":
		return r.handleNow(ctx, member)
	case "MUTE":
		return r.handleMute(ctx, member)
	case "VIBES":
		return r.handleVibes(ctx, member, fields[1:])
	case "DELETE":
		return r.handleDelete(ctx, member, fields[1:])
	case "REPORT":
		return r.handleReport(ctx, member, fields[1:])
	default:
		return r.handleFreeform(ctx, member, body)
	}
}

func (r *Router) handleJoin(ctx context.Context, member model.Member, args []string) (string, error) {
	if len(args) == 0 {
		return "Include a circle code to join, e.g. JOIN C4K9. Text NOW to see live circles nearby.", nil
	}
	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(args[0]), "#"))

	post, err := r.store.GetPostByCode(ctx, code)
	if errors.Is(err, store.ErrNotFound) || post.IsHidden || !post.ExpiresAt.After(r.nowFunc()) {
		return fmt.Sprintf("Circle #%s has ended or doesn't exist. Text NOW to see live circles nearby.", code), nil
	}
	if err != nil {
		return "", fmt.Errorf("lookup post %s: %w", code, err)
	}

	// Zero onboarding wall: auto-anchor first-time joiners to the bubble's location.
	if !member.HasLocation {
		if err := r.store.UpdateMemberLocation(ctx, member.ID, post.Lat, post.Lng); err != nil {
			return "", fmt.Errorf("auto-anchor location: %w", err)
		}
	}

	alias, err := r.store.JoinCircle(ctx, post.ID, member.ID, "")
	if err != nil {
		return "", fmt.Errorf("join circle: %w", err)
	}

	// Notify other active circle members anonymously.
	others, err := r.store.GetOtherActiveCircleMembers(ctx, post.ID, member.ID)
	if err == nil {
		notice := fmt.Sprintf("👋 [%s] joined circle #%s.", alias, post.ShortCode)
		for _, recipient := range others {
			if sendErr := r.sender.SendWhatsApp(ctx, recipient.WhatsAppNumber, notice); sendErr != nil {
				log.Printf("relay join notice failed: %v", sendErr)
			}
		}
	}

	return fmt.Sprintf(
		"You joined #%s (%s) as %s.\n\"%s\"\nMessages you send here are relayed anonymously — your number is never shared. Text LEAVE anytime to exit.",
		post.ShortCode, post.Vibe, alias, post.Body,
	), nil
}

func (r *Router) handleLeave(ctx context.Context, member model.Member) (string, error) {
	postID, alias, left, err := r.store.LeaveCircle(ctx, member.ID)
	if err != nil {
		return "", fmt.Errorf("leave circle: %w", err)
	}
	if !left {
		return "You're not currently in a circle. Text NOW to see live circles nearby.", nil
	}

	if alias != "" && postID != "" {
		others, err := r.store.GetOtherActiveCircleMembers(ctx, postID, member.ID)
		if err == nil {
			notice := fmt.Sprintf("👋 [%s] left the circle.", alias)
			for _, recipient := range others {
				if sendErr := r.sender.SendWhatsApp(ctx, recipient.WhatsAppNumber, notice); sendErr != nil {
					log.Printf("relay leave notice failed: %v", sendErr)
				}
			}
		}
	}

	return "You left the circle. Text NOW to see live circles nearby, or send any message to spark a new one.", nil
}

func (r *Router) handleNow(ctx context.Context, member model.Member) (string, error) {
	if !member.HasLocation {
		return "Share your WhatsApp location pin first so we can find live circles within 200m!", nil
	}

	live, _, err := r.store.GetNearbyPosts(ctx, member.Lat, member.Lng, store.DefaultRadiusMeters)
	if err != nil {
		return "", fmt.Errorf("get nearby posts: %w", err)
	}

	if len(live) == 0 {
		return fmt.Sprintf("No live circles within 200m right now. Send any message to spark one!\nBoard: %s", r.webBaseURL), nil
	}

	now := r.nowFunc()
	var b strings.Builder
	b.WriteString(fmt.Sprintf("Live circles within 200m (%d):\n", len(live)))
	for _, p := range live {
		rem := formatRemaining(p.ExpiresAt.Sub(now))
		b.WriteString(fmt.Sprintf(
			"\n%s #%s · %s (%d in circle · %s left)",
			model.VibeEmoji(p.Vibe), p.ShortCode, p.Body, p.MemberCount, rem,
		))
	}
	b.WriteString(fmt.Sprintf("\n\nReply JOIN <code> to hop in anonymously.\nBoard: %s", r.webBaseURL))
	return b.String(), nil
}

func (r *Router) handleMute(ctx context.Context, member model.Member) (string, error) {
	if err := r.store.UpdateMemberVibes(ctx, member.ID, []string{}); err != nil {
		return "", fmt.Errorf("mute vibes: %w", err)
	}
	return "🔕 Vibe nudges muted. Text VIBES dogs coffee (or any of: dogs, coffee, freebies, errands, hangout) anytime to turn them back on.", nil
}

func (r *Router) handleVibes(ctx context.Context, member model.Member, args []string) (string, error) {
	seen := make(map[string]bool)
	valid := make([]string, 0, len(args))
	for _, raw := range args {
		v := strings.ToLower(strings.Trim(raw, ",.;!"))
		if model.AllowedVibes[v] && !seen[v] {
			seen[v] = true
			valid = append(valid, v)
		}
	}
	if len(valid) == 0 {
		return fmt.Sprintf("Pick one or more vibes: %s\nExample: VIBES dogs coffee freebies (or MUTE to pause).", strings.Join(model.AllowedVibeList, ", ")), nil
	}
	if err := r.store.UpdateMemberVibes(ctx, member.ID, valid); err != nil {
		return "", fmt.Errorf("update vibes: %w", err)
	}
	return fmt.Sprintf("✨ Vibe nudges updated: %s. We'll nudge you when neighbours within 200m spark matching circles. Text MUTE to pause.", strings.Join(valid, ", ")), nil
}

func (r *Router) handleDelete(ctx context.Context, member model.Member, args []string) (string, error) {
	if len(args) == 0 {
		return "Include a circle code to delete, e.g. DELETE C4K9.", nil
	}
	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(args[0]), "#"))
	deleted, err := r.store.DeletePostByHost(ctx, code, member.ID)
	if err != nil {
		return "", fmt.Errorf("delete post: %w", err)
	}
	if !deleted {
		return fmt.Sprintf("You can only delete circles you started (#%s was not removed).", code), nil
	}
	return fmt.Sprintf("🗑️ Circle #%s has been removed.", code), nil
}

func (r *Router) handleReport(ctx context.Context, member model.Member, args []string) (string, error) {
	if len(args) == 0 {
		return "Include a circle code to report, e.g. REPORT C4K9.", nil
	}
	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(args[0]), "#"))
	found, _, autoHidden, err := r.store.ReportPost(ctx, code, member.ID)
	if err != nil {
		return "", fmt.Errorf("report post: %w", err)
	}
	if !found {
		return fmt.Sprintf("Circle #%s was not found.", code), nil
	}
	if autoHidden {
		return fmt.Sprintf("Thanks for keeping the neighbourhood safe. Circle #%s has been hidden after community reports.", code), nil
	}
	return fmt.Sprintf("Thanks for keeping the neighbourhood safe. Your anonymous report for #%s has been recorded.", code), nil
}

func (r *Router) handleFreeform(ctx context.Context, member model.Member, body string) (string, error) {
	// If member is in an active, non-hidden, unexpired circle -> anonymous relay!
	if member.ActivePostID != "" {
		post, err := r.store.GetPostByID(ctx, member.ActivePostID)
		if err == nil && !post.IsHidden && post.ExpiresAt.After(r.nowFunc()) {
			alias, err := r.store.GetMemberAlias(ctx, post.ID, member.ID)
			if err == nil && alias != "" {
				others, err := r.store.GetOtherActiveCircleMembers(ctx, post.ID, member.ID)
				if err != nil {
					return "", fmt.Errorf("fetch circle members: %w", err)
				}
				relayed := fmt.Sprintf("[%s]: %s", alias, body)
				for _, recipient := range others {
					if sendErr := r.sender.SendWhatsApp(ctx, recipient.WhatsAppNumber, relayed); sendErr != nil {
						log.Printf("relay message failed: %v", sendErr)
					}
				}
				// No echo back to sender.
				return "", nil
			}
		}
		// Clean up expired or hidden active circle membership before creating a new post.
		_, _, _, _ = r.store.LeaveCircle(ctx, member.ID)
	}

	// Not in an active circle: create a new 2h bubble.
	if !member.HasLocation {
		return "Share your WhatsApp location pin first so we know which 200m neighbourhood to post to!", nil
	}

	vibe := model.AutoTagVibe(body)
	post, err := r.store.CreatePost(ctx, member.ID, body, vibe, member.Lat, member.Lng, store.DefaultBubbleTTL)
	if err != nil {
		return "", fmt.Errorf("create post: %w", err)
	}
	if _, err := r.store.JoinCircle(ctx, post.ID, member.ID, "Host"); err != nil {
		return "", fmt.Errorf("join host circle: %w", err)
	}

	// Proactively nudge opted-in neighbours within 200m.
	nudges, err := r.store.FindNearbyVibeMembers(ctx, member.Lat, member.Lng, store.DefaultRadiusMeters, vibe, member.ID)
	if err == nil {
		nudgeText := fmt.Sprintf(
			"%s Nearby %s circle (#%s): \"%s\"\nReply JOIN %s to hop in anonymously.",
			model.VibeEmoji(vibe), vibe, post.ShortCode, post.Body, post.ShortCode,
		)
		for _, neighbour := range nudges {
			if sendErr := r.sender.SendWhatsApp(ctx, neighbour.WhatsAppNumber, nudgeText); sendErr != nil {
				log.Printf("vibe nudge failed: %v", sendErr)
			}
		}
	}

	return fmt.Sprintf(
		"✨ Circle #%s is live for 2h (%s %s)!\n\"%s\"\nYou're in as Host. Messages you send here will relay anonymously to neighbours who join. Text LEAVE to exit or DELETE %s to remove.",
		post.ShortCode, model.VibeEmoji(vibe), vibe, post.Body, post.ShortCode,
	), nil
}

func formatRemaining(d time.Duration) string {
	if d <= 0 {
		return "0m"
	}
	totalMins := int(math.Ceil(d.Minutes()))
	hours := totalMins / 60
	mins := totalMins % 60
	if hours > 0 {
		return fmt.Sprintf("%dh %dm", hours, mins)
	}
	return fmt.Sprintf("%dm", mins)
}
