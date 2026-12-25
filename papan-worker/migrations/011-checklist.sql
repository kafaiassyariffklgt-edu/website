-- 011-checklist.sql
-- Senarai semak persediaan per saluran: seksyen (tajuk), item dan sub-item.
-- Item boleh ditanda selesai oleh staf yang log masuk; padam adalah padam lembut.

CREATE TABLE IF NOT EXISTS checklist_groups (
  id TEXT PRIMARY KEY,
  section_id TEXT NOT NULL,
  title TEXT NOT NULL,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_checklist_groups_section
  ON checklist_groups(section_id, created_at);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL,
  parent_id TEXT,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  done_by TEXT,
  done_at INTEGER,
  created_by TEXT,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_checklist_items_group
  ON checklist_items(group_id, created_at);
CREATE INDEX IF NOT EXISTS idx_checklist_items_parent
  ON checklist_items(parent_id);
