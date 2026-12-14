import { Pool, type PoolClient } from 'pg';

const cache = globalThis as typeof globalThis & { texugoPool?: Pool };

export function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL ausente');
  if (!cache.texugoPool) {
    cache.texugoPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 12, connectionTimeoutMillis: 2500, statement_timeout: 8000 });
    cache.texugoPool.on('error', () => console.error('Conexão ociosa do PostgreSQL interrompida.'));
  }
  return cache.texugoPool;
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
