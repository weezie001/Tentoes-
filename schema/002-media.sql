CREATE TABLE IF NOT EXISTS local_media (
  id uuid PRIMARY KEY,
  content_type text NOT NULL,
  data bytea NOT NULL
);
