package store

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/rippl/backend/internal/model"
)

type memCircleMember struct {
	PostID    string
	MemberID  string
	Alias     string
	LeftAt    *time.Time
	CreatedAt time.Time
}

// MemoryStore is a thread-safe in-memory implementation of Store used for unit tests
// and local development when DATABASE_URL is not configured.
type MemoryStore struct {
	mu            sync.RWMutex
	membersByID   map[string]*model.Member
	membersByHash map[string]*model.Member
	postsByID     map[string]*model.Post
	postsByCode   map[string]*model.Post
	circles       map[string]map[string]*memCircleMember // postID -> memberID -> entry
	reports       map[string]map[string]bool             // postID -> reporterID -> true
	nowFunc       func() time.Time
}

// NewMemoryStore creates an initialized MemoryStore.
func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		membersByID:   make(map[string]*model.Member),
		membersByHash: make(map[string]*model.Member),
		postsByID:     make(map[string]*model.Post),
		postsByCode:   make(map[string]*model.Post),
		circles:       make(map[string]map[string]*memCircleMember),
		reports:       make(map[string]map[string]bool),
		nowFunc:       func() time.Time { return time.Now().UTC() },
	}
}

func (m *MemoryStore) now() time.Time {
	return m.nowFunc()
}

func (m *MemoryStore) Ping(ctx context.Context) error { return nil }
func (m *MemoryStore) IsDBBacked() bool               { return false }
func (m *MemoryStore) Close()                         {}

func (m *MemoryStore) activeCircleCountLocked(postID string) int {
	members := m.circles[postID]
	count := 0
	for _, cm := range members {
		if cm.LeftAt == nil {
			count++
		}
	}
	return count
}

func (m *MemoryStore) GetNearbyPosts(ctx context.Context, lat, lng float64, radiusMeters int) ([]model.PublicPost, []model.PublicPost, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	now := m.now()
	cutoff := now.Add(-PastWindow)
	live := make([]model.PublicPost, 0)
	past := make([]model.PublicPost, 0)

	for _, p := range m.postsByID {
		if p.IsHidden {
			continue
		}
		if !p.ExpiresAt.After(cutoff) {
			continue
		}
		if HaversineMeters(lat, lng, p.Lat, p.Lng) > float64(radiusMeters) {
			continue
		}
		copyPost := *p
		if activeCount := m.activeCircleCountLocked(p.ID); activeCount > 0 {
			copyPost.MemberCount = activeCount
		} else if copyPost.MemberCount < 1 {
			copyPost.MemberCount = 1
		}
		pub := copyPost.ToPublic()
		if p.ExpiresAt.After(now) {
			live = append(live, pub)
		} else {
			past = append(past, pub)
		}
	}

	sort.Slice(live, func(i, j int) bool {
		return live[i].ExpiresAt.After(live[j].ExpiresAt)
	})
	sort.Slice(past, func(i, j int) bool {
		return past[i].ExpiresAt.After(past[j].ExpiresAt)
	})

	return live, past, nil
}

func (m *MemoryStore) CreatePost(ctx context.Context, hostMemberID, body, vibe string, lat, lng float64, ttl time.Duration) (model.Post, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	now := m.now()
	var code string
	for i := 0; i < 10; i++ {
		candidate := GenerateShortCode()
		if _, exists := m.postsByCode[candidate]; !exists {
			code = candidate
			break
		}
	}
	if code == "" {
		code = GenerateShortCode()
	}

	p := &model.Post{
		ID:           uuid.NewString(),
		ShortCode:    code,
		HostMemberID: hostMemberID,
		Body:         body,
		Vibe:         vibe,
		Lat:          lat,
		Lng:          lng,
		ExpiresAt:    now.Add(ttl),
		CreatedAt:    now,
		MemberCount:  1,
	}
	m.postsByID[p.ID] = p
	m.postsByCode[p.ShortCode] = p
	return *p, nil
}

func (m *MemoryStore) GetPostByCode(ctx context.Context, shortCode string) (model.Post, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(shortCode), "#"))
	p, ok := m.postsByCode[code]
	if !ok {
		return model.Post{}, ErrNotFound
	}
	copyPost := *p
	if activeCount := m.activeCircleCountLocked(p.ID); activeCount > 0 {
		copyPost.MemberCount = activeCount
	}
	return copyPost, nil
}

