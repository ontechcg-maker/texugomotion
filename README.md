# Texugo Motion Studio Pro 2.0

Estúdio audiovisual em português brasileiro, com Next.js, React, TypeScript, Tailwind CSS, PostgreSQL e FFmpeg. A aplicação abre sem cadastro. Projetos, mídia e exportações pertencem ao espaço anônimo do navegador. O token administrativo habilita o gerenciamento de modelos, chamadas pagas e enfileiramento de exportações dentro desse espaço.

## Fluxo de produção

1. Crie um projeto com um dos 11 modos e defina a proporção, a resolução, a duração e o FPS da entrega. O modo orienta os prompts e a direção assistida. Quick Commercial começa com 10 segundos. Social Ads Factory começa em 9:16.
2. Importe referências no Asset Manager. Registre no Briefing, Brand Kit, Product Lock e Character Lock o que precisa permanecer consistente. Adicione somente as características comerciais verificadas.
3. Use o AI Creative Director para montar a estratégia, o conceito e a direção de arte. Os estúdios de imagem e movimento salvam propriedades no projeto. As sugestões de IA precisam de revisão editorial.
4. Cadastre os takes no Storyboard Studio, individualmente ou em lote. É possível sugerir um plano com o modelo de roteiro e revisar o resultado antes de inserir os takes. No Prompt Architect, escolha a plataforma e o take, clique em **Gerar prompt em inglês** e use **Copiar** ou **Salvar**. Gere na plataforma configurada ou copie o prompt para uso externo.
5. Importe os arquivos gerados e associe-os aos takes. Ajuste duração, ponto de entrada e ordem na timeline. No Sound Design Studio, associe música, locução e efeitos.
6. Use o Scene Repair para documentar a correção de um take e preparar a regeneração. Revise a entrega no Quality Control. No Export Center, informe o token administrativo e enfileire o MP4.

## Módulos

| Área | Funcionalidades |
| --- | --- |
| Dashboard e Projetos | Indicadores do workspace, lista de projetos, edição de briefing e etapas, busca de módulos, exclusão confirmada e parâmetros do vídeo final |
| AI Creative Director e Product Photography | Planejamento, briefing e referências persistentes, prévias de luz e assistência textual via provedor |
| Motion Library e Typography Studio | 60 estilos filtráveis em seis categorias, com imagens e demonstrações animadas ilustrativas, seleção persistente e prévias tipográficas com famílias disponíveis no navegador |
| Text Motion e Camera Lab | Prévia animada de tipografia e câmera. Título opcional no MP4 com equivalentes tipográficos do servidor. O movimento de câmera também entra nos prompts |
| Lighting, VFX, Transition, Color, Background e Logo Animation | Pré-visualizações, propriedades e adaptação de prompts. Exportação aplica gradações predefinidas e Fade. É possível visualizar um logotipo importado |
| Brand Kit, Product Lock e Character Lock | Identidade, características verificadas, restrições e associação de referências. Os locks são instruções de continuidade para prompts, com verificação humana |
| Storyboard, Timeline e Asset Manager | Takes persistentes com imagem ou vídeo, duração, ponto de entrada e ordenação. Importação, visualização, download e exclusão de arquivos sem associação |
| Prompt Architect | Prompts finais em inglês por take, rascunhos locais em português, cópia, edição e acompanhamento de geração |
| Sound Design | Planejamento de trilha, locução e efeitos, geração ElevenLabs com ID da voz, mixagem de três faixas importadas |
| Scene Repair e Quality Control | Diagnóstico e prompt de correção com IA opcional. Checklist editorial e verificações de configuração, mídia e duração |
| Export Center e AI Provider Manager | Fila persistente, histórico, MP4 e download, catálogo OpenRouter, teste e seleção de modelo por atividade |

### Exportação

- Proporções **9:16**, **16:9**, **1:1**, **4:5**, **21:9** e personalizada. HD, Full HD, QHD e 4K definem o lado maior. As dimensões são pares. No modo personalizado, defina largura e altura entre 64 e 4096 px.
- Duração final de 0,1 a 300 segundos e FPS de 12 a 60. A exportação normaliza a mídia visual de cada take para a saída e preserva sua proporção com preenchimento. Se a sequência ficar curta, prolonga o último quadro. Excedentes ficam fora da duração final.
- Saída MP4 com H.264 e AAC quando houver trilha. As três faixas selecionadas começam no tempo zero. O áudio embutido dos vídeos de origem é descartado. Importe o áudio desejado como faixa separada.
- A montagem é sequencial. A timeline exibe a prévia individual do take. Câmera, iluminação, fundo, logo, VFX e a maioria das transições servem à pré-visualização e à direção dos prompts. A renderização local aplica cortes, Fade, gradações predefinidas e título opcional estático, Fade, Deslize ou Pulso.
- Assets aceitos incluem MP4, WebM, MOV, PNG, JPEG, WebP, MP3, WAV, Ogg e M4A. A reprodução direta depende dos codecs do navegador. FFprobe valida a mídia antes de salvar. O limite padrão é 50 MiB por arquivo, 50 arquivos e 300 MiB por projeto.

