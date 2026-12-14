package redis

import (
	"context"
	"errors"
	"fmt"
	"time"

	goredis "github.com/redis/go-redis/v9"
)

// ErrCacheMiss is returned when a requested key does not exist in Redis.
var ErrCacheMiss = errors.New("cache miss")

// Client wraps go-redis to expose clean ping and cache primitives.
type Client struct {
	raw *goredis.Client
}

// NewClient parses a Redis URL, connects, and verifies liveness.
func NewClient(ctx context.Context, redisURL string) (*Client, error) {
	opts, err := goredis.ParseURL(redisURL)
	if err != nil {
		return nil, fmt.Errorf("parse redis url: %w", err)
	}

	raw := goredis.NewClient(opts)

	pingCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()

	if err := raw.Ping(pingCtx).Err(); err != nil {
		_ = raw.Close()
		return nil, fmt.Errorf("ping redis: %w", err)
	}

	return &Client{raw: raw}, nil
}

// Ping verifies Redis connectivity.
func (c *Client) Ping(ctx context.Context) error {
	return c.raw.Ping(ctx).Err()
}

// Get fetches a string value from Redis, returning ErrCacheMiss when absent.
func (c *Client) Get(ctx context.Context, key string) (string, error) {
	val, err := c.raw.Get(ctx, key).Result()
	if err != nil {
		if errors.Is(err, goredis.Nil) {
			return "", ErrCacheMiss
		}
		return "", err
	}
	return val, nil
}

// Set stores a value in Redis with the given TTL.
func (c *Client) Set(ctx context.Context, key string, value any, ttl time.Duration) error {
	return c.raw.Set(ctx, key, value, ttl).Err()
}

// Incr atomically increments an integer key in Redis and returns the new value.
func (c *Client) Incr(ctx context.Context, key string) (int64, error) {
	return c.raw.Incr(ctx, key).Result()
}

// Close closes the underlying Redis connection pool.
func (c *Client) Close() error {
	return c.raw.Close()
}
