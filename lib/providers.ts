import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { db } from './db';
import { HttpError } from './http';
import { activities, providerNames } from './studio';

type Provider = (typeof providerNames)[number];
export const modelInput = z.string().trim().min(1).max(180).regex(/^[\w.:/@+\-]+$/);
export const activityInput = z.enum(Object.keys(activities) as [keyof typeof activities, ...(keyof typeof activities)[]]);
const settings: Record<Provider, { base?: string; key?: string; url?: string }> = {
  openrouter: { base: 'https://openrouter.ai/api/v1', key: 'OPENROUTER_API_KEY' },
  gemini: { base: 'https://generativelanguage.googleapis.com/v1beta/openai', key: 'GEMINI_API_KEY' },
  openai: { base: 'https://api.openai.com/v1', key: 'OPENAI_API_KEY' },
  anthropic: { base: 'https://api.anthropic.com/v1', key: 'ANTHROPIC_API_KEY' },
  deepseek: { base: 'https://api.deepseek.com/v1', key: 'DEEPSEEK_API_KEY' },
  groq: { base: 'https://api.groq.com/openai/v1', key: 'GROQ_API_KEY' },
  mistral: { base: 'https://api.mistral.ai/v1', key: 'MISTRAL_API_KEY' },
  ollama: { url: 'OLLAMA_BASE_URL', key: 'OLLAMA_API_KEY' },
  compatible: { url: 'COMPATIBLE_BASE_URL', key: 'COMPATIBLE_API_KEY' },
};

function connect(provider: Provider) {
  const config = settings[provider];
  return { base: config.base ?? (config.url ? process.env[config.url] : undefined), key: config.key ? process.env[config.key] : undefined };
}
export function providerSummary() {
  return providerNames.map(id => {
    const config = connect(id);
    return { id, configured: Boolean(config.base && (config.key || id === 'ollama' || id === 'compatible')) };
  });
}

async function requestData(url: string, options: RequestInit = {}) {
  try {
    const signal = AbortSignal.timeout(30_000);
    const request: RequestInit = { ...options, cache: 'no-store', redirect: 'error', signal };
    let response = await fetch(url, request);

    if (response.status === 503) {
      const retryAfter = response.headers.get('retry-after');
      const seconds = Number(retryAfter);
      const retryDelay = retryAfter === null ? 1_000
        : Number.isFinite(seconds) ? seconds * 1_000
          : Date.parse(retryAfter) - Date.now();
      await response.body?.cancel().catch(() => {});
      if (retryDelay <= 3_000) {
        await delay(Math.max(500, retryDelay), undefined, { signal });
        response = await fetch(url, request);
      }
    }

    if (response.status === 503) {
      throw new HttpError(503, 'O provedor de IA está temporariamente indisponível. Tente novamente em instantes.');
    }
    if (!response.ok) throw new HttpError(502, `O provedor respondeu com HTTP ${response.status}.`);
    const length = Number(response.headers.get('content-length') ?? 0);
    if (length > 5_000_000) throw new HttpError(502, 'A resposta do provedor excede o limite.');
    const reader = response.body?.getReader();
    if (!reader) throw new HttpError(502, 'Resposta do provedor vazia.');
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      bytes += result.value.length;
      if (bytes > 5_000_000) {
        await reader.cancel();
        throw new HttpError(502, 'A resposta do provedor excede o limite.');
      }
      chunks.push(result.value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, 'Não foi possível obter uma resposta do provedor.');
  }
}

export async function openRouterCatalog() {
  const { key, base } = connect('openrouter');
  const payload = await requestData(`${base}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {} });
  const parsed = z.object({ data: z.array(z.object({ id: z.string(), name: z.string() })) }).safeParse(payload);
  if (!parsed.success) throw new HttpError(502, 'Catálogo de modelos indisponível.');
  return parsed.data.data;
}

const defaultSystem = 'Você é diretor audiovisual. Responda em português brasileiro. Preserve a identidade dos produtos, embalagens, logotipos e personagens. Use somente fatos comerciais explicitamente fornecidos. Identifique informações ausentes para revisão humana.';

export async function complete(provider: Provider, model: string, instruction: string, maxTokens = 900, system = defaultSystem) {
  const { key, base } = connect(provider);
  if (!base || (!key && provider !== 'ollama' && provider !== 'compatible')) throw new HttpError(503, 'Provedor sem configuração no servidor.');
  const endpoint = new URL(base);
  if (!['https:', 'http:'].includes(endpoint.protocol) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw new HttpError(503, 'URL do provedor inválida.');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const anthropic = provider === 'anthropic';
  if (anthropic) {
    headers['x-api-key'] = key!;
    headers['anthropic-version'] = '2023-06-01';
  } else if (key) headers.Authorization = `Bearer ${key}`;
  const messages = [{ role: 'user', content: instruction }];
  const body = anthropic
    ? { model, max_tokens: maxTokens, system, messages }
    : { model, max_tokens: maxTokens, messages: [{ role: 'system', content: system }, ...messages] };
  const payload = await requestData(`${base.replace(/\/$/, '')}/${anthropic ? 'messages' : 'chat/completions'}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const parsed = z.object({
    content: z.array(z.object({ text: z.string().optional() })).optional(),
    choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).optional(),
  }).safeParse(payload);
  const answer = parsed.success ? (anthropic ? parsed.data.content?.map(item => item.text ?? '').join('') : parsed.data.choices?.[0]?.message.content) : undefined;
  if (!answer?.trim()) throw new HttpError(502, 'O provedor retornou sem texto utilizável.');
  return answer.trim();
}

export async function modelFor(activity: string, ...alternatives: string[]) {
  const { rows: [record] } = await db().query<{ provider: Provider; model: string }>(
    'SELECT provider,model FROM provider_assignments WHERE activity=ANY($1::text[]) ORDER BY array_position($1::text[], activity) LIMIT 1',
    [[activity, ...alternatives]],
  );
  if (record) return record;
  if (!process.env.OPENROUTER_MODEL) throw new HttpError(503, 'Defina o modelo padrão OpenRouter ou associe um modelo à atividade.');
  return { provider: 'openrouter' as const, model: process.env.OPENROUTER_MODEL };
}
