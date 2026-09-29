-- Preserve the selected branch's address and OSM reference for unambiguous meeting places.
ALTER TABLE hangouts ADD COLUMN meeting_address TEXT NOT NULL DEFAULT '' CHECK (char_length(meeting_address) <= 500);
ALTER TABLE hangouts ADD COLUMN place_id TEXT CHECK (place_id ~ '^(node|way|relation)/[0-9]+$');
