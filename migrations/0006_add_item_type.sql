-- Distinguish websites ('site') from downloadable software/apps ('software')
ALTER TABLE bookmarks ADD COLUMN item_type TEXT NOT NULL DEFAULT 'site';
CREATE INDEX IF NOT EXISTS idx_bookmarks_item_type ON bookmarks(item_type);
