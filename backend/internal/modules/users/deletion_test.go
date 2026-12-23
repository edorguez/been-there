package users

import (
	"context"
	"errors"
	"testing"

	"github.com/edorguez/been-there/backend/internal/platform/db/sqlcdb"
	"github.com/google/uuid"
)

type cleanupFixture struct {
	deletionQueue
	job      sqlcdb.AccountDeletion
	fail     bool
	finished bool
}

func (f *cleanupFixture) ClaimAccountDeletion(context.Context) (sqlcdb.AccountDeletion, error) {
	return f.job, nil
}
func (f *cleanupFixture) DeleteIdentity(_ context.Context, id string) error {
	if f.fail || id != f.job.ClerkUserID {
		return errors.New("identity unavailable")
	}
	return nil
}
func (f *cleanupFixture) IdentityDeleted(_ context.Context, id uuid.UUID) error {
	if id != f.job.UserID {
		return errors.New("wrong user")
	}
	f.job.IdentityDeleted = true
	return nil
}
func (f *cleanupFixture) DeleteUserMedia(_ context.Context, id uuid.UUID) error {
	if !f.job.IdentityDeleted || f.fail || id != f.job.UserID {
		return errors.New("storage unavailable")
	}
	return nil
}
func (f *cleanupFixture) FinishAccountDeletion(_ context.Context, id uuid.UUID) error {
	f.finished = id == f.job.UserID
	return nil
}

func TestDeletionRetries(t *testing.T) {
	f := &cleanupFixture{job: sqlcdb.AccountDeletion{UserID: uuid.New(), ClerkUserID: "user_example"}}
	worker := Deletions{db: f, identities: f, media: f}
	for _, tc := range []struct {
		name                    string
		fail, deleted, finished bool
	}{
		{"Clerk outage", true, false, false},
		{"identity removed", false, true, false},
		{"storage outage", true, true, false},
		{"storage cleared", false, true, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			f.fail = tc.fail
			if err := worker.process(context.Background()); (err != nil) != tc.fail || f.job.IdentityDeleted != tc.deleted || f.finished != tc.finished {
				t.Fatalf("process: err=%v deleted=%v finished=%v", err, f.job.IdentityDeleted, f.finished)
			}
		})
	}
}
