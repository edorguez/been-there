package auth

import (
	"context"
	"crypto"
	"crypto/hmac"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/google/uuid"
)

// Common authentication errors.
var (
	ErrAccountDeleted  = errors.New("account deletion pending")
	ErrMissingToken    = errors.New("missing bearer token")
	ErrMalformedToken  = errors.New("malformed jwt token")
	ErrInvalidToken    = errors.New("invalid jwt signature or algorithm")
	ErrExpiredToken    = errors.New("jwt token has expired")
	ErrMissingSubject  = errors.New("jwt token missing subject (sub)")
	ErrUnauthenticated = errors.New("request is not authenticated")
)

// Claims represents verified identity claims extracted from a Clerk session JWT.
type Claims struct {
	ClerkUserID string
	Email       string
	DisplayName string
	AvatarURL   string
}

// AuthenticatedUser represents the verified user resolved in the request context.
type AuthenticatedUser struct {
	ID          uuid.UUID
	ClerkUserID string
	Email       string
	DisplayName string
	AvatarURL   string
}

// TokenVerifier validates a raw Bearer JWT and returns verified Clerk claims.
type TokenVerifier interface {
	Verify(ctx context.Context, rawToken string) (Claims, error)
}

// UserProvisioner resolves or lazily creates a database user for verified Clerk claims.
type UserProvisioner interface {
	EnsureUser(ctx context.Context, claims Claims) (AuthenticatedUser, error)
}

type contextKey struct{}

// WithUser attaches an AuthenticatedUser to a context.
func WithUser(ctx context.Context, user AuthenticatedUser) context.Context {
	return context.WithValue(ctx, contextKey{}, user)
}

// UserFromContext retrieves the AuthenticatedUser from the context, if present.
func UserFromContext(ctx context.Context) (AuthenticatedUser, bool) {
	u, ok := ctx.Value(contextKey{}).(AuthenticatedUser)
	return u, ok
}

// JWTVerifier verifies Clerk JWTs signed with RS256 (PEM public key) or HS256 (secret key).
type JWTVerifier struct {
	rsaPub     *rsa.PublicKey
	hmacSecret []byte
	now        func() time.Time
}

// NewJWTVerifier constructs a JWTVerifier from an optional RSA PEM public key and/or HMAC secret key.
func NewJWTVerifier(pemPublicKey, secretKey string) (*JWTVerifier, error) {
	v := &JWTVerifier{
		now: func() time.Time { return time.Now().UTC() },
	}

	if trimmedPEM := strings.TrimSpace(pemPublicKey); trimmedPEM != "" {
		normalized := strings.ReplaceAll(trimmedPEM, `\n`, "\n")
		block, _ := pem.Decode([]byte(normalized))
		if block == nil {
			return nil, fmt.Errorf("decode clerk pem public key: invalid PEM block")
		}
		pubAny, err := x509.ParsePKIXPublicKey(block.Bytes)
		if err != nil {
			// Fallback to PKCS1 public key format
			pkcs1Pub, pkcs1Err := x509.ParsePKCS1PublicKey(block.Bytes)
			if pkcs1Err != nil {
				return nil, fmt.Errorf("parse clerk rsa public key: %w", err)
			}
			v.rsaPub = pkcs1Pub
		} else {
			rsaPub, ok := pubAny.(*rsa.PublicKey)
			if !ok {
				return nil, fmt.Errorf("clerk public key is not an RSA key")
			}
			v.rsaPub = rsaPub
		}
	}

	if trimmedSecret := strings.TrimSpace(secretKey); trimmedSecret != "" {
		v.hmacSecret = []byte(trimmedSecret)
	}

	return v, nil
}

type jwtHeader struct {
	Alg string `json:"alg"`
	Typ string `json:"typ"`
}

type jwtPayload struct {
	Sub      string `json:"sub"`
	Email    string `json:"email"`
	Name     string `json:"name"`
	FullName string `json:"full_name"`
	ImageURL string `json:"image_url"`
	Picture  string `json:"picture"`
	Exp      *int64 `json:"exp"`
	Nbf      *int64 `json:"nbf"`
}

