import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { db } from './db';

const cookie = 'texugo_workspace';
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function constantEqual(a: string, b: string) {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

export function admin(req: NextRequest) {
  const token = process.env.ADMIN_TOKEN;
  if (!token || token.length < 32) throw new HttpError(503, 'Configure ADMIN_TOKEN no servidor para habilitar operações administrativas.');
  if (!constantEqual(req.headers.get('authorization') ?? '', `Bearer ${token}`)) throw new HttpError(401, 'Token administrativo inválido ou ausente.');
}

function session(req: NextRequest) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new HttpError(503, 'Configure SESSION_SECRET no servidor.');
  const signature = (id: string) => createHmac('sha256', secret).update(id).digest('base64url');
  const stored = req.cookies.get(cookie)?.value;
  const [id, mac] = (stored ?? '').split('.');
  if (/^[\da-f-]{36}$/.test(id) && mac && constantEqual(mac, signature(id))) return { owner: id };
  const owner = randomUUID();
  return { owner, value: `${owner}.${signature(owner)}` };
}

export async function route(req: NextRequest, run: (owner: string) => Promise<unknown>) {
  try {
    const origin = req.headers.get('origin');
    const expected = process.env.APP_ORIGIN;
    if (req.method !== 'GET' && req.method !== 'HEAD' && origin &&
      (req.headers.get('sec-fetch-site') === 'cross-site' || !(expected
        ? new URL(expected).origin === origin
        : [req.nextUrl.host, req.headers.get('host')].includes(new URL(origin).host)))) {
      throw new HttpError(403, 'Origem da requisição inválida.');
    }
    const workspace = session(req);
    const result = await run(workspace.owner);
    const res = result instanceof NextResponse ? result : NextResponse.json(result);
    res.headers.set('Cache-Control', 'private, no-store');
    if (workspace.value) res.cookies.set(cookie, workspace.value, {
      httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true' || req.nextUrl.protocol === 'https:',
      path: '/', maxAge: 60 * 60 * 24 * 365,
    });
    return res;
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof ZodError) return NextResponse.json({ error: 'Confira os campos informados.', fields: error.issues.map(issue => issue.path.join('.')) }, { status: 400 });
    console.error(error instanceof Error ? error.name : 'Erro desconhecido');
    return NextResponse.json({ error: 'Serviço indisponível. Tente novamente.' }, { status: 503 });
  }
}

export async function json(req: NextRequest) {
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'Envie JSON.');
  const reader = req.body?.getReader();
  if (!reader) throw new HttpError(400, 'Corpo da requisição ausente.');
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      bytes += result.value.length;
      if (bytes > 180_000) {
        await reader.cancel();
        throw new HttpError(413, 'A requisição excede o limite.');
      }
      chunks.push(result.value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'JSON inválido.');
  } finally { reader.releaseLock(); }
}

export async function budget(bucket: string, limit: number) {
  const used = await db().query(`INSERT INTO usage_limits(bucket) VALUES ($1)
    ON CONFLICT (bucket, period) DO UPDATE SET attempts=usage_limits.attempts+1
    WHERE usage_limits.attempts < $2 RETURNING attempts`, [bucket, limit]);
  if (!used.rowCount) throw new HttpError(429, 'Limite diário atingido. Tente amanhã.');
}
