'use client';

import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { ArrowRight, Check, Copy, Film, Play, Save, Search, Shield, Sparkles, Volume2 } from 'lucide-react';
import { activities, animations, backgrounds, modeDirections, motionGroups, motionStyles, providerNames, studioFields } from '@/lib/studio';
import { Empty, Field, TextField, request, send, assetUrl, type Detail, type Run } from './shared';

export type RoomActions = { detail?: Detail; run: Run; refresh: () => Promise<void>; token: string; authorize: () => void; navigate: (page: string) => void };
type Values = Record<string, string>;
type StudioProps = RoomActions & { id: string; detail: Detail; busy: boolean };

async function saveRecord(detail: Detail, module: string, values: Values) {
  return send(`/api/projects/${detail.project.id}/records`, 'PUT', { module, values });
}

function PresetPreview({ preview, values, id }: { preview: string; values: Values; id: string }) {
  const [iteration, setIteration] = useState(0);
  const anim = animations.indexOf(values.animation);
  const camera = ['Estática', 'Dolly in', 'Dolly out', 'Pan lateral', 'Tilt', 'Órbita', 'Handheld', 'Rack focus'].indexOf(values.movement);
  const tone = values.color || '#D4AF37';
  const filter = [
    values.grade === 'Monocromático' && 'grayscale(1)',
    values.grade === 'Quente' && 'sepia(.65)',
    values.grade === 'Frio' && 'hue-rotate(155deg) saturate(.75)',
    values.grade === 'Desaturado' && 'saturate(.35)',
    values.grade === 'Teal & Orange' && 'hue-rotate(-17deg) saturate(1.7)',
    values.saturation && `saturate(${Number(values.saturation) / 100})`,
    values.contrast && `contrast(${Number(values.contrast) / 100})`,
    values.effect === 'Bloom' && 'brightness(1.2) blur(1px)',
    values.effect === 'Aberração cromática' && 'contrast(1.25) hue-rotate(25deg)',
    values.effect === 'Glitch' && 'hue-rotate(95deg) contrast(1.5)',
  ].filter(Boolean).join(' ');
  const backdrops = ['#25282e', '#dfdfdc', 'linear-gradient(135deg,#221706,#8d6221)', '#174379', '#179242'];
  const lightIndex = ['Softbox', 'Luz dura', 'Contraluz', 'Rembrandt', 'Chiaroscuro', 'Luz natural', 'Neon', 'High key'].indexOf(values.light);
  const appearance = {
    '--sample-tone': tone,
    '--sample-font': values.font || 'inherit',
    '--sample-size': `${Math.min(110, Math.max(14, Number(values.size) || 64))}px`,
    '--sample-bg': values.color || backdrops[backgrounds.indexOf(values.background)] || '#25282e',
    '--preview-speed': `${Math.max(200, Number(values.duration) || 1000)}ms`,
    '--sample-light': ['#d4af37', '#fff2bd', '#eda53f', '#c7803a', '#895c32', '#f2e3b9', '#8050fe', '#f3f1ea'][Math.max(0, lightIndex)],
    '--sample-intensity': Math.max(.06, Math.min(1, Number(values.intensity || 70) / 100)),
    '--effect-filter': filter || 'none',
  } as CSSProperties;
  return <section className="panel preview-panel">
    <div className="panel-title"><h2>Pré-visualização</h2><button className="btn compact secondary" onClick={() => setIteration(iteration + 1)}><Play size={14} /> Reproduzir</button></div>
    <div className={`preset-stage special-${preview} effect-${values.effect || 'none'}`} style={appearance}>
      <div className="viewfinder" aria-hidden><span /><span /><span /><span /></div>
      {preview === 'text' ? <div key={iteration} className={`sample-text step-${anim}`}>{id === 'logo' && values.logoAsset ? <img src={assetUrl(values.projectId, values.logoAsset)} alt="Logotipo de referência" /> : values.text || (id === 'logo' ? 'TEXUGO' : 'Motion Studio')}</div>
        : preview === 'light' || preview === 'background' ? <div className={`lit-sample light-${lightIndex}`} key={iteration}><div /></div>
        : <div key={iteration} className={`preview-image camera-${camera} ${preview === 'transition' ? `transition-${values.transition}` : ''}`} />}
    </div>
    <p className="panel-note">{preview === 'color' || preview === 'transition' ? 'Exportação aplica a gradação de cor escolhida ou Fade. As demais transições ficam nas instruções de direção.' : 'As propriedades salvas ficam disponíveis no projeto e nos prompts.'}</p>
  </section>;
}

