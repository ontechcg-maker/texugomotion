import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, stat, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { NextResponse } from 'next/server';
import { HttpError } from './http';

export const mediaTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'image/png', 'image/jpeg', 'image/webp', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/webm'];
export const maxUpload = 50 * 1024 * 1024;
export const mediaRoot = () => resolve(process.env.MEDIA_ROOT || 'data');
export const assetPath = (id: string) => resolve(mediaRoot(), 'assets', id);
export const renderPath = (id: string) => resolve(mediaRoot(), 'renders', `${id}.mp4`);
const execute = promisify(execFile);

export async function ffmpeg(args: string[], timeout = 150_000) {
  return execute('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-max_alloc', '268435456', '-filter_threads', '2', '-filter_complex_threads', '2', ...args], { timeout, maxBuffer: 64 * 1024 });
}

export function safeFormat(type: string) {
  if (type === 'image/png') return 'png_pipe';
  if (type === 'image/jpeg') return 'jpeg_pipe';
  if (type === 'image/webp') return 'webp_pipe';
  if (type.endsWith('webm')) return 'matroska';
  if (type.endsWith('ogg')) return 'ogg';
  if (type.endsWith('wav')) return 'wav';
  if (type === 'audio/mpeg') return 'mp3';
  return 'mov';
}

export function mediaInput(type: string, path: string) {
  return ['-protocol_whitelist', 'file', '-f', safeFormat(type), '-threads', '2', '-i', path];
}

export async function receiveMedia(body: ReadableStream<Uint8Array>, id: string, mime: string) {
  await mkdir(resolve(mediaRoot(), 'assets'), { recursive: true });
  const path = assetPath(id);
  let bytes = 0;
  try {
    const bound = new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length;
        if (bytes > maxUpload) callback(new HttpError(413, 'O arquivo excede 50 MiB.'));
        else callback(null, chunk);
      },
    });
    await pipeline(Readable.fromWeb(body as import('node:stream/web').ReadableStream<Uint8Array>), bound, createWriteStream(path, { flags: 'wx', mode: 0o600 }));
    if (!bytes) throw new HttpError(400, 'O arquivo está vazio.');
    const result = await execute('ffprobe', ['-v', 'error', '-max_alloc', '268435456', '-protocol_whitelist', 'file', '-probesize', '5000000', '-analyzeduration', '3000000', '-f', safeFormat(mime), '-show_entries', 'stream=codec_type,width,height', '-of', 'json', path], { timeout: 8000, maxBuffer: 32 * 1024 }).catch(() => { throw new HttpError(415, 'A mídia não corresponde a um formato aceito.'); });
    const media = JSON.parse(result.stdout) as { streams?: { codec_type: string; width?: number; height?: number }[] };
    const expected = mime.startsWith('audio/') ? 'audio' : 'video';
    if (!media.streams?.some(stream => stream.codec_type === expected && (expected === 'audio' || (stream.width ?? 0) > 0 && (stream.height ?? 0) > 0 && (stream.width ?? 0) <= 8192 && (stream.height ?? 0) <= 8192))) throw new HttpError(415, 'Mídia sem faixa compatível ou com dimensões acima de 8192 px.');
    return bytes;
  } catch (error) {
    await rm(path, { force: true });
    throw error;
  }
}

export async function streamFile(path: string, mime: string, range: string | null, attachment?: string) {
  const size = (await stat(path).catch(() => { throw new HttpError(404, 'Arquivo não encontrado.'); })).size;
  const headers = new Headers({ 'Content-Type': mime, 'Accept-Ranges': 'bytes' });
  if (attachment) headers.set('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(attachment)}`);
  if (!range) {
    headers.set('Content-Length', String(size));
    return new NextResponse(Readable.toWeb(createReadStream(path)) as ReadableStream, { headers });
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]));
  const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!match || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new NextResponse(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, { status: 206, headers });
}
