CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, title TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sections (id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, title TEXT NOT NULL, position INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, section_id TEXT NOT NULL, author_name TEXT NOT NULL, guest_id TEXT NOT NULL, user_id TEXT, body TEXT NOT NULL, media_key TEXT, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, author_name TEXT NOT NULL, guest_id TEXT NOT NULL, user_id TEXT, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reactions (id TEXT PRIMARY KEY, target_type TEXT NOT NULL, target_id TEXT NOT NULL, guest_id TEXT NOT NULL, emoji TEXT NOT NULL, created_at INTEGER NOT NULL, UNIQUE(target_type, target_id, guest_id, emoji));
CREATE INDEX IF NOT EXISTS idx_reactions_target ON reactions(target_type, target_id);
