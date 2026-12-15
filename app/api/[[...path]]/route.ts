import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { db, transaction } from '@/lib/db';
import { checkGeneration, downloadGeneration, generationConfig, generationProvider, submitGeneration, type GenerationProvider } from '@/lib/generation';
import { admin, adminSessionResponse, budget, hasAdminSession, HttpError, json, requireBrowserOrigin, route } from '@/lib/http';
import { assetPath, maxUpload, mediaTypes, receiveMedia, renderPath, streamFile } from '@/lib/media';
import { activityInput, complete, modelFor, modelInput, openRouterCatalog, providerSummary } from '@/lib/providers';
import { adaptPrompt, finalPromptSystem, finalPromptTask, readFinalPrompt } from '@/lib/prompts';
import { moduleInput, platformInput, projectInput, providerInput, sceneInput, uuid, type Asset, type Project } from '@/lib/schemas';
import { assetColumns, ownedProject, projectColumns, projectData, sceneColumns } from '@/lib/store';

type Context = { params: Promise<{ path?: string[] }> };
const daily = (env: string, fallback: number) => {
  const limit = Number(process.env[env]);
  return Number.isSafeInteger(limit) && limit > 0 ? limit : fallback;
};
const text = z.string().trim().min(1).max(6000);
const voiceInput = z.object({ text, voiceId: z.string().regex(/^[A-Za-z0-9]{10,40}$/) });

async function providers(req: NextRequest, owner: string, action?: string) {
  admin(req, owner);
  if (req.method === 'GET' && !action) {
    const { rows } = await db().query('SELECT activity,provider,model FROM provider_assignments ORDER BY activity');
    return { providers: providerSummary(), assignments: rows, elevenLabs: Boolean(process.env.ELEVENLABS_API_KEY) };
  }
  if (req.method === 'GET' && action === 'catalog') {
    await budget('catalog', 30);
    return { models: await openRouterCatalog() };
  }
  if (req.method === 'POST' && action === 'test') {
    const { provider, model } = z.object({ provider: providerInput, model: modelInput }).parse(await json(req));
    await budget('ai', daily('DAILY_AI_LIMIT', 30));
    return { answer: await complete(provider, model, 'Responda somente OK.', 24) };
  }
  if (req.method === 'PUT' && !action) {
    const { activity, provider, model } = z.object({ activity: activityInput, provider: providerInput, model: modelInput }).parse(await json(req));
    await db().query('INSERT INTO provider_assignments VALUES ($1,$2,$3) ON CONFLICT(activity) DO UPDATE SET provider=$2,model=$3', [activity, provider, model]);
    return { saved: true };
  }
  throw new HttpError(404, 'Operação não encontrada.');
}

async function allocateAsset(projectId: string, name: string, mime: string, body: ReadableStream<Uint8Array>) {
  const id = randomUUID();
  const size = await receiveMedia(body, id, mime);
  try {
    return await transaction(async client => {
      await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [projectId]);
      const { rows: [usage] } = await client.query('SELECT count(*)::int AS count,coalesce(sum(size),0)::int AS size FROM assets WHERE project_id=$1', [projectId]);
      if (usage.count >= 50 || usage.size + size > 300 * 1024 * 1024) throw new HttpError(422, 'Limite de 50 arquivos ou 300 MiB por projeto atingido.');
      const { rows: [asset] } = await client.query<Asset>(`INSERT INTO assets(id,project_id,name,mime,size) VALUES ($1,$2,$3,$4,$5) RETURNING ${assetColumns}`, [id, projectId, name, mime, size]);
      return asset;
    });
  } catch (error) {
    await rm(assetPath(id), { force: true });
    throw error;
  }
}