// Verify parses and cryptographically validates a JWT token string.
func (v *JWTVerifier) Verify(_ context.Context, rawToken string) (Claims, error) {
	parts := strings.Split(strings.TrimSpace(rawToken), ".")
	if len(parts) != 3 {
		return Claims{}, ErrMalformedToken
	}

	headerBytes, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return Claims{}, fmt.Errorf("%w: decode header", ErrMalformedToken)
	}
	var hdr jwtHeader
	if err := json.Unmarshal(headerBytes, &hdr); err != nil {
		return Claims{}, fmt.Errorf("%w: unmarshal header", ErrMalformedToken)
	}

	sigBytes, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return Claims{}, fmt.Errorf("%w: decode signature", ErrMalformedToken)
	}

	signingInput := []byte(parts[0] + "." + parts[1])

	switch hdr.Alg {
	case "RS256":
		if v.rsaPub == nil {
			return Claims{}, ErrInvalidToken
		}
		digest := sha256.Sum256(signingInput)
		if err := rsa.VerifyPKCS1v15(v.rsaPub, crypto.SHA256, digest[:], sigBytes); err != nil {
			return Claims{}, ErrInvalidToken
		}
	case "HS256":
		// RS256 takes strict precedence when configured to prevent algorithm confusion attacks.
		if v.rsaPub != nil || len(v.hmacSecret) == 0 {
			return Claims{}, ErrInvalidToken
		}
		mac := hmac.New(sha256.New, v.hmacSecret)
		mac.Write(signingInput)
		expected := mac.Sum(nil)
		if !hmac.Equal(sigBytes, expected) {
			return Claims{}, ErrInvalidToken
		}
	default:
		return Claims{}, ErrInvalidToken
	}

	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return Claims{}, fmt.Errorf("%w: decode payload", ErrMalformedToken)
	}

	var payload jwtPayload
	if err := json.Unmarshal(payloadBytes, &payload); err != nil {
		return Claims{}, fmt.Errorf("%w: unmarshal payload", ErrMalformedToken)
	}

	nowUnix := v.now().Unix()
	if payload.Exp == nil || nowUnix >= *payload.Exp {
		return Claims{}, ErrExpiredToken
	}
	if payload.Nbf != nil && nowUnix < *payload.Nbf {
		return Claims{}, ErrInvalidToken
	}

	sub := strings.TrimSpace(payload.Sub)
	if sub == "" {
		return Claims{}, ErrMissingSubject
	}

	displayName := strings.TrimSpace(payload.Name)
	if displayName == "" {
		displayName = strings.TrimSpace(payload.FullName)
	}
	avatarURL := strings.TrimSpace(payload.ImageURL)
	if avatarURL == "" {
		avatarURL = strings.TrimSpace(payload.Picture)
	}

	return Claims{
		ClerkUserID: sub,
		Email:       strings.TrimSpace(payload.Email),
		DisplayName: displayName,
		AvatarURL:   avatarURL,
	}, nil
}

// SignHS256 creates a signed HS256 JWT token (used in unit and integration tests).
func SignHS256(secret string, claims map[string]any) (string, error) {
	hdrJSON, err := json.Marshal(jwtHeader{Alg: "HS256", Typ: "JWT"})
	if err != nil {
		return "", err
	}
	payloadJSON, err := json.Marshal(claims)
	if err != nil {
		return "", err
	}

	hdrB64 := base64.RawURLEncoding.EncodeToString(hdrJSON)
	payloadB64 := base64.RawURLEncoding.EncodeToString(payloadJSON)
	signingInput := hdrB64 + "." + payloadB64

	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(signingInput))
	sigB64 := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))

	return signingInput + "." + sigB64, nil
}

// NewHumaAuthMiddleware returns a Huma v2 middleware that verifies Bearer JWTs and lazily provisions the user.
func NewHumaAuthMiddleware(api huma.API, verifier TokenVerifier, provisioner UserProvisioner) func(ctx huma.Context, next func(huma.Context)) {
	return func(ctx huma.Context, next func(huma.Context)) {
		if verifier == nil {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "Authentication verifier is not configured")
			return
		}

		rawAuth := strings.TrimSpace(ctx.Header("Authorization"))
		if rawAuth == "" {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "Missing Authorization header")
			return
		}

		parts := strings.SplitN(rawAuth, " ", 2)
		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") || strings.TrimSpace(parts[1]) == "" {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "Invalid Authorization Bearer header format")
			return
		}

		claims, err := verifier.Verify(ctx.Context(), strings.TrimSpace(parts[1]))
		if err != nil {
			_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "Invalid or expired Clerk token")
			return
		}

		user := AuthenticatedUser{
			ClerkUserID: claims.ClerkUserID,
			Email:       claims.Email,
			DisplayName: claims.DisplayName,
			AvatarURL:   claims.AvatarURL,
		}

		if provisioner != nil {
			provisioned, err := provisioner.EnsureUser(ctx.Context(), claims)
			if errors.Is(err, ErrAccountDeleted) {
				if ctx.Operation().OperationID == "delete-me" {
					ctx.SetStatus(http.StatusAccepted)
					return
				}
				_ = huma.WriteErr(api, ctx, http.StatusUnauthorized, "Account deletion pending")
				return
			}
			if err != nil {
				_ = huma.WriteErr(api, ctx, http.StatusInternalServerError, "Failed to provision authenticated user")
				return
			}
			user = provisioned
		}

		next(huma.WithContext(ctx, WithUser(ctx.Context(), user)))
	}
}
