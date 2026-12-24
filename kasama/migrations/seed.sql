-- Kasama seed: 10 mock profiles around the dev cell (88682855c7fffff).
-- 4 in your cell · 4 in ring 1 · 2 in ring 2 — covers the k-anonymity demo.
-- Privacy: h3_cell only, no coordinates anywhere.
-- Re-runnable: wipes previous seed-* rows first.

DELETE FROM messages WHERE id LIKE 'seed-%';
DELETE FROM connections WHERE id LIKE 'seed-%';
DELETE FROM profile_tags WHERE profile_id LIKE 'seed-%';
DELETE FROM visibility_sessions WHERE profile_id LIKE 'seed-%';
DELETE FROM profiles WHERE id LIKE 'seed-%';

INSERT INTO profiles (id, trade, intent, avatar_seed) VALUES
  ('seed-01', 'Works in architecture',   'social',        'fern-4821'),
  ('seed-02', 'Writes for a living',     'social',        'ember-1194'),
  ('seed-03', 'Teaches young kids',      'social',        'jade-7730'),
  ('seed-04', 'Builds small software',   'collaborating', 'ash-2056'),
  ('seed-05', 'Runs a coffee bar',       'social',        'salt-9911'),
  ('seed-06', 'Studies marine biology',  'learning',      'pine-3382'),
  ('seed-07', 'Shapes clay for a living','social',        'clay-5507'),
  ('seed-08', 'Repairs old radios',      'collaborating', 'rust-6643'),
  ('seed-09', 'Keeps a community garden','social',        'moss-8890'),
  ('seed-10', 'Drives the night ferry',  'social',        'dusk-4417');

INSERT INTO profile_tags (profile_id, kind, tag) VALUES
  ('seed-01','value','curiosity'),   ('seed-01','passion','coastal walks'),
  ('seed-02','value','patience'),    ('seed-02','passion','film photography'),
  ('seed-03','value','kindness'),    ('seed-03','passion','night markets'),
  ('seed-04','value','craft'),       ('seed-04','passion','modular synths'),
  ('seed-05','value','community'),   ('seed-05','passion','pour-over coffee'),
  ('seed-06','value','wonder'),      ('seed-06','passion','tide pools'),
  ('seed-07','value','slowness'),    ('seed-07','passion','wood firing'),
  ('seed-08','value','repair'),      ('seed-08','passion','shortwave bands'),
  ('seed-09','value','patience'),    ('seed-09','passion','heirloom seeds'),
  ('seed-10','value','showing up'),  ('seed-10','passion','long horizons');

-- Visible sessions in their cells: 01–04 same cell as the dev user ·
-- 05–08 ring 1 · 09–10 ring 2. Expires far in the future for local dev.
INSERT INTO visibility_sessions (profile_id, h3_cell, h3_resolution, started_at, expires_at) VALUES
  ('seed-01','88682855c7fffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-02','88682855c7fffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-03','88682855c7fffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-04','88682855c7fffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-05','88682855c5fffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-06','88682855ebfffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-07','886828558dfffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-08','8868285589fffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-09','88682855cdfffff',8, unixepoch()-600, unixepoch()+86400),
  ('seed-10','8868285513fffff',8, unixepoch()-600, unixepoch()+86400);

-- Demo conversation for the chat screen
INSERT INTO connections (id, requester_id, recipient_id, status, created_at, accepted_at) VALUES
  ('seed-conn-01', 'seed-01', 'seed-02', 'accepted',
   unixepoch() - 90000, unixepoch() - 89000);

INSERT INTO messages (id, connection_id, sender_id, body, created_at) VALUES
  ('seed-msg-01', 'seed-conn-01', 'seed-02', 'hey, you walk the coastal path too?', unixepoch() - 7200),
  ('seed-msg-02', 'seed-conn-01', 'seed-01', 'every morning before it gets hot.',   unixepoch() - 7000),
  ('seed-msg-03', 'seed-conn-01', 'seed-02', 'same. coffee after?',                 unixepoch() - 6800),
  ('seed-msg-04', 'seed-conn-01', 'seed-01', 'the small place on the corner?',      unixepoch() - 6600);
