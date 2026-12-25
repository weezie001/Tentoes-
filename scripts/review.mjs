import { mkdir, readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const dbPort = Number(process.env.TENTOES_REVIEW_DB_PORT || 55448);
const port = Number(process.env.TENTOES_REVIEW_PORT || 3090);
const dir = resolve(process.env.TENTOES_REVIEW_DATA || '.local/review');
await mkdir(dir, { recursive: true });
const db = await PGlite.create(resolve(dir, 'postgres'));
const originalSchema = new URL('../schema/', import.meta.url);
for (const file of (await readdir(originalSchema)).filter(name => name.endsWith('.sql')).sort()) {
  await db.exec(await readFile(new URL(file, originalSchema), 'utf8'));
}
const [{ count }] = (await db.query('SELECT COUNT(*)::integer AS count FROM products')).rows;
const { products, deliveryZones } = JSON.parse(await readFile(new URL('../lib/review-catalogue.json', import.meta.url), 'utf8'));
const defaultRack = [
  'dove-graphic-tee', 'footprint-graphic-tee', 'project-worldwide-white-shirt', 'tentoes-jersey-black',
  'tentoes-colourblock-polo', 'meez-fest-graphic-tee', 'no-fair-play-tank', 'utility-tracksuit-grey',
  'black-denim-cargo-shorts', 'tentoes-utility-jacket', 'tentoes-beanie-red', 'photo-graphic-tee'
];
const defaultGalleries = {
  'tentoes-fuck-tank': ['/media/products/TENTOES FUCK SLEEVELESS back.jpg'],
  'meez-fest-graphic-tee': ['/media/products/meez fest piece 2 back.jpg'],
  'tentoes-jersey-black': ['/media/products/Tentoes Jersey bb.jpg']
};
if (!count) {
  await db.transaction(async tx => {
    for (const product of products) {
      const rackIdx = defaultRack.indexOf(product.slug);
      await tx.query(`
        INSERT INTO products(id, slug, name, description, collection, price_kobo, image_url, image_alt, status, demo, gallery_urls, show_on_rack, rack_order, try_on_enabled, try_on_slot, try_on_garment_url, try_on_fit)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'published',true,$9,$10,$11,$12,$13,$14,$15)`,
      [
        product.id, product.slug, product.name, product.description, product.collection,
        product.price_kobo, product.image_url, product.image_alt,
        defaultGalleries[product.slug] ?? [], rackIdx >= 0, rackIdx >= 0 ? (rackIdx + 1) * 10 : 100,
        product.try_on_enabled ?? true, product.try_on_slot ?? 'upper_body', product.try_on_garment_url ?? null, product.try_on_fit ?? 'regular'
      ]);
      for (const variant of product.variants) {
        await tx.query('INSERT INTO variants(id,product_id,size,colour,stock) VALUES ($1,$2,$3,$4,$5)',
          [variant.id, product.id, variant.size, variant.colour, variant.available]);
      }
    }
    for (const area of deliveryZones) {
      await tx.query('INSERT INTO delivery_zones(id,name,fee_kobo,estimate) VALUES ($1,$2,$3,$4)',
        [area.id, area.name, area.fee_kobo, area.estimate]);
    }
    await tx.query('UPDATE shop_settings SET sales_open = true WHERE id = 1');
  });
} else {
  // Backfill try-on & rack metadata for existing local rehearsal databases without overwriting edits.
  for (const product of products) {
    const rackIdx = defaultRack.indexOf(product.slug);
    await db.query(`
      UPDATE products
      SET try_on_enabled = $2, try_on_slot = $3, try_on_garment_url = $4, try_on_fit = $5
      WHERE id = $1 AND try_on_slot IS NULL`,
    [product.id, product.try_on_enabled ?? true, product.try_on_slot ?? 'upper_body', product.try_on_garment_url ?? null, product.try_on_fit ?? 'regular']);
    if (rackIdx >= 0) {
      await db.query('UPDATE products SET show_on_rack = true, rack_order = $2 WHERE id = $1 AND rack_order = 100 AND NOT show_on_rack', [product.id, (rackIdx + 1) * 10]);
    }
    if (defaultGalleries[product.slug]) {
      await db.query("UPDATE products SET gallery_urls = $2 WHERE id = $1 AND cardinality(gallery_urls) = 0", [product.id, defaultGalleries[product.slug]]);
    }
  }
}

const server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: dbPort, maxConnections: 32 });
await server.start();
const child = spawn(process.execPath, [
  'node_modules/next/dist/bin/next', process.argv.includes('--production') ? 'start' : 'dev',
  '--hostname', '127.0.0.1', '--port', String(port)
], {
  stdio: 'inherit',
  env: {
    ...process.env,
    TENTOES_LOCAL_DEMO: '1',
    TENTOES_ENV: 'review',
    DATABASE_URL: 'postgresql://postgres@127.0.0.1:' + dbPort + '/postgres?sslmode=disable',
    APP_ORIGIN: 'http://127.0.0.1:' + port,
    SESSION_SECRET: process.env.SESSION_SECRET || 'tentoes-local-rehearsal-only-not-for-production',
    NEXT_TELEMETRY_DISABLED: '1'
  }
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
await new Promise(resolve => child.once('exit', resolve));
await server.stop();
await db.close();
