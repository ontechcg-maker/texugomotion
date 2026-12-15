export const modes = [
  'AI Auto Director', 'Professional Manual Studio', 'Quick Commercial', 'Cinematic Commercial',
  'Premium Campaign', 'Motion Experimental', 'Image to Video', 'Product Photography',
  'Brand Film', 'Social Ads Factory', 'Scene Repair',
] as const;

export const platforms = ['Google Flow / Veo', 'Higgsfield', 'Kling AI', 'Runway', 'Luma AI', 'Hailuo', 'FLUX', 'Midjourney', 'Suno', 'ElevenLabs'] as const;
export const ratios = ['16:9', '9:16', '1:1', '4:5', '21:9', 'Personalizada'] as const;
export const resolutions = ['HD', 'Full HD', 'QHD', '4K', 'Personalizada'] as const;
export const fonts = ['Arial', 'Georgia', 'Times New Roman', 'Verdana', 'Trebuchet MS', 'Courier New', 'system-ui', 'monospace'];
export const animations = ['Fade', 'Deslize', 'Zoom', 'Revelação', 'Pulso', 'Estático'];
export const cameras = ['Estática', 'Dolly in', 'Dolly out', 'Pan lateral', 'Tilt', 'Órbita', 'Handheld', 'Rack focus'];
export const frames = ['Plano geral', 'Plano médio', 'Close-up', 'Macro', 'Plano detalhe', 'Overhead'];
export const lights = ['Softbox', 'Luz dura', 'Contraluz', 'Rembrandt', 'Chiaroscuro', 'Luz natural', 'Neon', 'High key'];
export const effects = ['Clean', 'Grão', 'Bloom', 'Glitch', 'Aberração cromática', 'Vinheta', 'Partículas'];
export const transitions = ['Corte', 'Dissolve', 'Fade', 'Wipe', 'Zoom', 'Flash', 'Deslize'];
export const colors = ['Neutro', 'Quente', 'Frio', 'Teal & Orange', 'Monocromático', 'Desaturado'];
export const backgrounds = ['Grafite', 'Estúdio branco', 'Gradiente dourado', 'Solid blue', 'Chroma green'];
export const stages = ['Briefing', 'Referências', 'Estratégia', 'Conceito', 'Direção de arte', 'Storyboard', 'Prompts por take', 'Geração', 'Continuidade', 'Timeline', 'Áudio', 'Controle de qualidade', 'Exportação'];

export const motionGroups = [
  ['Cinematográfico', ['Dolly lento', 'Órbita dramática', 'Revelação anamórfica', 'Pan contemplativo', 'Grua ascendente', 'Rack focus lento', 'Câmera de mão', 'Zoom de suspense', 'Silhueta em contra-luz', 'Travelling noturno']],
  ['Produto', ['Macro líquido', 'Hero reveal', 'Rotação 360°', 'Parallax de embalagem', 'Explosão de ingredientes', 'Flutuação leve', 'Luz em varredura', 'Detalhe de textura', 'Unboxing', 'Reflexo de vitrine']],
  ['Tipografia', ['Kinetic type', 'Palavra por palavra', 'Revelação por máscara', 'Máquina de escrever', 'Pulsação', 'Escala elástica', 'Linha ascendente', 'Caixa rolante', 'Desmontagem de glifos', 'Letter spacing']],
  ['Experimental', ['Glitch RGB', 'Datamosh', 'Fenda luminosa', 'Fragmentação', 'Distorção líquida', 'Estroboscópio suave', 'Ondulação', 'Geometria procedural', 'Espelhamento', 'Caleidoscópio']],
  ['Social', ['Snap zoom', 'Match cut', 'Deslize vertical', 'Loop perfeito', 'Whip pan', 'Freeze frame', 'Split screen', 'Contagem regressiva', 'Colagem editorial', 'Ritmo ao beat']],
  ['Atmosfera', ['Fumaça em camadas', 'Partículas douradas', 'Névoa fria', 'Chuva na lente', 'Refração', 'Halo difuso', 'Sombras móveis', 'Filme granulado', 'Desfoque onírico', 'Luz volumétrica']],
] as const;
export const motionStyles = motionGroups.flatMap(([group, styles]) => styles.map((name, index) => ({ group, name, animation: animations[index % animations.length] })));

