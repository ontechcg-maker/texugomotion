import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

test('dashboard e biblioteca são navegáveis no celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Explorar estúdios' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page.getByRole('button', { name: 'Motion Library', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Motion Library' })).toBeVisible();
  await expect(page.locator('.motion-card')).toHaveCount(60);
  await page.getByRole('button', { name: 'Produto', exact: true }).click();
  await expect(page.locator('.motion-card')).toHaveCount(10);
  await page.getByRole('textbox', { name: 'Buscar estilo' }).fill('Macro');
  await expect(page.locator('.motion-card')).toHaveCount(1);
  const openPreview = page.getByRole('button', { name: 'Ver exemplo de Macro líquido' });
  await expect(openPreview.locator('img')).toBeVisible();
  await openPreview.click();
  const demo = page.getByRole('dialog', { name: 'Macro líquido' });
  const artwork = demo.locator('.motion-image');
  await expect.poll(() => artwork.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(artwork).toHaveCSS('animation-play-state', 'running');
  await demo.getByRole('button', { name: 'Pausar exemplo' }).click();
  await expect(artwork).toHaveCSS('animation-play-state', 'paused');
  await demo.getByRole('button', { name: 'Reproduzir exemplo' }).click();
  await expect(artwork).toHaveCSS('animation-play-state', 'running');
  await demo.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(openPreview).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const manifest = await page.request.get('/manifest.webmanifest');
  expect((await manifest.json()).display).toBe('standalone');
});

test('cria projeto via interface, persiste arte e exporta MP4 com áudio', async ({ page, playwright }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  await page.getByRole('textbox', { name: 'Nome do projeto' }).fill('Campanha de teste');
  await page.getByRole('textbox', { name: 'Briefing' }).fill('Embalagem preta, fundo dourado.');
  await page.getByRole('dialog').getByRole('button', { name: 'Criar projeto' }).click();
  await expect(page.getByRole('heading', { name: 'Campanha de teste' })).toBeVisible();
  const projects = await page.request.get('/api/projects').then(response => response.json());
  const project = projects.projects[0];
  const path = `/api/projects/${project.id}`;
  const anonymous = await playwright.request.newContext({ baseURL: new URL(page.url()).origin });
  expect((await anonymous.get(path)).status()).toBe(404);
  await anonymous.dispose();

  const update = await page.request.put(path, { data: { ...project, settings: { ...project.settings, resolution: 'Personalizada', width: 320, height: 180, duration: 1, fps: 24 } } });
  expect(update.ok()).toBeTruthy();
  await page.getByRole('button', { name: 'Typography Studio', exact: true }).click();
  await page.getByRole('textbox', { name: 'Texto de exemplo' }).fill('Campanha tipográfica');
  await page.getByRole('button', { name: 'Salvar no projeto' }).click();
  await expect(page.getByRole('status')).toContainText('Configurações salvas');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Texto de exemplo' })).toHaveValue('Campanha tipográfica');
  await page.getByRole('button', { name: 'Asset Manager', exact: true }).click();
  await page.getByLabel('Selecionar arquivo').setInputFiles('public/icon-192.png');
  await page.getByRole('button', { name: 'Importar arquivo' }).click();
  await expect(page.getByRole('status')).toContainText('Mídia importada');
  const detail = await page.request.get(path).then(response => response.json());
  const asset = detail.assets[0];
  const audio = execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-f', 'mp3', '-']);
  const upload = await page.request.post(`${path}/assets`, { data: audio, headers: { 'content-type': 'audio/mpeg', 'x-file-name': 'trilha.mp3' } });
  expect(upload.ok()).toBeTruthy();
  const track = (await upload.json()).asset;
  expect((await page.request.put(`${path}/records`, { data: { module: 'sound', values: { musicAsset: track.id } } })).ok()).toBeTruthy();

  await page.getByRole('button', { name: 'Storyboard Studio', exact: true }).click();
  await page.getByRole('button', { name: 'Adicionar take' }).click();
  await page.getByRole('textbox', { name: 'Nome do take' }).fill('Abertura');
  await page.getByLabel('Mídia visual').selectOption(asset.id);
  await page.getByRole('button', { name: 'Salvar take' }).click();
  await expect(page.getByRole('status')).toContainText('Take salvo');
  const current = await page.request.get(path).then(response => response.json());
  const scene = current.scenes[0];
  await page.getByRole('button', { name: 'Prompt Architect', exact: true }).click();
  await page.getByRole('combobox', { name: 'Take', exact: true }).selectOption(scene.id);
  await page.getByRole('button', { name: 'Adaptar prompt' }).click();
  await expect(page.getByRole('textbox', { name: 'Prompt de produção' })).toHaveValue(/Take: Abertura/);
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Prompt salvo');
  await page.reload();
  await page.getByRole('combobox', { name: 'Take', exact: true }).selectOption(scene.id);
  await expect(page.getByRole('textbox', { name: 'Prompt de produção' })).toHaveValue(/Take: Abertura/);

  expect((await page.request.put(`${path}/records`, { data: { module: 'text', values: { text: 'Teste de título', overlay: 'true', animation: 'Fade' } } })).ok()).toBeTruthy();
  expect((await page.request.post(`${path}/renders`)).status()).toBe(401);
  const render = await page.request.post(`${path}/renders`, { headers: { authorization: `Bearer ${process.env.TEST_ADMIN_TOKEN}` } });
  expect(render.ok()).toBeTruthy();
  const renderId = (await render.json()).id;
  await page.getByRole('button', { name: 'Export Center', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Baixar MP4' })).toBeVisible({ timeout: 35_000 });
  const download = await page.request.get(`${path}/renders/${renderId}`);
  expect(download.headers()['content-type']).toBe('video/mp4');
  const file = await download.body();
  expect(file.subarray(4, 8).toString()).toBe('ftyp');
  const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-of', 'json', '-i', 'pipe:0'], { input: file });
  expect(JSON.parse(probe.toString()).streams).toEqual([{ codec_type: 'video', width: 320, height: 180 }, { codec_type: 'audio' }]);
  expect((await page.request.get(`${path}/assets/${asset.id}`, { headers: { range: 'bytes=0-9' } })).status()).toBe(206);
  expect((await page.request.delete(`${path}/assets/${asset.id}`)).status()).toBe(409);
  expect((await page.request.delete(`${path}/scenes/${scene.id}`)).ok()).toBeTruthy();
  expect((await page.request.delete(`${path}/assets/${asset.id}`)).ok()).toBeTruthy();
  expect((await page.request.delete(path)).ok()).toBeTruthy();
});

test('abre os 26 módulos a partir da navegação', async ({ page }) => {
  const { modules } = await import('../../lib/studio');
  await page.goto('/');
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click();
  await page.getByRole('textbox', { name: 'Nome do projeto' }).fill('Projeto de navegação');
  await page.getByRole('dialog').getByRole('button', { name: 'Criar projeto' }).click();
  await expect(page.getByRole('heading', { name: 'Projeto de navegação' })).toBeVisible();
  await page.getByRole('button', { name: 'Storyboard Studio', exact: true }).click();
  await page.getByRole('button', { name: 'Escrever takes em lote' }).click();
  await page.getByRole('textbox', { name: 'Título | segundos | descrição' }).fill('Abertura | 3 | Plano geral\nFechamento | 2 | Plano detalhe');
  await page.getByRole('button', { name: 'Adicionar takes revisados' }).click();
  await expect(page.getByRole('status')).toContainText('Takes adicionados');
  for (const { name } of modules) {
    await page.getByRole('button', { name, exact: true }).and(page.locator('.nav-item')).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.getByText('Selecione ou crie um projeto')).toHaveCount(0);
  }
  const { projects } = await page.request.get('/api/projects').then(response => response.json());
  expect((await page.request.delete(`/api/projects/${projects[0].id}`)).ok()).toBeTruthy();
});

test('consulta o manual no celular sem criar projeto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page.getByRole('button', { name: 'Manual de uso', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Manual de uso', exact: true })).toBeVisible();

  const contents = page.getByRole('navigation', { name: 'Sumário do manual' });
  await contents.getByRole('link', { name: 'Explore estilos e gere prompts' }).click();
  await expect(page).toHaveURL(/#manual\/estilos$/);
  await page.reload();
  const preview = page.getByRole('img', { name: /Prévia do estilo Dolly lento/ });
  await expect(preview).toBeInViewport();
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText('Selecione ou crie um projeto')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  const pdfUrl = await page.getByRole('link', { name: 'Abrir PDF' }).getAttribute('href');
  expect(pdfUrl).toBeTruthy();
  const pdf = await page.request.get(pdfUrl!);
  expect(pdf.ok()).toBeTruthy();
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('gera, copia e salva o prompt final do take escolhido', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await expect(page.getByText('Sistema operacional')).toBeVisible();
  const create = await page.request.post('/api/projects', { data: { name: 'Prompt final de teste' } });
  expect(create.ok()).toBeTruthy();
  const { project } = await create.json();
  const api = `/api/projects/${project.id}`;
  try {
    const take = await page.request.post(`${api}/scenes`, { data: { title: 'Detalhe', notes: 'Frasco azul', duration: 4 } });
    expect(take.ok()).toBeTruthy();
    const { scenes } = await page.request.get(api).then(response => response.json());
    const sceneId = scenes[0].id;

    const input = { platform: 'Higgsfield', sceneId, format: 'final' };
    expect((await page.request.post(`${api}/prompts`, { data: input })).status()).toBe(401);
    expect((await page.request.post(`${api}/prompts`, { data: { ...input, sceneId: undefined }, headers: { authorization: `Bearer ${process.env.TEST_ADMIN_TOKEN}` } })).status()).toBe(422);

    await page.reload();
    await page.getByRole('button', { name: 'Prompt Architect', exact: true }).click();
    const final = page.getByRole('button', { name: 'Gerar prompt em inglês' });
    await expect(final).toBeDisabled();
    await page.getByRole('combobox', { name: 'Take', exact: true }).selectOption(sceneId);
    await page.getByRole('combobox', { name: 'Plataforma' }).selectOption('Higgsfield');
    await final.click();
    const auth = page.getByRole('dialog', { name: 'Acesso administrativo' });
    await auth.getByLabel('Token administrativo').fill(process.env.TEST_ADMIN_TOKEN!);
    await auth.getByRole('button', { name: 'Usar token' }).click();

    await expect(page.getByRole('status')).toContainText('Acesso administrativo autorizado');
    const cookie = (await context.cookies()).find(candidate => candidate.name === 'texugo_admin');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Strict');
    expect(cookie?.value.includes(process.env.TEST_ADMIN_TOKEN!)).toBe(false);
    expect((await page.request.get('/api/providers')).status()).toBe(200);
    expect((await page.request.delete('/api/admin-session')).status()).toBe(403);

    const english = 'A slow dolly in reveals the blue bottle under soft light.';
    await page.route(`**${api}/prompts`, route => {
      expect(route.request().postDataJSON()).toEqual(input);
      return route.fulfill({ json: { prompt: english } });
    });
    await final.click();
    await expect(page.getByRole('heading', { name: 'Prompt final em inglês' })).toBeVisible();
    const editor = page.getByRole('textbox', { name: 'Prompt de produção' });
    await expect(editor).toHaveValue(english);
    await page.getByRole('button', { name: 'Copiar', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Prompt copiado');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(english);
    await page.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Prompt salvo');

    await page.reload();
    await page.getByRole('combobox', { name: 'Take', exact: true }).selectOption(sceneId);
    await expect(editor).toHaveValue(english);
    await expect(page.getByRole('combobox', { name: 'Plataforma' })).toHaveValue('Higgsfield');
    await page.getByRole('combobox', { name: 'Plataforma' }).selectOption('Google Flow / Veo');
    await expect(editor).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Copiar', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Acesso administrativo' }).click();
    await page.getByRole('button', { name: 'Encerrar sessão' }).click();
    await expect(page.getByRole('status')).toContainText('Acesso administrativo encerrado');
    expect((await page.request.get('/api/providers')).status()).toBe(401);
  } finally {
    await page.request.delete(api);
  }
});
