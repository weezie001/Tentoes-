BEGIN;
INSERT INTO products (id, slug, name, description, collection, price_kobo, image_url, image_alt, status, demo)
VALUES
  ('eb429687-683b-4fc5-97ea-32cae1311001','dove-graphic-tee','Dove Graphic Tee','Washed black with the Project Worldwide dove graphic across the front. A straight, relaxed silhouette.','Project Worldwide',3000000,'/media/reel-piece-6.webp','Black tee with a white dove and red Ten Toes lettering','published',true),
  ('eb429687-683b-4fc5-97ea-32cae1311002','footprint-graphic-tee','Footprint Graphic Tee','The Tentoes footprint graphic on a white short-sleeve tee.','Project Worldwide',2500000,'/media/reel-piece-0.webp','White tee with the Tentoes footprint graphic','published',true),
  ('eb429687-683b-4fc5-97ea-32cae1311003','photo-graphic-tee','Photo Graphic Tee','An oversized photo print against a black short-sleeve silhouette.','Project Worldwide',2800000,'/media/reel-piece-1.webp','Black tee showing the Tentoes photo graphic','published',true);
INSERT INTO variants(id,product_id,size,colour,stock) VALUES
  ('fb429687-683b-4fc5-97ea-32cae1311011','eb429687-683b-4fc5-97ea-32cae1311001','S','Black',5),
  ('fb429687-683b-4fc5-97ea-32cae1311012','eb429687-683b-4fc5-97ea-32cae1311001','M','Black',8),
  ('fb429687-683b-4fc5-97ea-32cae1311013','eb429687-683b-4fc5-97ea-32cae1311001','L','Black',4),
  ('fb429687-683b-4fc5-97ea-32cae1311014','eb429687-683b-4fc5-97ea-32cae1311001','XL','Black',0),
  ('fb429687-683b-4fc5-97ea-32cae1311021','eb429687-683b-4fc5-97ea-32cae1311002','S','White',4),
  ('fb429687-683b-4fc5-97ea-32cae1311022','eb429687-683b-4fc5-97ea-32cae1311002','M','White',10),
  ('fb429687-683b-4fc5-97ea-32cae1311023','eb429687-683b-4fc5-97ea-32cae1311002','L','White',3),
  ('fb429687-683b-4fc5-97ea-32cae1311031','eb429687-683b-4fc5-97ea-32cae1311003','M','Black',6),
  ('fb429687-683b-4fc5-97ea-32cae1311032','eb429687-683b-4fc5-97ea-32cae1311003','L','Black',5);
INSERT INTO delivery_zones(id,name,fee_kobo,estimate) VALUES
  ('ab429687-683b-4fc5-97ea-32cae1311001','Lagos Mainland',300000,'1–3 business days'),
  ('ab429687-683b-4fc5-97ea-32cae1311002','Lagos Island',400000,'1–3 business days'),
  ('ab429687-683b-4fc5-97ea-32cae1311003','Abuja',550000,'3–5 business days');
UPDATE shop_settings SET sales_open = true WHERE id = 1;
COMMIT;