## Inteligência artificial

Configure as variáveis no servidor. Use **AI Provider Manager → Informar token** para consultar o estado, buscar o catálogo OpenRouter, testar uma chamada curta e associar um ID de modelo por atividade. Direção, fotografia, áudio, reparo, roteiro e prompts têm configurações independentes. Atividades sem associação usam `OPENROUTER_MODEL`. O acesso administrativo dura quatro horas no mesmo navegador e pode ser encerrado no menu do escudo. O token original permanece no servidor após a validação. Testes e chamadas assistidas consomem a cota diária e podem gerar cobranças no serviço externo.

| Provedor textual | Configuração |
| --- | --- |
| OpenRouter | `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` |
| Gemini | `GEMINI_API_KEY`, interface compatível com OpenAI |
| OpenAI, DeepSeek, Groq e Mistral | `OPENAI_API_KEY`, `DEEPSEEK_API_KEY`, `GROQ_API_KEY` ou `MISTRAL_API_KEY` |
| Anthropic | `ANTHROPIC_API_KEY`, API Messages |
| Ollama | `OLLAMA_BASE_URL` apontando para a interface `/v1`, `OLLAMA_API_KEY` se exigida |
| Compatível com OpenAI | `COMPATIBLE_BASE_URL` da API e `COMPATIBLE_API_KEY` se exigida |

O contexto enviado ao provedor textual inclui briefing, configurações, notas e takes. A análise automática de imagens de referência ainda depende de um fluxo manual de descrição. Anexe imagens ao Veo ou Runway quando precisar de referência visual na geração.

O botão **Gerar prompt em inglês** usa o modelo da atividade **Prompts**. Sem essa associação, ele usa o primeiro modelo disponível entre **Direção criativa** e **Roteiro e storyboard**, antes do padrão OpenRouter. A operação requer token administrativo e consome a cota de texto. **Adaptar prompt** prepara um rascunho em português sem chamada de IA. Nomes de marca, rótulos e falas literais mantêm o idioma original.

### Plataformas de mídia

| Plataforma | Fluxo disponível |
| --- | --- |
| Google Flow / Veo | Prompt copiável para Flow. Geração Veo pela API Gemini com `GEMINI_API_KEY` e `VEO_MODEL` habilitado na conta |
| Higgsfield | Prompt final copiável, com direção de ação e câmera. Selecione o modelo e anexe a referência no Higgsfield, depois importe o vídeo no Asset Manager. |
| Runway | Prompt copiável ou Gen-4 Turbo com `RUNWAY_API_KEY`, imagem PNG/JPEG de até 4 MiB, 5 segundos por take e prompt de até 1.000 caracteres |
| FLUX | Prompt copiável ou FLUX 1.1 Pro com `BFL_API_KEY`, saída JPEG 1024 × 576 ou 576 × 1024 |
| ElevenLabs | Prompt/texto copiável ou locução com `ELEVENLABS_API_KEY` e ID de voz, no Sound Design Studio |
| Kling AI | Prompt copiável ou imagem para vídeo de 5 segundos com `KLING_ACCESS_KEY`, `KLING_SECRET_KEY` e `KLING_MODEL` opcional |
| Luma AI | Prompt copiável ou texto para vídeo Ray 2 de 5 segundos com `LUMA_API_KEY` |
| Hailuo | Prompt copiável ou texto para vídeo Hailuo 2.3 de 6 segundos com `MINIMAX_API_KEY` |
| Midjourney e Suno | Prompt formatado e copiável seguido de importação do resultado externo |

Nas integrações de geração assíncrona, use **Consultar e importar** quando a tarefa remota terminar. A duração, a proporção e o tamanho produzidos pelo gerador podem diferir dos parâmetros da entrega. Os downloads automáticos aceitam HTTPS nos domínios de mídia previstos para cada integração. Caso um provedor use um novo domínio ou entregue um arquivo acima do limite, baixe e prepare o resultado externamente para a importação. As integrações foram verificadas com respostas controladas nos testes. É necessário validar cada serviço com as credenciais e modelos liberados na conta antes da publicação comercial.

## Desenvolvimento local

Requisitos: Node 22.21+, npm, PostgreSQL 17, FFmpeg e FFprobe. Para títulos, instale também as fontes DejaVu. A imagem Docker já inclui essas dependências de sistema.

```bash
npm ci
cp .env.example .env.local
```

