'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, Check, Pause, Play, Plus, Search } from 'lucide-react';
import { motionExamples } from '@/lib/motion-previews';
import { motionGroups } from '@/lib/studio';
import { Empty, Modal, send } from './shared';
import type { RoomActions } from './rooms';

type Example = (typeof motionExamples)[number];

function MotionSample({ example, animated = false, playing = false }: { example: Example; animated?: boolean; playing?: boolean }) {
  const needsSecondImage = ['match', 'split', 'collage'].includes(example.effect);
  return <div className={`motion-sample effect-${example.effect}`} data-animated={animated} data-playing={playing} style={{ '--motion-position': `${example.position}%`, '--motion-vertical-position': `${example.verticalPosition}%` } as CSSProperties}>
    <img className="motion-image" src={example.poster} alt="" loading={animated ? 'eager' : 'lazy'} decoding="async" />
    {animated && example.effect === 'kaleidoscope' && <div className="motion-mirrors" aria-hidden>
      {[0, 1, 2, 3].map(index => <img key={index} src={example.poster} alt="" />)}
    </div>}
    {animated && needsSecondImage && <img className="motion-second" src={example.alternate} alt="" decoding="async" />}
    <span className="motion-overlay" aria-hidden />
    {example.group === 'Tipografia' && <span className="motion-type" aria-hidden><span>EM</span><span>MOVIMENTO</span></span>}
    {example.effect === 'countdown' && <span className="motion-count" aria-hidden><span>3</span><span>2</span><span>1</span></span>}
  </div>;
}

export function MotionLibrary({ detail, run, refresh, navigate }: RoomActions) {
  const [group, setGroup] = useState('Todos');
  const [query, setQuery] = useState('');
  const [example, setExample] = useState<Example>();
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const choice = detail?.records.motion?.name;
  const normalized = query.trim().toLocaleLowerCase('pt-BR');
  const visible = motionExamples.filter(style => (group === 'Todos' || style.group === group)
    && style.name.toLocaleLowerCase('pt-BR').includes(normalized));

  function close() {
    setExample(undefined);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  async function select(style: Example) {
    if (!detail) {
      navigate('projects');
      return;
    }
    setSaving(true);
    try {
      await run(async () => {
        await send(`/api/projects/${detail.project.id}/records`, 'PUT', {
          module: 'motion', values: { name: style.name, group: style.group, preview: style.animation },
        });
        await refresh();
      }, 'Estilo salvo no projeto.');
    } finally {
      setSaving(false);
    }
  }

  return <>
    <div className="filter-bar">
      <div className="tabs">{['Todos', ...motionGroups.map(([name]) => name)].map(name => <button key={name} className={name === group ? 'selected' : ''} aria-pressed={name === group} onClick={() => setGroup(name)}>{name}</button>)}</div>
      <label className="inline-search"><Search size={16} /><input aria-label="Buscar estilo" placeholder="Buscar estilo" value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>
    <div className="motion-grid">
      {visible.map(style => <article className={`panel motion-card ${choice === style.name ? 'chosen' : ''}`} key={style.name}>
        <button type="button" className="motion-thumbnail" aria-label={`Ver exemplo de ${style.name}`} onClick={event => {
          trigger.current = event.currentTarget;
          setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
          setExample(style);
        }}>
          <MotionSample example={style} />
          <span className="motion-play" aria-hidden><Play size={17} fill="currentColor" /></span>
        </button>
        <div className="motion-label">
          <div><strong>{style.name}</strong><small>{style.group}</small></div>
          {detail && <button type="button" className="icon-button" disabled={saving || choice === style.name} aria-label={`Usar ${style.name} no projeto`} title={choice === style.name ? 'Estilo selecionado' : 'Usar no projeto'} onClick={() => void select(style)}>
            {choice === style.name ? <Check size={17} /> : <Plus size={17} />}
          </button>}
        </div>
      </article>)}
    </div>
    {!visible.length && <section className="panel"><Empty icon="motion" title="Nenhum estilo encontrado">Tente outro termo ou categoria.</Empty></section>}
    {example && <div onKeyDown={event => { if (event.key === 'Escape') close(); }}><Modal title={example.name} close={close}>
      <div className="motion-demo">
        <MotionSample example={example} animated playing={playing} />
        <button type="button" className="btn secondary motion-control" aria-label={playing ? 'Pausar exemplo' : 'Reproduzir exemplo'} onClick={() => setPlaying(current => !current)} autoFocus>
          {playing ? <Pause size={16} /> : <Play size={16} />}
          {playing ? 'Pausar' : 'Reproduzir'}
        </button>
      </div>
      <p className="motion-description">{example.description}</p>
      <div className="form-actions">
        <button type="button" className="btn gold" disabled={saving || choice === example.name} onClick={() => void select(example)}>
          {choice === example.name ? <><Check size={16} /> Selecionado no projeto</> : detail ? <><Plus size={16} /> Usar neste projeto</> : <>Abrir projetos <ArrowRight size={16} /></>}
        </button>
      </div>
    </Modal></div>}
  </>;
}
