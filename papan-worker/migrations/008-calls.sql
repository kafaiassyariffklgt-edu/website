-- Isyarat panggilan suara 1:1 (LiveKit) antara staf.
-- Satu baris untuk setiap pasangan DM; nama bilik unik bagi pasangan.
CREATE TABLE IF NOT EXISTS calls (
  room TEXT PRIMARY KEY,
  caller_id TEXT NOT NULL,
  callee_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ringing',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_calls_caller ON calls (caller_id, status);
CREATE INDEX IF NOT EXISTS idx_calls_callee ON calls (callee_id, status);
