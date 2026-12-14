-- Add og:image cover preview URL column to bookmarks
ALTER TABLE bookmarks ADD COLUMN cover_image TEXT NOT NULL DEFAULT '';
