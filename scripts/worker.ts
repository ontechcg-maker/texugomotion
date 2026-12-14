import { setTimeout as wait } from 'node:timers/promises';
import { db } from '../lib/db';
import { renderMovie, type RenderSnapshot } from '../lib/render';

let running = true;
for (const name of ['SIGINT', 'SIGTERM'] as const) process.on(name, () => { running = false; });

while (running) {
  try {
    const client = await db().connect();
    try {
      const { rows: [lock] } = await client.query('SELECT pg_try_advisory_lock(205003) AS acquired');
      if (lock.acquired) {
        try {
          // Rows still processing here belong to a worker that lost its connection.
          await client.query("UPDATE renders SET status='failed',error='Renderização interrompida. Tente novamente.',finished_at=now() WHERE status='processing'");
          const { rows: [job] } = await client.query<{ id: string; snapshot: RenderSnapshot }>(`UPDATE renders SET status='processing',started_at=now() WHERE id=(
            SELECT id FROM renders WHERE status='queued' ORDER BY created_at LIMIT 1) RETURNING id,snapshot`);
          if (job) {
            console.log(`Renderização iniciada: ${job.id}`);
            try {
              await renderMovie(job.id, job.snapshot);
              await client.query("UPDATE renders SET status='done',finished_at=now() WHERE id=$1 AND status='processing'", [job.id]);
            } catch (error) {
              console.error(`Falha na renderização ${job.id}:`, error instanceof Error ? error.message.slice(0, 1000) : 'Erro desconhecido');
              await client.query("UPDATE renders SET status='failed',error='Falha ao processar a mídia. Confira os arquivos e pontos de entrada.',finished_at=now() WHERE id=$1 AND status='processing'", [job.id]);
            }
          }
        } finally { await client.query('SELECT pg_advisory_unlock(205003)'); }
      }
    } finally { client.release(); }
  } catch (error) {
    console.error('Fila indisponível:', error instanceof Error ? error.name : 'Erro desconhecido');
  }
  if (running) await wait(1600);
}
await db().end();
