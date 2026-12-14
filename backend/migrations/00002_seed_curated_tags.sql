-- +goose Up
-- +goose StatementBegin
INSERT INTO tags (slug, tag_group, label_en, label_es, icon, is_curated, user_id)
VALUES
    -- Layer 2: Activities & Offerings
    ('pool', 'activity', 'Pool / Billiards', 'Pool / Billar', '🎱', TRUE, NULL),
    ('bowling', 'activity', 'Bowling', 'Boliche / Bowling', '🎳', TRUE, NULL),
    ('karting', 'activity', 'Karting', 'Karting', '🏎️', TRUE, NULL),
    ('burgers', 'activity', 'Burgers', 'Hamburguesas', '🍔', TRUE, NULL),
    ('sushi', 'activity', 'Sushi', 'Sushi', '🍣', TRUE, NULL),
    ('pizza', 'activity', 'Pizza', 'Pizza', '🍕', TRUE, NULL),
    ('craft_beer', 'activity', 'Craft Beer', 'Cerveza Artesanal', '🍺', TRUE, NULL),
    ('cocktails', 'activity', 'Cocktails', 'Coctelería', '🍸', TRUE, NULL),
    ('live_music', 'activity', 'Live Music', 'Música en Vivo', '🎸', TRUE, NULL),
    ('karaoke', 'activity', 'Karaoke', 'Karaoke', '🎤', TRUE, NULL),
    ('rooftop', 'activity', 'Rooftop', 'Rooftop / Terraza Alta', '🌆', TRUE, NULL),
    ('arcade', 'activity', 'Arcade & Games', 'Arcade y Juegos', '🕹️', TRUE, NULL),
    ('board_games', 'activity', 'Board Games', 'Juegos de Mesa', '🎲', TRUE, NULL),
    ('dancing', 'activity', 'Dancing', 'Para Bailar / Rumba', '💃', TRUE, NULL),
    ('specialty_coffee', 'activity', 'Specialty Coffee', 'Café de Especialidad', '☕', TRUE, NULL),
    ('brunch', 'activity', 'Brunch', 'Brunch', '🥞', TRUE, NULL),
    ('tacos', 'activity', 'Tacos & Mexican', 'Tacos y Mexicana', '🌮', TRUE, NULL),
    ('sports_screens', 'activity', 'Sports Screens', 'Pantallas Deportivas', '📺', TRUE, NULL),

    -- Layer 3: Practical Attributes
    ('valet_parking', 'attribute', 'Valet Parking', 'Valet Parking', '🔑', TRUE, NULL),
    ('reservation_required', 'attribute', 'Reservation Needed', 'Requiere Reserva', '📅', TRUE, NULL),
    ('cover_charge', 'attribute', 'Cover Charge', 'Con Cover / Entrada', '🎟️', TRUE, NULL),
    ('open_late', 'attribute', 'Open Late', 'Abierto Hasta Tarde', '🌙', TRUE, NULL),
    ('good_for_groups', 'attribute', 'Good for Groups', 'Ideal para Grupos', '👯', TRUE, NULL),
    ('date_spot', 'attribute', 'Date Spot', 'Plan de Cita', '🕯️', TRUE, NULL),
    ('outdoor_seating', 'attribute', 'Outdoor Seating', 'Mesas al Aire Libre', '🌿', TRUE, NULL),
    ('pet_friendly', 'attribute', 'Pet Friendly', 'Pet Friendly', '🐾', TRUE, NULL),
    ('wifi', 'attribute', 'Fast Wi-Fi', 'Wi-Fi Rápido', '📶', TRUE, NULL),
    ('safe_parking', 'attribute', 'Safe Parking', 'Estacionamiento Seguro', '🅿️', TRUE, NULL)
ON CONFLICT (slug) WHERE user_id IS NULL
DO UPDATE SET
    tag_group = EXCLUDED.tag_group,
    label_en = EXCLUDED.label_en,
    label_es = EXCLUDED.label_es,
    icon = EXCLUDED.icon;
-- +goose StatementEnd

-- +goose Down
-- +goose StatementBegin
DELETE FROM tags WHERE is_curated = TRUE AND user_id IS NULL;
-- +goose StatementEnd
