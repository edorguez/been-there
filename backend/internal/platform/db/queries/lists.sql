-- name: CreateList :one
INSERT INTO lists (
    user_id,
    name,
    description,
    emoji
) VALUES (
    @user_id,
    @name,
    @description,
    @emoji
)
RETURNING
    id,
    user_id,
    name,
    description,
    emoji,
    created_at,
    updated_at;

-- name: ListUserLists :many
SELECT
    l.id,
    l.user_id,
    l.name,
    l.description,
    l.emoji,
    l.created_at,
    l.updated_at,
    COUNT(lp.place_id)::integer AS place_count
FROM lists l
LEFT JOIN list_places lp ON lp.list_id = l.id
WHERE l.user_id = @user_id
GROUP BY l.id
ORDER BY l.created_at DESC;

-- name: GetListByID :one
SELECT
    l.id,
    l.user_id,
    l.name,
    l.description,
    l.emoji,
    l.created_at,
    l.updated_at,
    COUNT(lp.place_id)::integer AS place_count
FROM lists l
LEFT JOIN list_places lp ON lp.list_id = l.id
WHERE l.id = @id
  AND l.user_id = @user_id
GROUP BY l.id;

-- name: UpdateList :one
UPDATE lists
SET
    name = @name,
    description = @description,
    emoji = @emoji,
    updated_at = NOW()
WHERE id = @id
  AND user_id = @user_id
RETURNING
    id,
    user_id,
    name,
    description,
    emoji,
    created_at,
    updated_at;

-- name: DeleteList :execrows
DELETE FROM lists
WHERE id = @id
  AND user_id = @user_id;

-- name: AddPlaceToList :execrows
INSERT INTO list_places (list_id, place_id)
SELECT l.id, p.id
FROM lists l
JOIN places p ON p.id = @place_id
WHERE l.id = @list_id
  AND l.user_id = @user_id
  AND p.user_id = @user_id
ON CONFLICT (list_id, place_id) DO NOTHING;

-- name: RemovePlaceFromList :execrows
DELETE FROM list_places lp
USING lists l
WHERE lp.list_id = l.id
  AND lp.list_id = @list_id
  AND lp.place_id = @place_id
  AND l.user_id = @user_id;

-- name: ListPlacesInList :many
SELECT
    p.id,
    p.user_id,
    p.name,
    p.status,
    p.is_favorite,
    p.latitude,
    p.longitude,
    p.city,
    p.neighborhood,
    p.address,
    p.primary_category,
    p.price_tier,
    p.avg_price_per_person,
    p.currency,
    p.verdict,
    p.notes,
    p.visit_count,
    p.last_visited_at,
    p.opening_hours,
    p.menu_url,
    p.external_links,
    p.google_place_id,
    p.created_at,
    p.updated_at,
    lp.added_at
FROM list_places lp
JOIN lists l ON l.id = lp.list_id
JOIN places p ON p.id = lp.place_id
WHERE lp.list_id = @list_id
  AND l.user_id = @user_id
  AND p.user_id = @user_id
ORDER BY lp.added_at DESC;
