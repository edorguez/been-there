package places

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"sort"
	"time"

	"github.com/google/uuid"

	platformredis "github.com/edorguez/been-there/backend/internal/platform/redis"
)

const searchCacheTTL = 45 * time.Second

// RedisQueryCache implements QueryCache using versioned per-user keys in Redis
// for O(1) invalidation without SCAN/KEYS.
type RedisQueryCache struct {
	client *platformredis.Client
}

// NewRedisQueryCache creates a Redis-backed QueryCache.
func NewRedisQueryCache(client *platformredis.Client) *RedisQueryCache {
	if client == nil {
		return nil
	}
	return &RedisQueryCache{client: client}
}

func (c *RedisQueryCache) userVersionKey(userID uuid.UUID) string {
	return fmt.Sprintf("places:v:%s", userID.String())
}

func (c *RedisQueryCache) getUserVersion(ctx context.Context, userID uuid.UUID) string {
	ver, err := c.client.Get(ctx, c.userVersionKey(userID))
	if err != nil || ver == "" {
		return "0"
	}
	return ver
}

func (c *RedisQueryCache) fullKey(ctx context.Context, userID uuid.UUID, cacheKey string) string {
	ver := c.getUserVersion(ctx, userID)
	return fmt.Sprintf("places:q:%s:%s:%s", userID.String(), ver, cacheKey)
}

// GetSearchResult returns cached search results when present in Redis.
func (c *RedisQueryCache) GetSearchResult(ctx context.Context, userID uuid.UUID, cacheKey string) ([]Place, bool) {
	if c == nil || c.client == nil {
		return nil, false
	}
	raw, err := c.client.Get(ctx, c.fullKey(ctx, userID, cacheKey))
	if err != nil {
		return nil, false
	}
	var items []Place
	if err := json.Unmarshal([]byte(raw), &items); err != nil {
		return nil, false
	}
	return items, true
}

// SetSearchResult stores search results in Redis with the specified TTL.
func (c *RedisQueryCache) SetSearchResult(ctx context.Context, userID uuid.UUID, cacheKey string, items []Place, ttl time.Duration) {
	if c == nil || c.client == nil {
		return
	}
	payload, err := json.Marshal(items)
	if err != nil {
		return
	}
	_ = c.client.Set(ctx, c.fullKey(ctx, userID, cacheKey), payload, ttl)
}

// InvalidateUser bumps the user's cache version key so all previous search entries expire cleanly.
func (c *RedisQueryCache) InvalidateUser(ctx context.Context, userID uuid.UUID) {
	if c == nil || c.client == nil {
		return
	}
	_, _ = c.client.Incr(ctx, c.userVersionKey(userID))
}

func buildSearchCacheKey(filter SearchPlacesFilter) string {
	normalized := filter
	if len(filter.TagSlugs) > 0 {
		sorted := make([]string, len(filter.TagSlugs))
		copy(sorted, filter.TagSlugs)
		sort.Strings(sorted)
		normalized.TagSlugs = sorted
	}
	raw, err := json.Marshal(normalized)
	if err != nil {
		return ""
	}
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:16])
}
