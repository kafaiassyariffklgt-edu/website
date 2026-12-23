-- 006-session-audit.sql
-- Rekod aktiviti sesi: akhir aktif dan sebab sesi ditamatkan.
-- created_at, expires_at dan revoked_at sudah wujud dalam skema asas.

ALTER TABLE sessions ADD COLUMN last_seen_at INTEGER;
ALTER TABLE sessions ADD COLUMN ended_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_sessions_user_created ON sessions(user_id, created_at);
