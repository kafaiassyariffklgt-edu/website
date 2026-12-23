-- 007-voice-dm.sql
-- Voice note dalam mesej peribadi. Audio disimpan dalam KV; D1 menyimpan metadata.

ALTER TABLE direct_messages ADD COLUMN media_key TEXT;
ALTER TABLE direct_messages ADD COLUMN media_mime TEXT;
ALTER TABLE direct_messages ADD COLUMN media_durasi INTEGER;

CREATE INDEX IF NOT EXISTS idx_dm_media ON direct_messages(media_key);
