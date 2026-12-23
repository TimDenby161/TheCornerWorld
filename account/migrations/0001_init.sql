-- Who has an account: Google's ID number for them, and nothing else about them. No name, no email address.
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  google TEXT NOT NULL UNIQUE,
  play TEXT NOT NULL DEFAULT '{}',   -- the mystery country record, as docs/assets/play.js keeps it
  made INTEGER NOT NULL,             -- seconds
  seen INTEGER NOT NULL
) STRICT;
CREATE INDEX users_seen ON users (seen);

-- Signed-in browsers. Only a hash of the cookie is kept, so a copy of this table signs nobody in.
CREATE TABLE sessions (
  hash TEXT PRIMARY KEY,
  user INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  renewed INTEGER NOT NULL,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_user ON sessions (user);
CREATE INDEX sessions_expires ON sessions (expires);

-- The places each person has ticked, by the ids in docs/data/countries.json
CREATE TABLE been (
  user INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  place TEXT NOT NULL,
  PRIMARY KEY (user, place)
) STRICT, WITHOUT ROWID;
