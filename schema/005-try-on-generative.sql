BEGIN;

ALTER TABLE products DROP CONSTRAINT IF EXISTS products_try_on_slot_check;
ALTER TABLE products ADD CONSTRAINT products_try_on_slot_check
  CHECK (try_on_slot IN ('upper_body','lower_body','full_body','headwear','footwear','accessory'));

ALTER TABLE try_on_jobs DROP CONSTRAINT IF EXISTS try_on_jobs_slot_check;
ALTER TABLE try_on_jobs ADD CONSTRAINT try_on_jobs_slot_check
  CHECK (slot IN ('upper_body','lower_body','full_body','headwear','footwear','accessory'));

ALTER TABLE try_on_jobs DROP CONSTRAINT IF EXISTS try_on_jobs_provider_check;
ALTER TABLE try_on_jobs ADD CONSTRAINT try_on_jobs_provider_check
  CHECK (provider IN ('gemini','openai','fashn','fal','rehearsal'));

ALTER TABLE try_on_jobs ADD COLUMN IF NOT EXISTS size text;
ALTER TABLE try_on_jobs ADD COLUMN IF NOT EXISTS height_cm integer;
ALTER TABLE try_on_jobs ADD COLUMN IF NOT EXISTS body_build text;

COMMIT;
