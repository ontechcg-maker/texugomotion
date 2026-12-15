import { ArrowUpRight, BookOpen } from 'lucide-react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';

const pdfUrl = '/manual/Manual-Texugo-Motion-Studio-Pro.pdf';

const chapters: {
  id: string;
  title: string;
  content: ReactNode;
  image?: { name: string; width: number; height: number; alt: string };
}[] = [
  {
    id: 'projeto',
    title: 'Crie seu primeiro projeto',
    content: <>
      <ol>
        <li>No <strong>Dashboard</strong> ou em <strong>Projetos</strong>, clique em <strong>Novo projeto</strong> e dê o nome <strong>Vídeo de lançamento</strong>.</li>
        <li>Escolha <strong>Social Ads Factory</strong>. Descreva o produto, o público e o objetivo no briefing e clique em <strong>Criar projeto</strong>.</li>
        <li>Em <strong>Vídeo final</strong>, configure <strong>9:16, Full HD, 12 s e 30 FPS</strong>. Clique em <strong>Salvar projeto</strong>.</li>
      </ol>
      <p>Exemplo de briefing: mostre o rótulo da embalagem na abertura, destaque um detalhe no segundo take e encerre com o logotipo. Use apenas informações aprovadas pela marca.</p>
      <p>O seletor no topo dos estúdios indica em qual projeto suas alterações serão salvas.</p>
    </>,
    image: { name: 'projeto', width: 1294, height: 815, alt: 'Projeto de exemplo com a seção Vídeo final e o botão Salvar projeto.' },
  },
  {
    id: 'takes',
    title: 'Importe mídia e monte os takes',
    content: <>
      <ol>
        <li>No <strong>Asset Manager</strong>, use <strong>Selecionar arquivo</strong> e <strong>Importar arquivo</strong> para enviar uma foto, um clipe, o logotipo e a trilha.</li>
        <li>No <strong>Storyboard Studio</strong>, clique em <strong>Adicionar take</strong>. Preencha nome, descrição e duração, escolha a <strong>Mídia visual</strong> e clique em <strong>Salvar take</strong>.</li>
        <li>Para usar um trecho de vídeo, ajuste <strong>Ponto de entrada (s)</strong>. Um trecho de 5 s a partir do segundo 2 precisa de um clipe com pelo menos 7 s.</li>
      </ol>
      <p><strong>Sequência de exemplo.</strong> Abertura de 4 s com a foto da embalagem, detalhe de 5 s com o clipe e encerramento de 3 s com o logotipo.</p>
      <p>Os limites padrão são 50 MiB por arquivo, 50 arquivos e 300 MiB por projeto. Entre os formatos aceitos estão MP4, MOV, WebM, PNG, JPEG, WebP, MP3 e WAV.</p>
    </>,
    image: { name: 'storyboard', width: 1294, height: 774, alt: 'Storyboard com os takes Abertura, Detalhe e Encerramento, totalizando 12 segundos.' },
  },
  {
    id: 'timeline',
    title: 'Ajuste a timeline e o áudio',
    content: <>
      <ol>
        <li>Na <strong>Timeline</strong>, selecione um take para visualizar a mídia e mova os takes com as setas. Use o <strong>Storyboard Studio</strong> para ajustar as durações e os pontos de entrada.</li>
        <li>No <strong>Sound Design Studio</strong>, selecione os arquivos em <strong>Trilha na exportação</strong>, <strong>Locução na exportação</strong> ou <strong>Efeitos na exportação</strong>. Salve as configurações.</li>
        <li>Confira se a soma dos takes corresponde à duração final. No exemplo, 4 s + 5 s + 3 s = 12 s.</li>
      </ol>
      <p>As faixas selecionadas começam no início da exportação. Para usar o som original de um clipe, importe-o separadamente como arquivo de áudio.</p>
    </>,
    image: { name: 'timeline', width: 1294, height: 1068, alt: 'Timeline com a prévia de um take e a sequência do projeto na seção Montagem de vídeo.' },
  },
  {
    id: 'estilos',
    title: 'Explore estilos e gere prompts',
    content: <>
      <ol>
        <li>Na <strong>Motion Library</strong>, selecione um dos 60 estilos para assistir à demonstração. Use <strong>Usar neste projeto</strong> para salvar a referência.</li>
        <li>No <strong>Prompt Architect</strong>, escolha a <strong>Plataforma</strong> e o <strong>Take</strong>. Clique em <strong>Gerar prompt em inglês</strong>, revise o texto e use <strong>Copiar</strong> ou <strong>Salvar</strong>. Use o token administrativo para gerar o prompt final.</li>
        <li>Em fluxos externos como Higgsfield, Midjourney ou Suno, cole o prompt no serviço, baixe o resultado e importe-o no <strong>Asset Manager</strong>. Vincule-o ao take ou à faixa de áudio.</li>
      </ol>
      <p>A demonstração ilustra o movimento. O estilo salvo orienta o projeto e os prompts. A exportação usa as mídias associadas e os recursos aplicados no editor.</p>
    </>,
    image: { name: 'motion', width: 900, height: 690, alt: 'Prévia do estilo Dolly lento, com controles para reproduzir e usar no projeto.' },
  },
  {
    id: 'gemini',
    title: 'Use o Gemini no estúdio',
    content: <>
      <h3>Configuração administrativa</h3>
      <ol>
        <li>No Coolify, salve a chave do Gemini em <code>GEMINI_API_KEY</code> nas variáveis de produção do aplicativo e aplique o deploy se tiver alterado a variável.</li>
        <li>No estúdio, clique no escudo. Em <strong>Acesso administrativo</strong>, informe o valor de <code>ADMIN_TOKEN</code> e clique em <strong>Usar token</strong>. A sessão dura até quatro horas no mesmo navegador, inclusive após recarregar a página. Para encerrar antes, clique no escudo e em Encerrar sessão.</li>
        <li>No <strong>AI Provider Manager</strong>, escolha <strong>Gemini</strong> e informe <code>gemini-2.5-flash</code>. Use <strong>Testar conexão</strong> e <strong>Associar modelo</strong> para <strong>Direção criativa</strong> e <strong>Roteiro e storyboard</strong>.</li>
      </ol>
      <h3>Geração no projeto</h3>
      <ul>
        <li>No <strong>AI Creative Director</strong>, preencha briefing, público e objetivo. Clique em <strong>Gerar orientação</strong> e revise a proposta.</li>
        <li>No <strong>Storyboard Studio</strong>, clique em <strong>Sugerir takes com IA</strong>. Confira as cenas e use <strong>Adicionar takes revisados</strong>.</li>
        <li>A geração de clipes pela API do Veo exige acesso ao modelo configurado em <code>VEO_MODEL</code>. Para usar o Google Flow, copie o prompt e importe o vídeo gerado.</li>
      </ul>
      <p>Confira se a IA preservou o rótulo, o logotipo e as características verificadas do produto.</p>
    </>,
  },
  {
    id: 'exportacao',
    title: 'Revise e exporte em MP4',
    content: <>
      <ol>
        <li>No <strong>Quality Control</strong>, confira mídias, duração e identidade visual. Use <strong>Salvar revisão</strong>.</li>
        <li>No <strong>Export Center</strong>, confirme os parâmetros e clique em <strong>Renderizar MP4</strong>. Use o escudo para informar o token administrativo se for solicitado.</li>
        <li>Quando o status for <strong>Concluído</strong>, clique em <strong>Baixar MP4</strong>. Assista ao vídeo para conferir enquadramento, áudio e duração.</li>
      </ol>
      <p>Se a sequência for mais curta que a duração de entrega, a exportação repete o último quadro. Se for mais longa, o vídeo é cortado no tempo definido. A saída é MP4 em H.264, com AAC quando há áudio.</p>
    </>,
    image: { name: 'export', width: 1294, height: 486, alt: 'Export Center com a renderização concluída e o botão Baixar MP4.' },
  },
  {
    id: 'ajuda',
    title: 'Resolva problemas comuns',
    content: <>
      <h3>O provedor respondeu com HTTP 503</h3>
      <p>Aguarde alguns instantes e tente outra vez. Se persistir, confira o modelo associado e use <strong>Testar conexão</strong>. Para continuar o storyboard, use <strong>Escrever takes em lote</strong> com uma linha por cena, no formato <code>Título | segundos | descrição</code>.</p>
      <h3>Token administrativo inválido ou ausente</h3>
      <p>Clique no escudo, informe o <code>ADMIN_TOKEN</code> do ambiente de produção no Coolify e confirme em <strong>Usar token</strong>.</p>
      <h3>Credencial ou URL necessária</h3>
      <p>Confirme se <code>GEMINI_API_KEY</code> está nas variáveis de produção e se a alteração foi aplicada. Depois, teste a conexão e confira a associação do modelo à atividade.</p>
      <h3>O projeto sumiu ou abriu vazio</h3>
      <p>Visite o mesmo endereço com <strong>www</strong> no perfil do navegador que você usou para criar o projeto. Confira também o seletor no topo do estúdio.</p>
      <h3>A exportação falhou ou faltou mídia</h3>
      <p>Confira se cada take tem uma mídia e se o ponto de entrada mais a duração cabe no clipe. Leia a mensagem em <strong>Export Center</strong>, ajuste o take e renderize de novo.</p>
      <h3>Como preservar a identidade no projeto</h3>
      <p>Registre regras da marca no <strong>Brand Kit</strong>, os elementos fixos do produto no <strong>Product Lock</strong> e as características do personagem no <strong>Character Lock</strong>. Compare o resultado com essas referências antes de exportar.</p>
    </>,
  },
];

export function UserManual() {
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  return <div className="user-manual">
    <section className="panel roomy manual-index" id="manual/inicio" aria-labelledby="manual-contents">
      <div className="panel-title">
        <h2 id="manual-contents"><BookOpen size={19} aria-hidden /> Sumário</h2>
        <a className="btn secondary" href={pdfUrl} target="_blank" rel="noopener">Abrir PDF <ArrowUpRight size={15} aria-hidden /></a>
      </div>
      <nav aria-label="Sumário do manual">
        <ol>{chapters.map(({ id, title }) => <li key={id}><a href={`#manual/${id}`}>{title}</a></li>)}</ol>
      </nav>
    </section>
    {chapters.map(({ id, title, content, image }) => <section className="panel roomy manual-chapter" key={id} id={`manual/${id}`}>
      <h2>{title}</h2>
      {content}
      {image && <img src={`/manual/${image.name}.webp`} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />}
      <a className="manual-back" href="#manual/inicio">Voltar ao sumário</a>
    </section>)}
  </div>;
}
