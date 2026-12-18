-- name: CreatePlace :one
INSERT INTO places (
    user_id,
    name,
    status,
    is_favorite,
    latitude,
    longitude,
    location,
    city,
    neighborhood,
    address,
    primary_category,
    price_tier,
    avg_price_per_person,
    currency,
    verdict,
    notes,
    visit_count,
    last_visited_at,
    opening_hours,
    menu_url,
    external_links,
    google_place_id
) VALUES (
    @user_id,
    @name,
    @status,
    @is_favorite,
    @latitude,
    @longitude,
    ST_SetSRID(ST_MakePoint(@longitude::double precision, @latitude::double precision), 4326)::geography,
    @city,
    @neighborhood,
    @address,
    @primary_category,
    sqlc.narg('price_tier')::smallint,
    sqlc.narg('avg_price_per_person')::double precision,
    @currency,
    sqlc.narg('verdict')::text,
    @notes,
    @visit_count,
    sqlc.narg('last_visited_at')::timestamptz,
    @opening_hours,
    @menu_url,
    @external_links,
    @google_place_id
)
RETURNING
    id,
    user_id,
    name,
    status,
    is_favorite,
    latitude,
    longitude,
    city,
    neighborhood,
    address,
    primary_category,
    price_tier,
    avg_price_per_person,
    currency,
    verdict,
    notes,
    visit_count,
    last_visited_at,
    opening_hours,
    menu_url,
    external_links,
    google_place_id,
    created_at,
    updated_at;

-- name: GetPlaceByID :one
SELECT
    id,
    user_id,
    name,
    status,
    is_favorite,
    latitude,
    longitude,
    city,
    neighborhood,
    address,
    primary_category,
    price_tier,
    avg_price_per_person,
    currency,
    verdict,
    notes,
    visit_count,
    last_visited_at,
    opening_hours,
    menu_url,
    external_links,
    google_place_id,
    created_at,
    updated_at
FROM places
WHERE id = @id
  AND user_id = @user_id;

-- name: UpdatePlace :one
UPDATE places
SET
    name = @name,
    status = @status,
    is_favorite = @is_favorite,
    latitude = @latitude,
    longitude = @longitude,
    location = ST_SetSRID(ST_MakePoint(@longitude::double precision, @latitude::double precision), 4326)::geography,
    city = @city,
    neighborhood = @neighborhood,
    address = @address,
    primary_category = @primary_category,
    price_tier = sqlc.narg('price_tier')::smallint,
    avg_price_per_person = sqlc.narg('avg_price_per_person')::double precision,
    currency = @currency,
    verdict = sqlc.narg('verdict')::text,
    notes = @notes,
    visit_count = @visit_count,
    last_visited_at = sqlc.narg('last_visited_at')::timestamptz,
    opening_hours = @opening_hours,
    menu_url = @menu_url,
    external_links = @external_links,
    google_place_id = @google_place_id,
    updated_at = NOW()
WHERE id = @id
  AND user_id = @user_id
RETURNING
    id,
    user_id,
    name,
    status,
    is_favorite,
    latitude,
    longitude,
    city,
    neighborhood,
    address,
    primary_category,
    price_tier,
    avg_price_per_person,
    currency,
    verdict,
    notes,
    visit_count,
    last_visited_at,
    opening_hours,
    menu_url,
    external_links,
    google_place_id,
    created_at,
    updated_at;

-- name: DeletePlace :execrows
DELETE FROM places
WHERE id = @id
  AND user_id = @user_id;

-- name: SearchPlaces :many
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
    COALESCE(
        CASE
            WHEN sqlc.narg('near_lat')::double precision IS NOT NULL
             AND sqlc.narg('near_lng')::double precision IS NOT NULL
            THEN ST_Distance(
                p.location,
                ST_SetSRID(ST_MakePoint(sqlc.narg('near_lng')::double precision, sqlc.narg('near_lat')::double precision), 4326)::geography
            )
            ELSE 0
        END,
        0
    )::double precision AS distance_meters
