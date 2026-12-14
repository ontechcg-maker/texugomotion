'use client';

import { ArrowDownToLine, ArrowRight, ArrowUpRight, Clapperboard, FolderClosed, Layers3, Plus, Sparkles } from 'lucide-react';
import type { Project } from '@/lib/schemas';
import { moduleGroups, motionStyles, stages } from '@/lib/studio';
import { Empty, ModuleIcon } from './shared';

function ProjectRows({ projects, open }: { projects: Project[]; open: (id: string) => void }) {
  return <div className="project-rows">{projects.map(project => <button className="project-row" key={project.id} onClick={() => open(project.id)}>
    <span className="project-symbol"><FolderClosed size={19} /></span>
    <span className="grow"><strong>{project.name}</strong><small>{project.mode} · {project.settings.ratio}</small></span>
    <span className="project-stage">{project.stage}</span><ArrowUpRight size={17} />
  </button>)}</div>;
}

export function Projects({ projects, add, open }: { projects: Project[]; add: () => void; open: (id: string) => void }) {
  return <section className="panel roomy">{projects.length ? <ProjectRows projects={projects} open={open} /> : <Empty title="Seu espaço está pronto">Crie um projeto para organizar briefing, takes e materiais.<button className="btn gold empty-action" onClick={add}><Plus size={16} /> Novo projeto</button></Empty>}</section>;
}

const shortcuts = [
  { id: 'director', title: 'AI Creative Director', caption: 'Estratégia e direção criativa', tone: 'gold' },
  { id: 'motion', title: 'Motion Library', caption: '60 estilos de movimento', tone: 'violet' },
  { id: 'timeline', title: 'Timeline', caption: 'Montagem de vídeo e áudio', tone: 'blue' },
];

export function Dashboard({ projects, add, navigate, open }: { projects: Project[]; add: () => void; navigate: (id: string) => void; open: (id: string) => void }) {
  const stats = [
    { icon: FolderClosed, value: projects.length, label: 'Projetos no workspace', tone: 'gold' },
    { icon: Clapperboard, value: projects.reduce((sum, project) => sum + project.scenes, 0), label: 'Takes na produção', tone: 'blue' },
    { icon: Layers3, value: motionStyles.length, label: 'Estilos de motion', tone: 'violet' },
    { icon: Sparkles, value: moduleGroups.flatMap(group => group.items).length, label: 'Módulos do estúdio', tone: 'green' },
  ];
  return <div className="dashboard">
    <div className="page-heading dashboard-heading"><div><h1>Dashboard</h1><p>Seu workspace de produção audiovisual.</p></div><button className="btn gold" onClick={add}><Plus size={18} /> Novo projeto</button></div>
    <section className="hero">
      <div className="hero-content">
        <span className="hero-edition"><span /> MASTER EDITION</span>
        <h2>Texugo Motion<br /><em>Studio Pro 2.0</em></h2>
        <p>Da ideia ao corte final. Direção criativa, motion design e produção audiovisual em um só lugar.</p>
        <div className="hero-actions"><button className="btn gold" onClick={add}><Plus size={18} /> Criar projeto</button><button className="btn hero-alt" onClick={() => navigate('motion')}>Explorar estúdios <ArrowRight size={16} /></button></div>
      </div>
      <div className="hero-mark" aria-hidden><span /> TEXUGO MOTION</div>
    </section>

    <div className="stats">{stats.map(({ icon: Icon, value, label, tone }) => <div className="stat panel" key={label}><span className={`tile-icon ${tone}`}><Icon size={19} /></span><div><strong>{value}</strong><p>{label}</p></div></div>)}</div>
    <div className="dash-columns">
      <section>
        <div className="section-heading"><h2>Projetos recentes</h2><button className="text-link" onClick={() => navigate('projects')}>Ver todos <ArrowRight size={15} /></button></div>
        <div className="panel recent">{projects.length ? <ProjectRows projects={projects.slice(0, 4)} open={open} /> : <Empty title="Nenhum projeto ainda" action={<button className="btn secondary" onClick={add}><Plus size={16} /> Criar primeiro projeto</button>}>Crie seu primeiro projeto e comece a produzir.</Empty>}</div>
      </section>
      <section>
        <div className="section-heading"><h2>Acesso rápido</h2></div>
        <div className="panel shortcuts">{shortcuts.map(({ id, title, caption, tone }) => <button key={id} className="shortcut" onClick={() => navigate(id)}><span className={`tile-icon ${tone}`}><ModuleIcon id={id} size={18} /></span><span className="grow"><strong>{title}</strong><small>{caption}</small></span><ArrowUpRight size={15} /></button>)}</div>
      </section>
    </div>
    <section className="workflow-section"><div className="section-heading"><h2>Fluxo de produção</h2><button className="text-link" onClick={() => navigate('exports')}>Export Center <ArrowDownToLine size={15} /></button></div>
      <div className="panel workflow">{stages.map((stage, index) => <button key={stage} onClick={() => navigate(['director', 'assets', 'director', 'director', 'lighting', 'storyboard', 'prompts', 'assets', 'product', 'timeline', 'sound', 'qc', 'exports'][index])}>{stage} <ArrowRight size={12} /></button>)}</div>
    </section>
  </div>;
}
