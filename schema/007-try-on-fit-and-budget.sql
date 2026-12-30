BEGIN;

ALTER TABLE products ADD COLUMN IF NOT EXISTS try_on_fabric text
  CHECK (try_on_fabric IN ('heavyweight_cotton','denim','utility_nylon','athletic_mesh','heavy_fleece','ribbed_knit'));

ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS try_on_visitor_limit integer NOT NULL DEFAULT 4 CHECK (try_on_visitor_limit BETWEEN 0 AND 1000);
ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS try_on_budget_cents integer NOT NULL DEFAULT 1000 CHECK (try_on_budget_cents BETWEEN 0 AND 10000000);
ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS try_on_cost_cents integer NOT NULL DEFAULT 5 CHECK (try_on_cost_cents BETWEEN 1 AND 500);
ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS try_on_spent_cents integer NOT NULL DEFAULT 0 CHECK (try_on_spent_cents >= 0);

ALTER TABLE try_on_jobs ADD COLUMN IF NOT EXISTS visitor_hash text;
CREATE INDEX IF NOT EXISTS try_on_jobs_visitor ON try_on_jobs(visitor_hash, created_at DESC);

COMMIT;
