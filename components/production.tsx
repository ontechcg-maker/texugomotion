'use client';

import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowDownToLine, ArrowRight, ArrowUp, Check, ClipboardCheck, Clapperboard, Copy, Film, Plus, Save, Sparkles, Trash2, Upload } from 'lucide-react';
import { useEffect } from 'react';
import type { GenerationProvider } from '@/lib/generation';
import { type Project, type Scene } from '@/lib/schemas';
import { cameras, dimensions, modeDirections, modes, parseStoryboard, platforms, quality, ratios, resolutions, stages } from '@/lib/studio';
import { assetUrl, Empty, Field, Media, Modal, TextField, request, send, type Detail } from './shared';
import type { RoomActions } from './rooms';

type ProductionProps = RoomActions & { detail: Detail; id: string; busy: boolean };

export function ProjectSettings({ detail, run, refresh, navigate, onDelete }: RoomActions & { detail: Detail; onDelete: () => Promise<void> }) {
  const [project, setProject] = useState<Project>(detail.project);
  const [remove, setRemove] = useState(false);
  const [saving, setSaving] = useState(false);
  const settings = project.settings;
  const output = dimensions(settings.resolution, settings.ratio, settings.width, settings.height);
  const base = `/api/projects/${project.id}`;
  const update = <K extends keyof Project['settings']>(key: K, value: Project['settings'][K]) => setProject(current => ({ ...current, settings: { ...current.settings, [key]: value } }));
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    await run(async () => { const result = await send<{ project: Project }>(base, 'PUT', project); setProject(result.project); await refresh(); }, 'Projeto atualizado.');
    setSaving(false);
  }
  return <>
    <form className="room-layout" onSubmit={submit}>
      <section className="panel roomy form-stack"><div className="panel-title"><h2>Briefing</h2></div>
        <TextField label="Nome do projeto" value={project.name} onChange={event => setProject({ ...project, name: event.target.value })} required maxLength={200} />
        <Field label="Modo de operação"><select value={project.mode} onChange={event => setProject({ ...project, mode: event.target.value as Project['mode'] })}>{modes.map(mode => <option key={mode}>{mode}</option>)}</select></Field>
        <Field label="Etapa da produção"><select value={project.stage} onChange={event => setProject({ ...project, stage: event.target.value as Project['stage'] })}>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></Field>
        <Field label="Objetivo e referências"><textarea rows={5} value={project.description} onChange={event => setProject({ ...project, description: event.target.value })} maxLength={6000} /></Field>
      </section>
      <section className="panel roomy form-stack"><div className="panel-title"><h2>Vídeo final</h2><Film size={18} /></div>
        <div className="form-grid">
          <Field label="Proporção"><select value={settings.ratio} onChange={event => update('ratio', event.target.value as Project['settings']['ratio'])}>{ratios.map(ratio => <option key={ratio}>{ratio}</option>)}</select></Field>
          <Field label="Resolução"><select value={settings.resolution} onChange={event => update('resolution', event.target.value as Project['settings']['resolution'])}>{resolutions.map(resolution => <option key={resolution}>{resolution}</option>)}</select></Field>
          {(settings.ratio === 'Personalizada' || settings.resolution === 'Personalizada') && <>
            <TextField label="Largura" type="number" min={64} max={4096} step={2} value={settings.width} onChange={event => update('width', Number(event.target.value))} required />
            <TextField label="Altura" type="number" min={64} max={4096} step={2} value={settings.height} onChange={event => update('height', Number(event.target.value))} required />
          </>}
          <TextField label="Duração final (s)" type="number" min={0.1} max={300} step={0.1} value={settings.duration} onChange={event => update('duration', Number(event.target.value))} required />
          <TextField label="FPS" type="number" min={12} max={60} value={settings.fps} onChange={event => update('fps', Number(event.target.value))} required />
        </div>
        <div className="output">{output.width} × {output.height} · {settings.fps} FPS · {settings.duration}s</div>
        <p className="panel-note">A entrega final usa estes parâmetros. Cada gerador tem seus próprios limites de duração, proporção e resolução por take.</p>
        <div className="form-actions"><button type="button" className="btn secondary" onClick={() => navigate('storyboard')}>Abrir storyboard <ArrowRight size={16} /></button><button className="btn gold" disabled={saving}><Save size={16} /> Salvar projeto</button></div>
      </section>
    </form>
    <div className="form-actions start"><button className="btn danger" onClick={() => setRemove(true)}><Trash2 size={16} /> Excluir projeto</button></div>
    {remove && <Modal title="Excluir projeto" close={() => setRemove(false)}><div className="form-stack"><p>Isso remove o projeto, seus takes, mídias e exportações do workspace.</p><div className="form-actions"><button className="btn secondary" onClick={() => setRemove(false)}>Cancelar</button><button className="btn danger" onClick={() => void run(async () => { await send(base, 'DELETE'); await onDelete(); setRemove(false); }, 'Projeto excluído.')}>Excluir definitivamente</button></div></div></Modal>}
  </>;
}

