package auth_test

import (
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"testing"
	"time"

	"github.com/edorguez/been-there/backend/internal/platform/auth"
)

func signRS256(t *testing.T, priv *rsa.PrivateKey, claims map[string]any) string {
	t.Helper()
	hdrJSON, err := json.Marshal(map[string]string{"alg": "RS256", "typ": "JWT"})
	if err != nil {
		t.Fatalf("marshal header: %v", err)
	}
	payloadJSON, err := json.Marshal(claims)
	if err != nil {
		t.Fatalf("marshal payload: %v", err)
	}
	hdrB64 := base64.RawURLEncoding.EncodeToString(hdrJSON)
	payloadB64 := base64.RawURLEncoding.EncodeToString(payloadJSON)
	signingInput := hdrB64 + "." + payloadB64

	digest := sha256.Sum256([]byte(signingInput))
	sig, err := rsa.SignPKCS1v15(rand.Reader, priv, crypto.SHA256, digest[:])
	if err != nil {
		t.Fatalf("rsa sign: %v", err)
	}
	return signingInput + "." + base64.RawURLEncoding.EncodeToString(sig)
}

func TestJWTVerifier_RS256_And_HS256(t *testing.T) {
	privKey, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatalf("generate rsa key: %v", err)
	}
	pubDER, err := x509.MarshalPKIXPublicKey(&privKey.PublicKey)
	if err != nil {
		t.Fatalf("marshal public key: %v", err)
	}
	pubPEM := string(pem.EncodeToMemory(&pem.Block{Type: "PUBLIC KEY", Bytes: pubDER}))

	const testHMACKey = "unit-test-hmac-signing-key"

	rsaVerifier, err := auth.NewJWTVerifier(pubPEM, testHMACKey)
	if err != nil {
		t.Fatalf("NewJWTVerifier(rsa) failed: %v", err)
	}

	hmacVerifier, err := auth.NewJWTVerifier("", testHMACKey)
	if err != nil {
		t.Fatalf("NewJWTVerifier(hmac) failed: %v", err)
	}

	futureExp := time.Now().Add(15 * time.Minute).Unix()
	pastExp := time.Now().Add(-5 * time.Minute).Unix()

	t.Run("verifies valid RS256 Clerk JWT", func(t *testing.T) {
		token := signRS256(t, privKey, map[string]any{
			"sub":       "user_clerk_rs256_001",
			"email":     "ed@beenthere.app",
			"full_name": "Eduardo R.",
			"image_url": "https://img.clerk.com/avatar.png",
			"exp":       futureExp,
		})
		claims, err := rsaVerifier.Verify(context.Background(), token)
		if err != nil {
			t.Fatalf("expected valid RS256 token, got error: %v", err)
		}
		if claims.ClerkUserID != "user_clerk_rs256_001" || claims.Email != "ed@beenthere.app" || claims.DisplayName != "Eduardo R." {
			t.Fatalf("unexpected claims: %+v", claims)
		}
	})

	t.Run("rejects HS256 token when RS256 public key is configured (algorithm confusion defense)", func(t *testing.T) {
		hsToken, err := auth.SignHS256(testHMACKey, map[string]any{
			"sub": "user_attacker",
			"exp": futureExp,
		})
		if err != nil {
			t.Fatalf("SignHS256: %v", err)
		}
		if _, err := rsaVerifier.Verify(context.Background(), hsToken); !errors.Is(err, auth.ErrInvalidToken) {
			t.Fatalf("expected ErrInvalidToken on algorithm confusion attempt, got: %v", err)
		}
	})

	t.Run("verifies valid HS256 token when only secret key is configured", func(t *testing.T) {
		hsToken, err := auth.SignHS256(testHMACKey, map[string]any{
			"sub":   "user_clerk_hs256_002",
			"email": "caracas@beenthere.app",
			"name":  "Caracas Explorer",
			"exp":   futureExp,
		})
		if err != nil {
			t.Fatalf("SignHS256: %v", err)
		}
		claims, err := hmacVerifier.Verify(context.Background(), hsToken)
		if err != nil {
			t.Fatalf("expected valid HS256 token, got: %v", err)
		}
		if claims.ClerkUserID != "user_clerk_hs256_002" {
			t.Fatalf("unexpected ClerkUserID: %s", claims.ClerkUserID)
		}
	})

	t.Run("rejects expired token", func(t *testing.T) {
		hsToken, _ := auth.SignHS256(testHMACKey, map[string]any{
			"sub": "user_expired",
			"exp": pastExp,
		})
		if _, err := hmacVerifier.Verify(context.Background(), hsToken); !errors.Is(err, auth.ErrExpiredToken) {
			t.Fatalf("expected ErrExpiredToken, got: %v", err)
		}
	})

	t.Run("rejects tampered signature", func(t *testing.T) {
		hsToken, _ := auth.SignHS256("wrong_secret", map[string]any{
			"sub": "user_tampered",
			"exp": futureExp,
		})
		if _, err := hmacVerifier.Verify(context.Background(), hsToken); !errors.Is(err, auth.ErrInvalidToken) {
			t.Fatalf("expected ErrInvalidToken, got: %v", err)
		}
	})

	t.Run("rejects token missing sub claim", func(t *testing.T) {
		hsToken, _ := auth.SignHS256(testHMACKey, map[string]any{
			"email": "nosub@example.com",
			"exp":   futureExp,
		})
		if _, err := hmacVerifier.Verify(context.Background(), hsToken); !errors.Is(err, auth.ErrMissingSubject) {
			t.Fatalf("expected ErrMissingSubject, got: %v", err)
		}
	})
}
