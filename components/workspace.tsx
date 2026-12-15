'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowRight, ChevronDown, ChevronRight, Command, Menu, Plus, Search, Shield, X } from 'lucide-react';
import { defaultSettings, type Project } from '@/lib/schemas';
import { modeDirections, modes, moduleGroups, modules } from '@/lib/studio';
import { Dashboard, Projects } from './dashboard';
import { Empty, Field, Modal, ModuleIcon, Notice, TextField, RequestError, request, send, type Detail, type Run } from './shared';
import { ProviderManager, StudioRoom } from './rooms';
import { MotionLibrary } from './motion-library';
import { UserManual } from './user-manual';
import { ProductionRoom, ProjectSettings } from './production';

type InstallEvent = Event & { prompt: () => Promise<unknown> };
type Toast = { text: string; error?: boolean };

const workspacePages = ['dashboard', 'projects', 'providers', 'motion', 'manual'];

const moduleDescriptions: Record<string, string> = {
  manual: 'Acompanhe um projeto de exemplo, do briefing à exportação.',
  projects: 'Organize seus briefings, materiais e entregas.', director: 'Transforme o briefing em estratégia e direção de arte.',
  photo: 'Defina enquadramento, luz e fundo para fotos de produto.', motion: 'Explore e selecione estilos para a direção de movimento.',
  typography: 'Compare famílias tipográficas, tamanhos e cores.', text: 'Experimente o movimento da tipografia.',
  camera: 'Visualize movimentos de câmera e defina o enquadramento.', lighting: 'Explore esquemas de iluminação de estúdio.',
  storyboard: 'Planeje a sequência de takes antes da montagem.', prompts: 'Adapte a direção do projeto para ferramentas de geração.',
  assets: 'Importe e visualize imagens, vídeos e áudios do projeto.', timeline: 'Organize os takes, selecione as mídias e ajuste os pontos de entrada.',
  providers: 'Gerencie os modelos usados pelo estúdio e teste as conexões.', exports: 'Renderize e baixe o vídeo final em MP4.',
  qc: 'Revise a continuidade, as referências e os parâmetros da entrega.', sound: 'Planeje e associe trilha, locução e efeitos sonoros.',
  brand: 'Registre a identidade visual e as diretrizes da marca.', product: 'Proteja os detalhes verificáveis do produto e da embalagem.',
  character: 'Registre as referências de continuidade dos personagens.', repair: 'Registre defeitos e prepare instruções de correção por take.',
  vfx: 'Explore efeitos visuais e registre indicações de pós-produção.', transition: 'Compare transições e planeje a passagem entre cenas.',
  color: 'Compare tratamentos de cor e aplique uma gradação à entrega.', background: 'Experimente fundos e cores de composição.',
  logo: 'Pré-visualize uma animação de marca ou use o logotipo de referência.',
};

