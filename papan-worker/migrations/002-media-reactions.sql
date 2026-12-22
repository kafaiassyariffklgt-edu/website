-- Migrasi untuk pangkalan data sedia ada (jalankan SEKALI sahaja).
-- Pangkalan data baharu: guna schema.sql terus.

ALTER TABLE posts ADD COLUMN media_key TEXT;

CREATE TABLE IF NOT EXISTS reactions (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  guest_id TEXT NOT NULL,
  emoji TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(target_type, target_id, guest_id, emoji)
);

CREATE INDEX IF NOT EXISTS idx_reactions_target ON reactions(target_type, target_id);
