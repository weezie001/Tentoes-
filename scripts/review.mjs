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
if (!count) {
  await db.transaction(async tx => {
    for (const product of products) {
      await tx.query(`
        INSERT INTO products(id, slug, name, description, collection, price_kobo, image_url, image_alt, status, demo, try_on_enabled, try_on_slot, try_on_garment_url, try_on_fit)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'published',true,$9,$10,$11,$12)`,
      [
        product.id, product.slug, product.name, product.description, product.collection,
        product.price_kobo, product.image_url, product.image_alt,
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
  // Backfill try-on metadata for existing local rehearsal databases without overwriting edits.
  for (const product of products) {
    await db.query(`
      UPDATE products
      SET try_on_enabled = $2, try_on_slot = $3, try_on_garment_url = $4, try_on_fit = $5
      WHERE id = $1 AND try_on_slot IS NULL`,
    [product.id, product.try_on_enabled ?? true, product.try_on_slot ?? 'upper_body', product.try_on_garment_url ?? null, product.try_on_fit ?? 'regular']);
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