FROM places p
WHERE p.user_id = @user_id
  AND (sqlc.narg('status')::text IS NULL OR p.status = sqlc.narg('status')::text)
  AND (sqlc.narg('is_favorite')::boolean IS NULL OR p.is_favorite = sqlc.narg('is_favorite')::boolean)
  AND (sqlc.narg('city')::text IS NULL OR lower(p.city) = lower(sqlc.narg('city')::text))
  AND (sqlc.narg('neighborhood')::text IS NULL OR lower(p.neighborhood) = lower(sqlc.narg('neighborhood')::text))
  AND (sqlc.narg('primary_category')::text IS NULL OR p.primary_category = sqlc.narg('primary_category')::text)
  AND (sqlc.narg('verdict')::text IS NULL OR p.verdict = sqlc.narg('verdict')::text)
  AND (sqlc.narg('max_price_tier')::smallint IS NULL OR (p.price_tier IS NOT NULL AND p.price_tier <= sqlc.narg('max_price_tier')::smallint))
  AND (sqlc.narg('max_price_per_person')::double precision IS NULL OR (p.avg_price_per_person IS NOT NULL AND p.avg_price_per_person <= sqlc.narg('max_price_per_person')::double precision))
  AND (
      sqlc.narg('min_lat')::double precision IS NULL
      OR sqlc.narg('max_lat')::double precision IS NULL
      OR sqlc.narg('min_lng')::double precision IS NULL
      OR sqlc.narg('max_lng')::double precision IS NULL
      OR p.location::geometry && ST_MakeEnvelope(
          sqlc.narg('min_lng')::double precision,
          sqlc.narg('min_lat')::double precision,
          sqlc.narg('max_lng')::double precision,
          sqlc.narg('max_lat')::double precision,
          4326
      )
  )
  AND (
      sqlc.narg('near_lat')::double precision IS NULL
      OR sqlc.narg('near_lng')::double precision IS NULL
      OR sqlc.narg('radius_meters')::double precision IS NULL
      OR ST_DWithin(
          p.location,
          ST_SetSRID(ST_MakePoint(sqlc.narg('near_lng')::double precision, sqlc.narg('near_lat')::double precision), 4326)::geography,
          sqlc.narg('radius_meters')::double precision
      )
  )
  AND (
      sqlc.narg('search_query')::text IS NULL
      OR sqlc.narg('search_query')::text = ''
      OR strpos(lower(p.name), lower(sqlc.narg('search_query')::text)) > 0
      OR strpos(lower(p.neighborhood), lower(sqlc.narg('search_query')::text)) > 0
      OR word_similarity(sqlc.narg('search_query')::text, p.name) >= 0.35
      OR similarity(p.name, sqlc.narg('search_query')::text) >= 0.25
  )
  AND (
      cardinality(@tag_slugs::text[]) = 0
      OR (
          @tag_match_all::boolean = FALSE
          AND EXISTS (
              SELECT 1
              FROM place_tags pt
              JOIN tags t ON t.id = pt.tag_id
              WHERE pt.place_id = p.id
                AND (t.user_id IS NULL OR t.user_id = @user_id)
                AND t.slug = ANY(@tag_slugs::text[])
          )
      )
      OR (
          @tag_match_all::boolean = TRUE
          AND (
              SELECT COUNT(DISTINCT t.slug)
              FROM place_tags pt
              JOIN tags t ON t.id = pt.tag_id
              WHERE pt.place_id = p.id
                AND (t.user_id IS NULL OR t.user_id = @user_id)
                AND t.slug = ANY(@tag_slugs::text[])
          ) = cardinality(@tag_slugs::text[])
      )
  )
ORDER BY
    CASE
        WHEN sqlc.narg('search_query')::text IS NOT NULL AND sqlc.narg('search_query')::text <> ''
        THEN GREATEST(
            word_similarity(sqlc.narg('search_query')::text, p.name),
            similarity(p.name, sqlc.narg('search_query')::text)
        )
        ELSE 0
    END DESC,
    CASE
        WHEN sqlc.narg('near_lat')::double precision IS NOT NULL
         AND sqlc.narg('near_lng')::double precision IS NOT NULL
        THEN ST_Distance(
            p.location,
            ST_SetSRID(ST_MakePoint(sqlc.narg('near_lng')::double precision, sqlc.narg('near_lat')::double precision), 4326)::geography
        )
        ELSE 0
    END ASC,
    p.is_favorite DESC,
    p.created_at DESC
LIMIT @limit_count
OFFSET @offset_count;

-- name: CreatePlacePhoto :one
INSERT INTO place_photos (
    place_id,
    user_id,
    object_key,
    url,
    kind,
    caption,
    sort_order
)
SELECT
    p.id,
    @user_id,
    @object_key,
    @url,
    @kind,
    @caption,
    @sort_order
FROM places p
WHERE p.id = @place_id
  AND p.user_id = @user_id
RETURNING
    id,
    place_id,
    user_id,
    object_key,
    url,
    kind,
    caption,
    sort_order,
    created_at;

-- name: ListPlacePhotos :many
SELECT
    pp.id,
    pp.place_id,
    pp.user_id,
    pp.object_key,
    pp.url,
    pp.kind,
    pp.caption,
    pp.sort_order,
    pp.created_at
FROM place_photos pp
JOIN places p ON p.id = pp.place_id
WHERE pp.place_id = @place_id
  AND p.user_id = @user_id
ORDER BY
    pp.kind ASC,
    pp.sort_order ASC,
    pp.created_at ASC;

-- name: ListPhotosByPlaceIDs :many
SELECT
    pp.id,
    pp.place_id,
    pp.user_id,
    pp.object_key,
    pp.url,
    pp.kind,
    pp.caption,
    pp.sort_order,
    pp.created_at
FROM place_photos pp
JOIN places p ON p.id = pp.place_id
WHERE pp.place_id = ANY(@place_ids::uuid[])
  AND p.user_id = @user_id
ORDER BY
    pp.place_id,
    pp.kind ASC,
    pp.sort_order ASC,
    pp.created_at ASC;

-- name: GetPlacePhotoByID :one
SELECT
    id,
    place_id,
    user_id,
    object_key,
    url,
    kind,
    caption,
    sort_order,
    created_at
FROM place_photos
WHERE id = @id
  AND place_id = @place_id
  AND user_id = @user_id;

-- name: DeletePlacePhoto :execrows
DELETE FROM place_photos
WHERE id = @id
  AND place_id = @place_id
  AND user_id = @user_id;