Aponte `DATABASE_URL` para a instância local e preencha `SESSION_SECRET` e `ADMIN_TOKEN` com valores distintos de pelo menos 32 caracteres. Gere cada valor com `openssl rand -hex 32`. Deixe `COOKIE_SECURE=false` no HTTP local.

```bash
node --env-file=.env.local scripts/migrate.mjs
npm run dev
```

Em outro terminal, com acesso ao mesmo banco e volume:

```bash
node --env-file=.env.local --import tsx scripts/worker.ts
```

Acesse `http://localhost:3000`. `GET /health` retorna HTTP 200 com banco e migrações acessíveis ou HTTP 503 quando o banco está indisponível. A verificação de exportação exige um worker ativo.

### Testes

```bash
npm test
npm run build
npm run typecheck
```

Para os testes de navegador, use uma instância com banco de teste, servidor, worker e FFmpeg. Instale o Chromium com `npx playwright install chromium` ou indique um binário existente por `CHROMIUM_PATH`. Defina `TEST_ADMIN_TOKEN` com o mesmo valor de `ADMIN_TOKEN` da instância de teste e execute `npx playwright test`. `TEST_URL` substitui a URL padrão `http://127.0.0.1:3000`.

O teste ponta a ponta cria um projeto, verifica o isolamento de sessão, recarrega propriedades, faz upload, adiciona takes e valida as faixas e dimensões do MP4 com FFprobe. Use um banco de teste separado para evitar gastar a cota de uma instalação em uso.

## Publicar no Coolify

1. Crie um recurso **Docker Compose** a partir do repositório `ontechcg-maker/texugomotion` e selecione a branch `develop`. Use `/docker-compose.yaml` como arquivo de composição na raiz. O caminho `compose.yaml` continua disponível como alias para instalações existentes.
2. Em variáveis de ambiente do recurso, defina `POSTGRES_PASSWORD`, `SESSION_SECRET` e `ADMIN_TOKEN`. Use três valores gerados separadamente. Use uma senha hexadecimal para PostgreSQL, pois o Compose compõe a URL de conexão com ela.
3. Configure o domínio HTTPS no serviço **app**, na porta interna **3000**. Defina `APP_ORIGIN` como a origem pública completa, por exemplo `https://estudio.seudominio.com`, e `COOKIE_SECURE=true`. Mantenha os serviços **db** e **worker** na rede interna.
4. Adicione somente as credenciais dos provedores que serão utilizados. O arquivo `.env.example` lista essas variáveis e os limites configuráveis. Defina no proxy um limite de upload compatível com 50 MiB e um tempo de resposta compatível com chamadas de mídia de até 90 segundos.
5. Execute o deploy. O container **app** roda as migrações SQL antes de subir. O **worker** espera o healthcheck da aplicação e usa os mesmos volumes e banco.
6. Confira `/health`, crie um projeto, importe um arquivo, valide uma exportação curta e teste a instalação PWA. Para cada integração paga, faça um teste com uma mídia pequena na conta de homologação.

Para conferir a composição localmente, defina os valores exigidos em um arquivo de ambiente e rode `docker compose --env-file .env.local config --quiet`. Para um teste local no navegador, use um override de Compose que publique a porta do serviço `app` em `127.0.0.1` e ajuste `COOKIE_SECURE=false` e `APP_ORIGIN` para a origem HTTP usada.

## Operação e limites

- `postgres_data` contém os dados estruturados. `media_data` contém uploads e renderizações. Faça backup dos dois volumes com a criação de mídias pausada e preserve `SESSION_SECRET` separadamente. A rotação do segredo invalida cookies existentes. Limpar os dados do navegador elimina o acesso à sessão anônima, mesmo que os arquivos persistam. Esta versão tem workspace por navegador, sem compartilhamento ou recuperação de sessão.
- O token administrativo só fica em memória na interface durante a sessão da aba. As credenciais externas permanecem no ambiente do servidor. O token libera operações administrativas, mantendo o isolamento dos projetos por cookie. Use HTTPS ao acessar o estúdio.
- A aplicação limita a criação de projetos, uploads, chamadas de IA, gerações e exportações por dia no banco. O worker processa um render por vez. O deploy público deve considerar o espaço disponível no disco, a rotação dos dados e o orçamento de cada provedor. Sem política automática de retenção, mídias continuam armazenadas enquanto o projeto existir.
- A PWA instala pelo menu do navegador em Android e desktop e pelo menu Compartilhar do Safari no iPhone. O service worker entrega uma página offline. Projetos, upload e renderização usam o servidor.
- A verificação editorial e de identidade continua humana. O Scene Repair produz instruções de correção ou regeneração. O produto não tem retoque automático por máscara, exportação multicamadas, colaboração ou edição offline.