type Field = { key: string; label: string; options?: readonly string[]; kind?: 'text' | 'multiline' | 'color' | 'number' };
const select = (key: string, label: string, options: readonly string[]): Field => ({ key, label, options });
const input = (key: string, label: string, kind: Field['kind'] = 'text'): Field => ({ key, label, kind });
const notes = (label = 'Notas de direção') => input('notes', label, 'multiline');

export const studioFields: Record<string, { fields: Field[]; preview?: string; activity?: string }> = {
  director: { activity: 'direcao', fields: [input('brief', 'Briefing', 'multiline'), input('audience', 'Público'), input('objective', 'Objetivo'), input('references', 'Análise das referências', 'multiline'), input('strategy', 'Estratégia e conceito', 'multiline'), notes()] },
  photo: { activity: 'fotografia', preview: 'light', fields: [input('product', 'Produto'), select('frame', 'Enquadramento', frames), select('light', 'Iluminação', lights), select('background', 'Fundo', backgrounds), notes()] },
  typography: { preview: 'text', fields: [input('text', 'Texto de exemplo'), select('font', 'Fonte', fonts), input('size', 'Tamanho em px', 'number'), input('color', 'Cor', 'color')] },
  text: { preview: 'text', fields: [input('text', 'Texto'), select('font', 'Fonte', fonts), input('size', 'Tamanho em px', 'number'), input('color', 'Cor', 'color'), select('animation', 'Animação', animations)] },
  camera: { preview: 'camera', fields: [select('movement', 'Movimento', cameras), select('frame', 'Enquadramento', frames), input('lens', 'Distância focal em mm', 'number'), notes()] },
  lighting: { preview: 'light', fields: [select('light', 'Esquema', lights), input('temperature', 'Temperatura em Kelvin', 'number'), input('intensity', 'Intensidade em %', 'number'), notes()] },
  vfx: { preview: 'effect', fields: [select('effect', 'Efeito', effects), input('intensity', 'Intensidade em %', 'number'), notes()] },
  transition: { preview: 'transition', fields: [select('transition', 'Transição', transitions), input('duration', 'Duração em ms', 'number'), notes()] },
  color: { preview: 'color', fields: [select('grade', 'Tratamento', colors), input('contrast', 'Contraste em %', 'number'), input('saturation', 'Saturação em %', 'number'), notes()] },
  background: { preview: 'background', fields: [select('background', 'Fundo', backgrounds), input('color', 'Cor personalizada', 'color'), notes()] },
  logo: { preview: 'text', fields: [input('text', 'Nome da marca'), select('animation', 'Animação', animations), input('color', 'Cor', 'color'), notes()] },
  brand: { fields: [input('brand', 'Nome da marca'), input('primary', 'Cor principal', 'color'), input('secondary', 'Cor secundária', 'color'), select('font', 'Fonte', fonts), notes('Diretrizes e restrições da marca')] },
  product: { fields: [input('product', 'Produto'), input('traits', 'Características verificadas', 'multiline'), input('packaging', 'Embalagem e rótulo', 'multiline'), notes('Elementos que devem permanecer idênticos')] },
  character: { fields: [input('name', 'Personagem'), input('identity', 'Aparência, figurino e voz', 'multiline'), notes('Elementos que devem permanecer idênticos')] },
  sound: { activity: 'audio', fields: [input('music', 'Direção musical', 'multiline'), input('voice', 'Roteiro da locução', 'multiline'), input('sfx', 'Efeitos sonoros', 'multiline'), notes()] },
  repair: { activity: 'reparo', fields: [input('take', 'Take a revisar'), input('issue', 'Defeito detectado', 'multiline'), input('preserve', 'O que preservar', 'multiline'), notes('Correção proposta')] },
};

