-- Store bge-m3 embedding JSON vector for fast semantic search
ALTER TABLE bookmarks ADD COLUMN embedding TEXT NOT NULL DEFAULT '';
