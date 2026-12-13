package health

import (
	"context"
	"sync"
	"time"
)

// Status values returned by the health service.
const (
	StatusOK       = "ok"
	StatusDegraded = "degraded"
	StatusDown     = "down"
	StatusDisabled = "not_configured"
)

// DependencyPinger verifies liveness of an infrastructure dependency (e.g. Postgres, Redis).
type DependencyPinger interface {
	Ping(ctx context.Context) error
}

// Report captures overall service health and individual dependency checks.
type Report struct {
	Status       string            `json:"status" doc:"Overall API status: ok or degraded"`
	Version      string            `json:"version" doc:"Semantic version of the API"`
	Timestamp    time.Time         `json:"timestamp" doc:"UTC timestamp of the health check"`
	Dependencies map[string]string `json:"dependencies" doc:"Per-dependency connectivity status"`
}

// Service evaluates liveness across registered dependencies.
type Service struct {
	version  string
	postgres DependencyPinger
	redis    DependencyPinger
	now      func() time.Time
}

// NewService creates a health service with optional dependency pingers.
func NewService(version string, postgres, redis DependencyPinger) *Service {
	if version == "" {
		version = "0.1.0"
	}
	return &Service{
		version:  version,
		postgres: postgres,
		redis:    redis,
		now:      func() time.Time { return time.Now().UTC() },
	}
}

// Check pings all configured dependencies concurrently within a bounded timeout.
func (s *Service) Check(ctx context.Context) Report {
	checkCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()

	var (
		pgStatus    string
		redisStatus string
		wg          sync.WaitGroup
	)

	wg.Add(2)
	go func() {
		defer wg.Done()
		pgStatus = checkDep(checkCtx, s.postgres)
	}()
	go func() {
		defer wg.Done()
		redisStatus = checkDep(checkCtx, s.redis)
	}()
	wg.Wait()

	deps := map[string]string{
		"postgres": pgStatus,
		"redis":    redisStatus,
	}

	overall := StatusOK
	for _, status := range deps {
		if status == StatusDown {
			overall = StatusDegraded
			break
		}
	}

	return Report{
		Status:       overall,
		Version:      s.version,
		Timestamp:    s.now(),
		Dependencies: deps,
	}
}

func checkDep(ctx context.Context, pinger DependencyPinger) string {
	if pinger == nil {
		return StatusDisabled
	}
	if err := pinger.Ping(ctx); err != nil {
		return StatusDown
	}
	return StatusOK
}