export const moduleGroups = [
  { label: 'WORKSPACE', items: [
    ['dashboard', 'Dashboard', 'LayoutGrid'], ['projects', 'Projetos', 'FolderClosed'], ['director', 'AI Creative Director', 'Sparkles'], ['manual', 'Manual de uso', 'BookOpen'],
  ] },
  { label: 'ESTÚDIOS CRIATIVOS', items: [
    ['photo', 'Product Photography', 'Camera'], ['motion', 'Motion Library', 'Waves'], ['typography', 'Typography Studio', 'Type'],
    ['text', 'Text Motion Studio', 'TextCursorInput'], ['camera', 'Camera Lab', 'Video'], ['lighting', 'Lighting Studio', 'Lightbulb'],
    ['vfx', 'VFX Studio', 'WandSparkles'], ['transition', 'Transition Studio', 'Layers'], ['color', 'Color Studio', 'Palette'],
    ['background', 'Background Studio', 'Image'], ['logo', 'Logo Animation', 'Aperture'],
  ] },
  { label: 'PRODUÇÃO', items: [
    ['brand', 'Brand Kit', 'Shapes'], ['product', 'Product Lock', 'PackageCheck'], ['character', 'Character Lock', 'UserRoundCheck'],
    ['storyboard', 'Storyboard Studio', 'PanelsTopLeft'], ['prompts', 'Prompt Architect', 'Terminal'], ['sound', 'Sound Design Studio', 'AudioLines'],
    ['timeline', 'Timeline', 'Film'], ['assets', 'Asset Manager', 'FolderOpen'], ['repair', 'Scene Repair', 'ScanLine'],
    ['qc', 'Quality Control', 'ClipboardCheck'], ['exports', 'Export Center', 'Download'],
  ] },
  { label: 'CONFIGURAÇÕES', items: [['providers', 'AI Provider Manager', 'Settings2']] },
];
export const modules = moduleGroups.flatMap(group => group.items.map(([id, name, icon]) => ({ id, name, icon })));
export const moduleIds = modules.filter(module => module.id !== 'manual').map(module => module.id);

export const quality = [
  'Produto, embalagem e logotipo conferidos com as referências',
  'Continuidade de personagem, luz e enquadramento conferida',
  'Ortografia, claims e legibilidade revisados',
  'Trilha e locução com direitos verificados',
  'Áudio, duração, resolução e cortes revisados',
];

export const providerNames = ['openrouter', 'gemini', 'openai', 'anthropic', 'deepseek', 'groq', 'mistral', 'ollama', 'compatible'] as const;
export const activities = { direcao: 'Direção criativa', fotografia: 'Fotografia', audio: 'Design de som', reparo: 'Reparo', roteiro: 'Roteiro e storyboard', prompts: 'Prompts' };

export function dimensions(resolution: string, ratio: string, customWidth: number, customHeight: number) {
  if (ratio === 'Personalizada' || resolution === 'Personalizada') return { width: customWidth, height: customHeight };
  const edge = { HD: 1280, 'Full HD': 1920, QHD: 2560, '4K': 3840 }[resolution] ?? 1920;
  const [a, b] = ratio.split(':').map(Number);
  const even = (value: number) => Math.round(value / 2) * 2;
  return { width: even(edge * a / Math.max(a, b)), height: even(edge * b / Math.max(a, b)) };
}

export const modeDirections: Record<(typeof modes)[number], string> = {
  'AI Auto Director': 'Elabore o plano de produção completo, da estratégia à lista de takes, com verificações de continuidade.',
  'Professional Manual Studio': 'Use as decisões manuais já salvas. Indique apenas as decisões pendentes e organize a ordem de execução.',
  'Quick Commercial': 'Estruture abertura, plano de produto e chamada para ação, com uma ideia principal e cortes econômicos.',
  'Cinematic Commercial': 'Defina arco visual, iluminação, ritmo e evolução do plano geral ao detalhe do produto.',
  'Premium Campaign': 'Defina conceito principal, filme de campanha e adaptações por canal com identidade consistente.',
  'Motion Experimental': 'Proponha estudos de movimento, tipografia, formas, ritmo e transições com uma restrição visual clara.',
  'Image to Video': 'Parta da imagem fornecida e descreva apenas o movimento de câmera, sujeito e elementos secundários.',
  'Product Photography': 'Prepare uma lista de fotos de produto por enquadramento, com fundos, luz e detalhes a preservar.',
  'Brand Film': 'Traduza as diretrizes da marca em arco narrativo, identidade sonora e sequência de planos.',
  'Social Ads Factory': 'Proponha variações verticais de abertura, benefício verificável e chamada para ação.',
  'Scene Repair': 'Isole o defeito, identifique o que preservar e proponha um prompt para regenerar somente o take afetado.',
};

export function parseStoryboard(proposal: string) {
  const lines = proposal.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 12) throw new Error('Informe de 1 a 12 takes, um por linha.');
  return lines.map((line, index) => {
    const [title, seconds, notes, ...extra] = line.split('|').map(part => part.trim());
    const duration = Number(seconds?.replace(',', '.'));
    if (!title || !notes || title.length > 200 || notes.length > 6000 || !Number.isFinite(duration) || duration < .1 || duration > 300 || extra.length) {
      throw new Error(`Confira a linha ${index + 1}. Use Título | segundos | descrição.`);
    }
    return { title, duration, notes };
  });
}
