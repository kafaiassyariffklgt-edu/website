-- 012-program-drafts.sql: draf kemas kini program (sebelum diterbitkan)
CREATE TABLE IF NOT EXISTS program_drafts (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'draf',
  payload TEXT NOT NULL,
  nota TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  reviewed_by TEXT,
  reviewed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_program_drafts_status ON program_drafts(status, created_at DESC);