func (m *MemoryStore) GetPostByID(ctx context.Context, id string) (model.Post, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	p, ok := m.postsByID[id]
	if !ok {
		return model.Post{}, ErrNotFound
	}
	copyPost := *p
	if activeCount := m.activeCircleCountLocked(p.ID); activeCount > 0 {
		copyPost.MemberCount = activeCount
	}
	return copyPost, nil
}

func (m *MemoryStore) SeedKingWest(ctx context.Context) (int, int, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	now := m.now()
	liveCount := 0
	pastCount := 0

	for _, sb := range KingWestSeedBubbles() {
		if existing, ok := m.postsByCode[sb.ShortCode]; ok {
			delete(m.postsByID, existing.ID)
			delete(m.circles, existing.ID)
			delete(m.reports, existing.ID)
		}
		p := &model.Post{
			ID:          uuid.NewString(),
			ShortCode:   sb.ShortCode,
			Body:        sb.Body,
			Vibe:        sb.Vibe,
			Lat:         sb.Lat,
			Lng:         sb.Lng,
			ExpiresAt:   now.Add(sb.ExpiresIn),
			CreatedAt:   now.Add(-sb.CreatedAgo),
			MemberCount: sb.MemberCount,
		}
		m.postsByID[p.ID] = p
		m.postsByCode[p.ShortCode] = p
		if sb.ExpiresIn > 0 {
			liveCount++
		} else {
			pastCount++
		}
	}

	return liveCount, pastCount, nil
}

func (m *MemoryStore) UpsertMember(ctx context.Context, whatsappNumber string) (model.Member, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	hash := model.HashPhone(whatsappNumber)
	if existing, ok := m.membersByHash[hash]; ok {
		existing.WhatsAppNumber = whatsappNumber
		return cloneMember(existing), nil
	}

	member := &model.Member{
		ID:             uuid.NewString(),
		PhoneHash:      hash,
		WhatsAppNumber: whatsappNumber,
		Vibes:          []string{},
		CreatedAt:      m.now(),
	}
	m.membersByID[member.ID] = member
	m.membersByHash[hash] = member
	return cloneMember(member), nil
}

func (m *MemoryStore) UpdateMemberLocation(ctx context.Context, memberID string, lat, lng float64) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	member, ok := m.membersByID[memberID]
	if !ok {
		return ErrNotFound
	}
	member.HasLocation = true
	member.Lat = lat
	member.Lng = lng
	return nil
}

func (m *MemoryStore) UpdateMemberVibes(ctx context.Context, memberID string, vibes []string) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	member, ok := m.membersByID[memberID]
	if !ok {
		return ErrNotFound
	}
	copied := make([]string, len(vibes))
	copy(copied, vibes)
	member.Vibes = copied
	return nil
}

func (m *MemoryStore) JoinCircle(ctx context.Context, postID, memberID, preferredAlias string) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	post, ok := m.postsByID[postID]
	if !ok {
		return "", ErrNotFound
	}
	member, ok := m.membersByID[memberID]
	if !ok {
		return "", ErrNotFound
	}

	now := m.now()

	// Leave any previously active different circle cleanly.
	if member.ActivePostID != "" && member.ActivePostID != postID {
		if prevCircle, ok := m.circles[member.ActivePostID]; ok {
			if prevEntry, ok := prevCircle[memberID]; ok && prevEntry.LeftAt == nil {
				t := now
				prevEntry.LeftAt = &t
			}
		}
	}

	if m.circles[postID] == nil {
		m.circles[postID] = make(map[string]*memCircleMember)
	}
	circle := m.circles[postID]

	if existing, ok := circle[memberID]; ok {
		existing.LeftAt = nil
		member.ActivePostID = postID
		return existing.Alias, nil
	}

	alias := preferredAlias
	if alias == "" {
		if post.HostMemberID != "" && post.HostMemberID == memberID {
			alias = "Host"
		} else {
			neighbourNum := 1
			for _, cm := range circle {
				if cm.Alias != "Host" {
					neighbourNum++
				}
			}
			alias = fmt.Sprintf("Neighbour %d", neighbourNum)
		}
	}

	circle[memberID] = &memCircleMember{
		PostID:    postID,
		MemberID:  memberID,
		Alias:     alias,
		CreatedAt: now,
	}
	member.ActivePostID = postID
	return alias, nil
}

