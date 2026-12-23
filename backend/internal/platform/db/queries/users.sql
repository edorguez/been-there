-- name: UpsertUserByClerkID :one
INSERT INTO users (
    clerk_user_id,
    email,
    display_name,
    avatar_url,
    preferred_language,
    default_currency,
    default_city
) VALUES (
    @clerk_user_id,
    @email,
    @display_name,
    @avatar_url,
    COALESCE(sqlc.narg('preferred_language')::text, 'es-419'),
    COALESCE(sqlc.narg('default_currency')::text, 'USD'),
    COALESCE(sqlc.narg('default_city')::text, 'Caracas')
)
ON CONFLICT (clerk_user_id) DO UPDATE SET
    email = CASE
        WHEN EXCLUDED.email <> '' THEN EXCLUDED.email
        ELSE users.email
    END,
    display_name = CASE
        WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name
        ELSE users.display_name
    END,
    avatar_url = CASE
        WHEN EXCLUDED.avatar_url <> '' THEN EXCLUDED.avatar_url
        ELSE users.avatar_url
    END,
    updated_at = NOW()
RETURNING
    id,
    clerk_user_id,
    email,
    display_name,
    avatar_url,
    preferred_language,
    default_currency,
    default_city,
    created_at,
    updated_at;

-- name: GetUserByClerkID :one
SELECT
    id,
    clerk_user_id,
    email,
    display_name,
    avatar_url,
    preferred_language,
    default_currency,
    default_city,
    created_at,
    updated_at
FROM users
WHERE clerk_user_id = @clerk_user_id;

-- name: GetUserByID :one
SELECT
    id,
    clerk_user_id,
    email,
    display_name,
    avatar_url,
    preferred_language,
    default_currency,
    default_city,
    created_at,
    updated_at
FROM users
WHERE id = @id;

-- name: UpdateUserPreferences :one
UPDATE users
SET
    display_name = COALESCE(sqlc.narg('display_name')::text, display_name),
    preferred_language = COALESCE(sqlc.narg('preferred_language')::text, preferred_language),
    default_currency = COALESCE(sqlc.narg('default_currency')::text, default_currency),
    default_city = COALESCE(sqlc.narg('default_city')::text, default_city),
    updated_at = NOW()
WHERE id = @id
RETURNING
    id,
    clerk_user_id,
    email,
    display_name,
    avatar_url,
    preferred_language,
    default_currency,
    default_city,
    created_at,
    updated_at;

-- name: RequestAccountDeletion :execrows
WITH removed AS (
    DELETE FROM users WHERE users.id = @user_id AND users.clerk_user_id = @clerk_user_id
    RETURNING id, clerk_user_id
)
INSERT INTO account_deletions (user_id, clerk_user_id)
SELECT id, clerk_user_id FROM removed;

-- name: ClaimAccountDeletion :one
UPDATE account_deletions SET next_attempt = NOW() + INTERVAL '2 minutes'
WHERE user_id = (
    SELECT d.user_id FROM account_deletions d WHERE d.next_attempt <= NOW()
    ORDER BY d.next_attempt LIMIT 1 FOR UPDATE SKIP LOCKED
)
RETURNING *;

-- name: IdentityDeleted :exec
UPDATE account_deletions SET identity_deleted = TRUE, next_attempt = NOW() + INTERVAL '20 minutes'
WHERE user_id = @user_id;

-- name: FinishAccountDeletion :exec
DELETE FROM account_deletions WHERE user_id = @user_id;
