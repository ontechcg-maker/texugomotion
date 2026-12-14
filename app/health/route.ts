import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    await db().query('SELECT 1 FROM schema_migrations LIMIT 1');
    return Response.json({ status: 'ok', database: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ status: 'degraded', database: 'indisponível' }, { status: 503 });
  }
}
