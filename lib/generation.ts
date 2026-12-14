import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { HttpError } from './http';
import { assetPath, maxUpload } from './media';
import type { Asset } from './schemas';

export const generationProvider = z.enum(['runway', 'veo', 'flux', 'kling', 'luma', 'hailuo']);
export type GenerationProvider = z.output<typeof generationProvider>;
export type Generation = { id: string; provider: GenerationProvider; status: 'pending' | 'done' | 'failed'; assetId: string | null; error: string | null; createdAt: string };
type Settings = { ratio: '16:9' | '9:16'; prompt: string; image?: Asset };
type RemoteMedia = { location: string; mime: string; name: string; headers?: Record<string, string> };
type RemoteState = { state: 'pending' | 'failed' } | { state: 'done'; media: RemoteMedia };

const googleOrigin = 'https://generativelanguage.googleapis.com';
const runwayOrigin = 'https://api.dev.runwayml.com';
const fluxOrigin = 'https://api.bfl.ai';
const klingOrigin = 'https://api-singapore.klingai.com';
const lumaOrigin = 'https://api.lumalabs.ai';
const hailuoOrigin = 'https://api.minimax.io';
const idPattern = /^[a-zA-Z0-9_-]{1,150}$/;

function klingToken() {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ iss: process.env.KLING_ACCESS_KEY, nbf: now - 5, exp: now + 600 })}`;
  return `${unsigned}.${createHmac('sha256', process.env.KLING_SECRET_KEY!).update(unsigned).digest('base64url')}`;
}

export function generationConfig() {
  return {
    runway: Boolean(process.env.RUNWAY_API_KEY),
    veo: Boolean(process.env.GEMINI_API_KEY && process.env.VEO_MODEL),
    flux: Boolean(process.env.BFL_API_KEY),
    kling: Boolean(process.env.KLING_ACCESS_KEY && process.env.KLING_SECRET_KEY),
    luma: Boolean(process.env.LUMA_API_KEY),
    hailuo: Boolean(process.env.MINIMAX_API_KEY),
  };
}

function headers(provider: GenerationProvider) {
  if (!generationConfig()[provider]) throw new HttpError(503, 'Configure a credencial e o modelo do gerador no servidor.');
  const common = { 'Content-Type': 'application/json' };
  if (provider === 'runway') return { ...common, Authorization: `Bearer ${process.env.RUNWAY_API_KEY}`, 'X-Runway-Version': '2024-11-06' };
  if (provider === 'kling') return { ...common, Authorization: `Bearer ${klingToken()}` };
  if (provider === 'luma') return { ...common, Authorization: `Bearer ${process.env.LUMA_API_KEY}` };
  if (provider === 'hailuo') return { ...common, Authorization: `Bearer ${process.env.MINIMAX_API_KEY}` };
  if (provider === 'veo') return { ...common, 'x-goog-api-key': process.env.GEMINI_API_KEY! };
  return { ...common, 'x-key': process.env.BFL_API_KEY! };
}

async function fetchChecked(url: string, init: RequestInit = {}) {
  const response = await fetch(url, { ...init, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(45_000) })
    .catch(() => { throw new HttpError(502, 'O gerador está indisponível.'); });
  if (!response.ok) throw new HttpError(502, `O gerador retornou HTTP ${response.status}.`);
  return response;
}

async function responseData(url: string, init: RequestInit) {
  const response = await fetchChecked(url, init);
  const reader = response.body?.getReader();
  if (!reader) throw new HttpError(502, 'O gerador retornou uma resposta vazia.');
  let size = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.length;
    if (size > 300_000) {
      await reader.cancel();
      throw new HttpError(502, 'A resposta do gerador excede o limite.');
    }
    chunks.push(chunk.value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown; }
  catch { throw new HttpError(502, 'Resposta do gerador inválida.'); }
}

function safeUrl(raw: string, allowed: (host: string) => boolean) {
  const location = z.url().safeParse(raw);
  if (!location.success) throw new HttpError(502, 'O gerador retornou um endereço de mídia inválido.');
  const url = new URL(location.data);
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !allowed(url.hostname)) throw new HttpError(502, 'O endereço de mídia do provedor está fora dos domínios autorizados.');
  return url.toString();
}

function valid<S extends z.ZodType>(schema: S, payload: unknown): z.output<S> {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new HttpError(502, 'O gerador retornou dados em formato inesperado.');
  return parsed.data;
}

export async function submitGeneration(provider: GenerationProvider, settings: Settings) {
  const authorization = headers(provider);
  if (provider === 'flux') {
    const payload = await responseData(`${fluxOrigin}/v1/flux-1.1-pro`, {
      method: 'POST', headers: authorization,
      body: JSON.stringify({ prompt: settings.prompt, width: settings.ratio === '16:9' ? 1024 : 576, height: settings.ratio === '16:9' ? 576 : 1024, output_format: 'jpeg' }),
    });
    return safeUrl(valid(z.object({ polling_url: z.string() }), payload).polling_url, host => host === 'api.bfl.ai' || /^api\.[a-z0-9-]+\.bfl\.ai$/.test(host));
  }
  if (provider === 'luma') {
    const payload = await responseData(`${lumaOrigin}/dream-machine/v1/generations/video`, {
      method: 'POST', headers: authorization,
      body: JSON.stringify({ prompt: settings.prompt, model: 'ray-2', aspect_ratio: settings.ratio, duration: '5s', resolution: '720p', loop: false }),
    });
    return valid(z.object({ id: z.uuid() }), payload).id;
  }
  if (provider === 'hailuo') {
    const payload = await responseData(`${hailuoOrigin}/v1/video_generation`, {
      method: 'POST', headers: authorization,
      body: JSON.stringify({ prompt: settings.prompt, model: 'MiniMax-Hailuo-2.3', resolution: '768P', duration: 6, prompt_optimizer: false }),
    });
    const result = valid(z.object({ task_id: z.string().regex(idPattern).optional(), base_resp: z.object({ status_code: z.number() }) }), payload);
    if (result.base_resp.status_code !== 0 || !result.task_id) throw new HttpError(502, `MiniMax retornou o código ${result.base_resp.status_code}.`);
    return result.task_id;
  }
  const image = settings.image;
  if ((provider === 'runway' || provider === 'kling') && !image) throw new HttpError(422, 'O gerador exige uma imagem inicial PNG ou JPEG.');
  if (image && (!['image/png', 'image/jpeg'].includes(image.mime) || image.size > 4 * 1024 * 1024)) throw new HttpError(422, 'A imagem inicial deve ser PNG ou JPEG de até 4 MiB.');
  const encoded = image ? (await readFile(assetPath(image.id))).toString('base64') : undefined;
  if (provider === 'runway') {
    const payload = await responseData(`${runwayOrigin}/v1/image_to_video`, {
      method: 'POST', headers: authorization,
      body: JSON.stringify({ model: 'gen4_turbo', promptImage: `data:${image!.mime};base64,${encoded}`, promptText: settings.prompt, ratio: settings.ratio === '16:9' ? '1280:720' : '720:1280', duration: 5 }),
    });
    return valid(z.object({ id: z.uuid() }), payload).id;
  }
  if (provider === 'kling') {
    const payload = await responseData(`${klingOrigin}/v1/videos/image2video`, {
      method: 'POST', headers: authorization,
      body: JSON.stringify({ image: encoded, prompt: settings.prompt, model_name: process.env.KLING_MODEL || 'kling-v1-6', mode: 'std', duration: '5' }),
    });
    const result = valid(z.object({ code: z.number(), data: z.object({ task_id: z.string().regex(idPattern) }).optional() }), payload);
    if (result.code !== 0 || !result.data) throw new HttpError(502, `Kling retornou o código ${result.code}.`);
    return result.data.task_id;
  }
  const model = valid(z.string().regex(/^veo-[a-z\d.\-]+$/), process.env.VEO_MODEL);
  const payload = await responseData(`${googleOrigin}/v1beta/models/${model}:predictLongRunning`, {
    method: 'POST', headers: authorization,
    body: JSON.stringify({
      instances: [{ prompt: settings.prompt, ...(image ? { image: { bytesBase64Encoded: encoded, mimeType: image.mime } } : {}) }],
      parameters: { aspectRatio: settings.ratio, sampleCount: 1 },
    }),
  });
  return valid(z.object({ name: z.string().regex(/^models\/[\w.-]+\/operations\/[\w.-]+$/) }), payload).name;
}

export async function checkGeneration(provider: GenerationProvider, remote: string): Promise<RemoteState> {
  const authorization = headers(provider);
  if (provider === 'runway') {
    const id = valid(z.uuid(), remote);
    const payload = await responseData(`${runwayOrigin}/v1/tasks/${id}`, { headers: authorization });
    const result = valid(z.object({ status: z.string(), output: z.array(z.string()).optional() }), payload);
    if (['FAILED', 'CANCELLED'].includes(result.status)) return { state: 'failed' };
    if (result.status !== 'SUCCEEDED') return { state: 'pending' };
    const location = safeUrl(result.output?.[0] ?? '', host => host.endsWith('.runwayml.com') || host.endsWith('.runwayml.cloud') || host.endsWith('.cloudfront.net'));
    return { state: 'done', media: { location, mime: 'video/mp4', name: 'Vídeo Runway.mp4' } };
  }
  if (provider === 'flux') {
    const poll = safeUrl(remote, host => host === 'api.bfl.ai' || /^api\.[a-z0-9-]+\.bfl\.ai$/.test(host));
    const result = valid(z.object({ status: z.string(), result: z.object({ sample: z.string().nullable().optional() }).nullable().optional() }), await responseData(poll, { headers: authorization }));
    if (['Error', 'Failed', 'Request Moderated', 'Content Moderated', 'Task not found'].includes(result.status)) return { state: 'failed' };
    if (result.status !== 'Ready') return { state: 'pending' };
    const location = safeUrl(result.result?.sample ?? '', host => host.endsWith('.blob.core.windows.net') || host.endsWith('.bfl.ai') || host.endsWith('.lithic.ai') || host.endsWith('.r2.cloudflarestorage.com'));
    return { state: 'done', media: { location, mime: 'image/jpeg', name: 'Imagem FLUX.jpg' } };
  }
  if (provider === 'luma') {
    const id = valid(z.uuid(), remote);
    const result = valid(z.object({ state: z.string(), assets: z.object({ video: z.string().nullable().optional() }).nullable().optional() }),
      await responseData(`${lumaOrigin}/dream-machine/v1/generations/${id}`, { headers: authorization }));
    if (result.state === 'failed') return { state: 'failed' };
    if (result.state !== 'completed') return { state: 'pending' };
    const location = safeUrl(result.assets?.video ?? '', host => host.endsWith('.lumalabs.ai') || host.endsWith('.luma.ai') || host.endsWith('.cloudfront.net'));
    return { state: 'done', media: { location, mime: 'video/mp4', name: 'Vídeo Luma.mp4' } };
  }
  if (provider === 'kling') {
    const id = valid(z.string().regex(idPattern), remote);
    const result = valid(z.object({ code: z.number(), data: z.object({
      task_status: z.string(), task_result: z.object({ videos: z.array(z.object({ url: z.string() })).optional() }).optional(),
    }).optional() }), await responseData(`${klingOrigin}/v1/videos/image2video/${id}`, { headers: authorization }));
    if (result.code !== 0 || !result.data) throw new HttpError(502, `Kling retornou o código ${result.code}.`);
    if (result.data.task_status === 'failed') return { state: 'failed' };
    if (result.data.task_status !== 'succeed') return { state: 'pending' };
    const location = safeUrl(result.data.task_result?.videos?.[0]?.url ?? '', host => host.endsWith('.klingai.com') || host.endsWith('.kwaicdn.com') || host.endsWith('.kwimgs.com') || host.endsWith('.myqcloud.com') || host.endsWith('.cloudfront.net'));
    return { state: 'done', media: { location, mime: 'video/mp4', name: 'Vídeo Kling.mp4' } };
  }
  if (provider === 'hailuo') {
    const id = valid(z.string().regex(idPattern), remote);
    const result = valid(z.object({ status: z.string().optional(), file_id: z.string().regex(idPattern).nullable().optional(), base_resp: z.object({ status_code: z.number() }) }),
      await responseData(`${hailuoOrigin}/v1/query/video_generation?task_id=${id}`, { headers: authorization }));
    if (result.base_resp.status_code !== 0) throw new HttpError(502, `MiniMax retornou o código ${result.base_resp.status_code}.`);
    if (result.status === 'Fail') return { state: 'failed' };
    if (result.status !== 'Success') return { state: 'pending' };
    if (!result.file_id) throw new HttpError(502, 'MiniMax retornou sem o arquivo de vídeo.');
    const file = valid(z.object({ file: z.object({ download_url: z.string() }) }),
      await responseData(`${hailuoOrigin}/v1/files/retrieve?file_id=${result.file_id}`, { headers: authorization }));
    const location = safeUrl(file.file.download_url, host => host.endsWith('.minimax.io') || host.endsWith('.minimaxi.com') || host.endsWith('.minimax.chat') || host.endsWith('.myqcloud.com') || host.endsWith('.byteicdn.com') || host.endsWith('.cloudfront.net'));
    return { state: 'done', media: { location, mime: 'video/mp4', name: 'Vídeo Hailuo.mp4' } };
  }
  const operation = valid(z.string().regex(/^models\/[\w.-]+\/operations\/[\w.-]+$/), remote);
  const result = valid(z.object({
    done: z.boolean().optional(), error: z.unknown().optional(),
    response: z.object({ generateVideoResponse: z.object({ generatedSamples: z.array(z.object({ video: z.object({ uri: z.string() }) })).optional() }) }).optional(),
  }), await responseData(`${googleOrigin}/v1beta/${operation}`, { headers: authorization }));
  if (!result.done) return { state: 'pending' };
  const video = result.response?.generateVideoResponse.generatedSamples?.[0]?.video.uri;
  if (result.error || !video) return { state: 'failed' };
  const location = safeUrl(video, host => host === 'generativelanguage.googleapis.com');
  return { state: 'done', media: { location, mime: 'video/mp4', name: 'Vídeo Veo.mp4', headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY! } } };
}

export async function downloadGeneration(media: RemoteMedia) {
  // Veo's Google download endpoint may redirect to a Google CDN. Keep the key on its API host.
  let response: Response;
  if (media.headers) {
    response = await fetch(media.location, { headers: media.headers, redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(45_000) })
      .catch(() => { throw new HttpError(502, 'Download Veo indisponível.'); });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const redirected = new URL(response.headers.get('location') ?? '', media.location).toString();
      const location = safeUrl(redirected, host => host.endsWith('.googleusercontent.com') || host === 'storage.googleapis.com' || host.endsWith('.googlevideo.com'));
      response = await fetchChecked(location);
    }
  } else response = await fetchChecked(media.location);
  if (!response.ok || !response.body) throw new HttpError(502, 'Arquivo do gerador indisponível.');
  if (Number(response.headers.get('content-length')) > maxUpload) throw new HttpError(413, 'O resultado excede o limite de 50 MiB.');
  return response.body;
}
