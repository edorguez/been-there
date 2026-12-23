package auth

import (
	"context"
	"fmt"
	"net/http"
	"regexp"
	"time"
)

var clerkIDPattern = regexp.MustCompile("^user_[A-Za-z0-9_-]+$")

// ClerkAdmin uses the server secret only against Clerk's fixed origin.
type ClerkAdmin struct{ Secret string }

func (c ClerkAdmin) DeleteIdentity(ctx context.Context, id string) error {
	if !clerkIDPattern.MatchString(id) || c.Secret == "" {
		return fmt.Errorf("invalid Clerk deletion configuration")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, "https://api.clerk.com/v1/users/"+id, nil)
	if err != nil {
		return fmt.Errorf("create Clerk request: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+c.Secret)
	client := http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	resp, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("contact Clerk: %w", err)
	}
	if err := resp.Body.Close(); err != nil {
		return fmt.Errorf("close Clerk response: %w", err)
	}
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusNotFound {
		return fmt.Errorf("unexpected Clerk deletion status %d", resp.StatusCode)
	}
	return nil
}
