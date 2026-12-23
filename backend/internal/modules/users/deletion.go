package users

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type IdentityCleaner interface {
	DeleteIdentity(context.Context, string) error
}
type MediaCleaner interface {
	DeleteUserMedia(context.Context, uuid.UUID) error
}

type deletionQueue interface {
	RequestAccountDeletion(context.Context, sqlcdb.RequestAccountDeletionParams) (int64, error)
	ClaimAccountDeletion(context.Context) (sqlcdb.AccountDeletion, error)
	IdentityDeleted(context.Context, uuid.UUID) error
	FinishAccountDeletion(context.Context, uuid.UUID) error
}

type Deletions struct {
	db         deletionQueue
	identities IdentityCleaner
	media      MediaCleaner
}

func (s *Service) ConfigureDeletions(q *sqlcdb.Queries, identities IdentityCleaner, media MediaCleaner) *Deletions {
	s.deletions = &Deletions{q, identities, media}
	return s.deletions
}

func (d *Deletions) request(ctx context.Context, u auth.AuthenticatedUser) error {
	rows, err := d.db.RequestAccountDeletion(ctx, sqlcdb.RequestAccountDeletionParams{UserID: u.ID, ClerkUserID: u.ClerkUserID})
	if err != nil {
		return fmt.Errorf("request deletion: %w", err)
	}
	if rows != 1 {
		return ErrUserNotFound
	}
	return nil
}

// Run processes durable jobs. A failed lease becomes eligible again after two minutes.
func (d *Deletions) Run(ctx context.Context) {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			work, cancel := context.WithTimeout(ctx, 90*time.Second)
			err := d.process(work)
			cancel()
			if err != nil {
				slog.Error("account cleanup will retry", "error", err)
			}
		}
	}
}

func (d *Deletions) process(ctx context.Context) error {
	job, err := d.db.ClaimAccountDeletion(ctx)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("lease deletion: %w", err)
	}
	if !job.IdentityDeleted {
		if err := d.identities.DeleteIdentity(ctx, job.ClerkUserID); err != nil {
			return fmt.Errorf("remove identity: %w", err)
		}
		// The final sweep waits out the 15-minute upload URLs and short-lived session tokens.
		if err := d.db.IdentityDeleted(ctx, job.UserID); err != nil {
			return fmt.Errorf("schedule media sweep: %w", err)
		}
		return nil
	}
	if err := d.media.DeleteUserMedia(ctx, job.UserID); err != nil {
		return fmt.Errorf("delete account media: %w", err)
	}
	if err := d.db.FinishAccountDeletion(ctx, job.UserID); err != nil {
		return fmt.Errorf("complete deletion: %w", err)
	}
	return nil
}