async function projectRequest(req: NextRequest, owner: string, id: string, action?: string, item?: string) {
  const project = await ownedProject(uuid.parse(id), owner);
  if (!action && req.method === 'GET') return { project, ...await projectData(id) };
  if (!action && req.method === 'PUT') {
    const value = projectInput.parse(await json(req));
    await db().query('UPDATE projects SET name=$2,description=$3,mode=$4,stage=$5,settings=$6,updated_at=now() WHERE id=$1', [id, value.name, value.description, value.mode, value.stage, value.settings]);
    return { project: await ownedProject(id, owner) };
  }
  if (!action && req.method === 'DELETE') {
    const files = await transaction(async client => {
      await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [id]);
      const renders = await client.query('SELECT id,status FROM renders WHERE project_id=$1', [id]);
      if (renders.rows.some(render => ['queued', 'processing'].includes(render.status))) throw new HttpError(409, 'Aguarde a renderização ativa.');
      const assets = await client.query('SELECT id FROM assets WHERE project_id=$1', [id]);
      await client.query('DELETE FROM projects WHERE id=$1', [id]);
      return [...assets.rows.map(asset => assetPath(asset.id)), ...renders.rows.map(render => renderPath(render.id))];
    });
    await Promise.allSettled(files.map(file => rm(file, { force: true })));
    return { deleted: true };
  }
  if (action === 'records' && req.method === 'PUT') {
    const { module, values } = moduleInput.parse(await json(req));
    if (module.startsWith('prompts:') && !(await db().query('SELECT 1 FROM scenes WHERE id=$1 AND project_id=$2', [module.slice(8), id])).rowCount) throw new HttpError(404, 'Take não encontrado.');
    await db().query('INSERT INTO studio_records VALUES ($1,$2,$3) ON CONFLICT(project_id,module) DO UPDATE SET values=$3', [id, module, values]);
    await db().query('UPDATE projects SET updated_at=now() WHERE id=$1', [id]);
    return { saved: true };
  }
  if (action === 'scenes') {
    const sceneId = item ? uuid.parse(item) : randomUUID();
    if (req.method === 'DELETE' && item) {
      await transaction(async client => {
        await client.query('DELETE FROM scenes WHERE id=$1 AND project_id=$2', [sceneId, id]);
        await client.query('DELETE FROM studio_records WHERE project_id=$1 AND module=$2', [id, `prompts:${sceneId}`]);
      });
      return { deleted: true };
    }
    if (req.method === 'PATCH' && item) {
      const { delta } = z.object({ delta: z.union([z.literal(-1), z.literal(1)]) }).parse(await json(req));
      await transaction(async client => {
        await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [id]);
        const { rows } = await client.query('SELECT id,position FROM scenes WHERE project_id=$1 ORDER BY position', [id]);
        const index = rows.findIndex(scene => scene.id === sceneId);
        if (index < 0) throw new HttpError(404, 'Take não encontrado.');
        const neighbor = rows[index + delta];
        if (!neighbor) return;
        await client.query('SET CONSTRAINTS ALL DEFERRED');
        await client.query('UPDATE scenes SET position=CASE WHEN id=$1 THEN $3::int ELSE $4::int END WHERE id IN ($1,$2)', [sceneId, neighbor.id, neighbor.position, rows[index].position]);
      });
      return { saved: true };
    }
    if ((req.method === 'POST' && !item) || (req.method === 'PUT' && item)) {
      const scene = sceneInput.parse(await json(req));
      const values = [sceneId, id, scene.title, scene.notes, scene.camera, scene.duration, scene.assetId, scene.inPoint];
      return transaction(async client => {
        await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [id]);
        if (scene.assetId) {
          const { rows } = await client.query('SELECT mime FROM assets WHERE id=$1 AND project_id=$2', [scene.assetId, id]);
          if (!rows.length || !/^(image|video)\//.test(rows[0].mime)) throw new HttpError(422, 'Escolha uma imagem ou um vídeo do projeto.');
        }
        if (!item) {
          const { rows: [count] } = await client.query('SELECT count(*)::int FROM scenes WHERE project_id=$1', [id]);
          if (count.count >= 40) throw new HttpError(422, 'O projeto aceita até 40 takes.');
        }
        const statement = item
          ? `UPDATE scenes SET title=$3,notes=$4,camera=$5,duration=$6,asset_id=$7,in_point=$8 WHERE id=$1 AND project_id=$2 RETURNING ${sceneColumns}`
          : `INSERT INTO scenes(id,project_id,title,notes,camera,duration,asset_id,in_point,position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,(SELECT coalesce(max(position),0)+1 FROM scenes WHERE project_id=$2)) RETURNING ${sceneColumns}`;
        const { rows: [saved] } = await client.query(statement, values);
        if (!saved) throw new HttpError(404, 'Take não encontrado.');
        await client.query('UPDATE projects SET updated_at=now() WHERE id=$1', [id]);
        return { scene: saved };
      });
    }
  }
  if (action === 'storyboard' && req.method === 'POST') {
    const planned = z.array(z.object({ title: z.string().trim().min(1).max(200), notes: text, duration: z.number().min(.1).max(300) })).min(1).max(12).parse(await json(req));
    return transaction(async client => {
      await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [id]);
      const { rows: [usage] } = await client.query('SELECT count(*)::int AS count,coalesce(max(position),0) AS position FROM scenes WHERE project_id=$1', [id]);
      if (usage.count + planned.length > 40) throw new HttpError(422, 'O projeto aceita até 40 takes.');
      for (const [index, take] of planned.entries()) {
        await client.query(`INSERT INTO scenes (id,project_id,position,title,notes,camera,duration)
          VALUES ($1,$2,$3,$4,$5,'',$6)`, [randomUUID(), id, usage.position + index + 1, take.title, take.notes, take.duration]);
      }
      await client.query('UPDATE projects SET updated_at=now() WHERE id=$1', [id]);
      return { added: planned.length };
    });
  }
  if (action === 'assets' && req.method === 'POST' && !item) {
    const mime = req.headers.get('content-type') ?? '';
    if (!mediaTypes.includes(mime)) throw new HttpError(415, 'Formato de mídia não aceito.');
    if (Number(req.headers.get('content-length')) > maxUpload) throw new HttpError(413, 'O arquivo excede 50 MiB.');
    let name: string;
    try { name = decodeURIComponent(req.headers.get('x-file-name') ?? ''); } catch { throw new HttpError(400, 'Nome de arquivo inválido.'); }
    name = z.string().trim().min(1).max(200).parse(name).replace(/[\u0000-\u001f\u007f/\\]/g, '_');
    if (!req.body) throw new HttpError(400, 'Selecione um arquivo.');
    await budget(`uploads:${owner}`, 40);
    await budget('uploads', daily('DAILY_UPLOAD_LIMIT', 150));
    return { asset: await allocateAsset(id, name, mime, req.body) };
  }
  if (action === 'assets' && item && req.method === 'DELETE') {
    const assetId = uuid.parse(item);
    await transaction(async client => {
      await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [id]);
      const used = await client.query(`SELECT 1 FROM scenes WHERE project_id=$1 AND asset_id=$2
        UNION ALL SELECT 1 FROM studio_records r CROSS JOIN LATERAL jsonb_each_text(r.values) f
        WHERE r.project_id=$1 AND f.value=($2::uuid)::text
        UNION ALL SELECT 1 FROM renders WHERE project_id=$1 AND status IN ('queued','processing') LIMIT 1`, [id, assetId]);
      if (used.rowCount) throw new HttpError(409, 'Desassocie a mídia do projeto e aguarde exportações ativas antes de excluir.');
      if (!(await client.query('DELETE FROM assets WHERE id=$1 AND project_id=$2', [assetId, id])).rowCount) throw new HttpError(404, 'Mídia não encontrada.');
    });
    await rm(assetPath(assetId), { force: true }).catch(() => console.error('Falha ao remover arquivo de mídia do volume.'));
    return { deleted: true };
  }
  if (action === 'assets' && item && req.method === 'GET') {
    const { rows: [asset] } = await db().query<Asset>('SELECT id,mime,name FROM assets WHERE id=$1 AND project_id=$2', [uuid.parse(item), id]);
    if (!asset) throw new HttpError(404, 'Mídia não encontrada.');
    return streamFile(assetPath(asset.id), asset.mime, req.headers.get('range'), req.nextUrl.searchParams.has('download') ? asset.name : undefined);
  }
  if (action === 'tts' && req.method === 'POST') {
    admin(req, owner);
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) throw new HttpError(503, 'Configure ELEVENLABS_API_KEY no servidor.');
    const input = voiceInput.parse(await json(req));
    await budget('ai', daily('DAILY_AI_LIMIT', 30));
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${input.voiceId}?output_format=mp3_44100_128`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60_000),
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: input.text, model_id: 'eleven_multilingual_v2' }),
    }).catch(() => { throw new HttpError(502, 'Conexão ElevenLabs indisponível.'); });
    if (!response.ok || !response.body) throw new HttpError(502, `ElevenLabs retornou HTTP ${response.status}.`);
    return { asset: await allocateAsset(id, 'Locução ElevenLabs.mp3', 'audio/mpeg', response.body) };
  }
  if (action === 'generation' && req.method === 'GET' && !item) return { configured: generationConfig() };
  if (action === 'generation' && req.method === 'POST' && !item) {
    admin(req, owner);
    const input = z.object({ provider: generationProvider, prompt: text, ratio: z.enum(['16:9', '9:16']), imageId: uuid.optional() }).parse(await json(req));
    if (!generationConfig()[input.provider]) throw new HttpError(503, 'O gerador precisa de configuração no servidor.');
    const limit = { runway: 1000, kling: 2500, hailuo: 2000, luma: 5000, flux: 6000, veo: 6000 }[input.provider];
    if (input.prompt.length > limit) throw new HttpError(422, `O prompt deve ter até ${limit} caracteres para este gerador.`);
    const { rows: [usage] } = await db().query('SELECT count(*)::int FROM generations WHERE project_id=$1', [id]);
    if (usage.count >= 40) throw new HttpError(422, 'Limite de 40 gerações por projeto atingido.');
    let image: Asset | undefined;
    if (input.imageId) {
      const { rows } = await db().query<Asset>(`SELECT ${assetColumns} FROM assets WHERE id=$1 AND project_id=$2`, [input.imageId, id]);
      image = rows[0];
      if (!image) throw new HttpError(404, 'Imagem inicial não encontrada.');
    }
    await budget('generation', daily('DAILY_GENERATION_LIMIT', 8));
    const remote = await submitGeneration(input.provider, { ratio: input.ratio, prompt: input.prompt, image });
    const generationId = randomUUID();
    await db().query('INSERT INTO generations(id,project_id,provider,remote_id) VALUES ($1,$2,$3,$4)', [generationId, id, input.provider, remote]);
    return { id: generationId };
  }
  if (action === 'generation' && req.method === 'POST' && item) {
    admin(req, owner);
    const generationId = uuid.parse(item);
    const { rows: [job] } = await db().query<{ provider: GenerationProvider; remote_id: string; status: string }>('SELECT provider,remote_id,status FROM generations WHERE id=$1 AND project_id=$2', [generationId, id]);
    if (!job) throw new HttpError(404, 'Geração não encontrada.');
    if (job.status !== 'pending') return { status: job.status };
    if (!(await db().query("UPDATE generations SET checked_at=now() WHERE id=$1 AND status='pending' AND (checked_at IS NULL OR checked_at < now() - interval '90 seconds') RETURNING id", [generationId])).rowCount) {
      throw new HttpError(429, 'Aguarde a consulta em andamento e tente novamente em até 90 segundos.');
    }
    try {
      const result = await checkGeneration(job.provider, job.remote_id);
      if (result.state === 'done') {
        const asset = await allocateAsset(id, result.media.name, result.media.mime, await downloadGeneration(result.media));
        await db().query("UPDATE generations SET status='done',asset_id=$2 WHERE id=$1", [generationId, asset.id]);
      } else if (result.state === 'failed') {
        await db().query("UPDATE generations SET status='failed',error='O provedor encerrou a geração sem mídia.' WHERE id=$1", [generationId]);
      }
      return { status: result.state };
    } finally {
      await db().query("UPDATE generations SET checked_at=now() - interval '80 seconds' WHERE id=$1 AND status='pending'", [generationId]);
    }
  }
  if (action === 'prompts' && req.method === 'POST') {
    const input = z.object({
      platform: platformInput, sceneId: uuid.optional(), instruction: text.optional(),
      format: z.enum(['draft', 'final']).default('draft'),
    }).parse(await json(req));
    if (input.format === 'final') admin(req, owner);
    const data = await projectData(id);
    const scene = data.scenes.find(candidate => candidate.id === input.sceneId);
    if (input.sceneId && !scene) throw new HttpError(404, 'Take não encontrado.');
    const assetNames = new Map(data.assets.map(asset => [asset.id, asset.name]));
    const records = Object.fromEntries(Object.entries(data.records).map(([key, values]) => [key,
      Object.fromEntries(Object.entries(values).map(([field, value]) => [field, assetNames.get(value) ?? value])),
    ]));
    if (input.format === 'draft') return { prompt: adaptPrompt(input.platform, project, scene, records, input.instruction ?? '') };
    if (!scene) throw new HttpError(422, 'Selecione um take para gerar o prompt final.');
    const model = await modelFor('prompts', 'direcao', 'roteiro');
    const referenceImage = data.assets.some(asset => asset.id === scene.assetId && asset.mime.startsWith('image/'));
    const task = finalPromptTask(input.platform, project, scene, records, input.instruction ?? '', referenceImage);
    await budget('ai', daily('DAILY_AI_LIMIT', 30));
    const answer = await complete(model.provider, model.model, task, 4096, finalPromptSystem);
    return { prompt: readFinalPrompt(input.platform, answer) };
  }
  if (action === 'ai' && req.method === 'POST') {
    admin(req, owner);
    const input = z.object({ activity: activityInput, instruction: text }).parse(await json(req));
    const data = await projectData(id);
    const context = JSON.stringify({ description: project.description, mode: project.mode, settings: project.settings,
      records: Object.fromEntries(Object.entries(data.records).filter(([key]) => ['brand', 'product', 'character', 'director', 'photo', 'sound', 'repair'].includes(key))),
      takes: data.scenes.map(scene => ({ title: scene.title, notes: scene.notes, duration: scene.duration })),
    }).slice(0, 18_000);
    const model = await modelFor(input.activity);
    await budget('ai', daily('DAILY_AI_LIMIT', 30));
    return { answer: await complete(model.provider, model.model, `Contexto do projeto: ${context}\n\nTarefa: ${input.instruction}`) };
  }
  if (action === 'renders' && req.method === 'POST' && !item) {
    admin(req, owner);
    return transaction(async client => {
      await client.query('SELECT id FROM projects WHERE id=$1 FOR UPDATE', [id]);
      const { rows: [current] } = await client.query<Project>('SELECT settings FROM projects WHERE id=$1', [id]);
      if (!current) throw new HttpError(404, 'Projeto não encontrado.');
      const { rows: [counts] } = await client.query('SELECT count(*)::int AS count FROM renders WHERE project_id=$1', [id]);
      if (counts.count >= 40) throw new HttpError(422, 'Limite de 40 exportações por projeto atingido.');
      if ((await client.query("SELECT 1 FROM renders WHERE project_id=$1 AND status IN ('queued','processing')", [id])).rowCount) throw new HttpError(409, 'Já existe uma exportação em andamento.');
      const { scenes, assets, records } = await projectData(id);
      if (!scenes.length || scenes.some(scene => !scene.assetId)) throw new HttpError(422, 'Associe mídia visual a todos os takes antes de renderizar.');
      await budget('renders', daily('DAILY_RENDER_LIMIT', 12));
      const renderId = randomUUID();
      await client.query('INSERT INTO renders(id,project_id,snapshot) VALUES ($1,$2,$3)', [renderId, id, { scenes, assets, records, settings: current.settings }]);
      return { id: renderId };
    });
  }
  if (action === 'renders' && item && req.method === 'GET') {
    const { rows: [render] } = await db().query('SELECT status FROM renders WHERE id=$1 AND project_id=$2', [uuid.parse(item), id]);
    if (render?.status !== 'done') throw new HttpError(404, 'Exportação indisponível.');
    return streamFile(renderPath(item), 'video/mp4', req.headers.get('range'), 'texugo-motion.mp4');
  }
  throw new HttpError(404, 'Operação não encontrada.');
}

async function handler(req: NextRequest, context: Context) {
  const { path = [] } = await context.params;
  const [resource, id, action, item] = path;
  return route(req, async owner => {
    if (path.length > 4) throw new HttpError(404, 'Operação não encontrada.');
    if (resource === 'admin-session' && path.length === 1) {
      if (req.method === 'GET') return { authorized: hasAdminSession(req, owner) };
      if (req.method === 'POST') {
        requireBrowserOrigin(req);
        const { token } = z.object({ token: z.string().trim().min(1).max(1024) }).parse(await json(req));
        return adminSessionResponse(req, owner, token);
      }
      if (req.method === 'DELETE') {
        requireBrowserOrigin(req);
        return adminSessionResponse(req, owner);
      }
    }
    if (resource === 'providers' && path.length <= 2) return providers(req, owner, id);
    if (resource === 'projects') {
      if (id) return projectRequest(req, owner, id, action, item);
      if (req.method === 'GET') {
        const { rows } = await db().query<Project>(`SELECT ${projectColumns} FROM projects p WHERE p.owner=$1 ORDER BY p.updated_at DESC LIMIT 30`, [owner]);
        return { projects: rows };
      }
      if (req.method === 'POST') {
        const value = projectInput.parse(await json(req));
        await budget('project-creation', daily('DAILY_PROJECT_LIMIT', 200));
        const projectId = randomUUID();
        await transaction(async client => {
          await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [owner]);
          const { rows: [usage] } = await client.query('SELECT count(*)::int FROM projects WHERE owner=$1', [owner]);
          if (usage.count >= 30) throw new HttpError(422, 'Limite de 30 projetos por espaço.');
          await client.query('INSERT INTO projects(id,owner,name,description,mode,stage,settings) VALUES ($1,$2,$3,$4,$5,$6,$7)', [projectId, owner, value.name, value.description, value.mode, value.stage, value.settings]);
        });
        return { project: await ownedProject(projectId, owner) };
      }
    }
    throw new HttpError(404, 'Operação não encontrada.');
  });
}
export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
