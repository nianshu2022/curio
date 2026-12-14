-- Add per-bookmark privacy flag so admin can keep personal links hidden when sharing
ALTER TABLE bookmarks ADD COLUMN is_private INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_bookmarks_private ON bookmarks(is_private);