export function Workspace() {
  const [page, setPage] = useState('dashboard');
  const [projects, setProjects] = useState<Project[]>([]);
  const [detail, setDetail] = useState<Detail>();
  const [selected, setSelected] = useState('');
  const [ready, setReady] = useState<boolean>();
  const [modal, setModal] = useState<'new' | 'search' | 'admin' | 'install'>();
  const [search, setSearch] = useState('');
  const [newMode, setNewMode] = useState<(typeof modes)[number]>(modes[0]);
  const [authorized, setAuthorized] = useState(false);
  const [toast, setToast] = useState<Toast>();
  const [busy, setBusy] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const installEvent = useRef<InstallEvent | null>(null);
  const active = useRef('');
  const sessionBoot = useRef<Promise<Project[]> | undefined>(undefined);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const notify = useCallback((text: string, error?: boolean) => {
    setToast({ text, error });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(undefined), 6500);
  }, []);
  const run: Run = async (operation, success) => {
    setBusy(true);
    try {
      const result = await operation();
      if (success) notify(success);
      return result;
    } catch (error) {
      if (error instanceof RequestError && error.status === 401) { setAuthorized(false); setModal('admin'); }
      notify(error instanceof Error ? error.message : 'Não foi possível concluir a operação.', true);
      return undefined;
    } finally { setBusy(false); }
  };
  const loadProjects = useCallback(async () => {
    const response = await request<{ projects: Project[] }>('/api/projects');
    setProjects(response.projects);
    setReady(true);
    return response.projects;
  }, []);
  const refresh = useCallback(async (id = active.current) => {
    if (!id) return;
    const updated = await request<Detail>(`/api/projects/${id}`);
    if (active.current === id) setDetail(updated);
  }, []);
  const select = useCallback((id: string) => {
    active.current = id;
    setSelected(id);
    setDetail(current => current?.project.id === id ? current : undefined);
    if (id) localStorage.setItem('texugo-active-project', id);
    else localStorage.removeItem('texugo-active-project');
    if (id) void refresh(id).catch(error => {
      if (active.current === id) notify(error.message, true);
    });
  }, [refresh, notify]);

  useEffect(() => {
    const saved = localStorage.getItem('texugo-active-project');
    let checkingSession = true;
    sessionBoot.current ??= loadProjects().catch(error => {
      sessionBoot.current = undefined;
      throw error;
    });
    void sessionBoot.current.then(items => {
      if (!active.current && items.length) select(items.find(item => item.id === saved)?.id ?? items[0].id);
      if (checkingSession) void request<{ authorized: boolean }>('/api/admin-session')
        .then(result => { if (checkingSession && result.authorized) setAuthorized(true); })
        .catch(() => {});
    }).catch(error => { setReady(false); notify(error.message, true); });
    const fromHash = () => {
      const target = location.hash.slice(1);
      setPage(target.startsWith('manual/') ? 'manual' :
        target === 'project' || modules.some(item => item.id === target) ? target : 'dashboard');
    };
    const keys = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setModal('search'); }
      if (event.key === 'Escape') { setModal(undefined); setSidebar(false); }
    };
    const install = (event: Event) => { event.preventDefault(); installEvent.current = event as InstallEvent; };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('keydown', keys);
    window.addEventListener('beforeinstallprompt', install);
    if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => {
      checkingSession = false;
      window.removeEventListener('hashchange', fromHash);
      window.removeEventListener('keydown', keys);
      window.removeEventListener('beforeinstallprompt', install);
    };
  }, [loadProjects, notify, select]);

  useEffect(() => { if (page === 'exports' && selected) void refresh(selected).catch(error => notify(error.message, true)); }, [page, selected, refresh, notify]);
  const jobsActive = detail?.renders.some(render => render.status === 'queued' || render.status === 'processing');
  useEffect(() => {
    if (!jobsActive || page !== 'exports') return;
    const timer = setInterval(() => void refresh().catch(() => {}), 2300);
    return () => clearInterval(timer);
  }, [jobsActive, page, refresh]);

  function navigate(id: string) {
    setPage(id);
    setSidebar(false);
    setModal(undefined);
    if (location.hash !== `#${id}`) location.hash = id;
    window.scrollTo({ top: 0 });
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    await run(async () => {
      await (sessionBoot.current ?? loadProjects());
      const settings = newMode === 'Social Ads Factory' ? { ...defaultSettings, ratio: '9:16' } : newMode === 'Quick Commercial' ? { ...defaultSettings, duration: 10 } : defaultSettings;
      const result = await send<{ project: Project }>('/api/projects', 'POST', { ...values, settings });
      await loadProjects();
      select(result.project.id);
      navigate('project');
    }, 'Projeto criado.');
  }

  const name = page === 'project' ? detail?.project.name || 'Projeto' : modules.find(item => item.id === page)?.name;
  const requiresProject = !workspacePages.includes(page);
  const goToProject = (id: string) => { select(id); navigate('project'); };
  function authorize() {
    setModal('admin');
    if (authorized) void request<{ authorized: boolean }>('/api/admin-session')
      .then(result => { if (!result.authorized) setAuthorized(false); })
      .catch(() => {});
  }
  const operations = { detail, run, refresh: async () => { await refresh(); await loadProjects(); }, authorized, authorize, navigate };

  return <div className="app-shell">
    {sidebar && <button className="sidebar-overlay" onClick={() => setSidebar(false)} aria-label="Fechar navegação" />}
    <aside className={`sidebar ${sidebar ? 'open' : ''}`}>
      <button className="brand" onClick={() => navigate('dashboard')}><img src="/mark.png" alt="" /><span><strong>TEXUGO<span className="brand-accent"> MOTION</span></strong><small>STUDIO PRO 2.0</small></span></button>
      <div className="side-content">
        {moduleGroups.map(group => <div className="nav-group" key={group.label}><p>{group.label}</p>{group.items.map(([id, label]) => <button title={label} key={id} className={`nav-item ${page === id || (page === 'project' && id === 'projects') ? 'active' : ''}`} onClick={() => navigate(id)}><ModuleIcon id={id} size={17} /><span>{label}</span>{page === id && <span className="active-dot" />}</button>)}</div>)}
      </div>
      <div className="side-footer"><button onClick={() => {
        if (installEvent.current) void installEvent.current.prompt().then(() => { installEvent.current = null; });
        else setModal('install');
      }}><ArrowDownToLine size={17} /> Instalar aplicativo</button><div className="system"><span className={ready === true ? 'online' : ready === false ? 'offline' : ''} />{ready === true ? 'Sistema operacional' : ready === false ? 'Conexão indisponível' : 'Conectando ao estúdio'}</div></div>
    </aside>

    <main className="main">
      <header className="topbar">
        <button className="icon-button mobile-menu" aria-label="Abrir navegação" onClick={() => setSidebar(true)}><Menu size={21} /></button>
        <div className="breadcrumb"><span>Workspace</span><ChevronRight size={15} /><strong>{name}</strong></div>
        <div className="top-actions">
          <button className="search-button" onClick={() => { setSearch(''); setModal('search'); }}><Search size={16} /><span>Buscar no estúdio...</span><kbd><Command size={11} /> K</kbd></button>
          <button className={`icon-button shield ${authorized ? 'authorized' : ''}`} onClick={authorize} aria-label="Acesso administrativo" title="Acesso administrativo"><Shield size={18} /></button>
          <button className="avatar" title="Workspace local" aria-label="Abrir projetos do workspace" onClick={() => navigate('projects')}>T</button>
        </div>
      </header>
      <div className="page">
        {page === 'dashboard' ? <Dashboard projects={projects} navigate={navigate} open={goToProject} add={() => setModal('new')} /> : <>
          <div className="page-heading"><div><h1>{name}</h1><p>{page === 'project' ? 'Briefing, parâmetros de entrega e andamento da produção.' : moduleDescriptions[page]}</p></div>
            {page === 'projects' ? <button className="btn gold" onClick={() => setModal('new')}><Plus size={18} /> Novo projeto</button>
              : page !== 'providers' && page !== 'manual' && projects.length > 0 && <label className="project-select"><ModuleIcon id="projects" size={16} /><select aria-label="Projeto ativo" value={selected} onChange={event => select(event.target.value)}><option value="" disabled>Selecione um projeto</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select><ChevronDown size={14} /></label>}
          </div>
          {page === 'projects' && <Projects projects={projects} open={goToProject} add={() => setModal('new')} />}
          {page === 'providers' && <ProviderManager {...operations} />}
          {page === 'manual' && <UserManual />}
          {page === 'motion' && <MotionLibrary key={selected} {...operations} />}
          {requiresProject && !detail && <section className="panel"><Empty title={selected ? 'Carregando projeto…' : 'Selecione ou crie um projeto'} icon={page} action={selected ? <button className="btn secondary" onClick={() => void run(() => refresh())}>Atualizar</button> : <button className="btn gold" onClick={() => setModal('new')}><Plus size={16} /> Novo projeto</button>}>{selected ? 'Buscando dados do workspace.' : 'Os dados deste módulo são salvos no projeto ativo.'}</Empty></section>}
          {detail && page === 'project' && <ProjectSettings key={selected} {...operations} detail={detail} onDelete={async () => { const list = await loadProjects(); select(list[0]?.id ?? ''); navigate('projects'); }} />}
          {detail && page !== 'project' && requiresProject && <StudioRoom key={`${selected}:${page}`} id={page} detail={detail} run={run} refresh={operations.refresh} authorized={authorized} authorize={operations.authorize} navigate={navigate} busy={busy} />}
          {detail && ['storyboard', 'timeline', 'assets', 'prompts', 'qc', 'exports'].includes(page) && <ProductionRoom key={`${selected}:${page}`} id={page} {...operations} detail={detail} busy={busy} />}
        </>}
      </div>
    </main>

    {toast && <div className="toast"><Notice error={toast.error}>{toast.text}<button className="icon-button" onClick={() => setToast(undefined)} aria-label="Dispensar alerta"><X size={15} /></button></Notice></div>}
    {modal === 'new' && <Modal title="Novo projeto" close={() => setModal(undefined)}><form className="form-stack" onSubmit={create}>
      <TextField label="Nome do projeto" name="name" placeholder="Ex. Campanha de lançamento" required maxLength={200} autoFocus />
      <Field label="Modo de operação"><select name="mode" value={newMode} onChange={event => setNewMode(event.target.value as (typeof modes)[number])}>{modes.map(mode => <option key={mode}>{mode}</option>)}</select></Field>
      <p className="panel-note">{modeDirections[newMode]}</p>
      <Field label="Briefing"><textarea name="description" maxLength={6000} placeholder="Descreva o objetivo, o público e as referências conhecidas." rows={4} /></Field>
      <div className="form-actions"><button type="button" className="btn secondary" onClick={() => setModal(undefined)}>Cancelar</button><button className="btn gold" disabled={busy}><Plus size={17} /> Criar projeto</button></div>
    </form></Modal>}
    {modal === 'search' && <Modal title="Buscar no estúdio" close={() => setModal(undefined)}><form onSubmit={event => { event.preventDefault(); const first = modules.find(item => item.name.toLowerCase().includes(search.toLowerCase())); if (first) navigate(first.id); }}><input aria-label="Buscar módulo" autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="Digite o nome de um módulo" /></form><div className="search-results">{modules.filter(item => item.name.toLowerCase().includes(search.toLowerCase())).map(item => <button key={item.id} onClick={() => navigate(item.id)}><ModuleIcon id={item.id} /><span>{item.name}</span><ArrowRight size={15} /></button>)}</div></Modal>}
    {modal === 'admin' && <Modal title="Acesso administrativo" close={() => setModal(undefined)}>
      {authorized ? <div className="form-stack">
        <p className="muted">O acesso está ativo neste navegador por até quatro horas a partir da autorização.</p>
        <div className="form-actions"><button className="btn secondary" disabled={busy} onClick={() => void run(async () => {
          await send('/api/admin-session', 'DELETE');
          setAuthorized(false);
          setModal(undefined);
        }, 'Acesso administrativo encerrado.')}>Encerrar sessão</button></div>
      </div> : <form className="form-stack" onSubmit={event => {
        event.preventDefault();
        const token = String(new FormData(event.currentTarget).get('token') ?? '');
        void run(async () => {
          await (sessionBoot.current ?? loadProjects());
          await send('/api/admin-session', 'POST', { token });
          setAuthorized(true);
          setModal(undefined);
        }, 'Acesso administrativo autorizado.');
      }}>
        <p className="muted">Use o ADMIN_TOKEN definido no servidor. A sessão neste navegador dura quatro horas e continua após recarregar a página.</p>
        <TextField label="Token administrativo" name="token" type="password" autoComplete="off" maxLength={1024} required />
        <div className="form-actions"><button className="btn gold" disabled={busy}><Shield size={17} /> Usar token</button></div>
      </form>}
    </Modal>}
    {modal === 'install' && <Modal title="Instalar o estúdio" close={() => setModal(undefined)}><div className="form-stack muted"><p><strong>iPhone</strong> · No Safari, toque em Compartilhar e em Adicionar à Tela de Início.</p><p><strong>Android e computador</strong> · Abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial.</p></div></Modal>}
  </div>;
}