export function StudioRoom({ id, detail, run, refresh, token, authorize, navigate, busy }: StudioProps) {
  const studio = studioFields[id];
  const [values, setValues] = useState<Values>(() => ({
    ...Object.fromEntries((studio?.fields ?? []).filter(field => field.options).map(field => [field.key, field.options![0]])),
    ...detail.records[id],
  }));
  const [answer, setAnswer] = useState('');
  const [voice, setVoice] = useState('');
  if (!studio) return null;
  const base = `/api/projects/${detail.project.id}`;
  const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));
  const save = async (event: FormEvent) => {
    event.preventDefault();
    await run(async () => { await saveRecord(detail, id, values); await refresh(); }, 'Configurações salvas.');
  };
  const references = detail.assets.filter(asset => asset.mime.startsWith('image/') || asset.mime.startsWith('video/'));
  const audio = detail.assets.filter(asset => asset.mime.startsWith('audio/'));
  const activity = studio.activity;
  return <div className={`room-layout ${studio.preview ? '' : 'no-preview'}`}>
    {studio.preview && <PresetPreview preview={studio.preview} values={{ ...values, projectId: detail.project.id }} id={id} />}
    <section className="panel roomy">
      <div className="panel-title"><h2>{studio.preview ? 'Propriedades' : 'Direção e referências'}</h2></div>
      <form className="form-stack" onSubmit={save}>
        {studio.fields.map(field => <Field key={field.key} label={field.label}>
          {field.options ? <select value={values[field.key] ?? field.options[0]} onChange={event => set(field.key, event.target.value)}>{field.options.map(option => <option key={option}>{option}</option>)}</select>
            : field.kind === 'multiline' ? <textarea value={values[field.key] ?? ''} maxLength={6000} rows={3} onChange={event => set(field.key, event.target.value)} />
              : <input type={field.kind ?? 'text'} min={field.kind === 'number' ? 0 : undefined} maxLength={200} value={values[field.key] ?? (field.kind === 'color' ? '#d4af37' : '')} onChange={event => set(field.key, event.target.value)} />}
        </Field>)}
        {['director', 'photo', 'brand', 'product', 'character', 'logo', 'repair'].includes(id) && <Field label={id === 'logo' ? 'Imagem do logotipo' : 'Mídia de referência'}>
          <select value={values[id === 'logo' ? 'logoAsset' : 'reference'] ?? ''} onChange={event => set(id === 'logo' ? 'logoAsset' : 'reference', event.target.value)}>
            <option value="">Selecione da biblioteca</option>{references.filter(asset => id !== 'logo' || asset.mime.startsWith('image/')).map(asset => <option value={asset.id} key={asset.id}>{asset.name}</option>)}
          </select>
        </Field>}
        {id === 'text' && <label className="check"><input type="checkbox" checked={values.overlay === 'true'} onChange={event => set('overlay', String(event.target.checked))} />Incluir título sobre os takes no MP4</label>}
        {id === 'text' && values.overlay === 'true' && <p className="panel-note">No MP4, as fontes usam equivalentes do servidor. Fade, Deslize e Pulso têm animações na exportação.</p>}
        {id === 'sound' && [['musicAsset', 'Trilha na exportação'], ['voiceAsset', 'Locução na exportação'], ['sfxAsset', 'Efeitos na exportação']].map(([key, label]) => <Field key={key} label={label}><select value={values[key] ?? ''} onChange={event => set(key, event.target.value)}><option value="">Sem faixa</option>{audio.map(asset => <option value={asset.id} key={asset.id}>{asset.name}</option>)}</select></Field>)}
        <div className="form-actions"><button className="btn gold" disabled={busy}><Save size={16} /> Salvar no projeto</button></div>
      </form>
    </section>
    {activity && <section className="panel roomy">
      <div className="panel-title"><h2>Assistência de IA</h2><Sparkles size={18} /></div>
      <p className="panel-note">Usa o modelo associado à atividade, com as referências textuais do projeto. Requer provedor configurado e token administrativo.</p>
      <div className="form-actions start"><button className="btn secondary" disabled={busy} onClick={() => {
        if (!token) { authorize(); return; }
        void run(async () => {
          const instruction = Object.entries(values).filter(([key]) => !['reference', 'logoAsset', 'musicAsset', 'voiceAsset', 'sfxAsset'].includes(key)).map(([key, value]) => `${key}: ${value}`).join('\n').slice(0, 5200);
          const task = id === 'director' ? modeDirections[detail.project.mode]
            : id === 'repair' ? 'Prepare um plano de reparo e um prompt de regeneração com os aspectos que devem ser preservados.'
              : id === 'photo' ? 'Proponha um plano fotográfico para o produto com enquadramento, luz e fundo.'
                : 'Proponha desenho de som, música, roteiro de voz e efeitos por take.';
          const result = await send<{ answer: string }>(`${base}/ai`, 'POST', { activity, instruction: `${task}\n${instruction}` }, token);
          setAnswer(result.answer);
        });
      }}><Sparkles size={16} /> Gerar orientação</button><button className="btn secondary" onClick={() => navigate(id === 'director' ? 'storyboard' : 'prompts')}>Abrir {id === 'director' ? 'storyboard' : 'prompts'} <ArrowRight size={15} /></button></div>
      {(answer || values.aiResult) && <div className="form-stack result"><textarea aria-label="Orientação de IA" rows={8} value={answer || values.aiResult} onChange={event => setAnswer(event.target.value)} /><div className="form-actions start"><button className="btn secondary" onClick={() => void run(() => navigator.clipboard.writeText(answer || values.aiResult), 'Orientação copiada.')}><Copy size={16} /> Copiar</button><button className="btn secondary" disabled={busy} onClick={() => void run(async () => { const aiResult = (answer || values.aiResult).slice(0, 6000); await saveRecord(detail, id, { ...values, aiResult }); set('aiResult', aiResult); await refresh(); }, 'Orientação salva.')}>Salvar orientação</button></div></div>}
    </section>}
    {id === 'sound' && <section className="panel roomy form-stack"><div className="panel-title"><h2>Locução ElevenLabs</h2><Volume2 size={18} /></div>
      <p className="panel-note">Usa o roteiro da locução acima. Requer ELEVENLABS_API_KEY, ID da voz e autorização administrativa. O MP3 fica no Asset Manager.</p>
      <TextField label="ID da voz" value={voice} onChange={event => setVoice(event.target.value)} />
      <div className="form-actions start"><button className="btn secondary" disabled={busy || !voice.trim() || !values.voice?.trim()} onClick={() => {
        if (!token) { authorize(); return; }
        void run(async () => { await send(`${base}/tts`, 'POST', { text: values.voice, voiceId: voice.trim() }, token); await refresh(); }, 'Locução importada.');
      }}><Volume2 size={16} /> Gerar locução</button></div>
    </section>}
  </div>;
}