const blankScene = { title: '', notes: '', camera: '', duration: 3, assetId: null, inPoint: 0 };
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const fixed = (size: number) => `${(size / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MiB`;

function Scenes({ detail, id, busy, run, refresh, navigate, token, authorize }: ProductionProps) {
  const [edit, setEdit] = useState<Scene | 'new'>();
  const [proposal, setProposal] = useState<string>();
  const [selection, setSelection] = useState(detail.scenes[0]?.id ?? '');
  const [removing, setRemoving] = useState<Scene>();
  const [draft, setDraft] = useState<Omit<Scene, 'id' | 'position'>>(blankScene);
  const scene = detail.scenes.find(candidate => candidate.id === selection) ?? detail.scenes[0];
  const media = detail.assets.find(asset => scene?.assetId === asset.id);
  const assets = detail.assets.filter(asset => !asset.mime.startsWith('audio/'));
  const total = detail.scenes.reduce((sum, item) => sum + item.duration, 0);
  const base = `/api/projects/${detail.project.id}/scenes`;
  function begin(item: Scene | 'new') {
    setEdit(item);
    setDraft(item === 'new' ? blankScene : item);
  }
  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const editing = edit && edit !== 'new';
      const result = await send<{ scene: Scene }>(editing ? `${base}/${edit.id}` : base, editing ? 'PUT' : 'POST', draft);
      await refresh();
      setSelection(result.scene.id);
      setEdit(undefined);
    }, 'Take salvo.');
  };
  const move = (item: Scene, delta: -1 | 1) => void run(async () => { await send(`${base}/${item.id}`, 'PATCH', { delta }); await refresh(); });
  return <>
    {id === 'timeline' && <div className="room-layout timeline-layout">
      <section className="panel preview-panel"><div className="panel-title"><h2>Monitor do take</h2><span className="mono">{time(scene?.inPoint ?? 0)}</span></div>
        <div className="timeline-monitor">{media && scene ? (media.mime.startsWith('video/') ? <video key={`${scene.id}:${scene.inPoint}:${scene.duration}:${media.id}`} src={assetUrl(detail.project.id, media.id)} controls playsInline preload="metadata" onLoadedMetadata={event => { event.currentTarget.currentTime = scene.inPoint; }} /> : <Media asset={media} project={detail.project.id} />) : <div><Film size={38} /><span>Associe uma mídia a um take para visualizar.</span></div>}</div>
      </section>
      <section className="panel roomy form-stack"><div className="panel-title"><h2>Propriedades do take</h2></div>{scene ? <><strong>{scene.title}</strong><p className="muted">{scene.notes || 'Sem descrição.'}</p><div className="output">Entrada {scene.inPoint}s · Duração {scene.duration}s</div><div className="form-actions start"><button className="btn secondary" onClick={() => begin(scene)}>Editar take</button></div></> : <p className="muted">Adicione um take na timeline.</p>}<button className="text-link" onClick={() => navigate('assets')}>Abrir Asset Manager <ArrowRight size={15} /></button></section>
    </div>}
    <section className="panel roomy timeline-panel">
      <div className="panel-title"><h2>{id === 'timeline' ? 'Montagem de vídeo' : 'Sequência de takes'}</h2><button className="btn gold compact" onClick={() => begin('new')}><Plus size={16} /> Adicionar take</button></div>
      {detail.scenes.length ? <>
        {id === 'timeline' && <div className="track"><span>V1</span><div>{detail.scenes.map((item, index) => <button key={item.id} className={scene?.id === item.id ? 'selected' : ''} style={{ flexGrow: item.duration }} onClick={() => setSelection(item.id)} title={`${item.title} · ${item.duration}s`}>{String(index + 1).padStart(2, '0')} · {item.title}</button>)}</div></div>}
        <div className="scene-list">{detail.scenes.map((item, index) => <div className="scene-row" key={item.id}>
          <button className="scene-select grow" onClick={() => id === 'timeline' ? setSelection(item.id) : begin(item)}><span className="mono">{String(index + 1).padStart(2, '0')}</span><div><strong>{item.title}</strong><small>{item.camera || 'Câmera a definir'} · {item.duration}s · {assets.find(candidate => candidate.id === item.assetId)?.name || 'Sem mídia'}</small></div></button>
          <button className="icon-button" aria-label="Mover para cima" disabled={!index || busy} onClick={() => move(item, -1)}><ArrowUp size={16} /></button>
          <button className="icon-button" aria-label="Mover para baixo" disabled={index === detail.scenes.length - 1 || busy} onClick={() => move(item, 1)}><ArrowDown size={16} /></button>
          <button className="btn compact secondary" onClick={() => begin(item)}>Editar</button>
          <button className="icon-button" aria-label="Excluir take" onClick={() => setRemoving(item)}><Trash2 size={16} /></button>
        </div>)}</div>
        <p className="panel-note">Takes somam {Number(total.toFixed(2))}s · Entrega final {detail.project.settings.duration}s</p>
      </> : <Empty icon="storyboard" title="Nenhum take adicionado">Adicione a primeira cena para começar a sequência.</Empty>}
    </section>
    {id === 'storyboard' && <section className="panel roomy form-stack timeline-panel">
      <div className="panel-title"><h2>Plano de takes</h2><Sparkles size={18} /></div>
      <p className="panel-note">Escreva ou peça uma proposta de storyboard para revisar antes de adicionar à sequência. A chamada de IA exige o modelo de roteiro e o token administrativo.</p>
      <div className="form-actions start"><button className="btn secondary" onClick={() => setProposal(proposal ?? '')}>Escrever takes em lote</button>
        <button className="btn secondary" disabled={busy} onClick={() => {
          if (!token) { authorize(); return; }
          void run(async () => {
            const instruction = `${modeDirections[detail.project.mode]} Proponha até 12 takes para ${detail.project.settings.duration}s. Entregue somente uma linha por take, no formato Título | segundos | descrição. Use segundos numéricos e nenhum caractere | na descrição.`;
            const result = await send<{ answer: string }>(`/api/projects/${detail.project.id}/ai`, 'POST', { activity: 'roteiro', instruction }, token);
            setProposal(result.answer);
          });
        }}><Sparkles size={16} /> Sugerir takes com IA</button></div>
      {proposal !== undefined && <>
        <Field label="Título | segundos | descrição"><textarea value={proposal} rows={5} maxLength={50_000} onChange={event => setProposal(event.target.value)} placeholder="Abertura | 3 | Plano geral do ambiente" /></Field>
        <div className="form-actions start"><button className="btn gold" disabled={busy || !proposal.trim()} onClick={() => void run(async () => {
          await send(`/api/projects/${detail.project.id}/storyboard`, 'POST', parseStoryboard(proposal)); await refresh(); setProposal(undefined);
        }, 'Takes adicionados.')}>Adicionar takes revisados</button></div>
      </>}
    </section>}
    {edit && <Modal title={edit === 'new' ? 'Adicionar take' : 'Editar take'} close={() => setEdit(undefined)}>
      <form className="form-stack" onSubmit={save}>
        <TextField label="Nome do take" autoFocus value={draft.title} required maxLength={200} onChange={event => setDraft({ ...draft, title: event.target.value })} />
        <Field label="Descrição da cena"><textarea rows={4} value={draft.notes} maxLength={6000} onChange={event => setDraft({ ...draft, notes: event.target.value })} /></Field>
        <div className="form-grid"><TextField label="Duração (s)" type="number" min=".1" max={300} step=".1" value={draft.duration} required onChange={event => setDraft({ ...draft, duration: Number(event.target.value) })} />
          <TextField label="Ponto de entrada (s)" type="number" min={0} max={3600} step=".1" value={draft.inPoint} onChange={event => setDraft({ ...draft, inPoint: Number(event.target.value) })} />
        </div>
        <Field label="Movimento de câmera"><select value={draft.camera} onChange={event => setDraft({ ...draft, camera: event.target.value })}><option value="">A definir</option>{cameras.map(camera => <option key={camera}>{camera}</option>)}</select></Field>
        <Field label="Mídia visual"><select value={draft.assetId ?? ''} onChange={event => setDraft({ ...draft, assetId: event.target.value || null })}><option value="">Sem mídia</option>{assets.map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></Field>
        <div className="form-actions"><button className="btn gold" disabled={busy}><Save size={16} /> Salvar take</button></div>
      </form>
    </Modal>}
    {removing && <Modal title="Excluir take" close={() => setRemoving(undefined)}><div className="form-stack"><p>Remover “{removing.title}” da sequência?</p><div className="form-actions"><button className="btn secondary" onClick={() => setRemoving(undefined)}>Cancelar</button><button className="btn danger" disabled={busy} onClick={() => void run(async () => { await send(`${base}/${removing.id}`, 'DELETE'); await refresh(); setRemoving(undefined); }, 'Take excluído.')}>Excluir take</button></div></div></Modal>}
  </>;
}

