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
if (!count) await db.exec(await readFile(new URL('./seed-review.sql', import.meta.url), 'utf8'));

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
