import { readFile, readdir } from 'node:fs/promises';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL to the PostgreSQL migration connection string.');
const client = new pg.Client({ connectionString: url });
const folder = new URL('../schema/', import.meta.url);
try {
  await client.connect();
  for (const file of (await readdir(folder)).filter(name => name.endsWith('.sql')).sort()) {
    await client.query(await readFile(new URL(file, folder), 'utf8'));
    console.log('Applied ' + file);
  }
} finally {
  await client.end();
}