function Assets({ detail, busy, run, refresh }: ProductionProps) {
  const [file, setFile] = useState<File>();
  const [removing, setRemoving] = useState<Detail['assets'][number]>();
  const [selection, setSelection] = useState('');
  const asset = detail.assets.find(item => item.id === selection) ?? detail.assets[0];
  const project = detail.project.id;
  return <div className="room-layout">
    <section className="panel preview-panel"><div className="panel-title"><h2>Monitor de mídia</h2></div><div className="timeline-monitor">{asset ? <Media key={asset.id} asset={asset} project={project} /> : <div><Film size={34} /><span>Nenhuma mídia importada.</span></div>}</div></section>
    <section className="panel roomy form-stack"><div className="panel-title"><h2>Importar mídia</h2></div>
      <p className="panel-note">MP4, WebM, MOV, PNG, JPEG, WebP, MP3, WAV, Ogg e M4A. Até 50 MiB por arquivo.</p>
      <form className="form-stack" onSubmit={event => {
        event.preventDefault();
        if (!file) return;
        const form = event.currentTarget;
        const mime = ({ mov: 'video/quicktime', m4a: 'audio/mp4', wav: 'audio/wav', mp3: 'audio/mpeg' } as Record<string, string>)[file.name.split('.').at(-1)?.toLowerCase() ?? ''] || file.type;
        void run(async () => {
          const result = await request<{ asset: Detail['assets'][number] }>(`/api/projects/${project}/assets`, { method: 'POST', headers: { 'Content-Type': mime, 'X-File-Name': encodeURIComponent(file.name) }, body: file });
          await refresh(); setFile(undefined); form.reset(); setSelection(result.asset.id);
        }, 'Mídia importada.');
      }}><input aria-label="Selecionar arquivo" type="file" accept=".mp4,.webm,.mov,.png,.jpg,.jpeg,.webp,.mp3,.wav,.ogg,.m4a" onChange={event => setFile(event.target.files?.[0])} /><div className="form-actions start"><button className="btn gold" disabled={!file || busy}><Upload size={16} /> Importar arquivo</button></div></form>
      <div className="asset-list">{detail.assets.map(item => <div className={asset?.id === item.id ? 'selected' : ''} key={item.id}><button onClick={() => setSelection(item.id)}><strong>{item.name}</strong><small>{fixed(item.size)} · {item.mime}</small></button><a className="icon-button" href={`${assetUrl(project, item.id)}?download`} aria-label={`Baixar ${item.name}`}><ArrowDownToLine size={16} /></a><button className="icon-button" onClick={() => setRemoving(item)} aria-label={`Excluir ${item.name}`}><Trash2 size={16} /></button></div>)}</div>
    </section>
    {removing && <Modal title="Excluir mídia" close={() => setRemoving(undefined)}><div className="form-stack"><p>Remover “{removing.name}” do projeto?</p><div className="form-actions"><button className="btn secondary" onClick={() => setRemoving(undefined)}>Cancelar</button><button className="btn danger" disabled={busy} onClick={() => void run(async () => {
      await send(assetUrl(project, removing.id), 'DELETE'); await refresh(); setRemoving(undefined);
    }, 'Mídia excluída.')}>Excluir mídia</button></div></div></Modal>}
  </div>;
}

