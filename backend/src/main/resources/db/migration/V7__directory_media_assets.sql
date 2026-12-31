-- Persist uploaded hospital & doctor directory photos inside PostgreSQL
-- so images survive ephemeral container restarts/redeploys (e.g. Render free tier).
CREATE TABLE IF NOT EXISTS media_assets (
  filename VARCHAR(64) PRIMARY KEY,
  content_type VARCHAR(80) NOT NULL,
  size_bytes BIGINT NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
