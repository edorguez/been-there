-- +goose Up
-- +goose StatementBegin
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users table (synced lazily/JIT from Clerk JWT)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clerk_user_id TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL DEFAULT '',
    display_name TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    preferred_language TEXT NOT NULL DEFAULT 'es-419'
        CHECK (preferred_language IN ('es-419', 'en-US')),
    default_currency TEXT NOT NULL DEFAULT 'USD'
        CHECK (char_length(default_currency) = 3),
    default_city TEXT NOT NULL DEFAULT 'Caracas',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Personal Places table (strict per-user ownership isolation)
CREATE TABLE IF NOT EXISTS places (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    status TEXT NOT NULL DEFAULT 'want_to_go'
        CHECK (status IN ('been_there', 'want_to_go')),
    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    latitude DOUBLE PRECISION NOT NULL
        CHECK (latitude >= -90.0 AND latitude <= 90.0),
    longitude DOUBLE PRECISION NOT NULL
        CHECK (longitude >= -180.0 AND longitude <= 180.0),
    location GEOGRAPHY(POINT, 4326) NOT NULL,
    city TEXT NOT NULL DEFAULT 'Caracas',
    neighborhood TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    primary_category TEXT NOT NULL
        CHECK (primary_category IN (
            'bar',
            'nightclub',
            'restaurant',
            'fast_food',
            'cafe',
            'cinema',
            'entertainment',
            'live_music',
            'outdoors',
            'other'
        )),
    price_tier SMALLINT
        CHECK (price_tier IS NULL OR (price_tier >= 1 AND price_tier <= 4)),
    avg_price_per_person DOUBLE PRECISION
        CHECK (avg_price_per_person IS NULL OR avg_price_per_person >= 0),
    currency TEXT NOT NULL DEFAULT 'USD'
        CHECK (char_length(currency) = 3),
    verdict TEXT
        CHECK (verdict IS NULL OR verdict IN ('must_return', 'solid', 'skip')),
    notes TEXT NOT NULL DEFAULT '',
    visit_count INTEGER NOT NULL DEFAULT 0
        CHECK (visit_count >= 0),
    last_visited_at TIMESTAMPTZ,
    opening_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
    menu_url TEXT NOT NULL DEFAULT '',
    external_links JSONB NOT NULL DEFAULT '{}'::jsonb,
    google_place_id TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PostGIS spatial GIST indexes for radius (ST_DWithin) and bounding-box (ST_MakeEnvelope) queries
CREATE INDEX IF NOT EXISTS idx_places_location_gist
    ON places USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_places_location_geom_gist
    ON places USING GIST ((location::geometry));

-- pg_trgm GIN indexes for fast typo-tolerant fuzzy text search on place name & neighborhood (zona)
CREATE INDEX IF NOT EXISTS idx_places_name_trgm
    ON places USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_places_neighborhood_trgm
    ON places USING GIN (neighborhood gin_trgm_ops);

-- B-tree composite indexes for per-user filtering
CREATE INDEX IF NOT EXISTS idx_places_user_status
    ON places (user_id, status);
CREATE INDEX IF NOT EXISTS idx_places_user_city
    ON places (user_id, lower(city));
CREATE INDEX IF NOT EXISTS idx_places_user_category
    ON places (user_id, primary_category);
CREATE INDEX IF NOT EXISTS idx_places_user_favorite
    ON places (user_id, is_favorite);

-- 3. Tags table (curated bilingual Layer 2 activity & Layer 3 attribute tags + custom user tags)
CREATE TABLE IF NOT EXISTS tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    slug TEXT NOT NULL CHECK (char_length(trim(slug)) > 0),
    tag_group TEXT NOT NULL
        CHECK (tag_group IN ('activity', 'attribute', 'custom')),
    label_en TEXT NOT NULL CHECK (char_length(trim(label_en)) > 0),
    label_es TEXT NOT NULL CHECK (char_length(trim(label_es)) > 0),
    icon TEXT NOT NULL DEFAULT '',
    is_curated BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tags_curated_vs_custom CHECK (
        (is_curated = TRUE AND user_id IS NULL AND tag_group IN ('activity', 'attribute'))
        OR (is_curated = FALSE AND user_id IS NOT NULL AND tag_group = 'custom')
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tags_curated_slug
    ON tags (slug) WHERE user_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_tags_user_slug
    ON tags (user_id, slug) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tags_user_group
    ON tags (user_id, tag_group);

-- 4. Place <-> Tag M2M relation
CREATE TABLE IF NOT EXISTS place_tags (
    place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (place_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_place_tags_tag_place
    ON place_tags (tag_id, place_id);

-- 5. Place & Menu Photos (stored in RustFS locally / Cloudflare R2 in production, or imported URLs)
CREATE TABLE IF NOT EXISTS place_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    object_key TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL CHECK (char_length(trim(url)) > 0),
    kind TEXT NOT NULL DEFAULT 'place'
        CHECK (kind IN ('place', 'menu')),
    caption TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_place_photos_place_order
    ON place_photos (place_id, kind, sort_order, created_at);

-- 6. Personal Curated Lists / Collections
CREATE TABLE IF NOT EXISTS lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    description TEXT NOT NULL DEFAULT '',
    emoji TEXT NOT NULL DEFAULT '📍',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lists_user_id
    ON lists (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS list_places (
    list_id UUID NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
    place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
    added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (list_id, place_id)
);

CREATE INDEX IF NOT EXISTS idx_list_places_place_id
    ON list_places (place_id);

-- 7. Async Enrichment Jobs (Gemini Vision Instagram/Menu extraction & Google Maps URL resolution)
CREATE TABLE IF NOT EXISTS enrichment_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL
        CHECK (source_type IN ('instagram_screenshot', 'menu_screenshot', 'google_maps_link')),
    source_object_key TEXT NOT NULL DEFAULT '',
    source_url TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    extracted_draft JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_enrichment_jobs_user_status
    ON enrichment_jobs (user_id, status, created_at DESC);
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DROP TABLE IF EXISTS enrichment_jobs;
DROP TABLE IF EXISTS list_places;
DROP TABLE IF EXISTS lists;
DROP TABLE IF EXISTS place_photos;
DROP TABLE IF EXISTS place_tags;
DROP TABLE IF EXISTS tags;
DROP TABLE IF EXISTS places;
DROP TABLE IF EXISTS users;
-- +goose StatementEnd