const generators: Partial<Record<string, GenerationProvider>> = { Runway: 'runway', 'Google Flow / Veo': 'veo', FLUX: 'flux', 'Kling AI': 'kling', 'Luma AI': 'luma', Hailuo: 'hailuo' };
const generatorLabels: Record<GenerationProvider, string> = { runway: 'Runway', veo: 'Veo', flux: 'FLUX', kling: 'Kling AI', luma: 'Luma AI', hailuo: 'Hailuo' };
const generatorNotes: Record<GenerationProvider, string> = {
  runway: 'Gen-4 Turbo · 5 segundos · até 1.000 caracteres · imagem inicial obrigatória.',
  veo: 'API Gemini · duração determinada pelo modelo do servidor · imagem inicial opcional.',
  flux: 'FLUX 1.1 Pro · JPEG estático em 1024 × 576 ou 576 × 1024.',
  kling: 'Image to Video · 5 segundos · até 2.500 caracteres · proporção da imagem inicial.',
  luma: 'Ray 2 · texto para vídeo · 720p · 5 segundos.',
  hailuo: 'MiniMax Hailuo 2.3 · texto para vídeo · 768p · 6 segundos · até 2.000 caracteres.',
};

function Prompts({ detail, busy, run, refresh, navigate, token, authorize }: ProductionProps) {
  const [platform, setPlatform] = useState(detail.records.prompts?.platform || platforms[0]);
  const [sceneId, setSceneId] = useState('');
  const [instruction, setInstruction] = useState(detail.records.prompts?.instruction || '');
  const [prompt, setPrompt] = useState(detail.records.prompts?.prompt || '');
  const [isFinal, setIsFinal] = useState(false);
  const recordKey = sceneId ? `prompts:${sceneId}` : 'prompts';
  function chooseTake(id: string) {
    setSceneId(id);
    const record = detail.records[id ? `prompts:${id}` : 'prompts'];
    setPrompt(record?.prompt ?? '');
    setIsFinal(record?.format === 'final');
    setInstruction(record?.instruction ?? '');
    if (record?.platform) setPlatform(record.platform);
  }
  const base = `/api/projects/${detail.project.id}`;
  function choosePlatform(value: string) {
    setPlatform(value);
    const saved = detail.records[recordKey];
    setPrompt(saved?.platform === value ? saved.prompt ?? '' : '');
    setIsFinal(saved?.platform === value && saved.format === 'final');
  }
  function preparePrompt(format: 'draft' | 'final') {
    if (format === 'final' && !token) { authorize(); return; }
    void run(async () => {
      const result = await send<{ prompt: string }>(`${base}/prompts`, 'POST', {
        platform, sceneId: sceneId || undefined, instruction: instruction.trim() || undefined, format,
      }, format === 'final' ? token : undefined);
      setPrompt(result.prompt);
      setIsFinal(format === 'final');
    });
  }
  const provider = generators[platform];
  const imageMode = provider === 'veo' || provider === 'runway' || provider === 'kling';
  const [configured, setConfigured] = useState<Partial<Record<GenerationProvider, boolean>>>({});
  const [generatorRatio, setGeneratorRatio] = useState<'16:9' | '9:16'>(detail.project.settings.ratio === '9:16' ? '9:16' : '16:9');
  const [imageId, setImageId] = useState('');
  useEffect(() => { void request<{ configured: typeof configured }>(`${base}/generation`).then(response => setConfigured(response.configured)).catch(() => {}); }, [base]);
  return <div className="room-layout">
    <section className="panel roomy form-stack"><div className="panel-title"><h2>Plataforma e take</h2></div>
      <Field label="Plataforma"><select value={platform} disabled={busy} onChange={event => choosePlatform(event.target.value)}>{platforms.map(item => <option key={item}>{item}</option>)}</select></Field>
      <Field label="Take"><select value={sceneId} disabled={busy} onChange={event => chooseTake(event.target.value)}><option value="">Direção geral</option>{detail.scenes.map(scene => <option key={scene.id} value={scene.id}>{scene.title}</option>)}</select></Field>
      <Field label="Instrução adicional"><textarea rows={4} value={instruction} disabled={busy} maxLength={4000} onChange={event => setInstruction(event.target.value)} /></Field>
      <div className="form-actions start">
        <button className="btn gold" disabled={busy || !sceneId} onClick={() => preparePrompt('final')}><Sparkles size={16} /> Gerar prompt em inglês</button>
        <button className="btn secondary" disabled={busy} onClick={() => preparePrompt('draft')}>Adaptar prompt</button>
      </div>
      <p className="panel-note">{sceneId ? 'O prompt final usa o modelo de texto configurado no estúdio e requer o token administrativo.' : 'Selecione um take para gerar o prompt em inglês.'} A opção Adaptar prompt cria um rascunho em português.</p>
      {platform === 'Higgsfield' && <p className="panel-note">Copie o prompt e cole no Higgsfield. Escolha o modelo e anexe a referência lá, se necessário.</p>}
      <button className="text-link" onClick={() => navigate('assets')}>Importar resultado <ArrowRight size={15} /></button>
    </section>
    <section className="panel roomy form-stack"><div className="panel-title"><h2>{isFinal ? 'Prompt final em inglês' : 'Prompt de produção'}</h2></div>
      <textarea aria-label="Prompt de produção" lang={isFinal ? 'en' : 'pt-BR'} disabled={busy} rows={13} maxLength={6000} value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Adapte um prompt ou escreva o seu." />
      <div className="form-actions start"><button className="btn secondary" disabled={!prompt.trim() || busy} onClick={() => void run(() => navigator.clipboard.writeText(prompt.trim()), 'Prompt copiado.')}><Copy size={16} /> Copiar</button>
        {!isFinal && <button className="btn secondary" disabled={!prompt || busy} onClick={() => {
          if (!token) { authorize(); return; }
          void run(async () => {
            const result = await send<{ answer: string }>(`${base}/ai`, 'POST', { activity: 'prompts', instruction: `Refine este prompt preservando os fatos e a intenção.\n${prompt.slice(0, 5800)}` }, token);
            setPrompt(result.answer);
          });
        }}>Refinar com IA</button>}
        <button className="btn gold" disabled={!prompt || busy} onClick={() => void run(async () => {
          await send(`${base}/records`, 'PUT', { module: recordKey, values: { platform, instruction, prompt, format: isFinal ? 'final' : 'draft' } }); await refresh();
        }, 'Prompt salvo.')}><Save size={16} /> Salvar</button>
      </div>
    </section>
    {provider && <section className="panel roomy form-stack">
      <div className="panel-title"><h2>Gerar com {generatorLabels[provider]}</h2><Sparkles size={18} /></div>
      <p className="panel-note">{generatorNotes[provider]} {configured[provider] ? '' : 'Configure a credencial do gerador no servidor para habilitar.'}</p>
      {provider !== 'kling' && provider !== 'hailuo' && <Field label="Proporção da geração"><select value={generatorRatio} onChange={event => setGeneratorRatio(event.target.value as typeof generatorRatio)}><option>16:9</option><option>9:16</option></select></Field>}
      {imageMode && <Field label="Imagem inicial"><select value={imageId} onChange={event => setImageId(event.target.value)}><option value="">Selecione PNG ou JPEG</option>{detail.assets.filter(asset => ['image/png', 'image/jpeg'].includes(asset.mime) && asset.size <= 4 * 1024 * 1024).map(asset => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></Field>}
      <div className="form-actions start"><button className="btn gold" disabled={busy || !prompt.trim() || !configured[provider] || ((provider === 'runway' || provider === 'kling') && !imageId) || (provider === 'runway' && prompt.length > 1000)} onClick={() => {
        if (!token) { authorize(); return; }
        void run(async () => {
          await send(`${base}/generation`, 'POST', { provider, prompt, ratio: generatorRatio, imageId: imageMode && imageId ? imageId : undefined }, token);
          await refresh();
        }, 'Geração enviada.');
      }}><Sparkles size={16} /> Iniciar geração</button></div>
    </section>}
    {detail.generations.length > 0 && <section className="panel roomy form-stack"><div className="panel-title"><h2>Gerações deste projeto</h2></div>
      <div className="asset-list">{detail.generations.map(job => <div key={job.id}><div><strong>{generatorLabels[job.provider]}</strong><small>{job.error || (job.status === 'done' ? (job.assetId ? 'Importado no Asset Manager' : 'Mídia removida') : 'Aguardando o gerador')}</small></div>
        {job.status === 'pending' && <button className="btn secondary compact" disabled={busy} onClick={() => {
          if (!token) { authorize(); return; }
          void run(async () => { await send(`${base}/generation/${job.id}`, 'POST', undefined, token); await refresh(); }, 'Estado da geração atualizado.');
        }}>Consultar e importar</button>}
      </div>)}</div>
    </section>}
  </div>;
}

function Review({ detail, busy, run, refresh, navigate }: ProductionProps) {
  const [checks, setChecks] = useState<Set<number>>(() => new Set(quality.map((_, index) => index).filter(index => detail.records.qc?.[String(index)] === 'true')));
  const total = detail.scenes.reduce((sum, scene) => sum + scene.duration, 0);
  const tests = [
    { valid: detail.scenes.length > 0, label: `${detail.scenes.length} take(s) na sequência` },
    { valid: detail.scenes.length > 0 && detail.scenes.every(scene => scene.assetId), label: 'Mídia visual associada a todos os takes' },
    { valid: Math.abs(total - detail.project.settings.duration) < .05, label: `Takes somam ${Number(total.toFixed(2))}s para uma entrega de ${detail.project.settings.duration}s` },
  ];
  return <div className="room-layout">
    <section className="panel roomy form-stack"><div className="panel-title"><h2>Checklist de revisão</h2></div>{quality.map((label, index) => <label className="check" key={label}><input type="checkbox" checked={checks.has(index)} onChange={event => {
      const next = new Set(checks); if (event.target.checked) next.add(index); else next.delete(index); setChecks(next);
    }} />{label}</label>)}<div className="form-actions start"><button className="btn gold" disabled={busy} onClick={() => void run(async () => {
      await send(`/api/projects/${detail.project.id}/records`, 'PUT', { module: 'qc', values: Object.fromEntries(quality.map((_, index) => [String(index), String(checks.has(index))])) }); await refresh();
    }, 'Revisão salva.')}><ClipboardCheck size={16} /> Salvar revisão</button></div></section>
    <section className="panel roomy form-stack"><div className="panel-title"><h2>Verificações do projeto</h2></div>{tests.map(test => <div className="output" key={test.label}>{test.valid ? <Check size={17} /> : <span>⚠</span>}{test.label}</div>)}<button className="text-link" onClick={() => navigate('exports')}>Abrir Export Center <ArrowRight size={15} /></button></section>
  </div>;
}

const statuses = { queued: 'Na fila', processing: 'Renderizando', failed: 'Falhou', done: 'Concluído' };
function Exports({ detail, busy, token, authorize, run, refresh, navigate }: ProductionProps) {
  const { settings } = detail.project;
  const output = dimensions(settings.resolution, settings.ratio, settings.width, settings.height);
  const active = detail.renders.some(render => ['queued', 'processing'].includes(render.status));
  const base = `/api/projects/${detail.project.id}/renders`;
  return <div className="room-layout">
    <section className="panel roomy form-stack"><div className="panel-title"><h2>Configuração da entrega</h2><Clapperboard size={18} /></div>
      <div className="output">MP4 · H.264 · {output.width} × {output.height} · {settings.fps} FPS · {settings.duration}s</div>
      <p className="panel-note">A fila usa os takes e as faixas de áudio salvas no projeto. O FFmpeg ajusta a proporção e corta ou prolonga a entrega até a duração configurada.</p>
      <div className="form-actions start"><button className="btn gold" disabled={busy || active} onClick={() => {
        if (!token) { authorize(); return; }
        void run(async () => { await send(base, 'POST', undefined, token); await refresh(); }, 'Exportação adicionada à fila.');
      }}><Clapperboard size={17} /> Renderizar MP4</button><button className="btn secondary" onClick={() => navigate('project')}>Editar parâmetros</button></div>
    </section>
    <section className="panel roomy form-stack"><div className="panel-title"><h2>Histórico de exportações</h2></div>
      {detail.renders.length ? <div className="asset-list">{detail.renders.map(render => <div key={render.id}><div><strong>{statuses[render.status]}</strong><small>{render.error || new Date(render.createdAt).toLocaleString('pt-BR')}</small></div>{render.status === 'done' && <a className="btn secondary compact" href={`${base}/${render.id}`}><ArrowDownToLine size={16} /> Baixar MP4</a>}</div>)}</div> : <Empty icon="exports" title="Nenhuma exportação">As renderizações deste projeto aparecem aqui.</Empty>}
    </section>
  </div>;
}

export function ProductionRoom(props: ProductionProps) {
  if (props.id === 'storyboard' || props.id === 'timeline') return <Scenes {...props} />;
  if (props.id === 'assets') return <Assets {...props} />;
  if (props.id === 'prompts') return <Prompts {...props} />;
  if (props.id === 'qc') return <Review {...props} />;
  return <Exports {...props} />;
}
