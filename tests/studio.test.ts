import assert from 'node:assert/strict';
import test from 'node:test';
import { adaptPrompt } from '../lib/prompts';
import { defaultSettings, projectInput, sceneInput, settings } from '../lib/schemas';
import { dimensions, modes, moduleIds, motionStyles, parseStoryboard, platforms } from '../lib/studio';
import { complete, openRouterCatalog } from '../lib/providers';

test('catálogo possui 26 módulos, 11 modos e 60 estilos distintos', () => {
  assert.equal(new Set(moduleIds).size, 26);
  assert.equal(new Set(modes).size, 11);
  assert.equal(new Set(motionStyles.map(style => style.name)).size, 60);
});

test('calcula dimensões pares para proporções fixas e aceita personalização', () => {
  assert.deepEqual(dimensions('Full HD', '9:16', 0, 0), { width: 1080, height: 1920 });
  assert.deepEqual(dimensions('HD', '1:1', 0, 0), { width: 1280, height: 1280 });
  assert.deepEqual(dimensions('4K', '21:9', 0, 0), { width: 3840, height: 1646 });
  assert.deepEqual(dimensions('HD', 'Personalizada', 640, 800), { width: 640, height: 800 });
});

test('valida parâmetros editoriais incompatíveis', () => {
  assert.equal(settings.safeParse({ ...defaultSettings, fps: 120 }).success, false);
  assert.equal(settings.safeParse({ ...defaultSettings, width: 1919 }).success, false);
  assert.equal(projectInput.safeParse({ name: '  ' }).success, false);
  assert.equal(sceneInput.safeParse({ title: 'Take', duration: 0 }).success, false);
  assert.equal(sceneInput.safeParse({ title: 'Take', duration: 3, assetId: 'outro' }).success, false);
});

test('adapta cada plataforma e preserva fatos, continuidade e limites de geração', () => {
  const project = projectInput.parse({ name: 'Estúdio', description: 'Embalagem azul.' });
  const scene = sceneInput.parse({ title: 'Detalhe', duration: 3 });
  const prompts = platforms.map(platform => adaptPrompt(platform, project, scene, { product: { traits: 'Rótulo branco.' } }, 'Luz lateral.'));
  assert.equal(new Set(prompts).size, 9);
  for (const prompt of prompts) {
    assert.match(prompt, /Take: Detalhe/);
    assert.match(prompt, /Embalagem azul/);
    assert.match(prompt, /Rótulo branco/);
    assert.match(prompt, /limites do modelo/);
  }
});

test('usa o contrato OpenAI para OpenRouter e restringe redirecionamentos', async context => {
  const previous = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = 'chave-teste';
  context.after(() => { if (previous) process.env.OPENROUTER_API_KEY = previous; else delete process.env.OPENROUTER_API_KEY; });
  context.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.match(url, /^https:\/\/openrouter\.ai\/api\/v1\//);
    assert.equal(options.redirect, 'error');
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer chave-teste');
    if (url.endsWith('/models')) return Response.json({ data: [{ id: 'test/model', name: 'Teste', internal: 'omitido' }] });
    assert.equal(JSON.parse(String(options.body)).messages[0].role, 'system');
    return Response.json({ choices: [{ message: { content: 'OK' } }] });
  });
  assert.deepEqual(await openRouterCatalog(), [{ id: 'test/model', name: 'Teste' }]);
  assert.equal(await complete('openrouter', 'test/model', 'Teste'), 'OK');
});

test('contratos de geração oficiais mantêm credenciais restritas ao host do provedor', async context => {
  const { checkGeneration, downloadGeneration, submitGeneration } = await import('../lib/generation');
  const environment = { RUNWAY_API_KEY: 'runway-teste', GEMINI_API_KEY: 'gemini-teste', VEO_MODEL: 'veo-3.1-generate-preview', BFL_API_KEY: 'bfl-teste' };
  const previous = Object.fromEntries(Object.keys(environment).map(key => [key, process.env[key]]));
  Object.assign(process.env, environment);
  context.after(() => { for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
  const runwayJob = 'c8143eb8-c99f-4715-b48b-0a25a322eccf';
  const operation = 'models/veo-3.1-generate-preview/operations/test-123';
  context.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    const auth = new Headers(options.headers);
    if (url.includes('api.dev.runwayml.com')) {
      assert.equal(auth.get('authorization'), 'Bearer runway-teste');
      return Response.json({ status: 'SUCCEEDED', output: ['https://runway-preview.cloudfront.net/clip.mp4'] });
    }
    if (url.includes('api.bfl.ai')) {
      assert.equal(auth.get('x-key'), 'bfl-teste');
      return Response.json({ polling_url: 'https://api.us1.bfl.ai/v1/get_result?id=123' });
    }
    if (url.includes('api.us1.bfl.ai')) return Response.json({ status: 'Ready', result: { sample: 'https://download.bfl.ai/asset.jpg' } });
    if (url.includes('predictLongRunning')) {
      assert.equal(auth.get('x-goog-api-key'), 'gemini-teste');
      return Response.json({ name: operation });
    }
    if (url.includes('/operations/')) return Response.json({ done: true, response: { generateVideoResponse: { generatedSamples: [{ video: { uri: 'https://generativelanguage.googleapis.com/download/clip' } }] } } });
    if (url.includes('generativelanguage.googleapis.com/download')) return Response.redirect('https://storage.googleapis.com/bucket/clip');
    assert.equal(auth.get('x-goog-api-key'), null);
    return new Response(new Uint8Array([1, 2, 3]));
  });
  const flux = await submitGeneration('flux', { ratio: '9:16', prompt: 'Objeto sobre fundo grafite' });
  assert.equal((await checkGeneration('flux', flux)).state, 'done');
  assert.equal((await checkGeneration('runway', runwayJob)).state, 'done');
  const veo = await submitGeneration('veo', { ratio: '16:9', prompt: 'Plano fechado' });
  const status = await checkGeneration('veo', veo);
  assert.equal(status.state, 'done');
  if (status.state === 'done') assert.equal((await (await downloadGeneration(status.media)).getReader().read()).value?.length, 3);
  await assert.rejects(() => checkGeneration('flux', 'https://example.org'), /fora dos domínios autorizados/);
});

test('permite revisar duração e descrição dos takes antes da inserção em lote', () => {
  assert.deepEqual(parseStoryboard('Abertura | 1,5 | Câmera fixa'), [{ title: 'Abertura', duration: 1.5, notes: 'Câmera fixa' }]);
  assert.throws(() => parseStoryboard('Abertura | -1 | Descrição'), /linha 1/);
});
