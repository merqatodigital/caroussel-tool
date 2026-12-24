-- Kasama initial schema (Cloudflare D1 / SQLite).
-- PRIVACY INVARIANT: no latitude/longitude/coords columns anywhere. Only h3_cell.

CREATE TABLE profiles (
  id TEXT PRIMARY KEY,
  trade TEXT NOT NULL,
  intent TEXT NOT NULL CHECK (intent IN ('hiring','learning','collaborating','social')),
  avatar_seed TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE profile_tags (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('value','passion')),
  tag TEXT NOT NULL,
  PRIMARY KEY (profile_id, kind, tag)
);

CREATE TABLE visibility_sessions (
  profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  h3_cell TEXT NOT NULL,
  h3_resolution INTEGER NOT NULL DEFAULT 8,
  started_at INTEGER NOT NULL DEFAULT (unixepoch()),
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_cell ON visibility_sessions(h3_cell);
CREATE INDEX idx_sessions_expires ON visibility_sessions(expires_at);

CREATE TABLE connections (
  id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL REFERENCES profiles(id),
  recipient_id TEXT NOT NULL REFERENCES profiles(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  accepted_at INTEGER,
  UNIQUE(requester_id, recipient_id),
  CHECK (requester_id <> recipient_id)
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_messages_conn ON messages(connection_id, created_at);
