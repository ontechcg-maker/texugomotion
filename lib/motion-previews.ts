import { motionStyles } from './studio';

export type MotionStyle = (typeof motionStyles)[number];

const demonstrations = {
  'Dolly lento': ['approach', 'A câmera avança aos poucos em direção ao assunto.'],
  'Órbita dramática': ['orbit', 'O enquadramento contorna o assunto em um arco.'],
  'Revelação anamórfica': ['reveal', 'Uma abertura horizontal revela a cena com uma faixa de luz.'],
  'Pan contemplativo': ['pan', 'O quadro desliza de um lado ao outro em ritmo constante.'],
  'Grua ascendente': ['rise', 'O movimento sobe para mostrar mais do cenário.'],
  'Rack focus lento': ['focus', 'A cena passa do desfoque para os detalhes em foco.'],
  'Câmera de mão': ['handheld', 'Pequenas oscilações dão a sensação de câmera na mão.'],
  'Zoom de suspense': ['snap', 'A aproximação acelera para concentrar a atenção no assunto.'],
  'Silhueta em contra-luz': ['silhouette', 'O contraste destaca o contorno diante da fonte de luz.'],
  'Travelling noturno': ['travel', 'O quadro avança enquanto se desloca lateralmente pela cena.'],
  'Macro líquido': ['liquid', 'Um efeito ondulado amplia o detalhe e sugere o movimento do líquido.'],
  'Hero reveal': ['reveal', 'O produto aparece progressivamente e ocupa o centro do quadro.'],
  'Rotação 360°': ['turn', 'A simulação de giro mostra como o produto pode ser apresentado.'],
  'Parallax de embalagem': ['travel', 'O movimento diagonal combina deslocamento com mudança de escala.'],
  'Explosão de ingredientes': ['burst', 'A expansão dá impacto à entrada dos ingredientes no quadro.'],
  'Flutuação leve': ['float', 'O produto oscila suavemente na vertical.'],
  'Luz em varredura': ['sweep', 'Uma faixa de luz atravessa a superfície do produto.'],
  'Detalhe de textura': ['approach', 'O enquadramento se aproxima para revelar a textura do produto.'],
  'Unboxing': ['rise', 'A revelação parte de baixo e sobe em direção ao centro do quadro.'],
  'Reflexo de vitrine': ['reflect', 'O brilho atravessa a cena como um reflexo de vidro.'],
  'Kinetic type': ['type-slide', 'O texto entra pelo lado com uma mudança de ritmo.'],
  'Palavra por palavra': ['type-words', 'As palavras aparecem uma de cada vez.'],
  'Revelação por máscara': ['type-mask', 'O texto é revelado quando cruza a borda da máscara.'],
  'Máquina de escrever': ['type-letter', 'O texto avança em pequenos passos da esquerda para a direita.'],
  'Pulsação': ['type-pulse', 'A escala do texto cresce e recua em pulsos.'],
  'Escala elástica': ['type-bounce', 'O texto ultrapassa ligeiramente o tamanho final e volta.'],
  'Linha ascendente': ['type-rise', 'As palavras sobem juntas até a posição final.'],
  'Caixa rolante': ['type-roll', 'O texto entra pela rotação de um eixo horizontal.'],
  'Desmontagem de glifos': ['type-spacing', 'O espaçamento abre para separar visualmente as letras.'],
  'Letter spacing': ['type-tracking', 'O intervalo entre as letras se fecha lentamente.'],
  'Glitch RGB': ['glitch', 'Pequenos saltos e variações de cor criam uma interferência digital.'],
  'Datamosh': ['glitch', 'Cortes na imagem simulam a sensação de um quadro corrompido.'],
  'Fenda luminosa': ['sweep', 'Uma faixa brilhante atravessa a composição escura.'],
  'Fragmentação': ['fragment', 'Recortes interrompem e recompõem a imagem em etapas.'],
  'Distorção líquida': ['liquid', 'Uma deformação suave dá à imagem aparência fluida.'],
  'Estroboscópio suave': ['pulse', 'A luminosidade oscila lentamente para marcar a passagem do tempo.'],
  'Ondulação': ['float', 'O quadro oscila com uma inclinação alternada.'],
  'Geometria procedural': ['fragment', 'Máscaras geométricas mudam o recorte da imagem.'],
  'Espelhamento': ['mirror', 'O enquadramento alterna entre a imagem e seu espelho.'],
  'Caleidoscópio': ['kaleidoscope', 'Quatro espelhos giram em torno do centro da composição.'],
  'Snap zoom': ['snap', 'Um zoom rápido chama a atenção para o detalhe principal.'],
  'Match cut': ['match', 'O corte troca de quadro no mesmo ponto da composição.'],
  'Deslize vertical': ['rise', 'O quadro atravessa a tela de baixo para cima.'],
  'Loop perfeito': ['float', 'O início e o fim se encontram em um movimento contínuo.'],
  'Whip pan': ['whip', 'Um deslize rápido, com desfoque, leva o olhar para o próximo lado.'],
  'Freeze frame': ['freeze', 'O movimento para brevemente antes de seguir.'],
  'Split screen': ['split', 'A composição é dividida em duas áreas simultâneas.'],
  'Contagem regressiva': ['countdown', 'Os números 3, 2 e 1 entram antes do momento de destaque.'],
  'Colagem editorial': ['collage', 'Imagens sobrepostas mudam de posição como recortes de revista.'],
  'Ritmo ao beat': ['beat', 'O quadro pulsa em intervalos regulares para sugerir a batida.'],
  'Fumaça em camadas': ['mist', 'Uma névoa luminosa desliza pela cena em camadas.'],
  'Partículas douradas': ['particles', 'Pontos dourados flutuam diante do fundo escuro.'],
  'Névoa fria': ['mist', 'Uma camada azulada cobre e revela os detalhes do ambiente.'],
  'Chuva na lente': ['rain', 'Riscos translúcidos descem na frente da imagem.'],
  'Refração': ['liquid', 'A imagem oscila com aparência de luz passando por vidro.'],
  'Halo difuso': ['halo', 'Um brilho difuso se expande a partir da fonte de luz.'],
  'Sombras móveis': ['shadow', 'Uma sombra atravessa lentamente o fundo.'],
  'Filme granulado': ['grain', 'Uma textura pontilhada muda continuamente por cima da imagem.'],
  'Desfoque onírico': ['dream', 'Enquadramento e foco variam suavemente.'],
  'Luz volumétrica': ['beam', 'Feixes atravessam o ambiente como luz visível na névoa.'],
} as const satisfies Record<MotionStyle['name'], readonly [string, string]>;

const posters = {
  Cinematográfico: 'cinema',
  Produto: 'produto',
  Tipografia: 'tipo',
  Experimental: 'experimental',
  Social: 'social',
  Atmosfera: 'atmosfera',
} as const satisfies Record<MotionStyle['group'], string>;

export const motionExamples = motionStyles.map((style, index) => {
  const [effect, description] = demonstrations[style.name];
  const groupIndex = index % 10;
  const prefix = `/motion/${posters[style.group]}`;
  const variant = groupIndex % 2 + 1;
  return {
    ...style,
    effect,
    description,
    poster: `${prefix}-${variant}.webp`,
    alternate: `${prefix}-${3 - variant}.webp`,
    position: [50, 50, 40, 58, 57, 47, 44, 54, 48, 54][groupIndex],
    verticalPosition: style.group === 'Social' && variant === 2 ? 28 : 50,
  };
});