export function MotionLibrary({ detail, run, refresh, navigate }: RoomActions) {
  const [group, setGroup] = useState('Todos');
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState(detail?.records.motion?.name ?? '');
  const visible = motionStyles.filter(style => (group === 'Todos' || style.group === group) && style.name.toLowerCase().includes(query.toLowerCase()));
  return <>
    <div className="filter-bar"><div className="tabs">{['Todos', ...motionGroups.map(([name]) => name)].map(name => <button key={name} className={name === group ? 'selected' : ''} onClick={() => setGroup(name)}>{name}</button>)}</div><label className="inline-search"><Search size={16} /><input aria-label="Buscar estilo" placeholder="Buscar estilo" value={query} onChange={event => setQuery(event.target.value)} /></label></div>
    <div className="motion-grid">{visible.map(style => {
      const index = motionStyles.indexOf(style);
      return <button className={`panel motion-card ${choice === style.name ? 'chosen' : ''}`} onClick={() => {
        setChoice(style.name);
        if (detail) void run(async () => { await saveRecord(detail, 'motion', { name: style.name, group: style.group, preview: style.animation }); await refresh(); }, 'Estilo salvo no projeto.');
      }} key={style.name}>
        <div className={`motion-art motion-art-${motionGroups.findIndex(([name]) => name === style.group)}`} style={{ '--angle': `${index * 21}deg`, '--delay': `${index * -0.13}s` } as CSSProperties}><div /><span><Play size={17} /></span></div>
        <div className="motion-label"><span><strong>{style.name}</strong><small>{style.group}</small></span>{choice === style.name && <Check size={17} />}</div>
      </button>;
    })}</div>
    {!visible.length && <section className="panel"><Empty icon="motion" title="Nenhum estilo encontrado">Tente outro termo ou categoria.</Empty></section>}
    {!detail && choice && <div className="form-actions start"><button className="btn secondary" onClick={() => navigate('projects')}><Film size={17} /> Selecionar projeto para salvar estilos</button></div>}
  </>;
}