func (m *MemoryStore) LeaveCircle(ctx context.Context, memberID string) (string, string, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	member, ok := m.membersByID[memberID]
	if !ok {
		return "", "", false, ErrNotFound
	}
	if member.ActivePostID == "" {
		return "", "", false, nil
	}

	postID := member.ActivePostID
	member.ActivePostID = ""

	var alias string
	if circle, ok := m.circles[postID]; ok {
		if entry, ok := circle[memberID]; ok {
			alias = entry.Alias
			if entry.LeftAt == nil {
				t := m.now()
				entry.LeftAt = &t
			}
		}
	}
	return postID, alias, true, nil
}

func (m *MemoryStore) GetMemberAlias(ctx context.Context, postID, memberID string) (string, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	if circle, ok := m.circles[postID]; ok {
		if entry, ok := circle[memberID]; ok && entry.LeftAt == nil {
			return entry.Alias, nil
		}
	}
	return "", ErrNotFound
}

func (m *MemoryStore) GetOtherActiveCircleMembers(ctx context.Context, postID, excludeMemberID string) ([]model.CircleRecipient, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	circle := m.circles[postID]
	recipients := make([]model.CircleRecipient, 0)
	for mid, entry := range circle {
		if mid == excludeMemberID || entry.LeftAt != nil {
			continue
		}
		if member, ok := m.membersByID[mid]; ok {
			recipients = append(recipients, model.CircleRecipient{
				MemberID:       mid,
				WhatsAppNumber: member.WhatsAppNumber,
				Alias:          entry.Alias,
			})
		}
	}
	sort.Slice(recipients, func(i, j int) bool {
		return recipients[i].Alias < recipients[j].Alias
	})
	return recipients, nil
}

func (m *MemoryStore) FindNearbyVibeMembers(ctx context.Context, lat, lng float64, radiusMeters int, vibe string, excludeMemberID string) ([]model.Member, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	matches := make([]model.Member, 0)
	for _, member := range m.membersByID {
		if member.ID == excludeMemberID || !member.HasLocation {
			continue
		}
		if HaversineMeters(lat, lng, member.Lat, member.Lng) > float64(radiusMeters) {
			continue
		}
		for _, v := range member.Vibes {
			if v == vibe {
				matches = append(matches, cloneMember(member))
				break
			}
		}
	}
	return matches, nil
}

func (m *MemoryStore) DeletePostByHost(ctx context.Context, shortCode, hostMemberID string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(shortCode), "#"))
	p, ok := m.postsByCode[code]
	if !ok || p.HostMemberID == "" || p.HostMemberID != hostMemberID {
		return false, nil
	}
	p.IsHidden = true
	m.clearActiveMembersLocked(p.ID)
	return true, nil
}

func (m *MemoryStore) ReportPost(ctx context.Context, shortCode, reporterID string) (bool, bool, bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	code := strings.ToUpper(strings.TrimPrefix(strings.TrimSpace(shortCode), "#"))
	p, ok := m.postsByCode[code]
	if !ok {
		return false, false, false, nil
	}
	if m.reports[p.ID] == nil {
		m.reports[p.ID] = make(map[string]bool)
	}
	if m.reports[p.ID][reporterID] {
		return true, false, p.IsHidden, nil
	}
	m.reports[p.ID][reporterID] = true
	p.ReportCount++
	autoHidden := false
	if p.ReportCount >= ReportHideThreshold {
		p.IsHidden = true
		autoHidden = true
		m.clearActiveMembersLocked(p.ID)
	}
	return true, true, autoHidden, nil
}

func (m *MemoryStore) clearActiveMembersLocked(postID string) {
	now := m.now()
	for _, member := range m.membersByID {
		if member.ActivePostID == postID {
			member.ActivePostID = ""
		}
	}
	for _, cm := range m.circles[postID] {
		if cm.LeftAt == nil {
			t := now
			cm.LeftAt = &t
		}
	}
}

func cloneMember(m *model.Member) model.Member {
	cp := *m
	cp.Vibes = make([]string, len(m.Vibes))
	copy(cp.Vibes, m.Vibes)
	return cp
}
