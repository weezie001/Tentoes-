BEGIN;

CREATE TABLE IF NOT EXISTS shop_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  sales_open boolean NOT NULL DEFAULT false
);
INSERT INTO shop_settings(id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  collection text NOT NULL,
  price_kobo integer NOT NULL CHECK (price_kobo BETWEEN 1 AND 100000000),
  image_url text NOT NULL,
  image_alt text NOT NULL,
  status text NOT NULL CHECK (status IN ('draft','published')),
  demo boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS variants (
  id uuid PRIMARY KEY,
  product_id uuid NOT NULL REFERENCES products(id),
  size text NOT NULL,
  colour text NOT NULL,
  stock integer NOT NULL CHECK (stock BETWEEN 0 AND 100000),
  active boolean NOT NULL DEFAULT true,
  UNIQUE (product_id, size, colour)
);
CREATE INDEX IF NOT EXISTS variants_product ON variants(product_id);

CREATE TABLE IF NOT EXISTS delivery_zones (
  id uuid PRIMARY KEY,
  name text NOT NULL UNIQUE,
  fee_kobo integer NOT NULL CHECK (fee_kobo BETWEEN 0 AND 10000000),
  estimate text NOT NULL,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY,
  request_hash text NOT NULL,
  reference text NOT NULL UNIQUE,
  payment_mode text NOT NULL CHECK (payment_mode IN ('demo','test','live')),
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','paid','failed','review')),
  fulfillment_status text NOT NULL DEFAULT 'unfulfilled' CHECK (fulfillment_status IN ('unfulfilled','processing','dispatched','delivered')),
  payment_url text,
  payment_note text,
  estimated_delivery text NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  address text NOT NULL,
  city text NOT NULL,
  zone text NOT NULL,
  subtotal_kobo integer NOT NULL CHECK (subtotal_kobo > 0),
  delivery_kobo integer NOT NULL CHECK (delivery_kobo >= 0),
  total_kobo integer NOT NULL CHECK (total_kobo = subtotal_kobo + delivery_kobo),
  reservation_until timestamptz NOT NULL,
  tracking text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS order_items (
  order_id uuid NOT NULL REFERENCES orders(id),
  variant_id uuid NOT NULL REFERENCES variants(id),
  name text NOT NULL,
  size text NOT NULL,
  colour text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  price_kobo integer NOT NULL CHECK (price_kobo > 0),
  PRIMARY KEY (order_id, variant_id)
);
CREATE INDEX IF NOT EXISTS order_items_variant ON order_items(variant_id);
CREATE INDEX IF NOT EXISTS orders_created ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS inquiries (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  topic text NOT NULL,
  message text NOT NULL,
  handled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_outbox (
  id uuid PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('receipt','inquiry')),
  source_id uuid NOT NULL,
  recipient text,
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  UNIQUE (kind, source_id)
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  count integer NOT NULL
);

COMMIT;
