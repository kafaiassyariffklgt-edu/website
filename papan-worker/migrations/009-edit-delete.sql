-- 009-edit-delete.sql
-- Edit dan padam lembut (soft delete) kandungan Papan.
-- deleted_at menandakan kandungan tersembunyi; Worker mengosongkan body,
-- memadam media KV dan reaksi berkaitan. edited_at menandakan suntingan.

ALTER TABLE posts ADD COLUMN edited_at INTEGER;
ALTER TABLE posts ADD COLUMN deleted_at INTEGER;
ALTER TABLE posts ADD COLUMN deleted_by TEXT;

ALTER TABLE comments ADD COLUMN edited_at INTEGER;
ALTER TABLE comments ADD COLUMN deleted_at INTEGER;
ALTER TABLE comments ADD COLUMN deleted_by TEXT;

ALTER TABLE direct_messages ADD COLUMN edited_at INTEGER;
ALTER TABLE direct_messages ADD COLUMN deleted_at INTEGER;
ALTER TABLE direct_messages ADD COLUMN deleted_by TEXT;

ALTER TABLE room_posts ADD COLUMN edited_at INTEGER;
ALTER TABLE room_posts ADD COLUMN deleted_at INTEGER;
ALTER TABLE room_posts ADD COLUMN deleted_by TEXT;

CREATE INDEX IF NOT EXISTS idx_posts_deleted ON posts(deleted_at);
CREATE INDEX IF NOT EXISTS idx_comments_deleted ON comments(deleted_at);
CREATE INDEX IF NOT EXISTS idx_dm_deleted ON direct_messages(deleted_at);
CREATE INDEX IF NOT EXISTS idx_room_deleted ON room_posts(deleted_at);
