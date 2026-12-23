-- "About you": the country someone flies from and what they like, as docs/assets/app.js keeps it
ALTER TABLE users ADD COLUMN about TEXT NOT NULL DEFAULT '{}';
