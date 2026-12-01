ALTER TABLE orders ADD COLUMN IF NOT EXISTS last_checked_at timestamptz;
