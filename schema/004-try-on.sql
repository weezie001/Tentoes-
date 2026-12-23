BEGIN;

ALTER TABLE products ADD COLUMN IF NOT EXISTS try_on_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS try_on_slot text CHECK (try_on_slot IN ('upper_body','lower_body','full_body','headwear','accessory'));
ALTER TABLE products ADD COLUMN IF NOT EXISTS try_on_garment_url text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS try_on_fit text CHECK (try_on_fit IN ('oversized','regular','boxy'));

ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS try_on_ai_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS try_on_daily_limit integer NOT NULL DEFAULT 150 CHECK (try_on_daily_limit BETWEEN 0 AND 100000);

CREATE TABLE IF NOT EXISTS try_on_jobs (
  id uuid PRIMARY KEY,
  cache_key text NOT NULL,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  colour text,
  slot text NOT NULL CHECK (slot IN ('upper_body','lower_body','full_body','headwear','accessory')),
  provider text NOT NULL CHECK (provider IN ('fashn','fal','rehearsal')),
  provider_job_id text,
  status text NOT NULL CHECK (status IN ('queued','processing','ready','failed')),
  result_media_key text,
  error_message text,
  cache_hit boolean NOT NULL DEFAULT false,
  latency_ms integer,
  converted_to_bag boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS try_on_jobs_cache ON try_on_jobs(cache_key, status, expires_at DESC);
CREATE INDEX IF NOT EXISTS try_on_jobs_created ON try_on_jobs(created_at DESC);

CREATE TABLE IF NOT EXISTS try_on_temp_media (
  id uuid PRIMARY KEY,
  content_type text NOT NULL,
  data bytea NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS try_on_temp_media_expires ON try_on_temp_media(expires_at);

COMMIT;
