-- Upgrade existing schema without deleting user data. Fresh installs run 001 then 003.
ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT '' CHECK (char_length(bio) <= 240);
ALTER TABLE users ADD COLUMN deleting BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users DROP COLUMN campus_domain;
ALTER TABLE hangouts ADD COLUMN cancelled_at TIMESTAMPTZ;
ALTER TABLE hangouts ADD COLUMN moderated_at TIMESTAMPTZ;
-- Legacy campus posts are not made public during migration.
UPDATE hangouts SET cancelled_at = now() WHERE visibility = 'campus';
ALTER TABLE hangouts DROP COLUMN visibility;
DROP TABLE device_tokens;
ALTER TABLE blocks ADD CONSTRAINT no_self_block CHECK (blocker_id <> blocked_id);
CREATE TABLE hangout_removals (
  hangout_id UUID NOT NULL REFERENCES hangouts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (hangout_id, user_id)
);
ALTER TABLE reports ADD COLUMN reported_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE reports ADD COLUMN resolved_at TIMESTAMPTZ;
ALTER TABLE reports ADD COLUMN resolution TEXT;
ALTER TABLE reports DROP CONSTRAINT reports_hangout_id_fkey;
ALTER TABLE reports ADD FOREIGN KEY (hangout_id) REFERENCES hangouts(id) ON DELETE SET NULL;
CREATE INDEX attendees_user_idx ON attendees(user_id);
CREATE INDEX blocks_reverse_idx ON blocks(blocked_id, blocker_id);
