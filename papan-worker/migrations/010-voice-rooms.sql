-- 010-voice-rooms.sql
-- Bilik suara berkumpulan (gaya Clubhouse). D1 menyimpan signaling sahaja:
-- bilik, peserta, peranan, tangan diangkat dan keadaan mic. Audio melalui LiveKit.
-- Token LiveKit hanya diberikan kepada peserta aktif bilik yang sah.

CREATE TABLE IF NOT EXISTS voice_rooms (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  host_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'live',
  locked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  ended_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_voice_rooms_status ON voice_rooms(status, created_at);

CREATE TABLE IF NOT EXISTS voice_participants (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'listener',
  hand_raised INTEGER NOT NULL DEFAULT 0,
  muted INTEGER NOT NULL DEFAULT 0,
  joined_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  left_at INTEGER,
  UNIQUE(room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_voice_participants_room ON voice_participants(room_id, left_at);
CREATE INDEX IF NOT EXISTS idx_voice_participants_user ON voice_participants(user_id, left_at);
