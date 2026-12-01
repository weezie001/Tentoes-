import 'server-only';
import pg, { type Client, type QueryResultRow } from 'pg';
import { runtime, setting } from './runtime';

export async function db<T>(work: (client: Client) => Promise<T>): Promise<T> {
  const { env } = runtime();
  const connectionString = env.HYPERDRIVE?.connectionString ?? setting('DATABASE_URL');
  if (!connectionString) throw new Error('PostgreSQL is not configured');
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 7000 });
  let closing = false;
  client.on('error', error => {
    if (!closing) console.error('Tentoes database connection error', error.name);
  });
  try {
    await client.connect();
    return await work(client);
  } finally {
    closing = true;
    await client.end().catch(() => {});
  }
}

export async function transaction<T>(work: (client: Client) => Promise<T>) {
  return db(async client => {
    await client.query('BEGIN');
    try {
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    }
  });
}

export async function rows<T extends QueryResultRow>(sql: string, params: unknown[] = []) {
  return db(async client => (await client.query<T>(sql, params)).rows);
}
