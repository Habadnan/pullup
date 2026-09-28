-- Local development data only. Never run against production.
INSERT INTO users (id, display_name) VALUES ('dev-user', 'Dev User') ON CONFLICT DO NOTHING;

INSERT INTO hangouts (host_id, title, place_name, location, starts_at, ends_at, max_spots)
VALUES
  ('dev-user', 'Pickup basketball, need 2 more', 'Rec Center Court 2',
   ST_MakePoint(-122.4194, 37.7749)::geography, now(), now() + interval '2 hours', 2),
  ('dev-user', 'Studying for the CS midterm', 'Main Library, 3rd floor',
   ST_MakePoint(-122.4180, 37.7760)::geography, now(), now() + interval '3 hours', NULL);
