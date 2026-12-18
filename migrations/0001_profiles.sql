CREATE TABLE profiles (
  id TEXT PRIMARY KEY,
  pair_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('user', 'crush')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  prefecture TEXT NOT NULL,
  gender TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data)),
  UNIQUE (pair_id, kind)
);
CREATE INDEX profiles_candidates ON profiles(kind, prefecture, gender, expires_at);
CREATE INDEX profiles_expiry ON profiles(expires_at);
