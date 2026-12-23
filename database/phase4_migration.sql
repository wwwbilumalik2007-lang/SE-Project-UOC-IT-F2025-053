-- Phase 4: product ratings & reviews upgrade (photos, helpful votes)
-- This also runs automatically the first time a product page is opened.
ALTER TABLE reviews
    ADD COLUMN IF NOT EXISTS review_photo_url VARCHAR(255) NULL,
    ADD COLUMN IF NOT EXISTS is_reported TINYINT(1) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS review_photos TEXT NULL;

CREATE TABLE IF NOT EXISTS review_helpful (
    review_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (review_id, user_id),
    FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Reviews are allowed on every product, so order_id may be empty for non-buyers
ALTER TABLE reviews MODIFY order_id INT UNSIGNED NULL;
