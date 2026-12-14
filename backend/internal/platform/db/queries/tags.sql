-- name: ListTagsForUser :many
SELECT
    id,
    user_id,
    slug,
    tag_group,
    label_en,
    label_es,
    icon,
    is_curated,
    created_at
FROM tags
WHERE user_id IS NULL OR user_id = @user_id
ORDER BY
    is_curated DESC,
    tag_group ASC,
    slug ASC;

-- name: GetTagByIDForUser :one
SELECT
    id,
    user_id,
    slug,
    tag_group,
    label_en,
    label_es,
    icon,
    is_curated,
    created_at
FROM tags
WHERE id = @id
  AND (user_id IS NULL OR user_id = @user_id);

-- name: GetTagBySlugForUser :one
SELECT
    id,
    user_id,
    slug,
    tag_group,
    label_en,
    label_es,
    icon,
    is_curated,
    created_at
FROM tags
WHERE slug = @slug
  AND (user_id IS NULL OR user_id = @user_id)
ORDER BY is_curated DESC
LIMIT 1;

-- name: CreateCustomTag :one
INSERT INTO tags (
    user_id,
    slug,
    tag_group,
    label_en,
    label_es,
    icon,
    is_curated
) VALUES (
    @user_id,
    @slug,
    'custom',
    @label_en,
    @label_es,
    @icon,
    FALSE
)
RETURNING
    id,
    user_id,
    slug,
    tag_group,
    label_en,
    label_es,
    icon,
    is_curated,
    created_at;

-- name: UpdateCustomTag :one
UPDATE tags
SET
    slug = @slug,
    label_en = @label_en,
    label_es = @label_es,
    icon = @icon
WHERE id = @id
  AND user_id = @user_id
  AND is_curated = FALSE
RETURNING
    id,
    user_id,
    slug,
    tag_group,
    label_en,
    label_es,
    icon,
    is_curated,
    created_at;

-- name: DeleteCustomTag :execrows
DELETE FROM tags
WHERE id = @id
  AND user_id = @user_id
  AND is_curated = FALSE;

-- name: AddTagToPlace :exec
INSERT INTO place_tags (place_id, tag_id)
SELECT p.id, t.id
FROM places p
JOIN tags t ON t.id = @tag_id
WHERE p.id = @place_id
  AND p.user_id = @user_id
  AND (t.user_id IS NULL OR t.user_id = @user_id)
ON CONFLICT (place_id, tag_id) DO NOTHING;

-- name: RemoveTagFromPlace :exec
DELETE FROM place_tags pt
USING places p
WHERE pt.place_id = p.id
  AND pt.place_id = @place_id
  AND pt.tag_id = @tag_id
  AND p.user_id = @user_id;

-- name: ClearPlaceTags :exec
DELETE FROM place_tags pt
USING places p
WHERE pt.place_id = p.id
  AND pt.place_id = @place_id
  AND p.user_id = @user_id;

-- name: ListTagsByPlaceID :many
SELECT
    t.id,
    t.user_id,
    t.slug,
    t.tag_group,
    t.label_en,
    t.label_es,
    t.icon,
    t.is_curated,
    t.created_at
FROM place_tags pt
JOIN tags t ON t.id = pt.tag_id
JOIN places p ON p.id = pt.place_id
WHERE pt.place_id = @place_id
  AND p.user_id = @user_id
ORDER BY
    t.is_curated DESC,
    t.tag_group ASC,
    t.slug ASC;

-- name: ListTagsByPlaceIDs :many
SELECT
    pt.place_id,
    t.id,
    t.user_id,
    t.slug,
    t.tag_group,
    t.label_en,
    t.label_es,
    t.icon,
    t.is_curated,
    t.created_at
FROM place_tags pt
JOIN tags t ON t.id = pt.tag_id
JOIN places p ON p.id = pt.place_id
WHERE pt.place_id = ANY(@place_ids::uuid[])
  AND p.user_id = @user_id
ORDER BY
    pt.place_id,
    t.is_curated DESC,
    t.tag_group ASC,
    t.slug ASC;
