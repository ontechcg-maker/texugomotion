import type { Project, Scene } from './schemas';
import { modeDirections, platforms } from './studio';

const directives: Record<(typeof platforms)[number], string> = {
  'Google Flow / Veo': 'Organize em sujeito, ação, ambiente, câmera, luz e som diegético. Gere cada take separadamente.',
  'Kling AI': 'Priorize ação principal, trajetória de câmera e detalhes estáveis. Use a imagem de referência como frame inicial quando disponível.',
  'Runway': 'Descreva o movimento em termos positivos. Com uma imagem de entrada, concentre o texto no que se move.',
  'Luma AI': 'Descreva o ambiente, o deslocamento de câmera e o estado final. Use keyframes quando a interface permitir.',
  'Hailuo': 'Descreva primeiro a ação e depois a câmera. Preserve a posição e a geometria do sujeito entre quadros.',
  'FLUX': 'Produza uma imagem estática por take. Informe composição, lente, fundo, luz e detalhes visuais verificáveis.',
  'Midjourney': 'Produza uma imagem estática por take. Acrescente a proporção com --ar quando compatível.',
  'Suno': 'Crie uma faixa musical. Defina instrumentação, clima, andamento e estrutura. Use instrumental quando houver locução separada.',
  'ElevenLabs': 'Gere a locução a partir do texto aprovado, em português brasileiro, com ritmo e pausas consistentes. Não leia instruções em voz alta.',
};

export function adaptPrompt(platform: (typeof platforms)[number], project: Pick<Project, 'name' | 'description' | 'mode' | 'settings'>, scene: Pick<Scene, 'title' | 'notes' | 'camera' | 'duration'> | undefined, records: Record<string, Record<string, string>>, instruction: string) {
  const data = Object.entries(records).filter(([key]) => ['brand', 'product', 'character', 'director', 'photo', 'typography', 'text', 'camera', 'lighting', 'vfx', 'transition', 'color', 'background', 'logo', 'sound', 'motion', 'repair'].includes(key));
  return [
    platform, directives[platform], `Projeto: ${project.name} · ${project.mode}`,
    modeDirections[project.mode],
    project.description && `Briefing: ${project.description}`,
    scene && `Take: ${scene.title}. ${scene.notes} Câmera: ${scene.camera || 'a definir'}. Duração editorial: ${scene.duration}s.`,
    ...data.map(([key, values]) => `${key}: ${Object.values(values).filter(Boolean).join(' · ')}`),
    instruction && `Direção adicional: ${instruction}`,
    `Entrega final: ${project.settings.ratio}, ${project.settings.resolution}, ${project.settings.fps} FPS, ${project.settings.duration}s. Adapte cada geração aos limites do modelo escolhido e finalize na timeline.`,
    'Preserve dimensões relativas, embalagem, rótulos, logotipos e personagens das referências. Use apenas características comerciais verificadas no briefing. Mantenha a continuidade entre takes.',
  ].filter(Boolean).join('\n\n').slice(0, 6000);
}