const providerLabels: Record<(typeof providerNames)[number], string> = {
  openrouter: 'OpenRouter', gemini: 'Gemini', openai: 'OpenAI', anthropic: 'Anthropic', deepseek: 'DeepSeek', groq: 'Groq', mistral: 'Mistral', ollama: 'Ollama', compatible: 'Compatível com OpenAI',
};
type ProviderInfo = { providers: { id: keyof typeof providerLabels; configured: boolean }[]; assignments: { activity: keyof typeof activities; provider: keyof typeof providerLabels; model: string }[] };

export function ProviderManager({ run, token, authorize }: RoomActions) {
  const [details, setDetails] = useState<ProviderInfo>();
  const [models, setModels] = useState<{ id: string; name: string }[]>([]);
  const [provider, setProvider] = useState('openrouter');
  const [activity, setActivity] = useState('direcao');
  const [model, setModel] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let current = true;
    if (token) void send<ProviderInfo>('/api/providers', 'GET', undefined, token).then(value => { if (current) setDetails(value); }).catch(error => { if (current) setFailure(error.message); });
    else { setDetails(undefined); setFailure(''); }
    return () => { current = false; };
  }, [token]);
  if (!token) return <section className="panel"><Empty icon="providers" title="Configuração administrativa" action={<button className="btn gold" onClick={authorize}><Shield size={16} /> Informar token</button>}>As chaves e URLs ficam nas variáveis do servidor. Use o token para consultar o estado, testar e associar modelos.</Empty></section>;
  const operation = async (work: () => Promise<void>) => { setLoading(true); await run(work); setLoading(false); };
  return <div className="room-layout">
    <section className="panel roomy">
      <div className="panel-title"><h2>Provedores</h2><button className="btn secondary compact" onClick={authorize}><Shield size={15} /> Alterar token</button></div>
      {failure && !details && <p role="alert" className="panel-note">{failure}</p>}
      <div className="provider-list">{providerNames.map(id => <button className={provider === id ? 'selected' : ''} key={id} onClick={() => { setProvider(id); setModel(''); setAnswer(''); }}><span>{providerLabels[id]}</span><small>{details?.providers.find(item => item.id === id)?.configured ? 'Configurado' : 'Credencial ou URL necessária'}</small></button>)}</div>
    </section>
    <section className="panel roomy form-stack">
      <div className="panel-title"><h2>{providerLabels[provider as keyof typeof providerLabels]}</h2></div>
      <Field label="Atividade"><select value={activity} onChange={event => {
        setActivity(event.target.value); const assigned = details?.assignments.find(entry => entry.activity === event.target.value); if (assigned) { setProvider(assigned.provider); setModel(assigned.model); }
      }}>{Object.entries(activities).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select></Field>
      <Field label="ID do modelo"><input value={model} onChange={event => setModel(event.target.value)} placeholder="namespace/modelo" list={provider === 'openrouter' ? 'openrouter-models' : undefined} /></Field>
      <datalist id="openrouter-models">{models.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</datalist>
      {provider === 'openrouter' && <div className="form-actions start"><button className="btn secondary" disabled={loading} onClick={() => void operation(async () => { const result = await send<{ models: typeof models }>('/api/providers/catalog', 'GET', undefined, token); setModels(result.models); setAnswer(`${result.models.length} modelos carregados.`); })}>Consultar catálogo OpenRouter</button></div>}
      <div className="form-actions start"><button className="btn secondary" disabled={loading || !model} onClick={() => void operation(async () => { const result = await send<{ answer: string }>('/api/providers/test', 'POST', { provider, model }, token); setAnswer(result.answer); })}>Testar conexão</button>
        <button className="btn gold" disabled={loading || !model} onClick={() => void operation(async () => { await send('/api/providers', 'PUT', { activity, provider, model }, token); setDetails(await send<ProviderInfo>('/api/providers', 'GET', undefined, token)); setAnswer('Modelo associado à atividade.'); })}><Save size={16} /> Associar modelo</button></div>
      {answer && <output className="output">{answer}</output>}
      {details?.assignments.map(entry => <small className="muted" key={entry.activity}>{activities[entry.activity]} · {providerLabels[entry.provider]} · {entry.model}</small>)}
    </section>
  </div>;
}
